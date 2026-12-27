// Arranque: une el motor con los datos, la interfaz y los modos.
import * as THREE from '../lib/three.module.min.js';
import { Motor } from './motor.js';
import { Mundo } from './mundo.js';
import { Etiquetas } from './etiquetas.js';
import { Trazos } from './lineas.js';
import { Pieza } from './pieza.js';
import { Ficha } from './ficha.js';
import { Hoja, $, aviso, lee, guarda, ancha } from './interfaz.js';
import { paneles, SIN_TARJETA } from './paneles.js';
import { Modos, CERCANOS } from './modos.js';
import { aVec, coord, km, lim, suave, KM, RAD } from './geo.js';
import { CERCA, marcaTierra } from './mosaicos.js';
import { pedir } from './tareas.js';

const falla = m => { const c = $('#carga'); c.classList.remove('fuera'); $('#cargaTxt').textContent = m; $('.avance').hidden = true; };
let motor;
const guardados = lee('capas', {}); try { motor = new Motor($('#globo'), { nivel: guardados.nivel || 'auto', medido: lee('ritmo', null) }); motor.alMedirRitmo = r => guarda('ritmo', r); } catch (e) { falla('Este dispositivo no puede mostrar gráficos 3D. Probá en otro navegador o activá la aceleración gráfica.'); throw e; }

const app = window.atlas = { motor, camara: motor.camara, planeta: motor.planeta, cielo: motor.cielo, escena: motor.escena, movil: motor.movil, THREE };
app.mundo = new Mundo(); app.hoja = new Hoja(app.camara); app.rot = new Etiquetas($('#rotulos'), app.mundo, app.camara); app.pieza = new Pieza(motor, app.mundo); app.ficha = new Ficha(app);
app.ajustes = { nombres: true, fronteras: true, provincias: true, nubes: true, luces: true, cuadricula: false, cerca: !navigator.connection?.saveData, relieve: 2, giro: true, luz: 'auto', nivel: 'auto', ...guardados }; motor.luz = app.ajustes.luz;
const P = app.planeta, C = app.camara; app.hoja.alZonas = z => { app.rot.zonas = z; app.rot.t = 0; app.rot.sucio = true; motor.mover = Math.max(motor.mover, .3); };

// ---------- líneas y marcador
app.fronteras = new Trazos(P, { color: [1, 1, 1, .78], ancho: 1.5, orden: 3 }); app.disputas = new Trazos(P, { color: [1, 1, 1, .72], ancho: 1.4, orden: 3 }); app.prov = new Trazos(P, { color: [1, 1, 1, .30], ancho: 1.1, orden: 3 });
for (const t of [app.prov, app.fronteras, app.disputas]) motor.escena.add(t.malla);
{ // anillo que late sobre el punto elegido
  const u = { uT: { value: 0 }, uP: { value: new THREE.Vector3() }, uPx: { value: 1 }, uA: { value: 0 }, uCam: P.u.uCam }, g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0], 3));
  const m = new THREE.Points(g, new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: u, transparent: true, depthTest: false, depthWrite: false,
    vertexShader: 'precision highp float; in vec3 position; uniform mat4 projectionMatrix,viewMatrix; uniform vec3 uP,uCam; uniform float uPx; out float v; void main(){ v=smoothstep(0.,.02,dot(normalize(uP),uCam)-1.); gl_Position=projectionMatrix*viewMatrix*vec4(uP,1.); gl_PointSize=64.*uPx; }',
    fragmentShader: 'precision highp float; in float v; out vec4 f; uniform float uT,uA; void main(){ float r=length(gl_PointCoord-.5)*2., k=fract(uT*.55); float a=smoothstep(.20,.16,r); float b=smoothstep(.27,.24,r)*(1.-a); float o=smoothstep(.07,.0,abs(r-(.2+k*.75)))*(1.-k)*.9; vec3 c=mix(vec3(1.,.42,.24),vec3(1.),b); f=vec4(c,max(max(a,b),o)*uA*v); }' }));
  m.frustumCulled = false; m.renderOrder = 14; m.visible = false; motor.escena.add(m); let obj = 0;
  app.marcar = p => { obj = p ? 1 : 0; if (p) { aVec(p.lat, p.lon, 1 + Math.max(0, app.altura(p.lat, p.lon)) * motor.exagV / 6371000 + Math.min(.0004, C.altura * .03) + (p.sube || 0), u.uP.value); m.visible = true; } };
  motor.capas.push((dt, t) => { u.uT.value = t; u.uPx.value = motor.pxAct; u.uA.value += (obj - u.uA.value) * Math.min(1, dt * 8); if (!obj && u.uA.value < .01) m.visible = false; if (m.visible) motor.mover = Math.max(motor.mover, .3); });
}

// ---------- altura del terreno para fichas y marcadores
app.altura = (lat, lon) => motor.altura(lat, lon); app.rot.alto = (lat, lon) => Math.max(0, motor.altura(lat, lon)) * P.ex;

// ---------- capas según los ajustes
app.aplicar = () => { const a = app.ajustes; app.rot.ver = a.nombres && !app.sinNombres; app.rot.t = 0; app.rot.sucio = true; app.cielo.verNubes = a.nubes && !app.sinNubes ? 1 : 0; P.u.uLuces.value = a.luces && !app.sinLuces ? 1 : 0; P.u.uCuad.value = a.cuadricula ? 1 : 0; app.exagO = a.relieve; motor.mover = 1; };
// ---------- fotos de cerca: necesitan internet y no andan dentro de Claude, que no deja conectarse a otros sitios
let corte = 0; app.enlinea = () => !window.claude && navigator.onLine !== false; app.hayCerca = () => CERCA.baja;
app.cercania = () => { const si = app.ajustes.cerca && !window.claude && !!CERCA.tierra, red = navigator.connection; app.planeta.ligero = red?.type === 'cellular' || !!red?.saveData; CERCA.si = si; CERCA.v++; CERCA.baja = si && navigator.onLine !== false && performance.now() > corte; const m = app.modos?.activo, baja = CERCA.baja && (!m || CERCANOS.has(m.id)); if (baja || m || C.ran > .04) C.limites(baja); app.rot.t = 0; motor.mover = 1; };
motor.alRelieve = app.cercania; motor.mosaicos.alFallar = () => { if (!CERCA.baja) return; corte = performance.now() + 45000; app.cercania(); if (C.ran < .1) aviso('No llegan las fotos de cerca. Pruebo de nuevo en un rato.', 4200); setTimeout(app.cercania, 45500); };
navigator.connection?.addEventListener?.('change', () => app.cercania());
for (const e of ['online', 'offline']) addEventListener(e, () => { corte = 0; motor.mosaicos.fallosLejos = 0; app.cercania(); });
motor.exag = app.ajustes.relieve; app.exagO = motor.exag;
motor.capas.push(dt => { if (Math.abs(app.exagO - motor.exag) > .003) { motor.exag += (app.exagO - motor.exag) * Math.min(1, dt * 5); motor.mover = 1; } });

// ---------- lo que se dibuja encima en cada cuadro
let ultD = '', ultC = '', ultR = '', tD = 0, tCar = 0; const aguja = $('#aguja'), dA = document.createTextNode(''), dC = document.createTextNode(''); $('#datos').replaceChildren(dA, document.createElement('br'), dC);
motor.alMedir = (w, h) => { app.rot.medida(w, h, Math.min(devicePixelRatio || 1, motor.nivel === 'fluido' ? 1.5 : 2)); app.hoja.encuadrar(); }; motor.alMedir(motor.w, motor.h);
motor.alDibujar = (dt, mv) => {
  const a = C.altura, s = app.ajustes, w = motor.w, h = motor.h, px = motor.pxAct, t = motor.reloj, fr = s.fronteras && !app.sinFronteras ? 1 : 0;
  for (const l of [app.fronteras, app.disputas, app.prov]) l.alDia(w, h, px, t, C.cam);
  const k = fr * (1 - suave(5.5, 9, a)) * (1 - .52 * suave(.6, 3.2, a)); app.fronteras.malla.visible = app.disputas.malla.visible = k > .01 && !!app.mundo.lineas; app.fronteras.u.uColor.value.w = .80 * k * (app.alfaFr ?? 1); app.disputas.u.uColor.value.w = .74 * k * (app.alfaFr ?? 1); app.fronteras.u.uAncho.value = app.disputas.u.uAncho.value = (1.05 + .75 * (1 - suave(.2, 3, a))) * px; app.disputas.u.uRaya.value = 2 ** Math.round(Math.log2(Math.max(4, a * 150)));
  const pr = fr * (s.provincias && !app.sinProvincias ? 1 : 0) * (1 - suave(.30, .52, a)); app.prov.malla.visible = pr > .01 && !!app.prov.hay; app.prov.u.uColor.value.w = .34 * pr; app.prov.u.uAncho.value = 1.15 * px; if (a < .6 && s.provincias && !app.sinProvincias) pedirProvincias();
  app.rot.tope = motor.ahorro ? 26 : 90; app.rot.dibujar(dt, mv); const ru = (-C.rum).toFixed(1); if (ru !== ultR) { ultR = ru; aguja.style.transform = `rotate(${ru}deg)`; } const d3 = C.inc > 12; if (d3 !== app.d3) { app.d3 = d3; $('#b3d').textContent = d3 ? '2D' : '3D'; $('#b3d').setAttribute('aria-label', d3 ? 'Ver desde arriba' : 'Inclinar la vista'); }
  const hd = P.hd && a < .3; if (hd !== app.hd) { app.hd = hd; document.body.classList.toggle('hd', hd); if (hd && navigator.connection?.type === 'cellular' && !lee('datos.aviso', false)) { guarda('datos.aviso', true); aviso('Estás con datos móviles: bajo fotos de cerca más livianas. Igual gastan; podés apagarlas en Capas.', 7000, { t: 'Apagarlas', f: () => { app.ajustes.cerca = false; guarda('capas', app.ajustes); app.cercania(); } }); } }
  if (t - tD > .12 || t < tD) { tD = t; if (!motor.mosaicos.pendientes || a > .5) tCar = t; const car = t - tCar > .8; if (car !== app.bajando) { app.bajando = car; $('#datos').classList.toggle('baja', car); } const t1 = `Altura ${km(Math.max(0, a - C.bajo) * KM)}`, t2 = coord(C.lat, C.lon); if (t1 !== ultD) dA.data = ultD = t1; if (t2 !== ultC) dC.data = ultC = t2; }
};
let pidio = false;
async function pedirProvincias() { if (pidio) return; pidio = true; try { app.prov.ponerZonas(await pedir('provincias')); motor.mover = 1; } catch { pidio = false; } }

// ---------- giro suave en reposo
motor.capas.push(dt => { const quieto = app.ajustes.giro && !motor.quieto && !app.modos?.activo && !app.hoja.abierta && !C.vuelo && !C.P.size && C.ran > 2.2 && performance.now() - C.tocado > 9000; app.vg = (app.vg || 0) + ((quieto ? 1 : 0) - (app.vg || 0)) * Math.min(1, dt * (quieto ? .8 : 6)); C.gira = app.vg > .01 ? 2.4 * app.vg * Math.cos(C.rum * RAD) : 0; });

// ---------- tocar el globo
C.al('tap', ({ x, y }) => {
  const l = C.toca(x, y); if (app.modos.activo?.tap) { app.modos.activo.tap(l, x, y); return; } if (app.modos.activo) return;
  if (!l) { app.hoja.cerrar(); return; } if (!app.mundo.paises.length) return;
  const ref = app.rot.bajo(x, y); if (ref) { const p = ref.es === 'pais' ? { lat: ref.l[1], lon: ref.l[0] } : ref; app.ficha.mostrar(ref, p.lat, p.lon, { volar: ref.es === 'pais' && C.ran > 1.6 }); if (ref.es !== 'pais' || C.ran <= 1.6) C.volar({ lat: p.lat, lon: p.lon, ran: C.ran, rum: C.rum, inc: C.inc, dur: .9 }); return; }
  const e = app.mundo.paisEn(l.lat, l.lon, Math.min(1.2, C.ran * .5));
  if (e && C.ran > .16) { app.ficha.mostrar(e.p, l.lat, l.lon, { pol: e.q, volar: C.ran > 1.6 }); }
  else { app.ficha.mostrar(null, l.lat, l.lon); C.volar({ lat: l.lat, lon: l.lon, ran: C.ran, rum: C.rum, inc: C.inc, dur: .8 }); }
}).al('inicio', () => { if ($('#aviso').classList.contains('si') && app.pista) { app.pista = false; $('#aviso').classList.remove('si', 'conB'); } });
let topado = 0; C.al('zoom', () => { if (C.ranO <= C.minR * 1.002 && performance.now() - topado > 15000 && !app.modos.activo) { topado = performance.now(); aviso(`Hasta acá ${CERCA.baja ? 'llegan las fotos de satélite' : 'llega la foto satelital de la NASA'}. Tocá el globo y elegí “Calles en Google Maps” para ver casas y calles.`, 5200); } });

// ---------- botones
$('#bNorte').onclick = () => C.norte(); $('#b3d').onclick = () => C.alternarInc(); $('#bTodo').onclick = () => { app.hoja.cerrar(); C.volar({ lat: lim(C.lat, -50, 50), lon: C.lon, ran: C.entero }); }; $('#bMas').onclick = () => C.acercar(.6); $('#bMenos').onclick = () => C.acercar(1.65);
app.modos = new Modos(app); paneles(app);
addEventListener('keydown', e => { if (e.key === 'Escape' && (app.modos.activo || app.hoja.abierta)) { e.preventDefault(); if (app.hoja.abierta) app.hoja.cerrar(); else app.modos.salir(); } if (e.key === '/' && document.activeElement?.tagName !== 'INPUT') { e.preventDefault(); $('#bBuscar').click(); } });

// ---------- carga y entrada en escena
let perdidas = 0; motor.alPerder = () => { if (perdidas++) return; falla('La tarjeta gráfica se reinició. Recuperando el planeta…'); guarda('vista', { lat: C.lat, lon: C.lon, ran: C.ran, t: Date.now() }); setTimeout(() => location.reload(), 900); };
const huso = () => { const z = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; const sur = /Asuncion|Buenos_Aires|Argentina|Sao_Paulo|Montevideo|Santiago|La_Paz|Lima|Guayaquil|Bogota|Australia|Auckland|Johannesburg|Maputo|Luanda|Nairobi/.test(z); return { lat: sur ? -17 : /^(Europe|America\/(New|Chi|Los|Den|Tor|Mex))/.test(z) ? 24 : 12, lon: lim(-new Date().getTimezoneOffset() / 4, -170, 170) + (sur && /America/.test(z) ? -12 : 0) }; };
(async () => {
  setTimeout(() => { motor.cargando = false; }, 16000); const listos = motor.preparar(); try { await motor.cargarBase(p => { $('#cargaBar').style.width = 8 + p * 78 + '%'; }); await listos; } catch { falla('No se pudo cargar el planeta. Revisá tu conexión y volvé a abrir la página.'); return; }
  const antes = await new Promise(r => { const h = window.claude?.hot; if (h?.ready) { h.ready(d => r(d || {})); setTimeout(r, 900, {}); } else r(h?.data || {}); }).catch(() => ({}));
  const casa = huso(), v = antes.vista || lee('vista', null), vuelve = v && Date.now() - v.t < 60000; document.body.classList.add('cine');
  if (vuelve) { Object.assign(C, { lat: v.lat, lon: v.lon, ran: v.ran, ranO: v.ran, rum: v.rum || 0, rumO: v.rum || 0, inc: v.inc || 0, incO: v.inc || 0 }); try { localStorage.removeItem('atlas.vista'); } catch {} } else Object.assign(C, { lat: casa.lat + 16, lon: casa.lon + 95, ran: 13, ranO: 13 });
  app.aplicar(); app.cercania(); motor.arrancar(); $('#carga').classList.add('fuera'); setTimeout(() => $('#carga').hidden = true, 1300); motor.cargarCielo().then(() => { if (app.enlinea()) motor.nubesDeHoy(); });
  const datos = app.mundo.cargarPaises().then(() => { app.fronteras.ponerZonas(app.mundo.lineas.s, app.mundo.lineas.lejos); app.disputas.ponerListo(app.mundo.lineas.d); app.rot.t = 0; motor.mover = 1; });
  if (!vuelve) { C.P.size || await C.volar({ lat: casa.lat, lon: casa.lon, ran: C.entero, dur: motor.quieto ? .01 : lee('visto', false) ? 2.6 : 4.4, recto: false, rho: .9 }); }
  try { window.claude?.hot?.snapshot?.(() => ({ vista: { lat: C.lat, lon: C.lon, ran: C.ran, rum: C.rum, inc: C.inc, t: Date.now() } })); } catch {}
  document.body.classList.remove('cine'); C.tocado = performance.now(); app.lista = true; app.hoja.encuadrar();
  try { await datos; } catch { aviso('No pude cargar los países. Volvé a abrir la página para reintentar.'); }
  document.fonts?.load('600 16px Geologica').then(() => Promise.all([document.fonts.load('400 14px Geologica'), document.fonts.load('italic 500 16px Spectral')])).then(() => app.rot.fuentes(), () => {});
  app.mundo.cargarLugares().then(() => { app.rot.t = 0; motor.mover = 1; app.alCompletar && app.alCompletar(); setTimeout(app.precargar, 1200); setTimeout(() => marcaTierra([...app.mundo.ciudades, ...app.mundo.lugares.filter(l => /^isla|volcán|sitio|cabo|montaña/.test(l.tipo) && l.alt !== 0)]), 1900); setTimeout(() => { motor.cargando = false; }, 1600); }, () => aviso('No pude cargar las ciudades. El resto del globo funciona igual.'));
  const nueva = !lee('visto', false); if (nueva) { app.pista = true; aviso(motor.tactil ? 'Girá el globo con un dedo hacia cualquier lado. Pellizcá para acercarte, inclinalo con dos dedos y tocá un país.' : 'Arrastrá para girar hacia cualquier lado, usá la rueda para acercarte y hacé clic en un país.', 7000); guarda('visto', true); setTimeout(() => { if (motor.luz === 'auto' && C.ran > 1.5 && !app.modos.activo && !app.hoja.abierta && aVec(C.lat, C.lon).dot(motor.solV) < -.05) aviso('Acá ahora es de noche: esas son las luces de las ciudades.', 9000, { t: 'Ver de día', f: () => { motor.luz = 'dia'; app.ajustes.luz = 'dia'; guarda('capas', app.ajustes); motor.mover = 1; } }); }, 7600); }
  if (motor.sinTarjeta && Date.now() - lee('aviso.tarjeta', 0) > 6048e5) setTimeout(() => { if (app.modos.activo) return; guarda('aviso.tarjeta', Date.now()); aviso('Este navegador está dibujando sin la tarjeta gráfica: por eso el globo va más lento.', 11000, { t: 'Cómo activarla', f: () => aviso(SIN_TARJETA, 20000) }); }, nueva ? 17500 : 3500);
  try { const c = window.claude; if (c?.use) { c.use('sample').then(s => { app.puedePreguntar = !!s; }, () => {}); c.use('tts').then(s => { app.voz = s; }, () => {}); c.use('downloads').then(s => { app.bajar = s; }, () => {}); } } catch {}
})();
