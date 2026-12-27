// Administra las imágenes del planeta: qué bajar primero, cuándo subirlas a la tarjeta gráfica y cuáles soltar.
import { HAY } from './indice.js';
import { Subidor } from './subidor.js';
import { traerPartes, LUGAR } from './trozos.js';
import { foto, suelo } from './satelite.js';
import { RAD, lim } from './basico.js';

const hay = {}; for (const k in HAY) hay[k] = new Set(HAY[k].split(' '));
// Nivel de mosaico (2^L columnas) -> nivel de zoom de la imagen de la NASA
const NIVELES = { d: { 2: 4, 3: 5, 4: 6, 5: 7, 6: 8 }, n: { 3: 5, 5: 7 }, r: { 3: 6 } };
const TOPE = { d: 6, n: 5, r: 3 };
// Detalle de cerca (niveles 7 a 12): fotos y relieve que llegan de internet, solo donde hay tierra
export const CERCA = { si: false, baja: false, tope: 12, tierra: null, v: 0 }; // si: se usa; baja: hay internet para pedir más; v: cambia con cada ajuste
const clave = (l, x, y) => (l * 4096 + y) * 4096 + x;
const cerca = (L, x, y) => { if (!CERCA.si || !CERCA.tierra || L > CERCA.tope) return false; const d = Math.max(0, L - 10), l = L - d; return !!CERCA.tierra[LUGAR(l) + (y >> d) * 2 ** l + (x >> d)]; };

// Islas que el relieve general no llega a ver: se marcan a partir de los lugares conocidos. Trabaja de a ratitos
export async function marcaTierra(L) {
  const T = CERCA.tierra; if (!T) return; let t = performance.now(); const pon = (l, x, y) => { const N = 2 ** l; if (y >= 0 && y < N) T[LUGAR(l) + y * N + (x + N) % N] = 1; };
  for (const o of L) { const X = (o.lon + 180) / 360 * 1024, Y = (.5 - Math.log(Math.tan(Math.PI / 4 + lim(o.lat, -84, 84) * RAD / 2)) / (2 * Math.PI)) * 1024; for (const [a, b] of [[-.35, -.35], [.35, -.35], [-.35, .35], [.35, .35]]) { let x = Math.floor(X + a), y = Math.floor(Y + b); for (let l = 10; l > 6; l--) { pon(l, x, y); x >>= 1; y >>= 1; } } if (performance.now() - t > 5) { await new Promise(r => setTimeout(r, 12)); t = performance.now(); } }
  CERCA.v++;
}
export function existe(tipo, L, x, y) {
  if (L > 6) { const v = (y + .5) / 2 ** L; return tipo !== 'n' && (tipo === 'r' || v > .077 && v < .709) && cerca(L, x, y); } // sin fotos de cerca en la Antártida ni junto al Polo Norte
  const z = NIVELES[tipo][L]; if (!z) return false;
  if (tipo === 'r') return hay.r.has(x + '_' + y);
  const s = hay[tipo + z]; return !s || s.has((x >> 1) + '_' + (y >> 1));
}

export class Mosaicos {
  constructor(renderer, { movil, base = '' }) {
    this.r = renderer; this.base = base; this.max = movil ? navigator.deviceMemory <= 3 ? 140 : 190 : 460; this.maxBit = movil ? 12 : 36; this.movil = movil; // max: megas en la tarjeta gráfica
    this.t = new Map(); this.arch = new Map(); this.cola = []; this.enVuelo = 0; this.tope = movil ? 4 : 8;
    this.cuadro = 0; this.id = 0; this.esperan = new Map(); this.fallos = 0; this.pendientes = 0; this.grandes = []; this.curso = null; this.directo = true; this.finas = new Map(); this.nivel = new Array(14).fill(0); this.lejanas = 0; this.frena = 0; this.topeLejanas = movil ? 3 : 5; this.fallosLejos = 0;
    this.sub = new Subidor(renderer, Math.min(movil ? 3 : 8, renderer.capabilities.getMaxAnisotropy()));
    this.obreros = []; try { for (let i = 0; i < (movil ? 1 : 2); i++) this.obreros.push(this.#obrero()); } catch { this.obreros = []; }
  }
  #obrero() {
    const w = new Worker(new URL('./decodificador.js', import.meta.url), { type: 'module' });
    w.onmessage = e => this.#llega(e.data);
    w.onerror = () => { this.obreros = this.obreros.filter(o => o !== w); if (this.lejos === w) this.lejos = null; for (const [id, p] of this.esperan) if (p.w === w) { this.esperan.delete(id); this.#aMano(p); } };
    return w;
  }
  #llega({ id, partes, error }) {
    const p = this.esperan.get(id); if (!p) return; this.esperan.delete(id);
    if (!error) p.ok(partes); else if (p.repetir) { p.repetir = false; this.#aMano(p); } else p.mal(new Error(error));
  }
  #aMano(p) { (p.modo === 'foto' ? foto(p.pide) : p.modo === 'suelo' ? suelo(p.pide) : traerPartes(p.url, p.modo, p.corte)).then(p.ok, p.mal); } // respaldo sin trabajador
  traer(nombre, modo = 'color', corte = false) {          // promesa con los pedazos de una imagen
    const url = /^https:/.test(nombre) ? nombre : new URL(this.base + 't/' + nombre, document.baseURI).href;
    return new Promise((ok, mal) => {
      const w = this.obreros.length ? this.obreros[this.id % this.obreros.length] : null, p = { ok, mal, url, modo, corte, w, repetir: true };
      if (!w) { this.#aMano(p); return; }
      const id = ++this.id; this.esperan.set(id, p); w.postMessage({ id, url, modo, corte });
    });
  }
  // Pide un mosaico de cerca a un trabajador propio, para que las imágenes de siempre no hagan fila detrás
  #pedirLejos(e, modo) {
    if (this.lejos === undefined) { try { this.lejos = this.#obrero(); } catch { this.lejos = null; } }
    const w = this.lejos, pide = { L: e.l, x: e.X, y: e.Y };
    if (modo === 'foto') for (let l = 6; l > 1; l--) { const d = e.l - l, X = e.X >> d, Y = e.Y >> d; if (!NIVELES.d[l] || !existe('d', l, X, Y)) continue; const s = 1024 / 2 ** d; pide.fondo = { url: new URL(`${this.base}t/d${NIVELES.d[l]}_${X >> 1}_${Y >> 1}.webp`, document.baseURI).href, x: (X & 1) * 1024 + (e.X - X * 2 ** d) * s, y: (Y & 1) * 1024 + (e.Y - Y * 2 ** d) * s, s }; break; }
    return new Promise((ok, mal) => { const p = { ok, mal, modo, pide, w, repetir: false }; if (!w) { this.#aMano(p); return; } const id = e.id = ++this.id; this.esperan.set(id, p); w.postMessage({ id, modo, pide }); });
  }
  // Imagen suelta (base, nubes, meses…). Antes de arrancar sube de una vez; después, de a poco entre cuadro y cuadro.
  async fija(nombre, { modo = 'color', mip = true, repite = false } = {}) {
    const [p] = await this.traer(nombre, modo), op = { mip, repite }; const listo = t => { t.alturas = p.alturas; t.tierra = p.tierra; return t; }; if (this.directo) return listo(this.sub.entera(p, op));
    return new Promise(ok => this.grandes.push({ p, op, ok: t => ok(listo(t)) }));
  }

  // Qué imágenes sirven para un mosaico, de la más fina a la más gruesa (se arma una vez por mosaico)
  #vias(tipo, n) {
    const c = n.vias ||= {}; let o = c[tipo]; if (o && o.v === CERCA.v) return o; o = c[tipo] = []; o.v = CERCA.v;
    for (let l = tipo !== 'n' && CERCA.si ? Math.min(tipo === 'r' && n.L > 7 ? n.L - 1 : n.L, CERCA.tope) : Math.min(n.L, TOPE[tipo]); l >= 2; l--) { // al relieve le alcanza con un nivel menos: gasta la cuarta parte de datos
      if (l < 7 && !NIVELES[tipo][l]) continue; const d = n.L - l, X = n.x >> d, Y = n.y >> d; if (existe(tipo, l, X, Y)) o.push({ k: tipo + l + '_' + X + '_' + Y, tipo, l, X, Y }); }
    return o;
  }
  #entrada(v) { let e = this.t.get(v.k); if (!e) this.t.set(v.k, e = { k: v.k, tipo: v.tipo, l: v.l, X: v.X, Y: v.Y, tex: null, bit: null, usa: 0, pri: 0, est: 0 }); return e; }
  // Devuelve la mejor textura ya lista que cubre el mosaico y deja pedida la ideal. frena: 1, todo pasa muy rápido y se pide solo una general; 2, hay un vuelo en marcha y se pide solo lo del destino, que viene marcado como seguro
  mejor(tipo, n, prioridad, seguro) {
    let ideal = null; const V = this.#vias(tipo, n), fr = seguro ? 0 : this.frena, fino = !fr || !V.length || V[0].l < 7 ? 99 : fr > 1 ? 6 : Math.max(7, V[0].l - 2);
    for (const v of V) {
      const e = this.t.get(v.k);
      if (e?.tex) { e.usa = this.cuadro; if (ideal && ideal.l - v.l > 3 && ideal.l > 8) { const m = V.find(q => q.l === ideal.l - 2); if (m) this.#pide(this.#entrada(m), prioridad * 1.5); } return e; } // si lo que hay es muy borroso, pide también uno intermedio
      if (ideal) { if (e && e.est > 1) e.usa = this.cuadro; continue; }
      if (v.l > 6 && !CERCA.baja || v.l > fino && !(e && e.est > 1)) { if (e && e.est !== 1) e.usa = this.cuadro; continue; }
      this.#pide(ideal = e || this.#entrada(v), prioridad);
    }
    return null;
  }
  #pide(e, prioridad) { if (e.l > 6 && !CERCA.baja) return; e.usa = this.cuadro; e.pri = Math.max(e.cuadroPri === this.cuadro ? e.pri : 0, prioridad); e.cuadroPri = this.cuadro; if (e.est === 0) this.cola.push(e), e.est = 1; }
  // Relieve fino que ya llegó para un punto: devuelve la altura en metros, o null
  alturaFina(lat, lon) {
    const F = this.finas; if (!F.size) return null; const X = (((lon + 180) / 360) % 1 + 1) % 1, Y = .5 - Math.log(Math.tan(Math.PI / 4 + lim(lat, -85, 85) * RAD / 2)) / (2 * Math.PI);
    for (let l = CERCA.tope; l > 6; l--) {
      if (!this.nivel[l]) continue; const N = 2 ** l, a = X * N, b = Y * N, x = Math.floor(a), y = Math.floor(b), e = F.get(clave(l, x, y)); if (!e) continue;
      const u = (a - x) * 64, v = (b - y) * 64, i = Math.min(63, Math.floor(u)), j = Math.min(63, Math.floor(v)), p = u - i, q = v - j, h = e.alt, k = j * 65 + i; return (h[k] * (1 - p) + h[k + 1] * p) * (1 - q) + (h[k + 65] * (1 - p) + h[k + 66] * p) * q;
    }
    return null;
  }
  finaDe(n) { if (!this.finas.size) return null; for (let l = Math.min(n.L, CERCA.tope); l > 6; l--) { if (!this.nivel[l]) continue; const d = n.L - l, e = this.finas.get(clave(l, n.x >> d, n.y >> d)); if (e) return e; } return null; } // el mejor relieve fino que cubre un mosaico
  #fina(e, si) { const k = clave(e.l, e.X, e.Y); if (si) { if (!this.finas.has(k)) this.nivel[e.l]++; this.finas.set(k, e); } else if (e.alt) { e.alt = null; if (this.finas.delete(k)) this.nivel[e.l]--; } }
  #nombre(e) {
    const z = NIVELES[e.tipo][e.l];
    return e.tipo === 'r' ? `r_${e.X}_${e.Y}.jpg` : `${e.tipo}${z}_${e.X >> 1}_${e.Y >> 1}.webp`;
  }
  #bajarLejos(e) {
    e.est = 2; this.lejanas++;
    this.#pedirLejos(e, e.tipo === 'r' ? 'suelo' : 'foto').then(([p]) => { if (e.tipo === 'r') { e.alt = p.alt; e.mi = p.mi; e.ran = p.ran; this.#fina(e, true); } e.bit = p; e.est = 3; e.corto = false; this.fallosLejos = 0; }, err => {
      if (e.corto) { e.corto = false; e.est = 0; return; } e.est = 4; e.hasta = performance.now() + 2500 * 2 ** Math.min(4, ++this.fallosLejos); if (this.fallosLejos > 5) this.alFallar?.(err);
    }).finally(() => { this.lejanas--; e.id = 0; });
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
      for (let i = 0; i < this.cola.length;) { const e = this.cola[i], l = e.l > 6; if (l ? this.lejanas < this.topeLejanas : this.enVuelo < this.tope) { this.cola.splice(i, 1); l ? this.#bajarLejos(e) : this.#bajar(e); } else i++; }
    }
    let nt = 0, nb = 0, listas = 0; const ahora = performance.now(), mb = t => t.propia.w * t.propia.h * t.propia.ch * 1.27e-6;
    for (const e of this.t.values()) {
      if (e.tex) nt += mb(e.tex); else if (e.bit) { nb++; if (c - e.usa < 4) listas++; }
      else if (e.est === 2 && e.id && c - e.usa > 45 && !e.corto) { e.corto = true; this.lejos?.postMessage({ cancela: e.id }); } // ya no se ve: no gastar datos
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
      else { this.sub.cerrar(s.t); this.curso = null; s.ok(s.t); hechas++; nt += mb(s.t); bytes -= 6e5; }
    }
    this.pendientes = this.enVuelo + this.lejanas + this.cola.length + listas + this.grandes.length + (this.curso ? 1 : 0);
    if (nt > this.max || nb > this.maxBit) {
      const v = [...this.t.values()].filter(e => (e.tex || e.bit) && c - e.usa > 12 && e.l > 2).sort((a, b) => a.usa - b.usa);
      for (const e of v) {
        if (e.tex && nt > this.max) { nt -= mb(e.tex); e.tex.dispose(); e.tex = null; this.#fina(e); e.est = 0; }
        else if (e.bit && nb > this.maxBit) { e.bit = null; this.#fina(e); e.est = 0; nb--; }
      }
    }
    return hechas;
  }
}
