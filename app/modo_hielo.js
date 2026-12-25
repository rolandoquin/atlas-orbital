// La última era de hielo y el viaje de la humanidad, de 80.000 años atrás a hoy.
import * as THREE from '../lib/three.module.min.js';
import { RUIDO } from './luz.js';
import { Reproductor } from './reproductor.js';
import { Trazos } from './lineas.js';
import { abrir } from './trozos.js';
import { esc } from './interfaz.js';
import { lim, num, curva, distKm } from './geo.js';

// Nivel del mar en metros, por miles de años atrás (valores aproximados de varias reconstrucciones)
const MAR = [[0, 0], [2, 0], [4, -1], [6, -4], [7, -8], [8, -15], [9, -26], [10, -38], [11.5, -55], [12.8, -66], [14, -76], [14.7, -96], [17, -114], [19, -127], [21, -130], [24, -128], [27, -118], [30, -96], [35, -78], [40, -68], [50, -60], [60, -72], [65, -84], [70, -80], [80, -40]];
const interp = (T, x) => { for (let i = 1; i < T.length; i++) if (x <= T[i][0]) { const [a, p] = T[i - 1], [b, q] = T[i]; return p + (q - p) * (x - a) / (b - a); } return T.at(-1)[1]; };
const TR = [[0, 80], [.20, 55], [.42, 30], [.80, 8], [1, 0]], deX = x => interp(TR, x), aX = t => { for (let i = 1; i < TR.length; i++) if (t >= TR[i][1]) { const [a, p] = TR[i - 1], [b, q] = TR[i]; return a + (b - a) * (p - t) / (p - q); } return 1; };
// Rutas: [lon, lat, miles de años atrás]
const RUTAS = [
  [[36, 6, 80], [40, 10, 71], [43, 12.6, 67], [48, 16, 65], [55, 19, 63], [61, 25, 61], [72, 21, 59], [77, 10, 57.5], [80, 14, 56.5], [88, 22.5, 55.5], [95, 19, 54.5], [99, 10, 53.5], [103, 2, 52.8], [111, -6, 52], [118, -8.5, 51.4], [125, -9.4, 51], [130.5, -13, 50], [134, -21, 48], [141, -30, 45], [146, -39, 41]],
  [[48, 16, 65], [45, 27, 55], [38, 35, 50], [30, 40, 47.5], [24, 43.5, 46.5], [16, 46.5, 45.2], [8, 47.5, 44.2], [0, 45, 43.2], [-5.5, 41, 42]],
  [[95, 19, 54.5], [103, 23, 50.5], [112, 29, 47], [117, 36, 43.5], [125, 40, 40.5], [130, 35, 38.5], [138, 36, 37.5]],
  [[45, 27, 55], [55, 38, 50], [70, 43, 47], [85, 50, 45], [104, 52, 42.5], [120, 58, 37], [135, 70, 32], [158, 67.5, 28], [178, 66, 25], [-166, 65, 21]],
  [[-166, 65, 21], [-157, 58, 17], [-146, 59.8, 16.6], [-135, 56.5, 16.2], [-126, 48, 15.9], [-121, 37, 15.6], [-111, 25, 15.3], [-98, 17, 15.1], [-84.5, 10, 14.95], [-79.5, 3, 14.85], [-80, -8, 14.75], [-73.5, -20, 14.65], [-73, -41.5, 14.5], [-70.5, -50, 12.6], [-69, -54, 10.6]],
  [[-121, 45, 15.6], [-110, 43, 14.2], [-98, 38, 13.4], [-84, 36, 13]],
  [[-79.5, 3, 14.85], [-68, 0, 13.9], [-58, -6, 13.1], [-48, -13, 12.4], [-46, -20, 11.8], [-56, -27, 11]],
  [[121, 23.6, 4.9], [122, 15, 4.2], [126, 7, 3.8], [137, -2, 3.5], [150, -5, 3.35], [160, -10, 3.2], [168, -17, 3.1], [178, -18, 3], [-172, -14, 2.85], [-171.5, -14.2, 1.15], [-151, -16.5, 1.02], [-140, -9.5, .98], [-155.5, 20, .94]],
  [[-151, -16.5, 1.02], [-134, -23, .95], [-109.4, -27.1, .82]], [[-151, -16.5, 1.02], [-160, -21.2, .92], [175.5, -38.5, .74]], [[113, -2, 1.6], [90, -6, 1.45], [47.5, -18, 1.3]]];
const MOM = [[80, 'Los Homo sapiens vivimos casi todos en África. Parte del agua del mundo ya está atrapada en el hielo.'], [66, 'Algunos grupos salen por Arabia y siguen la costa de Asia. Las fechas se discuten.'], [51, 'Cruzan el mar y llegan a Australia hace unos 50.000 años, o más.'], [46, 'Entran en Europa, donde desde hacía mucho vivían los neandertales.'], [40, 'Desaparecen los últimos neandertales.'], [32, 'Ya hay gente en el Ártico de Siberia. Vuelve el frío intenso.'], [26, 'El mar baja tanto que Asia y América quedan unidas por tierra firme: Beringia.'], [21.5, 'Máximo glacial. El hielo tapa Canadá y el norte de Europa, con más de 3 km de espesor en algunas partes.'], [18.8, 'Empieza el deshielo. El mar va a tardar más de 10.000 años en subir.'], [16.5, 'El hielo se retira y la gente se expande por América. Pudo haber llegado antes: todavía se discute.'], [14.6, 'Hay personas acampando en Monte Verde, en el sur de Chile.'], [13.4, 'La gente ya recorre América de punta a punta.'], [11.6, 'Termina la era de hielo. En Medio Oriente empieza la agricultura.'], [9.8, 'Se va inundando Doggerland, la llanura que unía Gran Bretaña con Europa.'], [8.2, 'El mar sube y convierte a Gran Bretaña en una isla.'], [5, 'El mar ya está casi como hoy. Navegantes salen de Taiwán hacia el Pacífico.'], [3.1, 'En canoas llegan a Fiyi, Tonga y Samoa.'], [1.05, 'Los polinesios pueblan Hawái y Rapa Nui, y hace unos 750 años, Nueva Zelanda.'], [.35, 'De los grandes hielos quedan Groenlandia y la Antártida. Tienen agua para subir el mar más de 60 metros.']];
const SITIOS = [['Beringia', 66, -170, 34, 11], ['Sonda', -1, 109, 72, 10], ['Sahul', -9.5, 138, 72, 9], ['Doggerland', 55, 3, 34, 8.2], ['Hielo Laurentino', 57, -90, 30, 8.6], ['Hielo escandinavo', 63.5, 19, 30, 10.6], ['Monte Verde', -41.5, -73, 14.6, 9, 1], ['Hielo patagónico', -47.5, -73.2, 30, 15], ['Australia', -25, 134, 47, 0], ['Europa', 49, 12, 45, 0], ['Siberia', 62, 105, 42, 0], ['América del Norte', 40, -100, 13.4, 0], ['Sudamérica', -10, -56, 13, 0], ['África', 4, 21, 99, 0], ['Hawái', 20, -155.5, .94, 0, 1], ['Nueva Zelanda', -41, 173, .74, 0, 1], ['Rapa Nui', -27.1, -109.4, .82, 0, 1], ['Madagascar', -19, 46.6, 1.3, 0, 1], ['Japón', 36, 138, 37.5, 0, 1]];

export function hielo(A, G) {
  const { motor, planeta: P, camara: C } = A, U = P.u; let R, tex, L = [], t = 80, tN = 0, lista = false;
  const cambia = (x, R) => {
    t = deX(x); const mar = interp(MAR, t); U.uHieloT.value = (lim(t / 2.5, 0, 32) + .5) / 33; G.obj.uMar = mar; if (Math.abs(U.uMar.value - mar) < 40) U.uMar.value = mar; motor.mover = 1; for (const l of L) { const p = l.p; let f = 0; for (let i = 1; i < p.length; i++) if (t < p[i - 1][2]) f = p[i - 1][3] + (p[i][3] - p[i - 1][3]) * lim((p[i - 1][2] - t) / (p[i - 1][2] - p[i][2]), 0, 1); l.f = f; }
    const a = t * 1000; R.titulo(a < 60 ? 'Hoy' : `Hace ${num(a > 1e4 ? Math.round(a / 500) * 500 : a > 2e3 ? Math.round(a / 100) * 100 : Math.round(a / 50) * 50)} años`); const m = MOM.findLast(q => t <= q[0] + .02) || MOM[0], n = Math.round(-mar); R.texto(`<b style="color:var(--tinta)">${n < 2 ? 'Mar como hoy.' : `Mar ${n} m más bajo.`}</b> ${esc(m[1])}`);
  };
  const salta = (k, c) => () => { const x0 = R.x, x1 = aX(k); let q = 0; R.pausa(true); sig = dt => { q = Math.min(1, q + dt / 2.2); const s = q * q * (3 - 2 * q); R.ir(x0 + (x1 - x0) * s); if (q >= 1) sig = null; }; if (c) C.volar({ lat: c[0], lon: c[1], ran: Math.min(C.entero, c[2] * (motor.w < 600 ? 1.3 : 1)), dur: 2.2 }); }; let sig = null;
  return {
    titulo: 'La última era de hielo', async entrar() {
      G.hud('<h2>La última era de hielo</h2><p class="txt">Congelando el planeta…</p>'); const im = await fetch('t/hielo.jpg').then(r => { if (!r.ok) throw new Error(r.status); return r.blob(); }).then(abrir), W = 720, H = 240, N = 33, d = new Uint8Array(W * H * N), l = document.createElement('canvas'); l.width = W; l.height = H; const x = l.getContext('2d', { willReadFrequently: true });
      for (let i = 0; i < N; i++) { x.drawImage(im, i % 4 * W, Math.floor(i / 4) * H, W, H, 0, 0, W, H); const q = x.getImageData(0, 0, W, H).data, o = i * W * H; for (let k = 0; k < W * H; k++) d[o + k] = q[k * 4]; if (i % 8 === 7) await new Promise(r => setTimeout(r)); } im.close?.(); if (G.activo !== this) return;
      tex = new THREE.Data3DTexture(d, W, H, N); tex.format = THREE.RedFormat; tex.type = THREE.UnsignedByteType; tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.wrapS = THREE.RepeatWrapping; tex.unpackAlignment = 1; tex.needsUpdate = true; U.uHielos.value = tex; lista = true;
      for (const p of RUTAS) { const { l: o, c } = curva(p); let s = 0, k = 1; const D = [0]; for (let i = 2; i < o.length; i += 2) D.push(s += distKm(o[i - 1], o[i - 2], o[i + 1], o[i])); p.forEach((q, i) => { q[3] = D[c[i]] / s; });
        const z = new Trazos(P, { color: [1, .74, .30, 1], ancho: 6, orden: 12 }); z.u.uFunda.value = 1; z.u.uBrilla.value = .9; z.u.uPulso.value.set(1, 1, .92); z.u.uPaso.value = s / 900; z.u.uCola.value = .5; z.u.uProg.value = 0; z.poner([Float32Array.from(o)], { normal: true }); A.escena.add(z.malla); L.push({ z, p, f: 0, v: 0 }); }
      A.sinNubes = A.sinNombres = A.sinProvincias = A.sinFronteras = A.sinLuces = true; A.aplicar(); motor.forzarDia = 1; motor.aire = .85; G.rapidez = 5; G.estilo({ uSeco: 1 }); U.uEstepa.value = 1;
      R = new Reproductor(A, G, { dur: 85, puntas: ['80.000 años', 'Hoy'], cambia, chips: [{ n: 'Salida de África', f: salta(60, [18, 48, 1.7]) }, { n: 'Australia', f: salta(50, [-4, 122, 1.6]) }, { n: 'Máximo glacial', f: salta(21, [50, -40, 3]) }, { n: 'Beringia', f: salta(19, [62, -168, 1.2]) }, { n: 'América', f: salta(12.5, [5, -84, 2.6]) }, { n: 'Doggerland', f: salta(10, [54, 6, .7]) }, { n: 'Polinesia', f: salta(.7, [-10, -165, 2.4]) }] }); C.volar({ lat: 22, lon: 48, ran: C.entero });
    },
    paso(dt, T) {
      if (lista) U.uHieloF.value = Math.min(1, U.uHieloF.value + dt * 1.4); if (!R) return; if (sig) sig(dt); else R.paso(dt); const px = motor.pxAct; for (const l of L) { l.v += (l.f - l.v) * (1 - Math.exp(-dt * 9)); l.z.alDia(motor.w, motor.h, px, T * 2.2); l.z.u.uProg.value = l.v; l.z.u.uAncho.value = 6.2 * px; l.z.u.uFunda.value = 1.3 * px; l.z.malla.visible = l.v > .001; }
      if ((tN -= dt) <= 0) { tN = .15; A.rot.fijas = SITIOS.filter(s => t <= s[3] && t >= s[4]).map(s => ({ id: 'hi' + s[0], n: s[0], lat: s[1], lon: s[2], est: s[5] ? 'sitio' : /^Hielo/.test(s[0]) ? 'agua' : 'pais', pri: /^(África|Europa|Siberia|América|Sudamérica|Australia)/.test(s[0]) ? 1000 : 1300, esc: s[5] ? 1 : .92 })); }
    },
    tap(l) { if (!R || !l) return; const h = A.altura(l.lat, l.lon), m = interp(MAR, t), p = A.mundo.paisEn(l.lat, l.lon); R.pausa(true); A.marcar(l); R.texto(h > 0 || p ? `<b style="color:var(--tinta)">${p ? esc(p.p.n) : 'Tierra firme'}</b><br>También era tierra firme entonces, si no la cubría el hielo.` : h > m ? `<b style="color:var(--tinta)">Hoy está bajo ${num(Math.max(1, Math.round(-h)))} m de agua</b><br>En ese momento se podía caminar por acá.` : `<b style="color:var(--tinta)">Mar</b><br>Acá siguió habiendo agua: hoy hay unos ${num(Math.round(-h / 10) * 10)} m de profundidad.`); },
    salir() {
      A.marcar(null); G.rapidez = 3.4; for (const l of L) { A.escena.remove(l.z.malla); l.z.geo.dispose(); l.z.malla.material.dispose(); } L = []; const T = tex; tex = null; lista = false;
      const q = dt => { if (G.activo?.id === 'hielo' && U.uHielos.value !== T) { motor.capas.splice(motor.capas.indexOf(q), 1); T && T.dispose(); return; } U.uHieloF.value = Math.max(0, U.uHieloF.value - dt * 1.6); motor.mover = 1; if (U.uHieloF.value > 0) return; motor.capas.splice(motor.capas.indexOf(q), 1); U.uHielos.value = RUIDO.value; U.uEstepa.value = 0; T && T.dispose(); }; motor.capas.push(q);
    }
  };
}
