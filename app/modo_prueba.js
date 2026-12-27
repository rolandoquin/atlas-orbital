// Prueba de fluidez: un recorrido corto, siempre igual, que cuenta cuántos cuadros por segundo dibuja este equipo.
import { aviso, guarda } from './interfaz.js';
import { envLon, lim } from './geo.js';

const TRAMOS = [ // nombre y vuelo de cada tramo
  ['El globo', C => ({ lat: -8, lon: envLon(C.lon + 150), ran: C.entero, dur: 4, recto: true })],
  ['La bajada', () => ({ lat: -33.05, lon: -70.05, ran: .014, inc: 62, rum: 345, dur: 5 })],
  ['De cerca', () => ({ lat: -32.35, lon: -70, ran: .014, inc: 66, rum: 25, dur: 5.5, recto: true })]
];
const corta = s => (/^ANGLE \([^,]*, ([^,]+)/.exec(s)?.[1] || s || 'sin datos').replace(/ANGLE Metal Renderer: |\s*\(0x[\da-f]+\)| Direct3D.*| vs_\d.*/gi, '').trim(); // el nombre de la tarjeta gráfica, sin lo que sobra
const copia = async t => {
  try { await navigator.clipboard.writeText(t); return true; } catch {}
  const a = document.createElement('textarea'); a.value = t; a.style.cssText = 'position:fixed;opacity:0'; document.body.append(a); a.select(); let si = false; try { si = document.execCommand('copy'); } catch {} a.remove(); return si;
};

export function prueba(A, G) {
  const { motor, camara: C } = A, quieto = C.quieto; let e, R, i = -1, ult = 0, tT = 0, corre = 0, D = 0;
  const de = (...L) => { let n = 0, s = 0; for (const r of L) { n += r.n; s += r.s; } return s ? Math.min(240, Math.round(1000 * n / s)) : 0; }, tirones = () => R.reduce((s, r) => s + r.t, 0), nitidez = () => { const q = motor.q; return [q.px / q.max, q.fijo / q.maxF].map(x => Math.round(lim(x, 0, 1) * 100)); };
  const empezar = async () => {
    const yo = ++corre; R = TRAMOS.map(() => ({ n: 0, s: 0, t: 0 })); i = -1; D = 0; C.activo = C.quieto = false; motor.animado = true;
    e = G.hud('<h2>Probando la fluidez</h2><p class="txt">Mirá el recorrido sin tocar la pantalla. Dura unos 15 segundos.</p><div class="ctl"><div class="av"><i></i></div></div>');
    await C.volar({ lat: -8, lon: C.lon, ran: C.entero, dur: 1.4, libre: false });
    for (let k = 0; k < TRAMOS.length; k++) { if (yo !== corre) return; i = k; ult = 0; await C.volar({ ...TRAMOS[k][1](C), libre: false }); }
    if (yo !== corre) return; i = -1; motor.animado = false; C.activo = true; C.quieto = quieto; C.volar({ lat: -20, lon: -62, ran: C.entero, dur: 2.6 }); resultado();
  };
  const resultado = () => {
    const f = de(...R), t = tirones(), [m, q] = nitidez(), mal = f < 45 && motor.nivel !== 'fluido' && !motor.sinTarjeta;
    const como = motor.sinTarjeta ? 'Este navegador dibuja sin la tarjeta gráfica, y por eso va lento. En Capas está cómo activarla.' : f >= 50 ? 'Va muy bien: desde 50, el movimiento se ve continuo.' : motor.q.limite ? 'El equipo está limitando los cuadros: suele ser el ahorro de batería.' : f >= 35 ? 'Va bien, aunque por momentos se puede notar.' : 'A este equipo le cuesta. Cerrá otras aplicaciones y sacá el ahorro de batería.';
    e = G.hud(`<h2><span class="grande">${f}</span> cuadros por segundo</h2><p class="txt">${como}</p><div class="res tres">${TRAMOS.map((x, k) => `<span><b>${de(R[k])}</b><small>${x[0]}</small></span>`).join('')}</div><p class="nota" style="margin-top:10px">Nitidez: ${m} % en movimiento y ${q} % al quedarse quieto. ${t ? `Hubo ${t} ${t === 1 ? 'tirón' : 'tirones'}.` : 'Sin tirones.'}</p><div class="chips">${mal ? '<button data-k="fluido" class="si">Poner en Fluido</button>' : ''}<button data-k="copia">Copiar el resultado</button><button data-k="otra">Repetir</button></div>`);
    e.querySelector('.chips').onclick = async ev => {
      const k = ev.target.closest('button')?.dataset.k; if (k === 'otra') empezar(); if (k === 'fluido') { A.ajustes.nivel = 'fluido'; guarda('capas', A.ajustes); motor.fijarNivel('fluido'); empezar(); }
      if (k === 'copia') aviso(await copia(`Atlas orbital: ${f} cuadros por segundo (${TRAMOS.map((x, k) => `${x[0].toLowerCase()} ${de(R[k])}`).join(', ')}), ${t} tirones. Nitidez ${m} % en movimiento y ${q} % quieto, ajuste ${motor.nivel}. Pantalla ${motor.w}×${motor.h} a ${+motor.dpr.toFixed(2)}×. ${corta(motor.placa)}${motor.sinTarjeta ? ' (sin tarjeta gráfica)' : ''}. ${navigator.userAgent}`) ? 'Copiado. Ya lo podés pegar.' : 'No pude copiarlo.');
    };
  };
  return {
    titulo: 'Probando la fluidez', entrar() { return void empezar(); },
    paso(dt) {
      if (i < 0) return; const t = performance.now(), d = ult ? t - ult : 0; ult = t; if (d > 0 && d < 1500) { const r = R[i]; r.n++; r.s += d; if (d > 50) r.t++; } D += dt;
      if ((tT -= dt) <= 0) { tT = .25; e.querySelector('.txt').textContent = `${TRAMOS[i][0]}: ${de(R[i]) || '…'} cuadros por segundo`; e.querySelector('.av i').style.width = lim(D / 14.5 * 100, 0, 100) + '%'; }
    },
    tap() {}, salir() { corre++; i = -1; C.quieto = quieto; C.activo = true; if (C.vuelo) C.vuelo.libre = true; if (C.ran < .3) C.volar({ lat: C.lat, lon: C.lon, ran: 1.4, dur: 1.6 }); }
  };
}
