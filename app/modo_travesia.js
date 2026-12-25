// Grandes viajes de la historia: la nave avanza por su ruta, con fechas y escalas. También la onda del Krakatoa.
import { TRAVESIAS } from './travesias.js';
import { Trazos } from './lineas.js';
import { Reproductor } from './reproductor.js';
import { esc } from './interfaz.js';
import { lim, mez, num, curva, distKm, envLon, km, enArco, RAD, DEG } from './geo.js';

const MES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const linea = (P, op) => { const z = new Trazos(P, { color: [1, .62, .26, 1], ancho: 6, orden: 12, ...op }); z.u.uFunda.value = 1; z.u.uBrilla.value = .85; z.u.uPulso.value.set(1, .97, .85); z.u.uCola.value = .55; return z; };

const hora = p => typeof p[0] === 'number' ? p[0] : Date.parse(p[0].length === 4 ? p[0] + '-07-01' : p[0] + (p[0].length > 10 ? 'Z' : ''));

export function travesia(A, G) {
  const { motor, planeta: P, camara: C } = A; let T, R, z, l, cum, ho, tramos, s = 0, v = 0, lleva = -1e9, i0 = -1, tN = 0, toca, previo = null;
  const en = f => { f = lim(f, 0, 1); let a = 0, b = cum.length - 1; while (b - a > 1) { const m = a + b >> 1; if (cum[m] <= f) a = m; else b = m; } return enArco(l[a * 2 + 1], l[a * 2], l[b * 2 + 1], l[b * 2], lim((f - cum[a]) / (cum[b] - cum[a] || 1), 0, 1)); };
  const fecha = x => {
    if (T.orbita) { const m = Math.round(x); return m ? `${m} min de vuelo` : 'Despegue'; } const d = new Date(x); if (T.aprox) return 'Hacia ' + d.getUTCFullYear(); const f = `${d.getUTCDate()} de ${MES[d.getUTCMonth()]}`;
    return T.horas ? `${f}, ${String(d.getUTCHours()).padStart(2, '0')}:${String(Math.floor(d.getUTCMinutes() / 10) * 10).padStart(2, '0')}` : `${f} de ${d.getUTCFullYear()}`;
  };
  const cambia = (x, R) => {
    const y = x * tramos.at(-1)[1], q = tramos.find(q => y <= q[1]) || tramos.at(-1), k = lim((y - q[0]) / (q[1] - q[0] || 1), 0, 1), [, , i, viaja] = q, e = k * k * (3 - 2 * k) * .35 + k * .65, t1 = hora(T.p[i]), t = viaja ? mez(t1, hora(T.p[i + 1]), e) : t1; s = viaja ? mez(ho[i], ho[i + 1], e) : ho[i];
    R.titulo(!viaja && !i ? T.n : fecha(t)); let m = i; while (m > 0 && !T.p[m][4]) m--; if (m !== i0) { i0 = m; R.texto(esc(T.p[m][4])); } if (T.sol) motor.tiempo = T.sol + t * 6e4; motor.mover = 1; // el Sol, donde estaba ese día y a esa hora
  };
  const luz = si => { if (si && !previo) { previo = { real: motor.real, ritmo: motor.ritmo, tiempo: motor.tiempo }; motor.real = false; motor.ritmo = 0; } else if (!si && previo) { Object.assign(motor, previo); previo = null; } motor.forzarDia = si ? 0 : 1; A.sinLuces = si; A.aplicar(); };
  const pon = k => {
    T = TRAVESIAS[k]; luz(!!T.sol); const Q = [], idx = []; T.p.forEach((p, i) => { idx.push(Q.length); Q.push([p[2], p[1]]); for (const d of T.v?.[i] || []) Q.push([d[1], d[0]]); });
    const c = curva(Q, 45); l = c.l; cum = c.s; ho = idx.map(j => cum[c.c[j]]); tramos = []; let w = 0;
    T.p.forEach((p, i) => { if (p[4]) tramos.push([w, w += 3.4 + p[4].length * .018, i, 0]); if (i + 1 < T.p.length) tramos.push([w, w += T.orbita ? (T.p[i + 1][0] - p[0]) * .34 : .35 + Math.sqrt((ho[i + 1] - ho[i]) * c.km) * .036, i, 1]); });
    i0 = -1; v = 0; z.poner([Float32Array.from(l)], { normal: true }); z.u.uPaso.value = c.km / 1500; z.u.uSube.value = T.sube || 0; const kms = T.orbita ? 'Una vuelta' : `~${num(Math.round(c.km / 500) * 500)} km`;
    R = new Reproductor(A, G, { dur: w, puntas: [T.sub, kms], cambia, chips: Object.entries(TRAVESIAS).map(([q, o]) => ({ n: o.c, f: () => pon(q) })) }); R.marca(Object.keys(TRAVESIAS).indexOf(k)); const a = T.p[0]; C.volar({ lat: lim(a[1], -55, 55), lon: a[2], ran: vista(), inc: 0, rum: 0 }); lleva = performance.now() - 3000; A.marcar(null); A.rot.fijas = [];
  };
  const vista = () => Math.min(C.entero, T.ran * (motor.w < 600 ? 1.3 : 1));
  return {
    titulo: 'Grandes viajes', async entrar({ v: k = 'magallanes' } = {}) { z = linea(P); A.escena.add(z.malla); A.sinProvincias = A.sinNombres = true; A.alfaFr = .35; toca = () => { lleva = performance.now(); }; C.al('inicio', toca); pon(TRAVESIAS[k] ? k : 'magallanes'); },
    paso(dt, tt) {
      if (!R) return; R.paso(dt); const px = motor.pxAct; v += (s - v) * (1 - Math.exp(-dt * 10)); z.alDia(motor.w, motor.h, px, tt * 2); z.u.uProg.value = Math.max(v, .0004); z.u.uAncho.value = (T.orbita ? 5 : 6) * px; z.u.uFunda.value = 1.25 * px; const p = en(v); p.sube = T.sube || 0; A.marcar(p);
      const nave = { id: 'nave', n: T.nave, lat: p.lat, lon: p.lon, sube: p.sube, est: 'sale', pri: 2600 };
      if ((tN -= dt) <= 0) { tN = .2; const vis = new Set(); A.rot.fijas = [nave, ...T.p.map((q, i) => [q, i]).filter(([q, i]) => q[3] && ho[i] <= v + .0005 && distKm(q[1], q[2], p.lat, p.lon) > 260 * T.ran).reverse().filter(([q]) => !vis.has(q[3]) && vis.add(q[3])).map(([q, i]) => ({ id: 'es' + i, n: q[3], lat: q[1], lon: q[2], est: 'cap', pri: 1500 + i }))]; } A.rot.mover(nave);
      const ya = performance.now(), la = lim(p.lat, -62, 62), mano = R.mano > lleva && (ya - R.mano < 2500 || Math.abs(envLon(p.lon - C.lon)) + Math.abs(la - C.lat) > 1);
      if ((mano || R.anda && ya - lleva > 4500) && !C.vuelo && !C.P.size) { const k = 1 - Math.exp(-dt * (mano ? 4 : 1.1)), h = vista(); C.seguir(la, p.lon, k); if (Math.abs(C.ranO / h - 1) > .02) C.ranO += (h - C.ranO) * k * .6; } // la cámara acompaña a la nave
    },
    tap(q) { if (R && q) R.pausa(R.anda); },
    salir() { if (previo) { Object.assign(motor, previo); previo = null; } A.marcar(null); if (z) { A.escena.remove(z.malla); z.geo.dispose(); z.malla.material.dispose(); } C.quita('inicio', toca); }
  };
}

// ---------------------------------------------------------------- Krakatoa, 1883
const KR = { lat: -6.1, lon: 105.42 }, VK = 318 * 3.6; // km por hora de la onda de presión
const CIU = [['Yakarta', -6.2, 106.8], ['Singapur', 1.3, 103.8], ['Calcuta', 22.6, 88.4], ['Rodrigues', -19.7, 63.4], ['Sídney', -33.9, 151.2], ['Tokio', 35.7, 139.7], ['San Petersburgo', 59.9, 30.3], ['Londres', 51.5, -.1], ['Nueva York', 40.7, -74], ['Bogotá', 4.7, -74.1], ['Asunción', -25.3, -57.6], ['Honolulu', 21.3, -157.9]];
const KT = [[0, 'El 27 de agosto de 1883, a las 10:02 de la mañana, el volcán Krakatoa estalla en Indonesia. Unas 36.000 personas mueren, casi todas por los tsunamis que provocó.'], [4, 'El estruendo se oyó en la isla Rodrigues, a 4.800 km. Es el sonido más lejano escuchado del que hay registro.'], [11, 'La onda de presión ya no se oye, pero mueve las agujas de los barómetros de ciudad en ciudad.'], [17.4, 'La onda se junta en el punto opuesto del planeta, en Colombia, y vuelve a salir.'], [35, 'Una vuelta completa. Los barómetros del mundo la registraron hasta siete veces, durante cinco días.'], [60, 'Las cenizas dieron la vuelta al mundo. Los atardeceres fueron rojos durante meses y la Tierra se enfrió unas décimas de grado.']];
export function krakatoa(A, G) {
  const { motor, planeta: P, camara: C } = A; let R, L = [], h = 0, m = -1, tN = 0; const circulo = r => { const o = [], a = KR.lat * RAD, l0 = KR.lon * RAD; for (let i = 0; i <= 180; i++) { const b = i / 180 * 2 * Math.PI, y = Math.asin(lim(Math.sin(a) * Math.cos(r) + Math.cos(a) * Math.sin(r) * Math.cos(b), -1, 1)), x = l0 + Math.atan2(Math.sin(b) * Math.sin(r) * Math.cos(a), Math.cos(r) - Math.sin(a) * Math.sin(y)); o.push(envLon(x * DEG), y * DEG); } return Float32Array.from(o); };
  const radio = t => { const v = t * VK / 6371 % (2 * Math.PI); return v > Math.PI ? 2 * Math.PI - v : v; };
  const cambia = (x, R) => { h = 78 * x; R.titulo(h < .05 ? '27 de agosto de 1883' : h < 1 ? `${Math.round(h * 60)} minutos después` : h < 2 ? '1 hora después' : `${num(Math.floor(h))} horas después`); const g = KT.findLastIndex(q => h >= q[0]); if (g !== m) { m = g; R.texto(esc(KT[g][1])); } motor.mover = 1; };
  return {
    titulo: 'Krakatoa', async entrar() {
      for (let i = 0; i < 6; i++) { const z = new Trazos(P, { color: [1, .93, .80, .9], ancho: 4, orden: 12 }); A.escena.add(z.malla); L.push(z); } A.sinProvincias = A.sinNombres = A.sinLuces = true; A.aplicar(); A.alfaFr = .5; motor.forzarDia = 1; G.estilo({ uGris: .3, uBrillo: .72, uAmb: .03 });
      R = new Reproductor(A, G, { dur: 74, puntas: ['La explosión', '3 días'], cambia, chips: [{ n: 'Ver Indonesia', f: () => C.volar({ lat: KR.lat, lon: KR.lon, ran: 1.4 }) }, { n: 'Ver el lado opuesto', f: () => C.volar({ lat: 6.1, lon: -74.6, ran: Math.min(C.entero, 2.6) }) }, { n: 'Repetir', f: () => { R.ir(0); R.pausa(false); C.volar({ lat: KR.lat + 4, lon: KR.lon - 8, ran: Math.min(C.entero, 2.4) }); } }] }); C.volar({ lat: KR.lat + 4, lon: KR.lon - 8, ran: Math.min(C.entero, 2.4) }); A.marcar(KR);
    },
    paso(dt, t) {
      if (!R) return; R.paso(dt); const px = motor.pxAct; L.forEach((z, i) => { const q = h - i * .32, f = Math.exp(-Math.max(0, h) / 60); z.malla.visible = q > .02; if (q <= .02) return; z.poner([circulo(Math.max(.004, radio(q)))]); z.alDia(motor.w, motor.h, px, t); z.u.uAncho.value = (i ? 3.2 - i * .3 : 5) * px; z.u.uColor.value.w = (i ? .42 - i * .06 : .95) * mez(.45, 1, f); });
      if ((tN -= dt) <= 0) { tN = .2; A.rot.fijas = [{ id: 'kra', n: 'Krakatoa', lat: KR.lat, lon: KR.lon, est: 'sitio', pri: 2500 }, ...CIU.map(([n, a, o]) => { const u = distKm(KR.lat, KR.lon, a, o) / VK; return { id: 'k' + n, n, lat: a, lon: o, est: h >= u ? 'sale' : 'cap', sub: h >= u ? (u < 1 ? Math.round(u * 60) + ' min' : num(Math.round(u * 10) / 10) + ' h') : '', pri: h >= u ? 2100 : 2050 }; })]; }
    },
    tap(l) { if (!l || !R) return; const d = distKm(KR.lat, KR.lon, l.lat, l.lon), u = d / VK, p = A.mundo.paisEn(l.lat, l.lon); R.texto(`<b style="color:var(--tinta)">${p ? esc(p.p.n) : 'Este punto'}</b><br>Está a ${km(d)}. La onda llegó unas ${num(Math.round(u * 10) / 10)} horas después de la explosión.`); m = -2; },
    salir() { A.marcar(null); for (const z of L) { A.escena.remove(z.malla); z.geo.dispose(); z.malla.material.dispose(); } L = []; }
  };
}
