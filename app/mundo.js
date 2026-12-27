// Datos del mundo: países, ciudades, accidentes geográficos, búsqueda y "¿qué hay en este punto?".
import { RAD, lim, mercY, distKm, nivel, envLon } from './basico.js';
import { pedir } from './tareas.js';
import { BANDERAS } from './indice.js';

const bandera = Object.fromEntries(BANDERAS.split(' ').map((c, i) => [c, i]));
export const estiloBandera = c => bandera[c] === undefined ? '' : `background-position:${(bandera[c] % 16) / 15 * 100}% ${Math.floor(bandera[c] / 16) / 15 * 100}%`;
export const tieneBandera = c => bandera[c] !== undefined;

export class Mundo {
  constructor() { this.paises = []; this.ciudades = []; this.lugares = []; this.regiones = []; this.celdas = new Map(); this.indice = []; }
  async cargarPaises() {
    const r = await pedir('mundo'); this.paises = r.paises; this.lineas = { s: r.s, lejos: r.lejos, d: r.d };
    this.porId = Object.fromEntries(this.paises.map(p => [p.i, p])); this.porIso = Object.fromEntries(this.paises.filter(p => p.c).map(p => [p.c, p]));
  }
  async cargarLugares() {                                 // llegan por tandas chicas desde el trabajador, una por cuadro
    let previo = [], primero = true;
    await pedir('lugares', lote => {
      if (primero) { primero = false; this.regiones = lote.regiones; this.provincias = lote.provincias; this.lugares = lote.lugares; previo = this.paises.concat(lote.lugares); for (const o of previo) this.indice.push(o); return; }
      for (const o of lote) { this.ciudades.push(o); this.indice.push(o); const k = Math.floor((o.lon + 180) / 6) + '_' + Math.floor((o.lat + 90) / 6); let g = this.celdas.get(k); if (!g) this.celdas.set(k, g = []); g.push(o); }
    });
    this.completo = true;
  }
  buscar(q, max = 14) {
    q = nivel(q); if (!q) return []; const r = [], qq = ' ' + q;
    for (const o of this.indice) {
      let s = 0; const b = o.b;
      if (b === qq || o.b2 === qq) s = 400; else if (b.startsWith(qq) || (o.b2 && o.b2.startsWith(qq))) s = 240; else if (b.includes(qq)) s = 150; else if (q.length > 3 && b.includes(q)) s = 40; else continue;
      r.push([s + o.w * 1.6 - Math.min(20, Math.abs(b.length - qq.length) * .8), o]);
    }
    r.sort((a, b) => b[0] - a[0]); const o = [], visto = new Set();
    for (const [, x] of r) { const k = x.n + '|' + (x.es === 'ciudad' ? x.c + x.g : x.es); if (visto.has(k)) continue; visto.add(k); o.push(x); if (o.length >= max) break; }
    return o;
  }
  static dentro(a, x, y) { let d = false; for (let i = 0, j = a.length - 2; i < a.length; j = i, i += 2) { const yi = a[i + 1], yj = a[j + 1]; if ((yi > y) !== (yj > y) && x < (a[j] - a[i]) * (y - yi) / (yj - yi) + a[i]) d = !d; } return d; }
  paisEn(lat, lon, tol = 0) {
    for (const p of this.paises) {
      const c = p.caja; if (lon < c[0] || lon > c[2] || lat < c[1] || lat > c[3]) continue;
      for (const q of p.pol) { const k = q.caja; if (lon < k[0] || lon > k[2] || lat < k[1] || lat > k[3]) continue; if (Mundo.dentro(q.anillos[0], lon, lat) && !q.anillos.slice(1).some(h => Mundo.dentro(h, lon, lat))) return { p, q }; }
    }
    if (!tol) return null; let m = null, md = tol;          // islas chicas: aceptar toques cercanos
    for (const p of this.paises) for (const q of p.pol) { const k = q.caja; if (k[2] - k[0] > 3) continue; const dx = Math.max(k[0] - lon, 0, lon - k[2]) * Math.cos(lat * RAD), dy = Math.max(k[1] - lat, 0, lat - k[3]), d = Math.hypot(dx, dy); if (d < md) { md = d; m = { p, q }; } }
    return m;
  }
  // Partes de un país que se levantan juntas: las cercanas a la tocada (no toda Francia con Guayana, ni EE. UU. con Hawái)
  piezas(p, q) {
    q ||= p.pol[0]; const c = q.caja, cx = (c[0] + c[2]) / 2, cy = (c[1] + c[3]) / 2, r = Math.max(5, Math.min(26, Math.max((c[2] - c[0]) * Math.cos(cy * RAD), c[3] - c[1]) * .95));
    return p.pol.filter(o => { if (o === q) return true; const k = o.caja; let dx = Math.abs(envLon((k[0] + k[2]) / 2 - cx)) - (c[2] - c[0]) / 2 - (k[2] - k[0]) / 2; const dy = Math.abs((k[1] + k[3]) / 2 - cy) - (c[3] - c[1]) / 2 - (k[3] - k[1]) / 2; return Math.max(dx * Math.cos(cy * RAD), dy) < r * .55; });
  }
  *cerca(lat, lon, rad) {                                 // ciudades en las celdas alrededor de un punto (rad en grados)
    const y0 = Math.floor((lat - rad + 90) / 6), y1 = Math.floor((lat + rad + 90) / 6);
    for (let y = Math.max(0, y0); y <= Math.min(29, y1); y++) {
      const m = Math.max(Math.abs(y * 6 - 90), Math.abs(y * 6 - 84)), rl = Math.min(180, rad / Math.max(.05, Math.cos(Math.min(89, m) * RAD))), a = Math.floor((lon - rl + 180) / 6), b = Math.floor((lon + rl + 180) / 6);
      for (let x = a; x <= Math.min(b, a + 59); x++) { const g = this.celdas.get(((x % 60) + 60) % 60 + '_' + y); if (g) yield g; }
    }
  }
  ciudadCercana(lat, lon, rad = 3) {
    let m = null, d = 1e9; for (const g of this.cerca(lat, lon, rad)) for (const c of g) { const k = distKm(lat, lon, c.lat, c.lon); if (k < d) { d = k; m = c; } }
    if (!m && rad < 45) return this.ciudadCercana(lat, lon, rad * 3); return m && { c: m, km: d };
  }
  aguaEn(lat, lon) {                                      // nombre del mar u océano más cercano
    let m = null, d = 1e9; for (const l of this.lugares) { if (!['océano', 'mar', 'golfo', 'bahía', 'estrecho', 'canal'].includes(l.tipo)) continue; const g = distKm(lat, lon, l.lat, l.lon) / 111, k = g / Math.max(.6, l.tam * .62); if (k < 1 && k * (l.tam + 4) < d) { d = k * (l.tam + 4); m = l; } }
    return m;
  }
  region(c) { return c.g >= 0 ? this.regiones[c.g] : ''; }
  ubica(o) {                                              // texto corto para resultados
    if (o.es === 'pais') return o.t || 'País'; if (o.es === 'ciudad') { const r = this.region(o), p = this.porIso?.[o.c]; return [r && nivel(r) !== nivel(o.n) && !(p && nivel(p.n) === nivel(r)) ? r : '', p ? p.n : ''].filter(Boolean).join(', '); }
    const t = o.tipo[0].toUpperCase() + o.tipo.slice(1); return o.alt != null ? t + ' · ' + o.alt.toLocaleString('es-PY') + ' m' : t;
  }
  rect(pols) {                                            // caja Mercator (admite cruzar el antimeridiano)
    let x0 = 9, x1 = -9, y0 = 9, y1 = -9; const cruza = pols.some(q => q.caja[0] < -150) && pols.some(q => q.caja[2] > 150);
    for (const q of pols) { let a = q.caja[0], b = q.caja[2]; if (cruza && b < 0) { a += 360; b += 360; } x0 = Math.min(x0, (a + 180) / 360); x1 = Math.max(x1, (b + 180) / 360); y0 = Math.min(y0, mercY(q.caja[3])); y1 = Math.max(y1, mercY(q.caja[1])); }
    const m = Math.max(x1 - x0, y1 - y0) * .05 + 2e-5; return { x: x0 - m, y: Math.max(0, y0 - m), z: x1 - x0 + 2 * m, w: Math.min(1, y1 + m) - Math.max(0, y0 - m), cruza };
  }
}
