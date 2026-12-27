// Volar: un avión que se maneja con el dedo (o las flechas) sobre las montañas y las fotos reales.
import * as THREE from '../lib/three.module.min.js';
import { ico, esc, aviso, lee, guarda } from './interfaz.js';
import { RAD, DEG, lim, aVec, aLL, num, sol } from './geo.js';
import { avion } from './avion.js';

const R = 6371000, v = x => ({ value: x }), V = () => new THREE.Vector3();
// nombre, dónde arranca (latitud, longitud) y hacia dónde mira
const SITIOS = [['Aconcagua', -32.93, -70.28, 39], ['Río de Janeiro', -23.17, -43.06, 325], ['Everest', 27.62, 86.70, 28], ['Torres del Paine', -51.17, -72.73, 325], ['Gran Cañón', 36.24, -111.74, 245], ['Mont Blanc', 46.10, 6.52, 140], ['Monte Fuji', 35.07, 138.74, 358], ['Fiordos de Noruega', 61.05, 6.15, 62], ['Kilimanjaro', -3.36, 37.14, 36], ['Asunción', -25.12, -57.74, 150], ['Itaipú y Foz', -25.24, -54.62, 172], ['Nueva York', 40.47, -74.05, 5], ['Tokio', 35.45, 139.86, 340]];
const VELOCIDADES = [['900 km/h', 250, 'Como un avión de pasajeros.'], ['3.500 km/h', 972, 'Casi el récord de un avión: lo tiene el SR-71, con 3.529 km/h.'], ['12.000 km/h', 3333, 'Ningún avión llega a tanto: es para cruzar países.']];
const HORAS = [['Mañana', 40, -1, 'despejado'], ['Atardecer', 5, 1, 'sol'], ['Noche', -28, 1, 'luna'], ['Amanecer', 3.5, -1, 'sol']]; // altura del Sol en grados; −1, antes del mediodía
const PUNTOS = ['norte', 'noreste', 'este', 'sudeste', 'sur', 'sudoeste', 'oeste', 'noroeste'];

export function volar(A, G) {
  const { motor, camara: C, planeta: P, mundo: M } = A, teclas = new Set(), t1 = V(), t2 = V(), t3 = V(), t4 = V();
  let e, ve = 1, ho = 0, nave = null, palo, p = V(), f = V(), h = 5000, cab = 0, ala = 0, vel = 972, mx = 0, my = 0, px = 0, py = 0, x0 = null, y0 = 0, tocó = false, solo = true, lejos = 0, tT = 0, tP = 0, lugar = '', hora0 = 0, camR = 0, camI = 0, fov = 0, elige = false, tHora = 0, mide = 0, libre = 0;
  const q = s => e.querySelector(s), arriba = (a, b) => a.set(-Math.sin(b.lat * RAD) * Math.cos(b.lon * RAD), Math.cos(b.lat * RAD), Math.sin(b.lat * RAD) * Math.sin(b.lon * RAD)), este = (a, b) => a.set(-Math.sin(b.lon * RAD), 0, -Math.cos(b.lon * RAD));
  const apuntar = rum => { const l = aLL(p); arriba(t1, l); este(t2, l); f.copy(t1).multiplyScalar(Math.cos(rum * RAD)).addScaledVector(t2, Math.sin(rum * RAD)).normalize(); };
  const rumbo = () => { const l = aLL(p); return (Math.atan2(f.dot(este(t2, l)), f.dot(arriba(t1, l))) * DEG + 360) % 360; };
  const avanza = (a, b, d) => { const c = Math.cos(d), s = Math.sin(d); t3.copy(a).multiplyScalar(c).addScaledVector(b, s); b.multiplyScalar(c).addScaledVector(a, -s); a.copy(t3).normalize(); b.addScaledVector(a, -b.dot(a)).normalize(); };
  // Pone una cámara en el avión, mirando hacia adelante
  const coloca = (c, a, b, alto, inc, rol) => {
    const D = 1 + alto * P.ex, ci = Math.cos(inc), si = Math.sin(inc); t1.crossVectors(b, a); t2.copy(b).multiplyScalar(ci).addScaledVector(a, si); t3.copy(a).multiplyScalar(ci).addScaledVector(b, -si); c.up.copy(t3).multiplyScalar(Math.cos(rol)).addScaledVector(t1, Math.sin(rol));
    c.position.copy(a).multiplyScalar(D); c.lookAt(t4.copy(c.position).add(t2)); const al = Math.max(D - 1 - C.bajo, .00012); c.near = Math.max(al * .2, .00003); c.far = D + 1.6;
    if (Math.abs(C.desv) > .5 || Math.abs(C.desvX) > .5) c.setViewOffset(C.w, C.h, C.desvX, C.desv, C.w, C.h); else c.clearViewOffset(); c.updateProjectionMatrix(); c.updateMatrixWorld();
  };
  const ponHora = i => {                                   // busca, en el verano del lugar, la hora en que el Sol está a esa altura, y lo hace correr hasta ahí
    ho = i; const l = aLL(p), D = 864e5, dia = Date.UTC(new Date().getUTCFullYear(), l.lat >= 0 ? 5 : 11, 21), s = sol(dia), a = l.lat * RAD, b = s.lat * RAD, H = Math.acos(lim((Math.sin(HORAS[i][1] * RAD) - Math.sin(a) * Math.sin(b)) / (Math.cos(a) * Math.cos(b)), -1, 1)) * DEG;
    hora0 = dia + (((s.lon - l.lon + HORAS[i][2] * H) % 360 + 360) % 360) / 360 * D; while (hora0 - motor.tiempo > D / 2) motor.tiempo += D; while (motor.tiempo - hora0 > D / 2) motor.tiempo -= D; tHora = 1;
  };
  const botones = () => {
    const c = q('.chips'), sitios = elige ? SITIOS.map((s, i) => `<button data-s="${i}">${esc(s[0])}</button>`).join('') : '';
    c.innerHTML = elige ? `<button data-k="no">${ico('ant')}Volver</button>${sitios}` : `<button data-k="ir">${ico('globo')}Lugares</button><button data-k="vel">${ico('modos')}${VELOCIDADES[ve][0]}</button><button data-k="hora">${ico(HORAS[ho][3])}${HORAS[ho][0]}</button><button data-k="solo" aria-pressed="${solo}" title="Piloto automático"${solo ? ' class="si"' : ''}>${ico('avion')}Automático</button>`; c.scrollLeft = 0;
  };
  const texto = s => { q('#vT').innerHTML = s; };
  const datos = () => {
    const l = aLL(p), c = M.completo && M.ciudadCercana(l.lat, l.lon), en = M.paisEn(l.lat, l.lon), pais = en?.p.n || c && c.km < 60 && M.porIso[c.c.c]?.n || '', n = c && c.km < 60 ? `${c.km < 9 ? 'Sobre' : `A ${num(Math.round(c.km))} km de`} ${c.c.n}` : pais ? `Sobre ${pais}` : 'Sobre el mar', s = n + (c && c.km < 60 && pais ? ', ' + pais : '');
    if (s !== lugar) { lugar = s; q('h2').textContent = s; } q('#vV').textContent = `${num(Math.round(vel * 3.6 / 50) * 50)} km/h`; q('#vA').textContent = `${num(Math.round(h / 50) * 50)} m`; q('#vR').textContent = `al ${PUNTOS[Math.round(rumbo() / 45) % 8]}`; q('#vL').hidden = false;
  };
  const tecla = ev => {
    const k = { ArrowLeft: 'i', a: 'i', ArrowRight: 'd', d: 'd', ArrowUp: 's', w: 's', ArrowDown: 'b', s: 'b' }[ev.key.length === 1 ? ev.key.toLowerCase() : ev.key]; if (!k || ev.altKey || ev.metaKey || ev.ctrlKey) return;
    ev.preventDefault(); ev.stopPropagation(); if (ev.type === 'keydown') { teclas.add(k); manos(); } else teclas.delete(k);
  };
  const manos = () => { if (solo) { solo = false; botones(); } if (!tocó) { tocó = true; guarda('volar', true); setTimeout(() => { if (e && !elige) texto(VELOCIDADES[ve][2]); }, 4200); } };
  const palanca = (x, y) => { if (!palo) return; palo.classList.toggle('si', x0 !== null); if (x0 !== null) { palo.style.transform = `translate(${x0}px,${y0}px)`; palo.firstChild.style.transform = `translate(${x}px,${y}px)`; } };
  const empezar = async s => {                             // baja con la cámara de siempre y, al llegar, pasa a la del avión
    C.manda = null; nave.ver = false; const yo = ++libre, ran = .0052, inc = 76; elige = false; botones(); texto('Yendo a la zona…'); aVec(s[1], s[2], 1, p); apuntar(s[3]); const a = p.clone(), b = f.clone(); avanza(a, b, ran * Math.sin(inc * RAD)); const l = aLL(a); // la cámara de siempre queda justo donde arranca el avión
    ponHora(ho); await C.volar({ lat: l.lat, lon: l.lon, ran, inc, rum: s[3], libre: false }); if (G.activo !== M0 || yo !== libre) return;
    p.copy(C.cam.position).normalize(); apuntar(s[3]); h = (C.cam.position.length() - 1) / P.ex; cab = ala = camR = mx = my = 0; camI = (inc - 90) * RAD; vel = VELOCIDADES[ve][1]; solo = true; lejos = mide = tP = 0; C.manda = manda; nave.ver = true; nave.entra = 0; botones();
    texto(tocó ? VELOCIDADES[ve][2] : motor.tactil ? 'Arrastrá el dedo como una palanca: a los costados dobla; hacia arriba, sube.' : 'Arrastrá con el mouse o usá las flechas: a los costados dobla; hacia arriba, sube.'); datos();
  };
  const manda = dt => {
    const k = x => 1 - Math.exp(-dt * x), V0 = VELOCIDADES[ve][1], suelto = !C.P.size; if (suelto && x0 !== null) { x0 = null; px = py = 0; palanca(0, 0); }
    let x = px, y = py; if (teclas.size) { x = (teclas.has('d') ? 1 : 0) - (teclas.has('i') ? 1 : 0); y = (teclas.has('s') ? 1 : 0) - (teclas.has('b') ? 1 : 0); }
    if (solo) { lejos += dt; y = 0; x = .20 * Math.sin(lejos * .16) + .06; if (ho & 1) { t1.crossVectors(f, p); const d = motor.solV.dot(t1), g = Math.atan2(d, motor.solV.dot(f)); x = lim(g * 1.1, -.55, .55); } } // con el Sol bajo, el piloto automático vuela hacia él
    mx += (x - mx) * k(5); my += (y - my) * k(5);
    ala += (mx * 62 * RAD - ala) * k(3.2); vel += (V0 - vel) * k(.9);
    // el relieve manda: mira hasta 14 segundos adelante y levanta la trompa con tiempo
    const libreA = V0 > 2000 ? 2600 : V0 > 500 ? 1500 : 1100, cg = Math.cos(cab); if ((mide -= dt) <= 0) { mide = .08; let need = -1; const a = t4.copy(p), b = f.clone(); let d0 = 0; for (const s of [0, 1.5, 3.5, 6, 9, 14]) { const d = Math.min(vel * s, 60000); if (d > d0) { avanza(a, b, (d - d0) / R); d0 = d; } const l = aLL(a), g = Math.max(0, motor.altura(l.lat, l.lon)) + libreA; need = Math.max(need, Math.atan2(g - h, Math.max(d, 900))); if (!s) manda.piso = g; } manda.min = need; }
    let meta = my * 34 * RAD; if (solo) meta = lim((manda.piso + (V0 > 2000 ? 3200 : V0 > 500 ? 2300 : 1100) - h) / 9000, -.12, .3); if (h > 24000) meta = Math.min(meta, (26000 - h) / 9000); meta = Math.max(meta, Math.min(manda.min, .85)); cab += (meta - cab) * k(meta > cab ? 2.6 : 1.7);
    h += vel * Math.sin(cab) * dt; if (h < manda.piso - libreA * .55) h += (manda.piso - libreA * .55 - h) * k(5);
    avanza(p, f, vel * cg * dt / R); { const w = Math.sin(ala) * (V0 > 2000 ? .24 : .36) * dt; t1.crossVectors(f, p); f.multiplyScalar(Math.cos(w)).addScaledVector(t1, Math.sin(w)).normalize(); }
    camR += (ala * .5 - camR) * k(3); camI += (cab * .72 - .17 - camI) * k(2.4); const quiere = V0 > 2000 ? 1.22 : V0 > 500 ? 1.06 : 1; fov += (quiere - fov) * k(1.2); C.cam.fov = (C.w < C.h ? 40 : 36) * fov;
    coloca(C.cam, p, f, h, camI, camR);
    { // lo que usan los nombres, las líneas y el detalle: un punto del suelo, adelante
      const g = Math.max(300, h - (manda.piso - libreA)), d = lim(g * 2.4, 5000, 45000), a = t4.copy(p), b = f.clone(); avanza(a, b, d / R); const l = aLL(a); C.lat = l.lat; C.lon = l.lon; C.rum = C.rumO = rumbo(); C.ran = C.ranO = Math.hypot(g * 1.35, d) / R; C.inc = C.incO = Math.atan2(d, g * 1.35) * DEG;
      if ((tP -= dt) <= 0) { tP = 1.1; const a2 = p.clone(), b2 = f.clone(); avanza(a2, b2, Math.min(vel * 5, 26000) / R); const cc = P.camV ||= new THREE.PerspectiveCamera(); cc.fov = C.cam.fov; cc.aspect = C.cam.aspect; coloca(cc, a2, b2, h, -.17, 0); P.apunta(cc, motor.H || 1000); } // pide antes lo que va a venir
    }
    P.estira = V0 > 2000 ? 2.1 : V0 > 500 ? 1.45 : 1.2; if (nave) { nave.dt = dt; nave.pose(ala - camR, cab - camI, mx, my, vel / 972, ala); } return true;
  };
  const M0 = {
    titulo: 'Volar', sinLado: true, async entrar({ lat, lon, aca } = {}) {
      A.rot.filtro = { paises: false }; A.sinProvincias = true; A.sinNubes = true; A.aplicar(); motor.forzarDia = 0; motor.real = false; motor.ritmo = 0; C.activo = false;
      e = G.hud('<h2 class="una">Volar</h2><p class="txt" id="vL" hidden><b id="vV"></b> · <span id="vA"></span> · <span id="vR"></span></p><p class="txt" id="vT">Preparando el avión…</p><div class="chips"></div>'); tocó = lee('volar', false);
      q('.chips').onclick = ev => { const b = ev.target.closest('button'); if (!b || !C.manda && b.dataset.k !== 'no' && b.dataset.k !== 'ir') return; const k = b.dataset.k; if (b.dataset.s) { empezar(SITIOS[b.dataset.s]); return; } if (k === 'ir' || k === 'no') elige = k === 'ir'; else if (k === 'vel') { ve = (ve + 1) % 3; texto(VELOCIDADES[ve][2]); } else if (k === 'hora') ponHora((ho + 1) % 4); else if (k === 'solo') { solo = !solo; lejos = 0; } botones(); };
      palo = document.createElement('div'); palo.id = 'palanca'; palo.innerHTML = '<i></i>'; document.body.append(palo); addEventListener('keydown', tecla, true); addEventListener('keyup', tecla, true);
      C.arrastre = (x, y, dx, dy) => { if (!C.manda) return true; if (x0 === null) { x0 = x - dx; y0 = y - dy; } const r = 74; let a = x - x0, b = y - y0; const l = Math.hypot(a, b); if (l > r) { x0 += a * (1 - r / l); y0 += b * (1 - r / l); a *= r / l; b *= r / l; } const c = n => Math.sign(n) * Math.abs(n) ** 1.35; px = c(a / r); py = c(-b / r); manos(); palanca(a, b); return true; };
      nave = avion(motor, C); let s = SITIOS[0]; if (aca) { const r = (C.rum + 360) % 360, a = aVec(lat, lon), b = V(); { const l = { lat, lon }; b.copy(arriba(t1, l)).multiplyScalar(-Math.cos(r * RAD)).addScaledVector(este(t2, l), -Math.sin(r * RAD)).normalize(); } avanza(a, b, 24000 / R); const l = aLL(a); s = ['', l.lat, l.lon, r]; }
      else if (lat != null) { let m = 1600; for (const z of SITIOS) { const d = aVec(z[1], z[2]).angleTo(aVec(lat, lon)) * 6371; if (d < m) { m = d; s = z; } } }
      C.activo = true; await empezar(s);
    },
    paso(dt) {
      if (!e) return; if (tHora) { const d = hora0 - motor.tiempo; motor.tiempo += d * (1 - Math.exp(-dt * 1.9)); if (Math.abs(d) < 2000) tHora = 0; } else if (C.manda) motor.tiempo += dt * 1000;
      if (C.manda && (tT -= dt) <= 0) { tT = .2; datos(); }
    },
    tap() { if (elige) { elige = false; botones(); } },
    salir() {
      libre++; const en = !!C.manda; if (C.vuelo) C.vuelo.libre = true; C.manda = null; C.arrastre = null; C.activo = true; removeEventListener('keydown', tecla, true); removeEventListener('keyup', tecla, true); palo?.remove(); palo = null; nave?.fin(); nave = null; P.estira = 1; P.apunta(null); motor.real = true; motor.ritmo = 1; C.medida(C.w, C.h);
      if (en) { C.inc = C.incO = Math.min(C.inc, 74); C.volar({ lat: C.lat, lon: C.lon, ran: Math.max(.02, C.ran * 1.4), rum: 0, inc: 50, dur: 2 }); } e = null;
    }
  };
  return M0;
}
