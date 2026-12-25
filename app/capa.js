// Capa de color sobre el terreno: recibe mapas pintados en segundo plano, los copia de a franjas y los funde uno con otro.
import * as THREE from '../lib/three.module.min.js';
import { encargar } from './pintor.js';
import { lim } from './geo.js';

const merc = la => .5 - Math.log(Math.tan(Math.PI / 4 + la * Math.PI / 360)) / (2 * Math.PI);
export class Capa {
  constructor(A, { ancho, norte = 84.2, sur = -60 } = {}) {
    this.A = A; this.u = A.planeta.u; const W = ancho || (A.movil ? 1536 : 2048), y0 = merc(norte), alto = merc(sur) - y0; this.m = { W, H: Math.round(W * alto), y0, alto }; this.sub = A.motor.mosaicos.sub; this.tex = []; this.cara = 0; this.k = 0; this.fuerza = 0; this.obj = 0; this.libre = true; this.cola = null;
    this.u.uCapaY.value.set(y0, alto); this.u.uCapaK.value = 0; this.u.uCapaF.value = 0; this.f = dt => this.#paso(dt); A.motor.capas.push(this.f);
  }
  // Pinta un mapa nuevo. alSubir(r) corre justo cuando empieza a fundirse con el anterior
  async pinta(t, d, { dura = .5, alSubir = null } = {}) {
    const pide = this.pide = {}; this.libre = false; let r; try { r = await encargar(t, { m: this.m, ...d }); } catch (e) { this.libre = true; throw e; } if (this.pide !== pide || this.muerta) return null;
    await new Promise(ok => { this.cola = { r, i: 0, dura, ok, alSubir }; this.A.motor.mover = 1; }); return r;
  }
  #paso(dt) {
    const q = this.cola, u = this.u, m = this.m; if (this.fuerza !== this.obj) { this.fuerza += lim(this.obj - this.fuerza, -dt * 2.4, dt * 1.8); u.uCapaF.value = this.fuerza; this.A.motor.mover = 1; }
    if (q) {
      const j = 1 - this.cara; let T = this.tex[j]; if (!T) T = this.tex[j] = this.sub.crear(m.W, m.H, 4, { mip: true, repite: true }); let n = this.A.motor.mv ? 2 : 4;
      while (n-- && q.i < q.r.filas.length) { this.sub.franja(T, q.i * 128, q.r.filas[q.i]); q.r.filas[q.i++] = null; }
      if (q.i >= q.r.filas.length) { this.sub.cerrar(T); (j ? u.uCapaB : u.uCapaA).value = T; if (!this.tex[1 - j]) { (j ? u.uCapaA : u.uCapaB).value = T; u.uCapaK.value = j; } this.cara = j; this.d = q.dura; this.cola = null; this.va = true; this.obj = this.max ?? 1; q.alSubir?.(q.r); q.ok(); }
      this.A.motor.mover = Math.max(this.A.motor.mover, .3);
    }
    if (this.va) { const o = this.cara, p = dt / Math.max(.01, this.d); u.uCapaK.value = lim(u.uCapaK.value + (o ? p : -p), 0, 1); this.A.motor.mover = 1; if (u.uCapaK.value === o) { this.va = false; this.libre = true; } }
  }
  get mezcla() { return this.cara ? this.u.uCapaK.value : 1 - this.u.uCapaK.value; } // 0: recién llega el mapa nuevo, 1: ya se ve entero
  fin() {                                                  // se apaga con suavidad y después suelta la memoria
    this.muerta = true; this.pide = null; this.cola = null; this.obj = 0; const u = this.u, M = this.A.motor, q = () => { if (u.uCapaF.value > .004 && this.fuerza > .004) return; M.capas.splice(M.capas.indexOf(q), 1); M.capas.splice(M.capas.indexOf(this.f), 1); const n = this.A.planeta.negro; for (const k of ['uCapaA', 'uCapaB']) if (this.tex.includes(u[k].value)) u[k].value = n; for (const t of this.tex) t && t.dispose(); this.tex = []; };
    M.capas.push(q);
  }
}
