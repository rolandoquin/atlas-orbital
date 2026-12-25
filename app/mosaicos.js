// Administra las imágenes del planeta: qué bajar primero, cuándo subirlas a la tarjeta gráfica y cuáles soltar.
import { HAY } from './indice.js';
import { Subidor } from './subidor.js';
import { traerPartes } from './trozos.js';

const hay = {}; for (const k in HAY) hay[k] = new Set(HAY[k].split(' '));
// Nivel de mosaico (2^L columnas) -> nivel de zoom de la imagen de la NASA
const NIVELES = { d: { 2: 4, 3: 5, 4: 6, 5: 7, 6: 8 }, n: { 3: 5, 5: 7 }, r: { 3: 6 } };
const TOPE = { d: 6, n: 5, r: 3 };

export function existe(tipo, L, x, y) {
  const z = NIVELES[tipo][L]; if (!z) return false;
  if (tipo === 'r') return hay.r.has(x + '_' + y);
  const s = hay[tipo + z]; return !s || s.has((x >> 1) + '_' + (y >> 1));
}

export class Mosaicos {
  constructor(renderer, { movil, base = '' }) {
    this.r = renderer; this.base = base; this.max = movil ? 30 : 72; this.maxBit = movil ? 12 : 36;
    this.t = new Map(); this.arch = new Map(); this.cola = []; this.enVuelo = 0; this.tope = movil ? 4 : 8;
    this.cuadro = 0; this.id = 0; this.esperan = new Map(); this.fallos = 0; this.pendientes = 0; this.grandes = []; this.curso = null; this.directo = true;
    this.sub = new Subidor(renderer, Math.min(movil ? 3 : 8, renderer.capabilities.getMaxAnisotropy()));
    this.obreros = [];
    try {
      for (let i = 0; i < (movil ? 1 : 2); i++) {
        const w = new Worker(new URL('./decodificador.js', import.meta.url), { type: 'module' });
        w.onmessage = e => this.#llega(e.data);
        w.onerror = () => { this.obreros = this.obreros.filter(o => o !== w); for (const [id, p] of this.esperan) if (p.w === w) { this.esperan.delete(id); this.#aMano(p); } };
        this.obreros.push(w);
      }
    } catch { this.obreros = []; }
  }
  #llega({ id, partes, error }) {
    const p = this.esperan.get(id); if (!p) return; this.esperan.delete(id);
    if (!error) p.ok(partes); else if (p.repetir) { p.repetir = false; this.#aMano(p); } else p.mal(new Error(error));
  }
  #aMano(p) { traerPartes(p.url, p.modo, p.corte).then(p.ok, p.mal); } // respaldo sin trabajador
  traer(nombre, modo = 'color', corte = false) {          // promesa con los pedazos de una imagen
    const url = new URL(this.base + 't/' + nombre, document.baseURI).href;
    return new Promise((ok, mal) => {
      const w = this.obreros.length ? this.obreros[this.id % this.obreros.length] : null, p = { ok, mal, url, modo, corte, w, repetir: true };
      if (!w) { this.#aMano(p); return; }
      const id = ++this.id; this.esperan.set(id, p); w.postMessage({ id, url, modo, corte });
    });
  }
  // Imagen suelta (base, nubes, meses…). Antes de arrancar sube de una vez; después, de a poco entre cuadro y cuadro.
  async fija(nombre, { modo = 'color', mip = true, repite = false } = {}) {
    const [p] = await this.traer(nombre, modo), op = { mip, repite }; const listo = t => { t.alturas = p.alturas; return t; }; if (this.directo) return listo(this.sub.entera(p, op));
    return new Promise(ok => this.grandes.push({ p, op, ok: t => ok(listo(t)) }));
  }

  // Devuelve la mejor textura ya lista que cubre el mosaico y deja pedida la ideal.
  mejor(tipo, L, x, y, prioridad) {
    let ideal = true;
    for (let l = Math.min(L, TOPE[tipo]); l >= 2; l--) {
      if (!NIVELES[tipo][l]) continue;
      const d = L - l, X = x >> d, Y = y >> d; if (!existe(tipo, l, X, Y)) continue;
      const k = tipo + l + '_' + X + '_' + Y; let e = this.t.get(k);
      if (!e) this.t.set(k, e = { k, tipo, l, X, Y, tex: null, bit: null, usa: 0, pri: 0, est: 0 });
      e.usa = this.cuadro;
      if (e.tex) return e;
      if (ideal) { ideal = false; e.pri = Math.max(e.cuadroPri === this.cuadro ? e.pri : 0, prioridad); e.cuadroPri = this.cuadro; if (e.est === 0) this.cola.push(e), e.est = 1; }
    }
    return null;
  }
  #nombre(e) {
    const z = NIVELES[e.tipo][e.l];
    return e.tipo === 'r' ? `r_${e.X}_${e.Y}.jpg` : `${e.tipo}${z}_${e.X >> 1}_${e.Y >> 1}.webp`;
  }
  #bajar(e) {
    const n = this.#nombre(e), corte = e.tipo !== 'r';
    if (this.arch.has(n)) { e.est = 2; this.arch.get(n).add(e); return false; }
    const grupo = new Set([e]); this.arch.set(n, grupo); e.est = 2; this.enVuelo++;
    this.traer(n, e.tipo === 'r' ? 'relieve' : e.tipo === 'n' ? 'gris' : 'color', corte).then(partes => {
      if (!corte) { e.bit = partes[0]; e.est = 3; }
      else partes.forEach((b, i) => {
        const X = (e.X >> 1) * 2 + (i & 1), Y = (e.Y >> 1) * 2 + (i >> 1), k = e.tipo + e.l + '_' + X + '_' + Y;
        let h = this.t.get(k); if (!h) this.t.set(k, h = { k, tipo: e.tipo, l: e.l, X, Y, tex: null, bit: null, usa: this.cuadro - 60, pri: 0, est: 0 });
        if (h.tex || h.bit || h.est === 6) return;
        h.bit = b; h.est = 3;
      });
      this.fallos = 0;
    }, () => { this.fallos++; const t = performance.now() + Math.min(20000, 1500 * 2 ** Math.min(this.fallos, 4)); for (const g of grupo) { g.est = 4; g.hasta = t; } })
      .finally(() => { this.arch.delete(n); this.enVuelo--; });
    return true;
  }
  // Una vez por cuadro: arranca descargas, copia unas pocas franjas a la tarjeta gráfica y suelta lo que no se usa.
  atender(bytes = 1e6) {
    const c = this.cuadro++; let hechas = 0;
    if (this.cola.length) {
      this.cola = this.cola.filter(e => { if (e.est !== 1) return false; if (c - e.usa > 25) { e.est = 0; return false; } return true; });
      this.cola.sort((a, b) => b.pri - a.pri);
      while (this.cola.length && this.enVuelo < this.tope) this.#bajar(this.cola.shift());
    }
    let nt = 0, nb = 0, listas = 0; const ahora = performance.now();
    for (const e of this.t.values()) {
      if (e.tex) nt++; else if (e.bit) { nb++; if (c - e.usa < 4) listas++; }
      else if (e.est === 4 && ahora > e.hasta) e.est = 0;
      else if (e.est === 0 && c - e.usa > 600) this.t.delete(e.k);
    }
    while (bytes > 0) {
      let s = this.curso;
      if (!s) {                                          // primero lo que cubre más pantalla con menos detalle
        if (this.grandes.length) s = this.grandes.shift();
        else if (listas) { let m = null; for (const e of this.t.values()) if (e.bit && !e.tex && c - e.usa < 4 && (!m || e.l < m.l || e.l === m.l && e.pri > m.pri)) m = e; if (m) { listas--; s = { p: m.bit, op: {}, ok: t => { m.tex = t; m.est = 5; } }; m.bit = null; m.est = 6; } }
        if (!s) break; s.t = this.sub.crear(s.p.w, s.p.h, s.p.ch, s.op); s.i = 0; this.curso = s;
      }
      if (s.i < s.p.filas.length) { const f = s.p.filas[s.i]; this.sub.franja(s.t, s.i++ * s.p.alto, f); s.p.filas[s.i - 1] = null; bytes -= f.length; }
      else { this.sub.cerrar(s.t); this.curso = null; s.ok(s.t); hechas++; nt++; bytes -= 6e5; }
    }
    this.pendientes = this.enVuelo + this.cola.length + listas + this.grandes.length + (this.curso ? 1 : 0);
    if (nt > this.max || nb > this.maxBit) {
      const v = [...this.t.values()].filter(e => (e.tex || e.bit) && c - e.usa > 12 && e.l > 2).sort((a, b) => a.usa - b.usa);
      for (const e of v) {
        if (e.tex && nt > this.max) { e.tex.dispose(); e.tex = null; e.est = 0; nt--; }
        else if (e.bit && nb > this.maxBit) { e.bit = null; e.est = 0; nb--; }
      }
    }
    return hechas;
  }
}
