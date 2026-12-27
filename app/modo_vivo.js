// En vivo: el clima de ahora, los temblores del día, las tormentas y volcanes activos y la Estación Espacial en su lugar real.
import * as THREE from '../lib/three.module.min.js';
import { GLSL_BASE } from './luz.js';
import { Trazos } from './lineas.js';
import { esc, ico, lee, guarda } from './interfaz.js';
import { aVec, lim, num, num1, km, curva, envLon, RAD } from './geo.js';
import { clima, cielo, frase, grados, temblores, sucesos, estacion, hace } from './vivo.js';

const v = x => ({ value: x }), banda = t => t <= -10 ? 0 : t <= 0 ? 1 : t <= 12 ? 2 : t <= 22 ? 3 : t <= 30 ? 4 : t <= 37 ? 5 : 6;
const COLOR = { tormenta: '#7fd0ff', volcan: '#ff5a36', tempano: '#e9f7ff', incendio: '#ffa031' }, ICONO = { tormenta: 'tormenta', volcan: 'volcan', tempano: 'nieve', incendio: 'fuego' };
const rgb = c => { const k = new THREE.Color().setStyle(c, THREE.LinearSRGBColorSpace); return [k.r, k.g, k.b]; };

export function vivo(A, G) {
  const { motor, camara: C } = A, W = A.mundo; let e, cual = '', L = [], pts, u, sel = null, estela, orbita, S = null, sigue = false, semana = false, toca = 0, prox = 0, pase = 0, mas = 0, zona = '', vista = '';
  const q = s => e.querySelector(s), cerca = (la, lo) => { const c = W.completo && W.ciudadCercana(la, lo); return c ? { c: c.c, km: c.km, t: `${c.km < 12 ? 'en' : 'a ' + km(c.km) + ' de'} ${c.c.n}${W.porIso[c.c.c] ? ', ' + W.porIso[c.c.c].n : ''}` } : null; };
  const lugares = () => {                                  // capitales y ciudades grandes, bien repartidas
    const o = [], K = W.ciudades.filter(c => c.cap || c.q > 25e4).map(c => ({ c, p: Math.log10((c.q || 1e4) + 10) + (c.cap ? 1.6 : 0) })).sort((a, b) => b.p - a.p);
    for (const { c } of K) { if (o.length >= 100) break; const g = c.cap ? .055 : .10; if (o.some(x => (x.vx - c.vx) ** 2 + (x.vy - c.vy) ** 2 + (x.vz - c.vz) ** 2 < g * g)) continue; o.push(c); } return o;
  };
  const masClima = async () => {                           // al acercarse, suma las ciudades de esa zona
    const r = C.altura, w = aVec(C.lat, C.lon), b = Math.cos(Math.min(.6, r * .8)), g = Math.max(.001, r * .115), min = r > .4 ? 1e5 : r > .15 ? 3e4 : 4e3, K = [], o = [], yo = pase; if (L.length > 420) return;
    for (const k of W.cerca(C.lat, C.lon, Math.min(30, r * 48 + 1))) for (const c of k) if ((c.cap || c.q > min) && c.vx * w.x + c.vy * w.y + c.vz * w.z > b) K.push(c); K.sort((x, y) => y.cap - x.cap || y.q - x.q);
    for (const c of K) { if (o.length >= 28) break; const lejos = x => (x.vx - c.vx) ** 2 + (x.vy - c.vy) ** 2 + (x.vz - c.vz) ** 2 > g * g; if (L.every(lejos) && o.every(lejos)) o.push(c); } if (!o.length) return;
    const d = await clima(o); if (cual !== 'clima' || yo !== pase || G.activo !== M) return; const N = d.flatMap((x, i) => x ? [{ n: grados(x.t), sub: o[i].n, lat: o[i].lat, lon: o[i].lon, w: x, est: 'clima' + banda(x.t), pri: 1200 - i }] : []); nombra(N); L.push(...N);
  };
  const puntos = D => {                                    // D: [lat, lon, tamaño, color, late]
    if (pts) { A.escena.remove(pts); pts.geometry.dispose(); pts.material.dispose(); pts = null; } if (!D.length) return; const p = [], c = [], t = [], a = new THREE.Vector3(); for (const d of D) { aVec(d[0], d[1], 1, a); p.push(a.x, a.y, a.z); c.push(...d[3]); t.push(d[2], d[4]); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('col', new THREE.Float32BufferAttribute(c, 3)); g.setAttribute('tam', new THREE.Float32BufferAttribute(t, 2)); u = { uCam: A.planeta.u.uCam, uPx: v(1), uA: v(0), uT: v(0), uSube: v(0) };
    pts = new THREE.Points(g, new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: u, transparent: true, depthWrite: false, depthTest: false,
      vertexShader: GLSL_BASE + `in vec3 position,col; in vec2 tam; uniform mat4 projectionMatrix,viewMatrix; uniform vec3 uCam; uniform float uPx,uA,uT,uSube; out vec4 c; out vec3 s;
        void main(){ float f=smoothstep(0.,.05,dot(position,uCam)-1.+uSube); float k=tam.x*uPx; s=vec3(k*(tam.y>0.?3.2:1.)+2.*uPx,k*.5,tam.y>0.?fract(uT*.42+float(gl_VertexID)*.37):-1.); gl_Position=f<=0.?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(position*(1.0012+uSube),1.); gl_PointSize=s.x; c=vec4(col,f*uA); }`,
      fragmentShader: `precision highp float; in vec4 c; in vec3 s; out vec4 f; uniform float uPx; void main(){ float r=length(gl_PointCoord-.5)*s.x, a=clamp(s.y+.5*uPx-r,0.,1.); vec3 h=mix(c.rgb,vec3(1.),smoothstep(s.y*.6,0.,r)*.6); h=mix(h,vec3(1.),smoothstep(s.y-2.2*uPx,s.y-1.*uPx,r)*.8*a);
        float o=0.; if(s.z>=0.){ float R=mix(s.y,s.x*.5-uPx,s.z); o=smoothstep(2.2*uPx,.4*uPx,abs(r-R))*(1.-s.z)*.9; } f=vec4(mix(c.rgb,h,a),max(a,o)*c.a); if(f.a<.01) discard; }` })); pts.frustumCulled = false; pts.renderOrder = 9; A.escena.add(pts);
  };
  const nombra = l => { for (const o of l) { const p = aVec(o.lat, o.lon); o.vx = p.x; o.vy = p.y; o.vz = p.z; o.et = null; } A.rot.t = 0; motor.mover = 1; };
  const texto = (h, chips = []) => { q('.txt').innerHTML = h; const c = q('.chips'); c.hidden = !chips.length; c.innerHTML = chips.map((x, i) => `<button data-i="${i}"${x.si ? ' class="si"' : ''}>${x.i ? ico(x.i) : ''}${esc(x.t)}</button>`).join(''); c.scrollLeft = 0; c.onclick = ev => { const b = ev.target.closest('button'); if (b) chips[b.dataset.i].f(); }; A.hoja.encuadrar(); };
  const ir = (o, ran) => { sigue = false; C.volar({ lat: o.lat, lon: o.lon, ran: Math.min(C.ran, ran), inc: ran < .3 ? 45 : 15 }); };
  const nave = x => {                                      // la silueta de la Estación, con sus paneles
    const o = L[0], w = {}; if (!S || !o) return; C.proyecta(o.lat, o.lon, 1 + S.alto / 6371, w); if (!w.ok) return; x.save(); x.translate(w.x, w.y); x.rotate(-.5); x.shadowColor = 'rgba(0,0,0,.7)'; x.shadowBlur = 5; x.fillStyle = '#f4f7fa'; x.fillRect(-17, -1.2, 34, 2.4); x.fillRect(-4.5, -3, 9, 6);
    x.fillStyle = '#ffc861'; for (const k of [-16, -10.5, 6, 11.5]) { x.fillRect(k, -10.5, 4.5, 8.2); x.fillRect(k, 2.3, 4.5, 8.2); } x.restore();
  };
  const VER = {
    async clima() {
      const l = VER.l ||= lugares(); let d, viejo = 0; try { d = await clima(l); guarda('clima', { t: Date.now(), n: l.length, d }); } catch (er) { const u = lee('clima', null); if (!u || u.n !== l.length || Date.now() - u.t > 432e5) throw er; d = u.d; viejo = u.t; } // sin servicio: lo último que llegó, si es de hoy
      if (cual !== 'clima') return; L = d.flatMap((w, i) => w ? [{ n: grados(w.t), sub: l[i].n, lat: l[i].lat, lon: l[i].lon, w: viejo ? { ...w, hora: '' } : w, est: 'clima' + banda(w.t), pri: 1500 - i, ciudad: l[i] }] : []); nombra(L);
      const o = [...L].sort((a, b) => b.w.t - a.w.t), c = x => ({ t: `${x.n} ${x.sub}`, i: cielo(x.w).i, f: () => { ir(x, .5); tiempo(x); } }); texto(`<b>${viejo ? `Así estaba el mundo ${hace(viejo)}: ahora no hay conexión con el servicio del clima.` : 'Así está el mundo en este momento.'}</b> El lugar más caluroso de esta lista es ${esc(o[0].sub)}, con ${o[0].n}, y el más frío, ${esc(o.at(-1).sub)}, con ${o.at(-1).n}.${viejo ? '' : ' Tocá cualquier punto del globo para saber cómo está.'}`, [...o.slice(0, 4), ...o.slice(-4).reverse()].map(c));
    },
    async temblores() {
      const d = await temblores(semana); if (cual !== 'temblores') return; const T = Date.now(); L = d.map((x, i) => ({ ...x, n: 'M ' + num1(x.m), sub: hace(x.t), est: 'gente', pri: 1000 + x.m * 90 - (i > 14 ? 400 : 0) }));
      puntos(L.map(x => { const h = (T - x.t) / 36e5; return [x.lat, x.lon, lim(4 + (x.m - 2.4) * 4.6, 4.5, 34), rgb(h < 1 ? '#fff0a0' : h < 6 ? '#ffc04d' : h < 24 ? '#ff7a3d' : '#d8452e'), h < 3 || x.m >= 5.5 ? 1 : 0]; }).reverse()); nombra(L);
      const m = L[0], z = m && cerca(m.lat, m.lon); texto(m ? `<b>${num(L.length)} temblores de magnitud ${semana ? '4,5' : '2,5'} o más</b> en ${semana ? 'los últimos siete días' : 'las últimas 24 horas'}. El mayor fue de ${num1(m.m)}, ${z ? z.t + ', ' : ''}${hace(m.t)}. Laten los más recientes y los más fuertes.` : 'No hubo temblores de esa magnitud. Raro, pero buena noticia.', [{ t: semana ? 'Ver el último día' : 'Ver toda la semana', f: () => { semana = !semana; abrir('temblores'); } }, ...L.slice(0, 8).map(x => ({ t: `${x.n} · ${W.completo ? (W.porIso[W.ciudadCercana(x.lat, x.lon)?.c.c]?.n || '') : ''}`, f: () => { ir(x, .45); sismo(x); } }))]);
    },
    async alertas() {
      const d = await sucesos(); if (cual !== 'alertas') return; L = d.map((x, i) => ({ ...x, sub: x.dato, est: 'gente', pri: 1500 - i * 6 })); puntos(L.map(x => [x.lat, x.lon, x.k === 'tormenta' ? 15 : 11, rgb(COLOR[x.k]), x.k === 'tempano' ? 0 : 1])); nombra(L);
      const R = L.filter(x => x.ruta.length > 1).map(x => curva(x.ruta, 90).l); if (R.length) { estela.poner(R); estela.malla.visible = true; }
      const n = k => L.filter(x => x.k === k).length, f = [[n('tormenta'), 'ciclón', 'ciclones'], [n('volcan'), 'volcán en erupción', 'volcanes en erupción'], [n('incendio'), 'incendio grande', 'incendios grandes'], [n('tempano'), 'témpano gigante', 'témpanos gigantes']].filter(x => x[0]).map(x => `${num(x[0])} ${x[0] > 1 ? x[2] : x[1]}`);
      texto(L.length ? `<b>Lo que la NASA sigue en este momento:</b> ${f.length > 1 ? f.slice(0, -1).join(', ') + ' y ' + f.at(-1) : f[0]}. Las líneas muestran por dónde vinieron.` : 'La NASA no sigue ningún suceso grande en este momento.', L.slice(0, 12).map(x => ({ t: x.n, i: ICONO[x.k], f: () => { ir(x, .6); suceso(x); } })));
    },
    async estacion() {
      S = await estacion(); if (cual !== 'estacion') return; const t = Date.now(), l = []; for (let m = -12; m <= S.vuelta; m += 1.5) { const p = S.en(t + m * 6e4); l.push([l.length ? l.at(-1)[0] + envLon(p.lon - l.at(-1)[0]) : p.lon, p.lat]); } orbita.u.uSube.value = S.alto / 6371; orbita.poner([l.flat()]); orbita.malla.visible = true;
      const p = S.en(t); L = [{ n: '\u2003\u2002Estación Espacial', lat: p.lat, lon: p.lon, est: 'gente', pri: 1999 }]; puntos([[0, 0, 11, rgb('#ffdc78'), 1]]); A.rot.encima = nave; u.uSube.value = S.alto / 6371; sigue = true; prox = 0; C.volar({ lat: p.lat, lon: p.lon, ran: lim(C.ran, 1.1, 2.4), inc: 0 });
    }
  };
  const tiempo = x => { sel = x; A.marcar({ lat: x.lat, lon: x.lon }); q('.txt').innerHTML = `<b>${ico(cielo(x.w).i)} ${esc(x.sub)}: ${x.n}.</b> ${esc(frase(x.w)[0].toUpperCase() + frase(x.w).slice(1))}.${x.w.hora ? ` Allá son las ${x.w.hora}.` : ''}`; A.hoja.encuadrar(); };
  const sismo = x => { const z = cerca(x.lat, x.lon); sel = x; A.marcar({ lat: x.lat, lon: x.lon }); q('.txt').innerHTML = `<b>Temblor de magnitud ${num1(x.m)}</b>, ${z ? esc(z.t) + ', ' : ''}${hace(x.t)}. Fue a ${num(Math.max(0, x.p))} km de profundidad.`; A.hoja.encuadrar(); };
  const suceso = x => { const z = cerca(x.lat, x.lon); sel = x; q('.txt').innerHTML = `<b>${esc(x.n)}</b>${x.dato ? ', ' + x.dato : ''}. ${z ? 'Está ' + esc(z.t) + '. ' : ''}Último dato: ${hace(x.t)}.`; A.hoja.encuadrar(); };
  const abrir = async k => {
    const yo = ++pase; cual = k; A.rot.filtro.paises = k !== 'clima'; sel = null; L = []; S = null; sigue = false; A.marcar(null); A.rot.encima = null; vista = zona = ''; puntos([]); estela.malla.visible = orbita.malla.visible = false; A.rot.t = 0; motor.mover = 1; e.querySelectorAll('[data-v]').forEach(b => b.setAttribute('aria-selected', b.dataset.v === k)); texto('Buscando los datos de este momento…'); toca = performance.now() + (k === 'clima' ? 13 : k === 'alertas' ? 31 : 5) * 6e4;
    try { await VER[k](); } catch (er) { if (yo !== pase || G.activo !== M) return; console.warn(er); texto(/429/.test(er.message) ? 'El servicio está muy pedido en este momento. Probá dentro de un rato.' : 'No pude traer los datos. Puede ser tu conexión o que el servicio esté caído.', [{ t: 'Probar otra vez', f: () => abrir(k) }]); }
  };
  const M = {
    titulo: 'En vivo', async entrar({ que = 'clima' } = {}) {
      for (let i = 0; i < 80 && !W.completo; i++) await new Promise(r => setTimeout(r, 100)); if (G.activo !== this) return;
      A.sinProvincias = true; A.aplicar(); A.alfaFr = .7; A.rot.filtro = { ciudades: false, fisico: false }; motor.forzarDia = null; G.estilo({ uGris: .25, uBrillo: .72, uAmb: .05 });
      estela = new Trazos(A.planeta, { color: [.62, .86, 1, .85], ancho: 2.2, orden: 8 }); orbita = new Trazos(A.planeta, { color: [1, .86, .45, .9], ancho: 2.2, orden: 8 }); A.escena.add(estela.malla, orbita.malla);
      A.rot.propias = ({ r, b, cx, cy, cz, pon }) => { let n = 0; for (const o of L) { if (cual === 'clima' && o.et && o !== sel && r > 1.4 && o.pri < 1250) continue; if (o.vx * cx + o.vy * cy + o.vz * cz < b && cual !== 'estacion') continue; pon(o, o.est, o === sel ? 1999 : o.pri, 1); if (++n > 110) break; } };
      e = G.hud(`<h2>En vivo</h2><div class="seg pes" role="tablist">${[['clima', 'Clima'], ['temblores', 'Temblores'], ['alertas', 'Tormentas y volcanes'], ['estacion', 'Estación Espacial']].map(([k, t]) => `<button role="tab" data-v="${k}">${t}</button>`).join('')}</div><p class="txt"></p><div class="chips" hidden></div>`);
      q('.seg').onclick = ev => { const b = ev.target.closest('[data-v]'); if (b) { abrir(b.dataset.v); b.scrollIntoView({ inline: 'center', block: 'nearest', behavior: motor.quieto ? 'auto' : 'smooth' }); } };
      if (C.ran > C.entero * 1.05 || C.ran < .5) C.volar({ lat: lim(C.lat, -45, 45), lon: C.lon, ran: C.entero * .9 }); abrir(que);
    },
    paso(dt, t) {
      if (!e) return; if (pts) { u.uPx.value = motor.pxAct; u.uA.value = Math.min(1, u.uA.value + dt * 2); u.uT.value = t; } for (const l of [estela, orbita]) { l.alDia(motor.w, motor.h, motor.pxAct, t); l.u.uAncho.value = 2.2 * motor.pxAct; }
      if (performance.now() > toca && !sel) abrir(cual);
      if (cual === 'clima' && L.length && C.altura < .9 && !C.vuelo && !C.P.size && t > mas) { const k = [Math.round(C.lat / C.altura / 14), Math.round(C.lon / C.altura / 14), Math.round(Math.log2(C.altura) * 1.5)].join(); mas = t + .9; if (k === zona) { if (k !== vista) { vista = k; masClima().catch(() => { vista = ''; mas = t + 20; }); } } zona = k; }
      if (S && L[0]) {
        const p = S.en(Date.now()), o = L[0], a = aVec(p.lat, p.lon), R = 1 + S.alto / 6371; o.lat = p.lat; o.lon = p.lon; if (o.et) { o.et.vx = a.x * R; o.et.vy = a.y * R; o.et.vz = a.z * R; } else { o.vx = a.x * R; o.vy = a.y * R; o.vz = a.z * R; } A.rot.sucio = true;
        if (pts) { pts.geometry.attributes.position.setXYZ(0, a.x, a.y, a.z); pts.geometry.attributes.position.needsUpdate = true; } if (C.P.size) sigue = false; if (sigue && !C.vuelo) C.seguir(p.lat, p.lon, Math.min(1, dt * 1.6));
        if (t > prox) { prox = t + 2; const en = W.paisEn(p.lat, p.lon), ag = !en && W.aguaEn(p.lat, p.lon); texto(`<b>Ahora pasa sobre ${esc(en ? en.p.n : ag ? (ag.tipo === 'bahía' ? 'la ' : 'el ') + ag.n[0].toLowerCase() + ag.n.slice(1) : 'el mar')}.</b> Vuela a ${num(S.alto)} km de altura y a ${num(Math.round(S.vel / 100) * 100)} km/h: da la vuelta al mundo cada ${num(S.vuelta)} minutos. La línea es su próximo recorrido.`, [{ t: sigue ? 'La estoy siguiendo' : 'Seguirla', si: sigue, f: () => { sigue = !sigue; prox = 0; if (sigue) C.tocado = 0; } }, { t: 'Ver la Tierra desde ahí', f: () => G.entrar('orbita') }]); }
      }
    },
    async tap(l, x, y) {
      const r = A.rot.bajo(x, y); let o = L.includes(r) ? r : null; if (!o && cual !== 'clima' && cual !== 'estacion') { let b = 30; const w = {}; for (const p of L) { C.proyecta(p.lat, p.lon, 1.0012, w); if (!w.ok) continue; const d = Math.hypot(w.x - x, w.y - y); if (d < b) { b = d; o = p; } } }
      if (o) { if (cual === 'clima') tiempo(o); else if (cual === 'temblores') sismo(o); else if (cual === 'alertas') suceso(o); return; } if (!l || cual !== 'clima') return;
      A.marcar(l); const z = cerca(l.lat, l.lon), yo = pase; try { const [w] = await clima([l]); if (!w || G.activo !== this || yo !== pase) return; tiempo({ lat: l.lat, lon: l.lon, w, n: grados(w.t), sub: z ? z.t[0].toUpperCase() + z.t.slice(1) : 'Acá' }); } catch { }
    },
    salir() { pase++; if (pts) { A.escena.remove(pts); pts.geometry.dispose(); pts.material.dispose(); } for (const l of [estela, orbita]) if (l) { A.escena.remove(l.malla); l.geo.dispose(); l.malla.material.dispose(); } A.marcar(null); }
  };
  return M;
}
