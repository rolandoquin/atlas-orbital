// Detalle de cerca: arma cada mosaico con fotos de Sentinel-2 (EOX) y con el relieve fino de Terrain Tiles.
// Corre en un trabajador. Si algo no llega, el globo sigue con las imágenes que ya trae.
import { abrir, ALTO } from './trozos.js';

export const SAT = (z, x, y) => `https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-2024_3857/default/g/${z}/${y}/${x}.jpg`;
export const ALT = (z, x, y) => `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${z}/${x}/${y}.png`;
const T = 256, LADO = 1024, CUARTO = LADO / T;

const espera = ms => new Promise(r => setTimeout(r, ms));
async function imagen(url, senal, veces = 2) {
  for (let i = 0; ; i++) {
    try { const r = await fetch(url, { signal: senal }); if (!r.ok) throw new Error('HTTP ' + r.status); return await abrir(await r.blob()); }
    catch (e) { if (senal?.aborted || i + 1 >= veces) throw e; await espera(350 + 500 * i); }
  }
}
const mesas = new Map();
function mesa(n, w, h) {                                   // lienzos de trabajo que se reutilizan
  let m = mesas.get(n); if (!m) { const c = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(w, h) : document.createElement('canvas'); c.width = w; c.height = h; mesas.set(n, m = { c, x: c.getContext('2d', { willReadFrequently: true }) }); }
  if (m.c.width !== w || m.c.height !== h) { m.c.width = w; m.c.height = h; } return m.x;
}
class Pocos { constructor(n, suelta) { this.n = n; this.m = new Map(); this.suelta = suelta; } // guarda lo último que se usó
  da(k, f) { let p = this.m.get(k); if (p) { this.m.delete(k); this.m.set(k, p); return p; } p = f(); this.m.set(k, p); p.catch(() => this.m.delete(k)); if (this.m.size > this.n) { const [v, q] = this.m.entries().next().value; this.m.delete(v); if (this.suelta) q.then(this.suelta, () => {}); } return p; } }

// ---------- alturas: 256 x 256 puntos por mosaico, llevadas a las 257 x 257 esquinas para que los vecinos coincidan
const altos = new Pocos(10);
function alturas(L, x, y) {
  return altos.da(L + '_' + x + '_' + y, async () => {
    const img = await imagen(ALT(L, x, y)), c = mesa('alt', T, T); c.globalCompositeOperation = 'copy'; c.drawImage(img, 0, 0); img.close();
    const d = c.getImageData(0, 0, T, T).data, h = new Float32Array(T * T); for (let i = 0, k = 0; i < h.length; i++, k += 4) h[i] = d[k] * 256 + d[k + 1] + d[k + 2] / 256 - 32768;
    const V = T + 1, e = new Float32Array(V * V), q = (i, j) => h[j * T + i];
    for (let j = 0; j <= T; j++) for (let i = 0; i <= T; i++) {
      const a = Math.max(0, Math.min(T - 2, i - 1)), b = Math.max(0, Math.min(T - 2, j - 1)), u = i - a - .5, v = j - b - .5; // en el borde se prolonga la pendiente
      e[j * V + i] = (q(a, b) * (1 - u) + q(a + 1, b) * u) * (1 - v) + (q(a, b + 1) * (1 - u) + q(a + 1, b + 1) * u) * v;
    }
    return e;
  });
}
async function cuarto(L, x, y) {                          // las alturas de un mosaico, sacadas del que lo contiene
  const p = await alturas(L - 1, x >> 1, y >> 1), V = T + 1, o = new Float32Array(V * V), X = (x & 1) * T / 2, Y = (y & 1) * T / 2;
  for (let j = 0; j <= T; j++) { const b = Y + (j >> 1), v = (j & 1) / 2, B = Math.min(T, b + 1); for (let i = 0; i <= T; i++) { const a = X + (i >> 1), u = (i & 1) / 2, A = Math.min(T, a + 1); o[j * V + i] = (p[b * V + a] * (1 - u) + p[b * V + A] * u) * (1 - v) + (p[B * V + a] * (1 - u) + p[B * V + A] * u) * v; } } return o;
}
export async function suelo({ L, x, y }) {
  const e = await alturas(L, x, y), V = T + 1; let mi = 1e9, ma = -1e9; for (const v of e) { if (v < mi) mi = v; if (v > ma) ma = v; }
  const ran = Math.max(1, ma - mi), filas = [], N = 2 ** L;
  for (let y0 = 0; y0 < V; y0 += ALTO) {
    const n = Math.min(ALTO, V - y0), o = new Uint8Array(V * n * 4);
    for (let j = 0; j < n; j++) {
      const J = y0 + j, la = Math.atan(Math.sinh(Math.PI * (1 - 2 * (y + J / T) / N))), paso = 40075016.7 / N / T * Math.cos(la), ar = Math.max(0, J - 1) * V, ab = Math.min(T, J + 1) * V, dy = (Math.min(T, J + 1) - Math.max(0, J - 1)) * paso;
      for (let i = 0; i < V; i++) {
        const iz = Math.max(0, i - 1), de = Math.min(T, i + 1), h = e[J * V + i]; let sx = -(e[J * V + de] - e[J * V + iz]) / ((de - iz) * paso) * 1.4, sy = (e[ab + i] - e[ar + i]) / dy * 1.4; const m = 127 / Math.sqrt(1 + sx * sx + sy * sy), k = (j * V + i) * 4, v = Math.round((h - mi) / ran * 65535);
        o[k] = 128.5 + sx * m; o[k + 1] = 128.5 + sy * m; o[k + 2] = v >> 8; o[k + 3] = v & 255;
      }
    }
    filas.push(o);
  }
  const P = 65, alt = new Float32Array(P * P); for (let j = 0; j < P; j++) for (let i = 0; i < P; i++) alt[j * P + i] = e[j * 4 * V + i * 4]; // copia chica para la cámara y los nombres
  return [{ w: V, h: V, ch: 4, alto: ALTO, filas, alt, mi, ran }];
}

// ---------- foto: 16 mosaicos de 256, con los colores llevados a los de la NASA para que no se note el cambio
const K = [[.0368, 1.0569, .2009, -.1039, -.2015, .0036, -.0182], [.0608, .1120, 1.1253, -.1636, .0027, -.0561, -.0964], [.0421, .1433, -.1769, 1.0369, .2540, -.1148, -.1773]];
const tablas = {}, CURVA = Uint8ClampedArray.from({ length: 340 }, (_, i) => { const v = (i / 255) ** .93; return 255 * v * 1.13 / (1 + .30 * v); }); // suaviza los blancos, que en estas fotos vienen quemados, y aclara un poco las sombras
function tabla(m) {                                        // m: cuánto se parece a la NASA (1) o a la foto original (0)
  if (tablas[m]) return tablas[m]; const o = K.map((k, c) => { const o = [new Float32Array(256), new Float32Array(256), new Float32Array(256)]; for (let q = 0; q < 3; q++) for (let v = 0; v < 256; v++) { const t = v / 255; o[q][v] = 255 * (m * (k[1 + q] * t + k[4 + q] * t * t + (q ? 0 : k[0])) + (1 - m) * (q === c ? t : 0)); } return o; });
  for (let q = 0; q < 3; q++) for (let v = 0; v < 256; v++) { const l = .3 * o[0][q][v] + .6 * o[1][q][v] + .1 * o[2][q][v]; for (let c = 0; c < 3; c++) o[c][q][v] += (l - o[c][q][v]) * .12; } return tablas[m] = o; // y les baja un poco la saturación
}
const fondos = new Pocos(2, i => i.close?.());
export async function foto({ L, x, y, fondo }, senal) {
  const z = L + 2, c = mesa('foto', LADO, LADO); let mal = 0; const N = 2 ** z, listas = [];
  const alt = cuarto(L, x, y).catch(() => null);
  await Promise.all(Array.from({ length: CUARTO * CUARTO }, async (_, i) => {
    const X = ((x * CUARTO + i % CUARTO) % N + N) % N, Y = y * CUARTO + (i >> 2), a = i % CUARTO * T, b = (i >> 2) * T;
    try { listas.push([await imagen(SAT(z, X, Y), senal), a, b, 0]); }
    catch (e) { if (senal?.aborted) throw e; try { listas.push([await imagen(SAT(z - 1, X >> 1, Y >> 1), senal, 1), a, b, 1, (X & 1) * T / 2, (Y & 1) * T / 2]); } catch (e2) { if (senal?.aborted || ++mal > 3) throw e2; listas.push([null, a, b]); } } // si una falta, usa la anterior más chica
  }));
  const H = await alt, V = T + 1; let bajas = 0; if (H) for (let i = 0; i < H.length; i += 7) if (H[i] < 1.5) bajas++; const mar = bajas > 20;
  let nasa = null; if ((mar || mal) && fondo) { try { const f = await fondos.da(fondo.url, () => imagen(fondo.url)); nasa = mesa('nasa', LADO, LADO); nasa.imageSmoothingEnabled = true; nasa.imageSmoothingQuality = 'high'; nasa.globalCompositeOperation = 'copy'; nasa.drawImage(f, fondo.x, fondo.y, fondo.s, fondo.s, 0, 0, LADO, LADO); } catch { nasa = null; } }
  if (mal && !nasa) throw new Error('faltan fotos');
  c.globalCompositeOperation = 'source-over'; c.imageSmoothingEnabled = true; const huecos = [];
  for (const [img, a, b, medio, sx, sy] of listas) { if (!img) { huecos.push([a, b]); continue; } if (medio) c.drawImage(img, sx, sy, T / 2, T / 2, a, b, T, T); else c.drawImage(img, a, b); img.close(); }
  if (nasa) for (const [a, b] of huecos) c.drawImage(nasa.canvas, a, b, T, T, a, b, T, T);
  const d = c.getImageData(0, 0, LADO, LADO).data, hayAgua = H ? aguas(d, H) : false, f = nasa && mar ? nasa.getImageData(0, 0, LADO, LADO).data : null;
  const filas = [], [R, G, B] = tabla(L <= 7 ? .75 : L <= 9 ? .5 : .35), [r0, r1, r2] = R, [g0, g1, g2] = G, [b0, b1, b2] = B, ag = new Float32Array(T + 1), ho = new Float32Array(T + 1);
  for (let y0 = 0; y0 < LADO; y0 += ALTO) {
    const o = new Uint8ClampedArray(LADO * ALTO * 4);
    for (let j = 0; j < ALTO; j++) {
      let moja = false; if (hayAgua) { const Y = Math.max(0, Math.min(T - 1.001, (y0 + j + .5) / 4 - .5)), a = Y | 0, v = Y - a; for (let i = 0; i < T; i++) { const w = AG[a * T + i] * (1 - v) + AG[(a + 1) * T + i] * v; ag[i] = w; if (w > .004) moja = true; ho[i] = HO[a * T + i] * (1 - v) + HO[(a + 1) * T + i] * v; } ag[T] = ag[T - 1]; ho[T] = ho[T - 1]; }
      for (let i = 0, k = (y0 + j) * LADO * 4, n = j * LADO * 4; i < LADO; i++, k += 4, n += 4) {
        const r = d[k], g = d[k + 1], b = d[k + 2]; let x = CURVA[Math.max(0, r0[r] + r1[g] + r2[b]) | 0], y = CURVA[Math.max(0, g0[r] + g1[g] + g2[b]) | 0], z = CURVA[Math.max(0, b0[r] + b1[g] + b2[b]) | 0], w = 0;
        if (moja) {                                        // Sentinel-2 ve el mar casi negro: lleva el azul de la NASA y conserva las playas, la espuma y los bajos
          const X = Math.max(0, (i + .5) / 4 - .5), p = X | 0, u = X - p; w = ag[p] * (1 - u) + ag[p + 1] * u; const h = ho[p] * (1 - u) + ho[p + 1] * u;
          if (f && h > 0) {
            const F = f[k], A = f[k + 1], Z = f[k + 2], q = uno((Z - F - 12) / 30), m = uno((h - 1.2) / 4.5) * q, t = w * uno(h * 4);
            if (t > .004) { x += (31 + (F - 31) * q + (r - 6) * 1.1 - x) * t; y += (85 + (A - 85) * q + (g - 16) * 1.1 - y) * t; z += (133 + (Z - 133) * q + (b - 26) * 1.1 - z) * t; }
            if (m > .004) { x += (F - x) * m; y += (A - y) * m; z += (Z - z) * m; if (m > w) w = m; }
          }
        }
        o[n] = x; o[n + 1] = y; o[n + 2] = z; o[n + 3] = 255 - w * 255; // la transparencia guarda dónde hay agua
      }
    }
    filas.push(new Uint8Array(o.buffer));
  }
  return [{ w: LADO, h: LADO, ch: 4, alto: ALTO, filas }];
}
// Dónde hay agua, en 256 x 256: por el color de la foto y porque el terreno es bajo o plano. HO: decenas de metros de profundidad del mar
const AG = new Float32Array(T * T), HO = new Float32Array(T * T), AB = new Float32Array(T * T), OS = new Float32Array(T * T), PR = new Float32Array(T * T), uno = v => v < 0 ? 0 : v > 1 ? 1 : v;
function aguas(d, H) {
  const V = T + 1; let hay = false;
  for (let j = 0; j < T; j++) for (let i = 0; i < T; i++) {
    const n = j * T + i, q = j * V + i, h0 = H[q], h1 = H[q + 1], h2 = H[q + V], h3 = H[q + V + 1], h = (h0 + h1 + h2 + h3) / 4; let r = 0, g = 0, b = 0; for (let y = 0; y < 2; y++) for (let x = 0; x < 2; x++) { const k = ((j * 4 + y * 2) * LADO + i * 4 + x * 2) * 4; r += d[k]; g += d[k + 1]; b += d[k + 2]; } r /= 4; g /= 4; b /= 4;
    const ma = Math.max(r, g, b), azul = uno((b - r + 2) / 10) * uno((b - g + 14) / 10) * uno((120 - r) / 40), negro = uno((38 - ma) / 10) * uno((10 - g + b) / 6), bajo = uno((4 - h) / 3);
    let w = Math.max(bajo * Math.max(azul, negro), uno((45 - h) / 15) * uno((32 - ma) / 8) * uno((9 - g + b) / 5), uno((-h - .5) / 2.5) * uno((48 - ma) / 12) * uno((20 - g + b) / 8)); // junto a la costa, las alturas del servicio fallan por varios metros
    if (bajo < 1) { const plano = uno((5 - Math.max(h0, h1, h2, h3) + Math.min(h0, h1, h2, h3)) / 3), w2 = plano * uno((b - r) / 8) * uno((b - g + 8) / 6) * uno((70 - g) / 20); if (w2 > w) w = w2; } // ríos y lagos
    AB[n] = w; OS[n] = h < 60 ? uno((46 - ma) / 12) * uno((20 - g + b) / 8) : 0; if (w > .1 || h < -8) hay = true; HO[n] = h < 45 ? Math.max(.25 * Math.max(bajo, uno(w * 8)), (h > 0 ? 0 : -h) / 10) : 0;
  }
  if (!hay) return false;
  const Q = 4, junta = (A, B, a, b) => { for (let j = 0; j < T; j++) { let t = 0, n = 0; for (let i = -Q; i < T; i++) { if (i + Q < T) { t += A[j * a + (i + Q) * b]; n++; } if (i - Q > 0) { t -= A[j * a + (i - Q - 1) * b]; n--; } if (i >= 0) B[j * a + i * b] = t / n; } } };
  junta(AB, AG, T, 1); junta(AG, PR, 1, T); for (let n = 0; n < T * T; n++) { const w = OS[n] * uno((PR[n] - .35) / .2); if (w > AB[n]) { AB[n] = w; if (HO[n] < .25 * w) HO[n] = .25 * w; } } // lo oscuro rodeado de agua también es agua
  for (let j = 0; j < T; j++) for (let i = 0; i < T; i++) { const a = j ? j - 1 : 0, b = j < T - 1 ? j + 1 : j, x = i ? i - 1 : 0, y = i < T - 1 ? i + 1 : i, q = (Y, X) => AB[Y * T + X]; AG[j * T + i] = (q(a, x) + q(a, y) + q(b, x) + q(b, y) + 2 * (q(a, i) + q(b, i) + q(j, x) + q(j, y)) + 4 * q(j, i)) / 16; }
  return true;
}
