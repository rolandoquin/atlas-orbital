// Dibuja en segundo plano los mapas de colores que se funden con el terreno: países de hoy e imperios de cada época.
// También prepara las placas de la Tierra antigua y los hielos de la última glaciación.
// Corre en un trabajador; si el navegador no lo permite, corre en la página.
import { TAREAS, segmentos } from './tareas.js';
import { inflar } from './inflar.js';
import { abrir } from './trozos.js';
import { b64 } from './basico.js';

const FR = 128, merc = la => .5 - Math.log(Math.tan(Math.PI / 4 + Math.max(-85, Math.min(85, la)) * Math.PI / 360)) / (2 * Math.PI);
let lienzo, x;
function mesa(W, H) {
  if (!lienzo) { lienzo = typeof document === 'undefined' ? new OffscreenCanvas(W, H) : document.createElement('canvas'); x = lienzo.getContext('2d', { willReadFrequently: true }); if (!x) throw new Error('sin lienzo'); }
  if (lienzo.width !== W || lienzo.height !== H) { lienzo.width = W; lienzo.height = H; } else { x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, W, H); } x.lineJoin = 'round'; return x;
}
// [lon,lat,...] -> puntos del lienzo, sin los que caen casi encima de otro
function anillo(a, m, tol = .45) {
  const o = new Float32Array(a.length); let k = 0, px = 1e9, py = 1e9; for (let i = 0; i < a.length; i += 2) { const X = (a[i] / 360 + .5) * m.W, Y = (merc(a[i + 1]) - m.y0) / m.alto * m.H; if (i && Math.abs(X - px) < tol && Math.abs(Y - py) < tol) continue; o[k++] = px = X; o[k++] = py = Y; } return o.subarray(0, k);
}
const camino = (c, rs) => { c.beginPath(); for (const r of rs) { if (r.length < 6) continue; c.moveTo(r[0], r[1]); for (let i = 2; i < r.length; i += 2) c.lineTo(r[i], r[i + 1]); c.closePath(); } };
function franjas(W, H) {                                   // bytes con el color ya multiplicado por su opacidad, para que los bordes no se oscurezcan
  const o = []; for (let y = 0; y < H; y += FR) { const n = Math.min(FR, H - y), d = x.getImageData(0, y, W, n).data, u = new Uint32Array(d.buffer); for (let i = 0; i < u.length; i++) { const v = u[i], a = v >>> 24; if (a === 255 || !v) continue; u[i] = (a << 24 | ((v >> 16 & 255) * a / 255 & 255) << 16 | ((v >> 8 & 255) * a / 255 & 255) << 8 | ((v & 255) * a / 255 & 255)) >>> 0; } o.push(new Uint8Array(d.buffer)); } return o;
}
// ---------- fronteras históricas: arcos compartidos, anillos y registros con sus años
const PAL = ['#e5574d', '#f2893a', '#f6c445', '#c3cf49', '#79c257', '#38b07c', '#2fb8b2', '#3da0e0', '#4f78e0', '#7c63dc', '#ad62d6', '#da60b5', '#ee8199', '#bd7c4e', '#94a052', '#dda878', '#6ca6b0', '#b05a80'];
let hist = null, listo = null;
async function historia() {
  const r = await fetch(new URL('../data/historia.json', import.meta.url)); if (!r.ok) throw new Error('HTTP ' + r.status); const j = await r.json(), s = atob(j.b), z = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) z[i] = s.charCodeAt(i);
  const b = await inflar(z); let p = 0; const vi = () => { let n = 0, f = 1, c; do { c = b[p++]; n += (c & 127) * f; f *= 128; } while (c > 127); return n & 1 ? -(n + 1) / 2 : n / 2; };
  const A = [], ini = []; let ns = 0; for (let n = vi(), i = 0; i < n; i++) { const m = vi(), o = new Float32Array(m * 2); let x = 0, y = 0; for (let k = 0; k < m; k++) { x += vi(); y += vi(); o[k * 2] = x / 40; o[k * 2 + 1] = y / 40; } A.push(o); ini.push(ns); ns += m - 1; }
  const N = []; for (let n = vi(), i = 0; i < n; i++) { const m = vi(), o = new Int32Array(m); let q = 0; for (let k = 0; k < m; k++) { q += vi(); o[k] = q; } N.push(o); }
  const R = []; let a = 0; for (let n = vi(), i = 0; i < n; i++) { a += vi(); const r = { a, b: a + vi(), n: vi(), g: vi(), x: vi() / 5, y: vi() / 5, s: vi() / 10, d: vi() / 10, A: vi() * 1000, e: [], o: [] }; for (let k = vi(); k > 0; k--) r.e.push([vi(), vi()]); let q = 0; for (let k = vi(); k > 0; k--) r.o.push(q += vi()); R.push(r); }
  return hist = { A, N, R, ini, costa: b.subarray(p), n: j.n, c: j.c, uso: new Int32Array(A.length), P: new Map() };
}
const tono = (hex, k) => { const v = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)); return `rgb(${v.map(c => Math.round(k > 0 ? c + (255 - c) * k : c * (1 + k))).join()})`; };
const anillos = (r, h, P) => r.o.map(i => { const L = h.N[i]; let n = 0; for (const q of L) n += P[q >> 1].length; const o = new Float32Array(n); let k = 0; for (const q of L) { const a = P[q >> 1]; if (q & 1) for (let i = a.length - 2; i >= 0; i -= 2) { o[k++] = a[i]; o[k++] = a[i + 1]; } else { o.set(a, k); k += a.length; } } return o; });
let paises = null; const formas = new Map(), trae = async (n, f) => { const r = await fetch(new URL('../' + n, import.meta.url)); if (!r.ok) throw new Error('HTTP ' + r.status); return r[f](); };
export const TRABAJO = {
  // Países de hoy con el color que le toca a cada uno
  async paises({ m, col }) {
    paises ||= (async () => { const { value } = await TAREAS.mundo().next(); return value.paises; })(); const P = await paises, k = m.W + 'x' + m.H; let F = formas.get(k);
    if (!F) { F = P.map(p => [p.i, p.pol.map(q => q.anillos.map(a => anillo(a, m)).filter(r => r.length >= 6)).filter(q => q.length)]); formas.set(k, F); }
    const c = mesa(m.W, m.H); c.lineWidth = m.W / 1100; for (const [i, pol] of F) { const v = col[i]; if (!v) continue; c.fillStyle = c.strokeStyle = v; for (const rs of pol) { camino(c, rs); c.stroke(); c.fill('evenodd'); } } return { filas: franjas(m.W, m.H) };
  },
  // El mundo en un año: territorios, fronteras y nombres
  async historia({ m, ano }) {
    const h = await (listo ||= historia()), k = m.W + 'x' + m.H; let P = h.P.get(k); if (!P) { P = h.A.map(a => { const o = new Float32Array(a.length); for (let i = 0; i < a.length; i += 2) { o[i] = (a[i] / 360 + .5) * m.W; o[i + 1] = (merc(a[i + 1]) - m.y0) / m.alto * m.H; } return o; }); h.P.set(k, P); }
    const V = h.R.filter(r => r.a <= ano && r.b >= ano), c = mesa(m.W, m.H), uso = h.uso; uso.fill(0); c.lineWidth = m.W / 1300; const orden = V.filter(r => r.o.length).sort((a, b) => b.A - a.A);
    for (const r of orden) { const v = r.n * 7 % 5 - 2; c.fillStyle = c.strokeStyle = tono(PAL[h.c[r.g]], v * .055); camino(c, anillos(r, h, P)); c.stroke(); c.fill('evenodd'); for (const i of r.o) for (const q of h.N[i]) { const t = q >> 1, u = uso[t]; uso[t] = !u ? r.g + 1 : u === r.g + 1 || u === -1 ? -1 : -2; } }
    const pr = [], se = []; for (let t = 0; t < uso.length; t++) { const u = uso[t]; if (!u) continue; const a = h.A[t], D = u === -1 ? se : pr; let i0 = 0; for (let i = 0; i + 3 < a.length; i += 2) { const s = h.ini[t] + i / 2; if (h.costa[s >> 3] >> (s & 7) & 1) { if (i > i0) D.push(a.subarray(i0, i + 2)); i0 = i + 2; } } if (a.length - i0 >= 4) D.push(a.subarray(i0)); }
    return { ano, filas: franjas(m.W, m.H), pr: segmentos(pr), se: segmentos(se), rot: V.map(r => ({ id: r.n + '|' + r.g + (r.o.length ? '' : 'j'), n: h.n[r.n], lon: r.x, lat: r.y, s: r.s, d: r.d, e: r.e, j: !r.o.length })) };
  },
  // La Tierra antigua: a qué placa pertenece cada punto y su edad (P), los giros de cada placa (Q) y la malla: un cuadrito por cada placa presente en cada celda de 3 grados
  async placas() {
    const [j, im] = await Promise.all([trae('data/placas.json', 'json'), trae('t/placas.webp', 'blob').then(abrir)]), W = im.width, H = im.height, P = new Uint8Array(W * H * 2), c = mesa(W, FR);
    for (let y = 0; y < H; y += FR) { const n = Math.min(FR, H - y); c.clearRect(0, 0, W, FR); c.drawImage(im, 0, y, W, n, 0, 0, W, n); const d = c.getImageData(0, 0, W, n).data, o = y * W; for (let i = 0; i < W * n; i++) { P[(o + i) * 2] = d[i * 4]; P[(o + i) * 2 + 1] = d[i * 4 + 1]; } } im.close?.();
    const q = b64(j.q, Int16Array), Q = new Float32Array(q.length); for (let i = 0; i < q.length; i++) Q[i] = q[i] / 32767;
    const C = 3, nx = 360 / C, ny = 180 / C, px = W / nx, py = H / ny, pos = [], ix = []; for (let k = 0; k < ny; k++) for (let i = 0; i < nx; i++) { const S = new Set(); let u = 0; for (let y = Math.max(0, k * py - 1 | 0); y < Math.min(H, (k + 1) * py + 1); y++) for (let x = (i * px | 0) - 1; x <= (i + 1) * px; x++) { const p = P[(y * W + (x + W) % W) * 2]; if (p && p !== u) S.add(u = p); } for (const p of S) { const a = pos.length / 3, o = i * C - 180, la = 90 - k * C; pos.push(o, la, p, o + C, la, p, o, la - C, p, o + C, la - C, p); ix.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } }
    return { W, H, n: j.n, t: j.t, P, Q, pos: Float32Array.from(pos), ix: Uint32Array.from(ix) };
  },
  async hielo({ W, H, N }) {                               // los cuadros de hielo, uno detrás del otro
    const im = await trae('t/hielo.jpg', 'blob').then(abrir), d = new Uint8Array(W * H * N), c = mesa(W, H); for (let i = 0; i < N; i++) { c.drawImage(im, i % 4 * W, Math.floor(i / 4) * H, W, H, 0, 0, W, H); const q = c.getImageData(0, 0, W, H).data, o = i * W * H; for (let k = 0; k < W * H; k++) d[o + k] = q[k * 4]; } im.close?.(); return { d };
  },
  async quien({ lat, lon, ano }) {                         // qué territorio había en un punto
    const h = await (listo ||= historia()), V = h.R.filter(r => r.a <= ano && r.b >= ano && r.o.length).map(r => [r, anillos(r, h, h.A)]), en = (x, y) => { let m = null; for (const [r, L] of V) { let d = false; for (const o of L) for (let i = 0, j = o.length - 2; i < o.length; j = i, i += 2) { const yi = o[i + 1], yj = o[j + 1]; if ((yi > y) !== (yj > y) && x < (o[j] - o[i]) * (y - yi) / (yj - yi) + o[i]) d = !d; } if (d && (!m || r.A < m.A)) m = r; } return m; };
    let m = null; for (const [dx, dy] of [[0, 0], [.2, 0], [-.2, 0], [0, .2], [0, -.2], [.4, .3], [-.4, .3], [.4, -.3], [-.4, -.3]]) if (m = en(lon + dx, lat + dy)) break;
    if (!m) return null; const T = h.R.filter(r => r.n === m.n && r.o.length), igual = T.filter(r => r.a <= ano && r.b >= ano); let a = m.a, b = m.b; for (let k = 0; k < 2; k++) for (const r of T) { if (r.b >= a - 1 && r.a < a) a = r.a; if (r.a <= b + 1 && r.b > b) b = r.b; } for (const r of [...T].reverse()) if (r.b >= a - 1 && r.a < a) a = r.a;
    return { n: h.n[m.n], a, b, A: igual.reduce((s, r) => s + r.A, 0), max: Math.max(...T.map(r => r.A)) };
  }
};
if (typeof document === 'undefined') self.onmessage = async ({ data: { id, t, d } }) => { try { const r = await TRABAJO[t](d), L = r?.filas ? r.filas.map(f => f.buffer) : []; for (const k of ['pr', 'se']) if (r?.[k]) L.push(r[k].ab.buffer, r[k].lo.buffer); for (const v of Object.values(r || {})) if (ArrayBuffer.isView(v)) L.push(v.buffer); self.postMessage({ id, r }, L); } catch (e) { self.postMessage({ id, error: String(e && e.message || e) }); } };

let ob, n = 0; const esperan = new Map(), aMano = (t, d) => new Promise(r => setTimeout(r, 30)).then(() => TRABAJO[t](d));
export function encargar(t, d) {
  if (ob === undefined) try {
    ob = new Worker(new URL('./pintor.js', import.meta.url), { type: 'module' }); const cae = () => { ob = null; for (const p of esperan.values()) aMano(p.t, p.d).then(p.ok, p.mal); esperan.clear(); };
    ob.onerror = cae; ob.onmessage = ({ data }) => { const p = esperan.get(data.id); if (!p) return; if (data.error) { cae(); return; } esperan.delete(data.id); p.ok(data.r); };
  } catch { ob = null; }
  if (!ob) return aMano(t, d); return new Promise((ok, mal) => { const id = ++n; esperan.set(id, { ok, mal, t, d }); ob.postMessage({ id, t, d }); });
}
export function cerrarPintor() { if (ob && !esperan.size) { ob.terminate(); ob = undefined; } } // suelta su memoria, si no tiene nada pendiente
