// Empresas: cada una es una torre sobre la ciudad de su sede, más alta cuanto más vende.
import * as THREE from '../lib/three.module.min.js';
import { GLSL_BASE } from './luz.js';
import { esc, ico } from './interfaz.js';
import { aVec, aLL, lim, num, RAD } from './geo.js';
import { RUBRO, trae, ventas, wiki, disco } from './gente.js';

const v = x => ({ value: x }), ORO = 2.399963, COL = Object.fromEntries(Object.entries(RUBRO).map(([k, t]) => [k, new THREE.Color().setStyle(t[2], THREE.LinearSRGBColorSpace)]));
const alto = x => x ? .016 + .2 * Math.sqrt(x / 750) : .026;

export function empresas(A, G) {
  const { motor, camara: C } = A; let L = [], m, dat, e, sec = '', pais = null, sel = null, lista = false, esc0 = 1, mueve = true, conRango = 0;
  const u = { uCam: A.planeta.u.uCam, uEsp: v(.03), uAlto: v(1), uA: v(0) }, a = new THREE.Vector3(), E = new THREE.Vector3(), Q = new THREE.Vector3();
  const tope = () => { const h = C.altura; return h > 1.9 ? 170 : h > 1.1 ? 330 : h > .6 ? 700 : 1e9; };   // de lejos, solo las más grandes
  const se = x => (!sec || x.s === sec) && (x === sel || (pais ? x.p === pais.c || x.i < 60 : x.i < (sec ? tope() * 2.4 : tope())));
  const base = (x, h = 0) => {                              // dónde se para la torre: en espiral alrededor del centro de la ciudad
    a.set(x.vx, x.vy, x.vz); E.set(a.z, 0, -a.x).normalize(); Q.crossVectors(a, E); const r = u.uEsp.value * Math.sqrt(x.k), g = x.k * ORO; a.addScaledVector(E, Math.cos(g) * r).addScaledVector(Q, Math.sin(g) * r).normalize(); return a.multiplyScalar(1 + h);
  };
  const nombres = ({ r, b, cx, cy, cz, pon }) => { let n = 0; const max = r > 1.2 ? 60 : 110; for (const x of L) { if (x.h < .5 || x.vx * cx + x.vy * cy + x.vz * cz < b) continue; const o = x.o ||= { n: x.n, sub: '', x }; base(x, alto(x.v) * u.uAlto.value * x.h + .004); o.vx = a.x; o.vy = a.y; o.vz = a.z; if (o.et) { o.et.vx = a.x; o.et.vy = a.y; o.et.vz = a.z; } pon(o, 'torre', x === sel ? 1990 : pais && x.p === pais.c ? 1500 - x.i * .1 : 1400 - x.i * .3, x === sel ? 1.15 : 1); if (++n > max) break; } };
  const texto = () => {
    const h = e.querySelector('h2'), p = e.querySelector('.txt'); if (sel) { const q = A.mundo.porIso[sel.p]; h.textContent = sel.n; p.innerHTML = `${esc(sel.r)}. Sede en ${esc(sel.c)}${q && q.n !== sel.c ? ', ' + esc(q.n) : ''}.<br>${sel.v ? `<b style="color:var(--tinta)">Vende ${ventas(sel.v)} al año.</b> Puesto ${sel.i + 1} de la lista mundial.` : 'Empresa destacada del país. No figura en las listas mundiales.'}`; }
    else if (pais) { h.textContent = 'Empresas de ' + pais.n; const l = L.filter(x => x.p === pais.c && x.v); p.textContent = l.length ? `${num(l.length)} ${l.length === 1 ? 'está' : 'están'} en la lista mundial. Tocá una torre o un nombre.` : 'Son las más destacadas del país. Tocá una torre o un nombre.'; }
    else { h.textContent = 'Las empresas más grandes'; p.textContent = 'Cada torre es una empresa, parada sobre su sede. Cuanto más alta, más vende. Acercate para ver más.'; }
    const w = e.querySelector('[data-leer]'); w.hidden = !sel; if (sel) w.href = wiki(sel.n.replace(/ \(.*/, '')); A.hoja.encuadrar();
  };
  const tabla = () => { const c = e.querySelector('.pues'); c.hidden = !lista; e.querySelector('[data-lista]').classList.toggle('si', lista); if (!lista) c.replaceChildren(); else { const l = L.filter(x => (x.v || pais) && (!sec || x.s === sec) && (!pais || x.p === pais.c)).slice(0, 150); c.innerHTML = l.map((x, i) => `<button data-i="${L.indexOf(x)}"><small>${i + 1}</small>${disco(RUBRO, x.s)}<span>${esc(x.n)}</span><b>${x.v ? num(x.v * 1000) + ' M' : ''}</b></button>`).join('') || '<p class="nota">No hay empresas de este tipo en la lista.</p>'; c.scrollTop = 0; } A.hoja.encuadrar(); };
  const elegir = (x, vuela) => { sel = x; if (x && vuela) { const ran = pais ? lim((pais.tam || 10) * .045, .28, 1.3) : lim(C.ran, .35, 1.6); C.volar({ lat: x.la - ran * 4, lon: x.lo, ran, inc: 48, rum: 0 }); } if (x) x.et = null; mueve = true; texto(); A.rot.t = 0; motor.mover = 1; };
  return {
    titulo: 'Empresas', async entrar({ pais: q = null, n = null } = {}) {
      const D = await trae('empresas.json'); if (G.activo !== this) return; const cu = new Map(); L = D.map(([n, s, v, p, c, la, lo, r], i) => { const k = la.toFixed(1) + lo.toFixed(1), j = cu.get(k) || 0; cu.set(k, j + 1); aVec(la, lo, 1, a); return { n, s, v, p, c, la, lo, r, i, k: j, vx: a.x, vy: a.y, vz: a.z, h: 0 }; });
      const N = L.length, g = new THREE.InstancedBufferGeometry(), P = [], M = [], ix = []; for (const [no, w] of [[[0, 0, 1], [[-1, 0, 1], [1, 0, 1], [1, 1, 1], [-1, 1, 1]]], [[0, 0, -1], [[1, 0, -1], [-1, 0, -1], [-1, 1, -1], [1, 1, -1]]], [[1, 0, 0], [[1, 0, 1], [1, 0, -1], [1, 1, -1], [1, 1, 1]]], [[-1, 0, 0], [[-1, 0, -1], [-1, 0, 1], [-1, 1, 1], [-1, 1, -1]]], [[0, 1, 0], [[-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1]]]]) { const b = P.length / 3; for (const q of w) { P.push(...q); M.push(...no); } ix.push(b, b + 1, b + 2, b, b + 2, b + 3); }
      g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(M, 3)); g.setIndex(ix); const p = new Float32Array(N * 3), c = new Float32Array(N * 3); dat = new THREE.InstancedBufferAttribute(new Float32Array(N * 3), 3); L.forEach((x, i) => { p.set([x.vx, x.vy, x.vz], i * 3); const q = COL[x.s] || COL.i; c.set([q.r, q.g, q.b], i * 3); dat.array[i * 3] = x.k; });
      g.setAttribute('aP', new THREE.InstancedBufferAttribute(p, 3)); g.setAttribute('aC', new THREE.InstancedBufferAttribute(c, 3)); g.setAttribute('aK', dat); g.instanceCount = N;
      m = new THREE.Mesh(g, new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: u, transparent: true, depthWrite: true, depthTest: true, side: THREE.DoubleSide,
        vertexShader: GLSL_BASE + `in vec3 position,normal,aP,aK,aC; uniform mat4 projectionMatrix,viewMatrix; uniform vec3 uCam; uniform float uEsp,uAlto; out vec3 c; out float y;
        void main(){ if(aK.y<.0005){ gl_Position=vec4(2.,2.,2.,1.); c=vec3(0.); y=0.; return; } vec3 E=normalize(vec3(aP.z,0.,-aP.x)), Q=cross(aP,E); float g=aK.x*2.399963, r=uEsp*sqrt(aK.x); vec3 D=normalize(aP+(E*cos(g)+Q*sin(g))*r); float w=uEsp*.34*min(1.,aK.y*90.);
          vec3 P=D*(1.+position.y*aK.y*uAlto)+(E*position.x+Q*position.z)*w; vec3 n=normalize(E*normal.x+D*normal.y+Q*normal.z), L=normalize(normalize(uCam)+E*.55+Q*.25); float l=normal.y>.5?1.12:mix(.50,.98,max(0.,dot(n,L)*.5+.5)); y=position.y; c=aC*l*(aK.z>1.5?1.25:aK.z<.5?.42:1.); gl_Position=projectionMatrix*viewMatrix*vec4(P,1.); }`,
        fragmentShader: `precision highp float; in vec3 c; in float y; uniform float uA; out vec4 f; void main(){ f=vec4(c*mix(.55,1.,smoothstep(0.,.35,y)),uA); }` })); m.frustumCulled = false; m.renderOrder = 8; A.escena.add(m);
      A.sinNubes = true; A.sinProvincias = true; A.aplicar(); A.alfaFr = .6; A.rot.filtro = { ciudades: false, fisico: false }; A.rot.propias = nombres; motor.forzarDia = 1; motor.aire = .5; G.estilo({ uGris: .6, uBrillo: .38, uAmb: .03 });
      e = G.hud(`<h2></h2><p class="txt"></p><div class="chips"><button data-lista>${ico('puestos')}Ver los puestos</button><a data-leer target="_blank" rel="noopener" hidden>${ico('fuera')}Leer más</a></div><div class="pues" hidden></div><div class="chips secs"><button class="si" data-s="">Todas</button>${Object.entries(RUBRO).map(([k, t]) => `<button data-s="${k}"><i class="pt" style="--c:${t[2]}"></i>${esc(t[0])}</button>`).join('')}</div>`);
      e.onclick = ev => { const b = ev.target.closest('button'); if (!b) return; const d = b.dataset; if ('s' in d) { sec = d.s; if (sel && sec && sel.s !== sec) sel = null; e.querySelectorAll('.secs button').forEach(q => q.classList.toggle('si', q === b)); mueve = true; texto(); if (lista) tabla(); A.rot.t = 0; } else if ('lista' in d) { lista = !lista; tabla(); } else if (d.i) { lista = false; tabla(); elegir(L[d.i], true); } };
      pais = q; if (q) { const una = n && L.find(x => x.n === n && x.p === q.c) || n && L.find(x => x.n === n); if (una) elegir(una, true); else { texto(); C.volar({ lat: q.l[1] - 6, lon: q.l[0], ran: lim((q.tam || 10) * .045, .3, 1.8), inc: 45, rum: 0 }); } } else { texto(); C.volar({ lat: lim(C.lat, -35, 45), lon: C.lon, ran: Math.min(C.ran, C.entero * .9), inc: 28 }); }
    },
    paso(dt) {
      if (!m) return; u.uA.value = Math.min(1, u.uA.value + dt * 2); const s = lim(C.altura / 2.1, .03, 1.25); if (Math.abs(s - esc0) > .002) { esc0 = s; mueve = true; } u.uEsp.value = .034 * s; u.uAlto.value = Math.min(1.1, s * 1.15);
      if (!mueve) return; mueve = false; const k = dat.array, f = 1 - Math.exp(-dt * 7); let hay = false; for (const x of L) { const o = se(x) ? 1 : 0, d = o - x.h; if (d) { x.h = Math.abs(d) < .004 ? o : x.h + d * f; hay = true; } const j = x.i * 3; k[j + 1] = alto(x.v) * x.h; k[j + 2] = x === sel ? 2 : sel || pais && x.p !== pais.c ? .2 : 1; } dat.needsUpdate = true; motor.mover = 1; if (hay) { mueve = true; A.rot.t = Math.min(A.rot.t, .12); }
    },
    tap(l, x, y) {
      const r = A.rot.bajo(x, y); if (r?.x) { elegir(r.x, false); return; } let mejor = null, b = 22; const q = {}, w = {}, cam = C.cam.position;
      for (const t of L) { if (t.h < .5) continue; base(t, 0); if (a.dot(cam) < 1.02) continue; const p = aLL(a); C.proyecta(p.lat, p.lon, 1, q); C.proyecta(p.lat, p.lon, 1 + alto(t.v) * u.uAlto.value, w); if (!w.ok) continue; const dx = w.x - q.x, dy = w.y - q.y, s = lim(((x - q.x) * dx + (y - q.y) * dy) / (dx * dx + dy * dy || 1), 0, 1), d = Math.hypot(q.x + dx * s - x, q.y + dy * s - y); if (d < b) { b = d; mejor = t; } }
      if (mejor) elegir(mejor, false); else if (sel) elegir(null); else if (l) { const p = A.mundo.paisEn(l.lat, l.lon, .5)?.p, hay = p && L.some(t => t.p === p.c); pais = hay && p !== pais ? p : null; mueve = true; texto(); if (lista) tabla(); A.rot.t = 0; }
    },
    salir() { e && (e.onclick = null); if (m) { A.escena.remove(m); m.geometry.dispose(); m.material.dispose(); m = null; } }
  };
}
