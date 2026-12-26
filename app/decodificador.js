// Trabajador en segundo plano: baja una imagen, la decodifica y la entrega en franjas.
// Así el hilo principal nunca se detiene mientras llega el detalle del mapa.
import { traerPartes } from './trozos.js';
import { foto, suelo } from './satelite.js';

const enCurso = new Map();                              // lo que todavía se puede cancelar
self.onmessage = async e => {
  const { id, url, modo, corte, pide, cancela } = e.data; if (cancela) { enCurso.get(cancela)?.abort(); return; }
  try {
    let partes; if (modo === 'foto') { const c = new AbortController(); enCurso.set(id, c); partes = await foto(pide, c.signal); } else partes = modo === 'suelo' ? await suelo(pide) : await traerPartes(url, modo, corte);
    self.postMessage({ id, partes }, partes.flatMap(p => [...p.filas.map(f => f.buffer), ...(p.alturas ? [p.alturas.buffer] : []), ...(p.tierra ? [p.tierra.buffer] : []), ...(p.alt ? [p.alt.buffer] : [])]));
  } catch (err) { self.postMessage({ id, error: String(err && err.message || err) }); }
  enCurso.delete(id);
};
