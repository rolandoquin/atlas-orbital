// Abre una imagen y la corta en franjas de bytes listas para copiar a la tarjeta gráfica.
// Lo usa el trabajador en segundo plano y, si el navegador no lo permite, la propia página.
let sinOpciones = false;
export async function abrir(blob) {
  if (!sinOpciones) { try { return await createImageBitmap(blob, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); } catch { sinOpciones = true; } }
  return createImageBitmap(blob);
}
export const ALTO = 128;                                        // filas por franja: cada copia es chica y no se nota
let lienzo = null, x = null;
function mesa(w, h) {                                    // un solo lienzo de trabajo que se reutiliza
  if (!lienzo) { lienzo = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(w, h) : document.createElement('canvas'); lienzo.width = w; lienzo.height = h; x = lienzo.getContext('2d', { willReadFrequently: true }); x.globalCompositeOperation = 'copy'; }
  if (lienzo.width !== w || lienzo.height !== h) { lienzo.width = w; lienzo.height = h; x.globalCompositeOperation = 'copy'; }
  return x;
}
// Qué cuadrados del mapa tienen tierra cerca, del nivel 7 al 10: solo de esos se piden fotos de cerca
export const LUGAR = l => (4 ** l - 4 ** 7) / 3;          // dónde empieza cada nivel dentro de la lista
function conTierra(a) {
  const o = new Uint8Array(LUGAR(11)), n = 1024, b = LUGAR(10);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) if (a[j * n + i] > 124) for (let q = Math.max(0, j - 1); q <= Math.min(n - 1, j + 1); q++) for (let p = -1; p < 2; p++) o[b + q * n + ((i + p + n) & (n - 1))] = 1;
  for (let l = 9; l > 6; l--) { const m = 2 ** l, d = LUGAR(l), h = LUGAR(l + 1); for (let j = 0; j < 2 * m; j++) for (let i = 0; i < 2 * m; i++) if (o[h + j * 2 * m + i]) o[d + (j >> 1) * m + (i >> 1)] = 1; }
  return o;
}
// Nubes de hoy: la foto infrarroja viene casi blanca lejos del ecuador. Cada latitud se lleva a su propia escala, de cielo limpio a nube densa
function aclara(filas, w, h) {
  const lo = new Float32Array(h), hi = new Float32Array(h), H = new Uint32Array(256);
  for (let y = 0; y < h; y++) { const f = filas[Math.floor(y / ALTO)], b = y % ALTO * w; H.fill(0); for (let i = 0; i < w; i += 2) H[f[b + i]]++; let c = 0, a = -1, z = 255; for (let v = 0; v < 256; v++) { c += H[v]; if (a < 0 && c > w * .19) a = v; if (c > w * .488) { z = v; break; } } lo[y] = a; hi[y] = Math.max(a + 40, z); }
  const media = L => { const o = new Float32Array(h), r = Math.round(h * .05); for (let y = 0; y < h; y++) { let s = 0, n = 0; for (let k = Math.max(0, y - r); k <= Math.min(h - 1, y + r); k += 3) { s += L[k]; n++; } o[y] = s / n; } return o; }, A = media(lo), Z = media(hi), t = new Uint8Array(256);
  for (let y = 0; y < h; y++) { const la = Math.abs(90 - (y + .5) / h * 180), k = la > 58 ? Math.max(.35, 1 - (la - 58) / 26) : 1, d = Math.max(30, Z[y] - A[y]); for (let v = 0; v < 256; v++) { const q = Math.max(0, Math.min(1, (v - A[y]) / d)); t[v] = 245 * k * q ** 1.15; } const f = filas[Math.floor(y / ALTO)], b = y % ALTO * w; for (let i = 0; i < w; i++) f[b + i] = t[f[b + i]]; }
}
// modo: 'color' (4 bytes por punto), 'gris' (1 byte) o 'relieve' (pendiente x, pendiente y, altura); 'nubes' es gris con la escala corregida
export function cortar(img, modo, corte) {
  const partes = [];
  if (modo === 'relieve') {
    const w = img.width, h = img.height / 3, filas = [], alturas = w === 2048 ? new Uint8Array(1024 * 1024) : null; // copia chica de las alturas para fichas y marcadores
    for (let y = 0; y < h; y += ALTO) {
      const n = Math.min(ALTO, h - y), o = new Uint32Array(w * n), t = w * n;
      for (let k = 0; k < 3; k++) { const c = mesa(w, n); c.drawImage(img, 0, k * h + y, w, n, 0, 0, w, n); const d = new Uint32Array(c.getImageData(0, 0, w, n).data.buffer), s = k * 8; for (let i = 0; i < t; i++) o[i] |= (d[i] & 255) << s; }
      for (let i = 0; i < t; i++) o[i] |= 0xff000000; const b = new Uint8Array(o.buffer); filas.push(b);
      if (alturas) for (let j = 0; j < n; j += 2) for (let i = 0, k = (y + j) / 2 * 1024, m = j * w * 4 + 2; i < 1024; i++) alturas[k + i] = b[m + i * 8];
    }
    return [{ w, h, ch: 4, alto: ALTO, filas, alturas, tierra: alturas && conTierra(alturas) }];
  }
  const w = corte ? img.width / 2 : img.width, h = corte ? img.height / 2 : img.height;
  for (let q = 0; q < (corte ? 4 : 1); q++) {
    const X = (q & 1) * w, Y = (q >> 1) * h, filas = [];
    for (let y = 0; y < h; y += ALTO) {
      const n = Math.min(ALTO, h - y), c = mesa(w, n); c.drawImage(img, X, Y + y, w, n, 0, 0, w, n); const d = c.getImageData(0, 0, w, n).data;
      if (modo !== 'color') { const t = w * n, d4 = new Uint32Array(d.buffer), o = new Uint8Array(t); for (let i = 0; i < t; i++) o[i] = d4[i]; filas.push(o); } else filas.push(new Uint8Array(d.buffer));
    }
    if (modo === 'nubes') aclara(filas, w, h); partes.push({ w, h, ch: modo === 'color' ? 4 : 1, alto: ALTO, filas });
  }
  return partes;
}
export async function traerPartes(url, modo, corte) {
  const r = await fetch(url); if (!r.ok) throw new Error('HTTP ' + r.status);
  const img = await abrir(await r.blob()), p = cortar(img, modo, corte); img.close(); return p;
}
