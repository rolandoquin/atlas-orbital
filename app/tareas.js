// Trabajo pesado con datos: abrir el mapa de países, las ciudades, las líneas y las estrellas.
// Corre en un trabajador en segundo plano para que el globo nunca se detenga; si no se puede, corre en la página.
import { RAD, KM, angulo, nivel, b64, lim } from './basico.js';

const json = async n => { const r = await fetch(new URL('../data/' + n, import.meta.url)); if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); };
function descomprime(d, q) {                              // diferencias enteras -> [lon,lat,...]
  const o = new Float32Array(d.length); let x = 0, y = 0; for (let i = 0; i < d.length; i += 2) { x += d[i]; y += d[i + 1]; o[i] = x / q; o[i + 1] = y / q; } return o;
}
// tiras [lon,lat,...] -> segmentos listos para dibujar; normal: distancias 0..1 por tira en lugar de km
export function segmentos(tiras, { normal = false, filtro = null } = {}) {
  let n = 0; for (const t of tiras) n += t.length / 2 - 1; const ab = new Float32Array(n * 4), lo = new Float32Array(n * 2); let k = 0;
  for (const t of tiras) {
    const ini = k; let s = 0;
    for (let i = 0; i + 3 < t.length; i += 2) { const x0 = t[i], y0 = t[i + 1], x1 = t[i + 2], y1 = t[i + 3]; if (Math.abs(x1 - x0) > 180 || (filtro && filtro(x0, y0, x1, y1))) continue; const d = angulo(y0, x0, y1, x1) * KM, j = k * 4; ab[j] = x0; ab[j + 1] = y0; ab[j + 2] = x1; ab[j + 3] = y1; lo[k * 2] = s; s += d; lo[k * 2 + 1] = s; k++; }
    if (normal && s > 0) for (let i = ini; i < k; i++) { lo[i * 2] /= s; lo[i * 2 + 1] /= s; }
  }
  return { ab: k === n ? ab : ab.slice(0, k * 4), lo: k === n ? lo : lo.slice(0, k * 2), k };
}
// Reparte los segmentos por zonas del mapa, para dibujar solo las que están a la vista
export function enZonas({ ab, lo, k }, tope = 2600) {
  const dat = new Float32Array(k * 6), zonas = []; let q = 0;
  const suelta = I => {
    const i0 = q; let x = 0, y = 0, z = 0, r = 0; const P = []; for (const i of I) { for (let e = 0; e < 4; e += 2) { const a = ab[i * 4 + e + 1] * RAD, l = ab[i * 4 + e] * RAD, c = Math.cos(a), v = [c * Math.cos(l), Math.sin(a), -c * Math.sin(l)]; P.push(v); x += v[0]; y += v[1]; z += v[2]; } dat.set(ab.subarray(i * 4, i * 4 + 4), q * 6); dat[q * 6 + 4] = lo[i * 2]; dat[q * 6 + 5] = lo[i * 2 + 1]; q++; }
    const m = Math.hypot(x, y, z) || 1; x /= m; y /= m; z /= m; for (const v of P) r = Math.max(r, Math.hypot(v[0] - x, v[1] - y, v[2] - z)); zonas.push({ i: i0, n: I.length, x, y, z, r });
  };
  const parte = (I, x0, y0, x1, y1) => {
    if (!I.length) return; if (I.length <= tope || (x1 - x0 < 1 && y1 - y0 < 1)) return suelta(I);
    const h = (x1 - x0) * Math.cos((y0 + y1) / 2 * RAD) > y1 - y0, m = h ? (x0 + x1) / 2 : (y0 + y1) / 2, A = [], B = []; for (const i of I) ((ab[i * 4 + (h ? 0 : 1)] + ab[i * 4 + (h ? 2 : 3)]) / 2 < m ? A : B).push(i);
    h ? (parte(A, x0, y0, m, y1), parte(B, m, y0, x1, y1)) : (parte(A, x0, y0, x1, m), parte(B, x0, m, x1, y1));
  };
  parte(Array.from({ length: k }, (_, i) => i), -180, -90, 180, 90); return { dat, zonas, k };
}
// La misma línea con menos puntos: la que se dibuja cuando el globo se ve entero, donde el resto no llega a un píxel
function simplifica(t, tol) {
  const n = t.length / 2; if (n < 3) return t; const si = new Uint8Array(n); si[0] = si[n - 1] = 1; const P = [[0, n - 1]];
  while (P.length) { const [a, b] = P.pop(), c = Math.cos(t[a * 2 + 1] * RAD), x0 = t[a * 2] * c, y0 = t[a * 2 + 1], dx = t[b * 2] * c - x0, dy = t[b * 2 + 1] - y0, l = Math.hypot(dx, dy); let m = tol, k = -1; for (let i = a + 1; i < b; i++) { const x = t[i * 2] * c - x0, y = t[i * 2 + 1] - y0, d = l < 1e-6 ? Math.hypot(x, y) : Math.abs(x * dy - y * dx) / l; if (d > m) { m = d; k = i; } } if (k > 0) { si[k] = 1; P.push([a, k], [k, b]); } }
  const o = []; for (let i = 0; i < n; i++) if (si[i]) o.push(t[i * 2], t[i * 2 + 1]); return new Float32Array(o);
}
const vec = (o, lat, lon) => { const a = lat * RAD, l = lon * RAD, c = Math.cos(a); o.vx = c * Math.cos(l); o.vy = Math.sin(a); o.vz = -c * Math.sin(l); return o; };
const mete = (o, peso) => { o.b = ' ' + nivel(o.n); if (o.al) o.b2 = ' ' + nivel(o.al); o.w = peso; return o; };

export const TAREAS = {
  async *mundo() {
    const j = await json('mundo.json'), arcos = j.arcs.map(a => descomprime(a, j.q)), paises = [];
    for (const p of j.paises) {
      const pol = []; let X0 = 999, Y0 = 999, X1 = -999, Y1 = -999;
      for (const poli of p.g) {
        const anillos = poli.map(r => {
          let n = 0; for (const i of r) n += arcos[i < 0 ? ~i : i].length - 2; const o = new Float32Array(n + 2); let k = 0;
          for (const i of r) { const a = arcos[i < 0 ? ~i : i], m = a.length; if (i >= 0) for (let s = 0; s < m - 2; s++) o[k++] = a[s]; else for (let s = m - 2; s > 0; s -= 2) { o[k++] = a[s]; o[k++] = a[s + 1]; } }
          o[k++] = o[0]; o[k++] = o[1]; return o;
        });
        let x0 = 999, y0 = 999, x1 = -999, y1 = -999, ar = 0; const f = anillos[0];
        for (let i = 0; i < f.length; i += 2) { const x = f[i], y = f[i + 1]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (i) ar += (f[i - 2] * y - x * f[i - 1]) / 2; }
        pol.push({ anillos, caja: [x0, y0, x1, y1], area: Math.abs(ar) * Math.cos((y0 + y1) / 2 * RAD) }); X0 = Math.min(X0, x0); Y0 = Math.min(Y0, y0); X1 = Math.max(X1, x1); Y1 = Math.max(Y1, y1);
      }
      pol.sort((a, b) => b.area - a.area); delete p.g; p.pol = pol; p.caja = [X0, Y0, X1, Y1]; p.es = 'pais'; p.tam = Math.sqrt(pol[0].area); vec(p, p.l[1], p.l[0]); mete(p, 60 + Math.log10((p.p || 1) + 10) * 4); paises.push(p);
    }
    const T = j.lineas.s.map(a => descomprime(a, 1000)); return { paises, s: enZonas(segmentos(T)), lejos: segmentos(T.map(t => simplifica(t, .05))), d: segmentos(j.lineas.d.map(a => descomprime(a, 1000))) };
  },
  async *lugares() {
    const [l, t] = await Promise.all([json('lugares.json'), fetch(new URL('../data/cities.csv', import.meta.url)).then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.text(); })]);
    const cumbre = new Set(['montaña', 'depresión']), PUNTUAL = new Set(['sitio histórico', 'monumento', 'represa', 'cañón', 'parque nacional', 'volcán', 'monolito', 'salar', 'cascada', 'glaciar', 'cráter', 'arrecife', 'formación geológica']);
    let lugares = l.fisicos.map(f => ({ es: 'lugar', n: f[0], tipo: f[1], lon: f[2], lat: f[3], r: f[4], ...(cumbre.has(f[1]) ? { alt: f[5], tam: .4 } : { tam: f[5] }) }))
      .concat(l.sitios.map(s => ({ es: 'lugar', n: s[0], tipo: s[1], lon: s[2], lat: s[3], ran: s[4], sitio: true, r: 6, tam: .3, mudo: !PUNTUAL.has(s[1]) })));
    { const v = new Set(lugares.filter(l => l.sitio && !l.mudo).map(l => l.n)); lugares = lugares.filter(l => l.sitio || !v.has(l.n)); } // sin nombres repetidos
    for (const o of lugares) mete(vec(o, o.lat, o.lon), o.sitio ? 62 : 58 - o.r * 4);
    yield { regiones: l.regiones, provincias: l.provincias.map(p => vec({ n: p[0], lon: p[1], lat: p[2], tam: p[4] }, p[2], p[1])), lugares };
    const L = t.split('\n'); let lote = [], num = 0;
    for (let i = 1; i < L.length; i++) {
      const c = L[i].split(';'); if (c.length < 7) continue;
      const o = { es: 'ciudad', n: c[0], al: c[1], c: c[2], g: c[3] === '' ? -1 : +c[3], lat: +c[4], lon: +c[5], p: +c[6], cap: c[7] === '1', q: +c[8] || +c[6], o: num++ };
      o.v = o.cap ? (o.p > 3e6 ? 1.7 : o.p > 1e6 ? 1.35 : o.p > 2e5 ? 1.0 : .62) : o.p > 8e6 ? 1.5 : o.p > 3e6 ? 1.0 : o.p > 1.2e6 ? .72 : o.p > 5e5 ? .48 : o.p > 2e5 ? .33 : o.p > 1e5 ? .24 : o.p > 5e4 ? .175 : o.p > 2e4 ? .125 : o.p > 1e4 ? .095 : .072;
      lote.push(mete(vec(o, o.lat, o.lon), (o.cap ? 24 : 0) + Math.log10(o.p + 10) * 7)); if (lote.length >= 900) { yield lote; lote = []; }
    }
    if (lote.length) yield lote;
  },
  async *provincias() { return enZonas(segmentos((await json('provincias.json')).map(a => descomprime(a, 1000)))); },
  async *estrellas() {
    const j = await json('estrellas.json'), n = j.n, ra = b64(j.ra, Int16Array), de = b64(j.de, Int16Array), mg = b64(j.mag, Uint8Array), bv = b64(j.bv, Uint8Array), extra = 5200, p = new Float32Array((n + extra) * 3), c = new Float32Array((n + extra) * 4);
    for (let i = 0; i < n; i++) {
      const a = de[i] / 300 * RAD, o = ra[i] / 180 * RAD, r = Math.cos(a) * 140; p[i * 3] = r * Math.cos(o); p[i * 3 + 1] = 140 * Math.sin(a); p[i * 3 + 2] = -r * Math.sin(o);
      const m = mg[i] / 25 - 2, b = bv[i] / 80 - .5, T = 4600 * (1 / (.92 * b + 1.7) + 1 / (.92 * b + .62)), k = lim((T - 3000) / 9000, 0, 1), q = i * 4;
      c[q] = k > .55 ? 1 - (k - .55) * .45 : 1; c[q + 1] = .78 + .20 * k; c[q + 2] = .55 + .45 * k; c[q + 3] = 10 ** (-.4 * (m - 1.2) * .62);
    }
    let sem = 7; const az = () => (sem = (sem * 16807) % 2147483647) / 2147483647;
    for (let i = n; i < n + extra; i++) {                 // polvo de estrellas débiles, más denso hacia el plano de la galaxia
      const l = az() * 2 * Math.PI, b = (az() + az() + az() - 1.5) * (az() < .3 ? 1.7 : .36), x = Math.cos(b) * Math.cos(l), y = Math.cos(b) * Math.sin(l), z = Math.sin(b);
      const X = -.0548756 * x + .4941094 * y - .8676661 * z, Y = -.8734371 * x - .4448296 * y - .1980764 * z, Z = -.4838350 * x + .7469822 * y + .4559838 * z; p.set([X * 140, Z * 140, -Y * 140], i * 3); const k = az(); c.set([.86 + .14 * k, .90, .92 + .08 * (1 - k), .0045 + az() ** 3 * .016], i * 4);
    }
    return { p, c };
  }
};

// ---------- lado del trabajador
const buferes = (o, L = []) => { if (ArrayBuffer.isView(o)) L.push(o.buffer); else if (Array.isArray(o)) { if (typeof o[0] === 'object') for (const x of o) buferes(x, L); } else if (o && typeof o === 'object') for (const k in o) if (typeof o[k] === 'object' && o[k]) buferes(o[k], L); return L; };
if (typeof document === 'undefined') {
  const sigue = new Map();
  self.onmessage = async ({ data: { id, tarea, sig } }) => {
    if (sig) { sigue.get(id)?.(); return; }
    try {
      const g = TAREAS[tarea](); for (;;) { const { value, done } = await g.next(); if (done) { self.postMessage({ id, fin: value }, [...new Set(buferes(value))]); return; } const p = new Promise(r => sigue.set(id, r)); self.postMessage({ id, lote: value }); await p; }
    } catch (e) { self.postMessage({ id, error: String(e && e.message || e) }); }
  };
}

// ---------- lado de la página
let obrero, num = 0; const esperan = new Map();
const aMano = async (tarea, alLote) => { const g = TAREAS[tarea](); for (;;) { const { value, done } = await g.next(); if (done) return value; alLote(value); await new Promise(r => setTimeout(r)); } };
export function pedir(tarea, alLote = () => {}) {
  if (obrero === undefined) try {
    obrero = new Worker(new URL('./tareas.js', import.meta.url), { type: 'module' });
    obrero.onmessage = ({ data }) => { const p = esperan.get(data.id); if (!p) return; if (data.lote) { p.lotes++; p.alLote(data.lote); requestAnimationFrame(() => obrero && obrero.postMessage({ id: data.id, sig: true })); return; } esperan.delete(data.id); data.error ? p.mal(new Error(data.error)) : p.ok(data.fin); };
    obrero.onerror = () => { obrero = null; for (const p of esperan.values()) if (p.lotes) p.mal(new Error('trabajador')); else aMano(p.tarea, p.alLote).then(p.ok, p.mal); esperan.clear(); };
  } catch { obrero = null; }
  if (!obrero) return aMano(tarea, alLote);
  return new Promise((ok, mal) => { const id = ++num; esperan.set(id, { ok, mal, tarea, alLote, lotes: 0 }); obrero.postMessage({ id, tarea }); });
}
