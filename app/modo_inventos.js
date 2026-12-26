// Inventos: un viaje por las ideas que cambiaron el mundo, de la primera herramienta de piedra a hoy.
import * as THREE from '../lib/three.module.min.js';
import { GLSL_BASE } from './luz.js';
import { Reproductor } from './reproductor.js';
import { esc, ico } from './interfaz.js';
import { aVec, lim, num, num1, angulo } from './geo.js';
import { gentes, ano, wiki } from './gente.js';

const corto = y => y > -10000 ? ano(y, false) + '' : y > -1e6 ? num((2026 - y) / 1000) + ' mil años' : num1((2026 - y) / 1e6) + ' millones';
const v = x => ({ value: x }), PASO = 4.2;               // segundos que dura cada parada
const EPOCAS = [['Prehistoria', -1e10], ['Antigüedad', -4000], ['Edad Media', 500], ['Desde 1500', 1500], ['Siglo XIX', 1800], ['Siglo XX', 1900], ['Desde 1960', 1960], ['Hoy', 1995]];

export function inventos(A, G) {
  const { motor, camara: C } = A; let L = [], J, e, pts, dat, i = -1, sigue = true, lista = false, suelto = null; const u = { uCam: A.planeta.u.uCam, uPx: v(1), uA: v(0), uYo: v(-1), uT: v(0) };
  const alto = () => lim(C.ran, .5, 1.5);
  const muestra = (x, vuela) => {                          // cartel de una parada
    const p = A.mundo.porIso[x.p], a = x.a === '' ? '' : ano(x.a, x.ap) + ''; J.titulo(x.n); J.texto(`<b style="color:var(--tinta)">${esc(a ? a[0].toUpperCase() + a.slice(1) + '. ' : '')}${esc(x.q)}</b>${x.lu ? `, en ${esc(x.lu)}${p && p.n !== x.lu ? ` (${esc(x.en || p.n)})` : ''}` : ''}.${x.nota ? ' ' + esc(x.nota) + '.' : ''}`);
    J.botones([]); const c = J.q('.mas2'); c.hidden = false; c.innerHTML = `<button data-lista class="${lista ? 'si' : ''}">${ico('puestos')}Ver la lista</button><a href="${wiki(x.n.length > 34 ? x.q : x.n)}" target="_blank" rel="noopener">${ico('fuera')}Leer más</a>`; c.firstElementChild.onclick = () => { lista = !lista; tabla(); };
    A.rot.fijas = x.la == null ? [] : [{ id: 'inv', n: x.n.length > 40 ? x.n.slice(0, 38).replace(/\s\S*$/, '') + '…' : x.n, lat: x.la, lon: x.lo, est: 'sale', sub: x.a === '' ? '' : ano(x.a, x.ap) + '' }]; A.rot.t = 0; A.marcar(null);
    if (vuela && x.la != null) { const lej = angulo(C.lat, C.lon, x.la, x.lo); C.volar({ lat: x.la, lon: x.lo, ran: alto(), inc: 26, rum: 0, dur: lim(.9 + lej * .8, 1, 2.6) }); }
    A.hoja.encuadrar();
  };
  const ir = (n, vuela = true) => { if (n === i && !suelto) return; suelto = null; i = n; u.uYo.value = n; muestra(L[n], vuela && sigue); J.marca(EPOCAS.findLastIndex(k => L[n].a >= k[1])); if (lista) tabla(true); };
  const tabla = quieta => {
    const c = J.q('.quien'); c.hidden = !lista; J.q('[data-lista]')?.classList.toggle('si', lista); if (!lista) { c.replaceChildren(); A.hoja.encuadrar(); return; }
    if (!quieta) { c.innerHTML = L.map((x, k) => `<button data-i="${k}"><small>${esc(corto(x.a))}</small><span>${esc(x.n)}</span></button>`).join(''); c.onclick = ev => { const b = ev.target.closest('button'); if (b) { sigue = true; J.pausa(true); J.ir((+b.dataset.i + .01) / L.length); } }; }
    c.querySelectorAll('.si').forEach(b => b.classList.remove('si')); const b = c.children[i]; if (b) { b.classList.add('si'); c.scrollTop = b.offsetTop - c.offsetTop - c.clientHeight / 2 + 24; } A.hoja.encuadrar();
  };
  const toco = () => { sigue = false; };
  return {
    titulo: 'Inventos', async entrar({ pais = null, inv = null } = {}) {
      const D = await gentes(); if (G.activo !== this) return; const objeto = (x, p) => ({ n: x[0], a: x[1], ap: x[2], q: x[3], nota: x[4], lu: x[5], la: x[6], lo: x[7], p });
      for (const [p, g] of Object.entries(D.p)) for (const x of g.i || []) if (x[1] !== '' && x[1] > -5e6 && x[6] != null) L.push(objeto(x, p)); L.sort((a, b) => a.a - b.a);
      for (const x of L) { const en = A.mundo.paisEn(x.la, x.lo, .3)?.p; x.en = en ? en.n : ''; } // hay inventos hechos lejos del país del inventor
      const pos = new Float32Array(L.length * 3), a = new THREE.Vector3(); L.forEach((x, k) => { aVec(x.la, x.lo, 1.0012, a); pos.set([a.x, a.y, a.z], k * 3); }); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      pts = new THREE.Points(g, new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: u, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
        vertexShader: GLSL_BASE + `in vec3 position; uniform mat4 projectionMatrix,viewMatrix; uniform vec3 uCam; uniform float uPx,uA,uYo; out float a,yo; void main(){ float k=float(gl_VertexID), f=smoothstep(0.,.05,dot(normalize(position),uCam)-1.); yo=abs(k-uYo)<.5?1.:0.; if(k>uYo+.5||f<=0.){ gl_Position=vec4(2.,2.,2.,1.); gl_PointSize=1.; a=0.; return; } gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); float d=(uYo-k)/14.; a=f*uA*mix(1.,.55,clamp(d,0.,1.)); gl_PointSize=mix(9.+7.*exp(-d*2.),70.,yo)*uPx; }`,
        fragmentShader: `precision highp float; in float a,yo; uniform float uT; out vec4 f; void main(){ float r=length(gl_PointCoord-.5)*2.; if(r>1.) discard; vec3 c=vec3(1.,.80,.36); float n=exp(-r*r*7.); if(yo>.5){ float k=fract(uT*.5); n=exp(-r*r*46.)*1.4+smoothstep(.07,0.,abs(r-.12-k*.8))*(1.-k)*.9; } f=vec4(mix(c,vec3(1.),n*.5)*n*a,1.); }` })); pts.frustumCulled = false; pts.renderOrder = 9; A.escena.add(pts);
      A.sinNubes = true; A.sinProvincias = true; A.aplicar(); A.alfaFr = .55; A.rot.filtro = { fisico: false }; motor.forzarDia = 1; motor.aire = .7; G.estilo({ uGris: .42, uBrillo: .46, uAmb: .03 });
      const donde = inv ? L.findIndex(x => x.n === inv[0] && x.a === inv[1]) : -1;
      J = new Reproductor(A, G, { dur: L.length * PASO, puntas: ['Primeras herramientas', 'Hoy'], anda: !inv, titulo: 'Inventos', cambia: x => { this.n = Math.min(L.length - 1, Math.floor(x * L.length)); }, chips: EPOCAS.map(([n, d]) => ({ n, f: () => { const k = Math.max(0, L.findIndex(x => x.a >= d)); sigue = true; J.ir((k + .01) / L.length); } })) });
      const q = document.createElement('div'); q.className = 'quien anos'; q.hidden = true; J.q('.mas2').after(q); J.q('.pp').addEventListener('click', () => { sigue = true; }); C.al('inicio', toco); J.alMover = () => { sigue = true; };
      if (donde >= 0) { J.ir((donde + .01) / L.length); ir(donde); } else if (inv) { suelto = objeto(inv, pais.c); i = L.length - 1; J.ir(.9999); this.n = i; u.uYo.value = L.length; muestra(suelto, true); } else { if (pais) { const k = L.findIndex(x => x.p === pais.c); if (k >= 0) J.ir((k + .01) / L.length); } ir(this.n); }
    },
    paso(dt, t) { if (!J || !pts) return; J.paso(dt); u.uPx.value = motor.pxAct; u.uA.value = Math.min(1, u.uA.value + dt * 1.5); u.uT.value = t; if (this.n !== i) ir(this.n); motor.mover = Math.max(motor.mover, .2); },
    tap(l, x, y) { if (!l) return; let m = -1, b = 30; const q = {}; for (let k = 0; k <= Math.min(i, L.length - 1); k++) { C.proyecta(L[k].la, L[k].lo, 1.0012, q); if (!q.ok) continue; const d = Math.hypot(q.x - x, q.y - y); if (d <= b) { b = d; m = k; } } if (m >= 0) { sigue = true; J.pausa(true); J.ir((m + .01) / L.length); } },
    salir() { C.quita('inicio', toco); if (pts) { A.escena.remove(pts); pts.geometry.dispose(); pts.material.dispose(); pts = null; } A.marcar(null); }
  };
}
