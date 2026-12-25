// Abre una imagen y la corta en franjas de bytes listas para copiar a la tarjeta gráfica.
// Lo usa el trabajador en segundo plano y, si el navegador no lo permite, la propia página.
let sinOpciones = false;
export async function abrir(blob) {
  if (!sinOpciones) { try { return await createImageBitmap(blob, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); } catch { sinOpciones = true; } }
  return createImageBitmap(blob);
}
const ALTO = 128;                                        // filas por franja: cada copia es chica y no se nota
let lienzo = null, x = null;
function mesa(w, h) {                                    // un solo lienzo de trabajo que se reutiliza
  if (!lienzo) { lienzo = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(w, h) : document.createElement('canvas'); lienzo.width = w; lienzo.height = h; x = lienzo.getContext('2d', { willReadFrequently: true }); x.globalCompositeOperation = 'copy'; }
  if (lienzo.width !== w || lienzo.height !== h) { lienzo.width = w; lienzo.height = h; x.globalCompositeOperation = 'copy'; }
  return x;
}
// modo: 'color' (4 bytes por punto), 'gris' (1 byte) o 'relieve' (pendiente x, pendiente y, altura)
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
    return [{ w, h, ch: 4, alto: ALTO, filas, alturas }];
  }
  const w = corte ? img.width / 2 : img.width, h = corte ? img.height / 2 : img.height;
  for (let q = 0; q < (corte ? 4 : 1); q++) {
    const X = (q & 1) * w, Y = (q >> 1) * h, filas = [];
    for (let y = 0; y < h; y += ALTO) {
      const n = Math.min(ALTO, h - y), c = mesa(w, n); c.drawImage(img, X, Y + y, w, n, 0, 0, w, n); const d = c.getImageData(0, 0, w, n).data;
      if (modo === 'gris') { const t = w * n, d4 = new Uint32Array(d.buffer), o = new Uint8Array(t); for (let i = 0; i < t; i++) o[i] = d4[i]; filas.push(o); } else filas.push(new Uint8Array(d.buffer));
    }
    partes.push({ w, h, ch: modo === 'gris' ? 1 : 4, alto: ALTO, filas });
  }
  return partes;
}
export async function traerPartes(url, modo, corte) {
  const r = await fetch(url); if (!r.ok) throw new Error('HTTP ' + r.status);
  const img = await abrir(await r.blob()), p = cortar(img, modo, corte); img.close(); return p;
}
