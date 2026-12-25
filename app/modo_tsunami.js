// Tsunamis históricos calculados en vivo, y uno propio donde quieras.
import * as THREE from '../lib/three.module.min.js';
import { Mar } from './olas.js';
import { esc, ico } from './interfaz.js';
import { lim, mez, suave, aVec } from './geo.js';

const EV = {
  indico: { n: 'Índico, 2004', f: '26 de diciembre de 2004', lat: 3.3, lon: 95.9, ran: 1.5, ver: [0, 84], h: 13, ref: 3.2,
    fallas: [{ lat: 4.2, lon: 94.6, rumbo: 325, largo: 420, ancho: 190, sube: 5, baja: 2.4, lado: -1 }, { lat: 7.8, lon: 92.7, rumbo: 345, largo: 430, ancho: 170, sube: 3.4, baja: 1.6, lado: -1 }, { lat: 11.6, lon: 92.2, rumbo: 5, largo: 430, ancho: 160, sube: 2, baja: 1, lado: -1 }],
    puertos: [['Sri Lanka', 6, 80.1], ['Maldivas', 4.2, 73.6], ['Mauricio', -20.1, 57.7], ['Somalia', 10.4, 51.4], ['Kenia', -4.1, 39.8], ['Sudáfrica', -34, 25.8]],
    x: [[0, 'Un terremoto de magnitud 9,1 frente a Sumatra levanta varios metros el fondo del mar, a lo largo de unos 1.300 km.'], [.9, 'En mar abierto la ola mide menos de un metro, pero viaja a la velocidad de un avión. Al llegar a la costa frena y crece.'], [2.3, 'Ya golpeó Indonesia, Tailandia, la India y Sri Lanka. Murieron unas 230.000 personas en 14 países.'], [6.6, 'Llega a Somalia, a unos 5.000 km del epicentro. Todavía es peligrosa.'], [10.5, 'Las ondas salen del Índico. Se midieron en mareógrafos de casi todo el mundo.']] },
  chile: { n: 'Valdivia, 1960', f: '22 de mayo de 1960', lat: -39.5, lon: -74.5, ran: 2.5, ver: [-8, -128], h: 24, ref: 3.4, fallas: [{ lat: -41.8, lon: -74.9, rumbo: 8, largo: 920, ancho: 220, sube: 5.5, baja: 2.2, lado: -1 }],
    puertos: [['Rapa Nui', -27.1, -109.5], ['Hawái', 19.8, -154.9], ['Japón', 39.6, 142.2], ['Nueva Zelanda', -41.6, 175.2], ['California', 33.7, -118.5]],
    x: [[0, 'Valdivia, en Chile. Magnitud 9,5: el terremoto más fuerte que se haya medido.'], [2.2, 'La ola cruza el océano más grande del mundo a unos 700 km por hora.'], [13.8, 'Unas 15 horas después del terremoto llega a Hilo, en Hawái, donde mueren 61 personas.'], [21, 'Casi un día después alcanza Japón, a unos 17.000 km de Chile. Tras este desastre, los países del Pacífico armaron un sistema de alerta en común.']] },
  japon: { n: 'Japón, 2011', f: '11 de marzo de 2011', lat: 38.3, lon: 142.4, ran: 2.4, ver: [18, 178], h: 23, ref: 3.4, fallas: [{ lat: 38.2, lon: 143.3, rumbo: 200, largo: 380, ancho: 190, sube: 7, baja: 1.8, lado: 1 }],
    puertos: [['Midway', 28.2, -177.4], ['Hawái', 21.2, -157.9], ['California', 41.7, -124.4], ['Galápagos', -.7, -90.6], ['Chile', -33, -71.9]],
    x: [[0, 'Un terremoto de magnitud 9,1 frente a la costa de Tōhoku empuja el mar en segundos.'], [.6, 'La costa más cercana tuvo menos de una hora. En algunos lugares el agua trepó hasta 40 metros. Unas 18.500 personas murieron o siguen desaparecidas.'], [6.6, 'Llega a Hawái. Ahí hubo tiempo de evacuar gracias a las alertas.'], [9.2, 'Toca la costa de California.'], [19, 'Después de casi un día de viaje llega a Chile.']] }
};
const hora = s => { const m = Math.round(s / 60), h = Math.floor(m / 60); return h ? `${h} h ${String(m % 60).padStart(2, '0')} min` : `${m} min`; };

export function tsunami(A, G) {
  const { motor, planeta: P, camara: C } = A, W = 1024; let ob, mar, tex, E, id = 'indico', e, t = 0, vista = 0, anda = true, vel = 1, pide = false, lleg = [], sec = 0, propio = null, mapa = false, tx = '', apaga = false;
  const manda = d => { if (ob) { ob.postMessage(d, d.alturas ? [d.alturas.buffer] : []); return; } setTimeout(() => { // sin trabajador: el mismo cálculo, en la página
    if (d.ini) { mar = new Mar(W, d.alturas); mar.ref = d.ref; mar.um = d.umbral; if (d.fallas) mar.sacude(d.fallas); if (d.bulto) mar.bulto(...d.bulto); mar.P = d.puertos.map(p => ({ c: mar.celda(p.lat, p.lon), t: null })); recibe({ data: { t: 0, c: mar.cuadro(mar.ref), ll: [] } }); return; } const ll = []; while (mar.t < d.t) { mar.paso(2); mar.P.forEach((p, i) => { if (p.t === null && p.c >= 0 && Math.abs(mar.e[p.c]) > mar.um) { p.t = mar.t; ll.push([i, mar.t]); } }); } recibe({ data: { t: mar.t, c: mar.cuadro(mar.ref), ll } }); }, 0); };
  let turno = 0; const recibe = ({ data: d }) => { if (G.activo !== yo || !tex) return; if (saltea > 0) { saltea--; return; } pide = false; t = d.t; tex.image.data = d.c; tex.needsUpdate = true; for (const [i, s] of d.ll) if (E.puertos[i]) lleg[i] = s; nombres(); reloj(); motor.mover = 1; }; let saltea = 0;
  const nombres = () => { A.rot.fijas = [...(propio ? [] : [{ id: 'epi', n: 'Epicentro', lat: E.lat, lon: E.lon, est: 'sitio' }]), ...E.puertos.map((p, i) => ({ id: 'pt' + p[0], n: p[0], lat: p[1], lon: p[2], est: lleg[i] ? 'sale' : 'cap', sub: lleg[i] ? hora(lleg[i]) : '' }))]; };
  const reloj = () => {
    if (!e) return; const h = t / 3600; e.querySelector('h2').textContent = t < 60 ? (propio ? 'Tu tsunami' : E.f) : hora(t) + ' después'; e.querySelector('.av i').style.width = lim(h / E.h, 0, 1) * 100 + '%';
    const s = propio ? (h < .5 ? 'La ola se abre en círculos. Donde el mar es más hondo, corre más rápido.' : 'Fijate cómo dobla al pasar por dorsales e islas y cómo rebota en las costas.') : E.x.findLast(q => h >= q[0])[1]; if (s !== tx && !apaga) { tx = s; e.querySelector('.txt').textContent = s; A.hoja.encuadrar(); } if (h >= E.h && anda) { anda = false; boton(); }
  };
  const boton = () => { const b = e.querySelector('.pp'); b.innerHTML = ico(anda ? 'pausa' : t / 3600 >= E.h ? 'dado' : 'play'); if (t / 3600 >= E.h) b.innerHTML = ico('reloj'); b.setAttribute('aria-label', anda ? 'Pausar' : t / 3600 >= E.h ? 'Repetir' : 'Seguir'); };
  const arranca = (k, punto) => {
    id = k; propio = punto || null; E = punto ? { n: 'Tuyo', lat: punto.lat, lon: punto.lon, h: 20, ref: 3.2, puertos: [], f: '' } : EV[k]; t = 0; tx = ''; lleg = []; anda = true; apaga = false; if (pide) saltea++; pide = true; ob || (mar = null); manda({ ini: true, W, alturas: motor.alturas.slice(), ref: E.ref, umbral: k === 'indico' ? .06 : .035, fallas: propio ? null : E.fallas, bulto: propio ? [punto.lat, punto.lon, 170, 6] : null, puertos: E.puertos.map(p => ({ lat: p[1], lon: p[2] })) });
    A.marcar({ lat: E.lat, lon: E.lon }); e.querySelectorAll('[data-e]').forEach(b => b.classList.toggle('si', b.dataset.e === (propio ? 'mio' : k))); boton(); if (!propio) C.volar({ lat: E.ver[0], lon: E.ver[1], ran: Math.min(C.entero, E.ran * (motor.w < 600 ? 1.45 : 1)) }); nombres(); reloj();
  };
  const yo = {
    titulo: 'Tsunami', async entrar({ e: cual = 'indico' } = {}) {
      G.hud('<h2>Tsunami</h2><p class="txt">Midiendo el fondo del mar…</p>'); for (let i = 0; i < 100 && !motor.alturas; i++) await new Promise(r => setTimeout(r, 100)); if (G.activo !== this) return; if (!motor.alturas) throw new Error('sin relieve');
      try { ob = new Worker(new URL('./olas.js', import.meta.url), { type: 'module' }); ob.onmessage = recibe; ob.onerror = () => { ob = null; if (G.activo === yo && E) { pide = false; arranca(id, propio); } }; } catch { ob = null; }
      tex = new THREE.DataTexture(new Uint8Array(W * W).fill(0).map((_, i) => i & 1 ? 0 : 128), W, W / 2, THREE.RGFormat, THREE.UnsignedByteType); tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.wrapS = THREE.RepeatWrapping; tex.unpackAlignment = 1; tex.generateMipmaps = false; tex.needsUpdate = true; P.u.uOla.value = tex;
      A.sinNubes = A.sinNombres = A.sinProvincias = true; A.sinLuces = true; A.aplicar(); A.alfaFr = .45; motor.forzarDia = 1; motor.aire = .7; G.estilo({ uGris: .30, uBrillo: .74, uAmb: .03 });
      e = G.hud(`<h2 class="grande"></h2><p class="txt"></p><div class="ctl"><button class="pp"></button><div class="av"><i></i></div><button class="vel" aria-label="Velocidad">1×</button></div><div class="chips">${Object.entries(EV).map(([k, v]) => `<button data-e="${k}">${esc(v.n)}</button>`).join('')}<button data-e="mio">Creá el tuyo</button><button data-m>Altura máxima</button></div>`);
      e.querySelector('.pp').onclick = () => { if (t / 3600 >= E.h) { arranca(id, propio); return; } anda = !anda; boton(); }; e.querySelector('.vel').onclick = v => { vel = vel === 1 ? 2 : vel === 2 ? .5 : 1; v.target.textContent = (vel === .5 ? '½' : vel) + '×'; };
      e.querySelector('.chips').onclick = v => { const b = v.target.closest('button'); if (!b) return; if ('m' in b.dataset) { mapa = !mapa; b.classList.toggle('si', mapa); return; } if (b.dataset.e === 'mio') { apaga = true; anda = false; boton(); e.querySelectorAll('[data-e]').forEach(x => x.classList.toggle('si', x === b)); e.querySelector('h2').textContent = 'Creá tu tsunami'; e.querySelector('.txt').textContent = 'Tocá cualquier parte del mar y mirá hasta dónde llega la ola.'; A.hoja.encuadrar(); if (C.ran < 1.4) C.volar({ lat: C.lat, lon: C.lon, ran: Math.min(C.entero, 3) }); return; } arranca(b.dataset.e); }; arranca(cual);
    },
    paso(dt) {
      if (!tex || !e) return; const u = P.u; u.uOlaF.value = Math.min(1, u.uOlaF.value + dt * 1.6); u.uOlaM.value += ((mapa ? 1 : 0) - u.uOlaM.value) * (1 - Math.exp(-dt * 4)); if (Math.abs(u.uOlaM.value - (mapa ? 1 : 0)) > .01) motor.mover = 1;
      if (anda && !pide) { const h = t / 3600, r = mez(3.5, h < 3 ? 14 : 22, suave(0, 3, h)) * 60 * vel; sec = lim(sec * .8 + dt * .2, .016, .12); pide = true; manda({ t: t + Math.max(40, r * Math.max(sec, .05)) }); }
    },
    tap(l) { if (!l || !e) return; if (!apaga && !propio) return; if (A.mundo.paisEn(l.lat, l.lon) || Math.abs(l.lat) > 64) { e.querySelector('.txt').textContent = Math.abs(l.lat) > 64 ? 'Tan cerca del polo no llega el cálculo. Probá más hacia el ecuador.' : 'Eso es tierra firme. Tocá el mar.'; tx = ''; return; } arranca('mio', l); },
    salir() { ob && ob.terminate(); ob = null; mar = null; A.marcar(null); const u = P.u, T = tex; tex = null; const q = dt => { if (G.activo?.id === 'tsunami') { motor.capas.splice(motor.capas.indexOf(q), 1); T && T.dispose(); return; } u.uOlaF.value = Math.max(0, u.uOlaF.value - dt * 2); u.uOlaM.value = Math.min(u.uOlaM.value, u.uOlaF.value); motor.mover = 1; if (u.uOlaF.value > 0) return; motor.capas.splice(motor.capas.indexOf(q), 1); u.uOla.value = P.negro; T && T.dispose(); }; motor.capas.push(q); }
  };
  return yo;
}
