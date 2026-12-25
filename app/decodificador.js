// Trabajador en segundo plano: baja una imagen, la decodifica y la entrega en franjas.
// Así el hilo principal nunca se detiene mientras llega el detalle del mapa.
import { traerPartes } from './trozos.js';
self.onmessage = async e => {
  const { id, url, modo, corte } = e.data;
  try { const partes = await traerPartes(url, modo, corte); self.postMessage({ id, partes }, partes.flatMap(p => [...p.filas.map(f => f.buffer), ...(p.alturas ? [p.alturas.buffer] : [])])); }
  catch (err) { self.postMessage({ id, error: String(err && err.message || err) }); }
};
