// Personajes: casi 20.000 famosos en el lugar donde nacieron, por tipo y por época.
import * as THREE from '../lib/three.module.min.js';
import { GLSL_BASE } from './luz.js';
import { Reproductor } from './reproductor.js';
import { esc, ico } from './interfaz.js';
import { aVec, lim, num, distKm } from './geo.js';
import { TIPO, GRUPOS, trae, ano, vida, wiki, disco } from './gente.js';

const HASTA = 2020, EPOCAS = [[0, -1500], [.09, -600], [.2, 0], [.32, 1000], [.45, 1500], [.62, 1750], [.8, 1900], [.985, HASTA], [1.01, HASTA]]; // la barra va más despacio donde hay más gente
const enAno = x => { for (let i = 1; i < EPOCAS.length; i++) if (x <= EPOCAS[i][0]) { const [a, b] = EPOCAS[i - 1], [c, d] = EPOCAS[i]; return Math.round(b + (d - b) * (x - a) / (c - a)); } return HASTA; };
const COL = Object.fromEntries(Object.entries(TIPO).map(([k, t]) => [k, new THREE.Color().setStyle(t[2], THREE.LinearSRGBColorSpace)])), v = x => ({ value: x });

export function famosos(A, G) {
  const { motor, camara: C } = A; let O, S = [], total = 0, orden = [], pts, datos, J, e, gpo = '', T = null, Tv = null, sel = null, listo = 0, extra = null;
  const u = { uCam: A.planeta.u.uCam, uPx: v(1), uA: v(0), uLejos: v(1), uSel: v(-1), uCorte: v(0) }; // uCorte: de lejos se ven solo los lugares más destacados
  const tipo = p => p.k ||= p[6] || O[p[3] % 100]?.[2] || 'h', oficio = p => p[3] < 0 ? '' : O[p[3] % 100][p[3] >= 100 ? 1 : 0];
  const va = p => (!gpo || gpo.includes(tipo(p))) && (T === null || p[1] !== '' && p[1] <= T && (p[2] === 0 || p[2] !== '' && p[2] >= T));
  const calcular = () => {                                 // el más conocido de cada lugar, con los filtros puestos
    const tam = datos.tam.array, col = datos.col.array; orden = []; total = 0;
    S.forEach((s, i) => { let t = null, n = 0; for (const p of s[4]) if (va(p)) { n++; if (!t) t = p; } total += n; if (s.t !== t) { s.t = t; s.et = null; s.n = t ? t[0] : ''; s.sub = ''; if (t) { const c = COL[tipo(t)]; col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; } } s.c = n; tam[i * 2] = t ? lim((t[4] - 38) / 62, .02, 1) : 0; tam[i * 2 + 1] = Math.min(6, Math.log2(n + 1)); if (t) orden.push(s); });
    if (T !== null || gpo) orden.sort((a, b) => b.t[4] - a.t[4]); datos.tam.needsUpdate = datos.col.needsUpdate = true; A.rot.t = 0; motor.mover = 1;
  };
  const nombres = ({ r, b, cx, cy, cz, pon }) => { const top = r > 1.2 ? 90 : r > .4 ? 170 : 260; let n = 0; if (sel && !sel.pais) pon(sel, 'gente', 1999, 1); for (const s of orden) { if (s === sel || s.vx * cx + s.vy * cy + s.vz * cz < b) continue; pon(s, 'gente', 1000 + s.t[4] * 4, 1); if (++n > top) break; } };
  const ficha = (p, i) => {
    const k = tipo(p), of = oficio(p), edad = T !== null && T - p[1], url = `href="${wiki(p[0])}" target="_blank" rel="noopener"`, d = `${disco(TIPO, k)}<span><b>${esc(p[0])}</b><small>${esc([p[5] || of, T !== null ? (edad ? `tenía ${edad} ${edad === 1 ? 'año' : 'años'}` : 'acababa de nacer') : vida(p[1], p[2]), sel.pais ? sel.donde[i][0] : ''].filter(Boolean).join(' · '))}</small></span>`;
    return `<div class="per">${sel.pais ? `<button data-i="${i}">${d}</button><a ${url} aria-label="Leer sobre ${esc(p[0])} en Wikipedia">${ico('fuera')}</a>` : `<a class="todo" ${url}>${d}${ico('fuera')}</a>`}</div>`;
  };
  const delPais = p => { const l = []; for (const s of S) if (s[1] === p.c) for (const q of s[4]) l.push([q, s]); if (!l.length) return null; l.sort((a, b) => b[0][4] + (b[0][5] ? 8 : 0) - a[0][4] - (a[0][5] ? 8 : 0)); return { 0: p.n, 1: p.c, 2: p.l[1], 3: p.l[0], 4: l.map(x => x[0]), donde: l.map(x => x[1]), pais: true }; };
  const texto = () => {
    const q = J.q('.quien');
    if (sel) {
      const L = sel[4].filter(va), l = L.length ? L : sel[4], p = A.mundo.porIso[sel[1]], n = num(l.length); J.titulo(sel[0]); J.texto(sel.pais ? `<b>${n} ${l.length === 1 ? 'personaje' : 'personajes'}</b> de lo que hoy es ${esc(sel[0])}, del más al menos conocido.` : `${p ? esc(p.n) + '. ' : ''}${l.length > 1 ? `<b>${n} personajes</b>${T !== null ? ` vivían en ${ano(T)}` : ''}, del más al menos conocido.` : 'Tocá su nombre para leer más.'}`);
      if (sel.primero) l.sort((a, b) => (b === sel.primero) - (a === sel.primero)); q.hidden = false; q.innerHTML = l.slice(0, 80).map(x => ficha(x, sel.pais ? sel[4].indexOf(x) : 0)).join('') + (l.length > 80 ? `<p class="nota">Y ${num(l.length - 80)} más.</p>` : ''); q.scrollTop = 0; q.onclick = ev => { const b = ev.target.closest('button'); if (b) elegir(sel.donde[b.dataset.i], true, sel[4][b.dataset.i]); };
    } else {
      q.hidden = true; q.replaceChildren();
      if (T === null) { J.titulo('Personajes'); J.texto(`<b>${num(total)} famosos</b> en el lugar donde nacieron. Tocá un nombre o un punto, o dale a reproducir para verlos época por época.`); }
      else { J.titulo('Año ' + (T < 0 ? -T + ' a. C.' : T)); J.texto(total ? `<b>${num(total)} ${total === 1 ? 'personaje vivía' : 'personajes vivían'} en ese momento.</b> ${total > 3 ? 'Entre ellos, ' + esc(orden.slice(0, 3).map(s => s.t[0]).join(', ')) + '.' : esc(orden.map(s => s.t[0]).join(' y ')) + '.'}` : 'Todavía nadie de la lista.'); }
    }
    A.hoja.encuadrar();
  };
  const elegir = (s, vuela, primero) => {
    if (sel) sel.primero = null; sel = s; u.uSel.value = s ? S.indexOf(s) : -1; if (s && !s.pais) { s.primero = primero || null; if (s.primero || !s.t) { s.t = s.primero || s[4][0]; s.n = s.t[0]; s.et = null; } A.marcar({ lat: s[2], lon: s[3] }); if (J.anda) J.pausa(true); if (vuela) C.volar({ lat: s[2], lon: s[3], ran: lim(C.ran, .35, 1.1), inc: 20 }); } else A.marcar(null);
    texto(); A.rot.t = 0; motor.mover = 1;
  };
  const suma = s => { S.push(s); extra = s; };              // un lugar que no está en la lista general
  return {
    titulo: 'Personajes', async entrar({ pais = null, per = null, sitio = null } = {}) {
      const D = await trae('famosos.json'); if (G.activo !== this) return; O = D.o; S = D.l.slice(); let ir = null, quien = null;
      if (sitio) { ir = sitio; quien = per || null; } else if (per) { for (const s of S) { quien = s[4].find(p => p[0] === per[0]); if (quien) { ir = s; break; } } if (!ir && per[6] != null) { quien = [per[0], per[1], '', -1, 60, per[4], per[3]]; ir = S.find(s => distKm(s[2], s[3], per[6], per[7]) < 6); suma(ir = ir ? [...ir.slice(0, 4), [quien, ...ir[4]]] : [per[5], pais?.c || '', per[6], per[7], [quien]]); } }
      const N = S.length, pos = new Float32Array(N * 3), a = new THREE.Vector3(); S.forEach((s, i) => { aVec(s[2], s[3], 1, a); s.vx = a.x; s.vy = a.y; s.vz = a.z; s.et = s.t = null; pos.set([a.x, a.y, a.z], i * 3); });
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); datos = { tam: new THREE.BufferAttribute(new Float32Array(N * 2), 2), col: new THREE.BufferAttribute(new Float32Array(N * 3), 3) }; g.setAttribute('tam', datos.tam); g.setAttribute('col', datos.col);
      pts = new THREE.Points(g, new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: u, transparent: true, depthWrite: false, depthTest: false,
        vertexShader: GLSL_BASE + `in vec3 position,col; in vec2 tam; uniform mat4 projectionMatrix,viewMatrix; uniform vec3 uCam; uniform float uPx,uA,uLejos,uSel,uCorte; out vec4 c; out float s;
        void main(){ float f=smoothstep(0.,.05,dot(position,uCam)-1.); if(tam.x<=0.||f<=0.){ gl_Position=vec4(2.,2.,2.,1.); gl_PointSize=1.; c=vec4(0.); s=1.; return; }
          float el=abs(float(gl_VertexID)-uSel)<.5?1.:0., im=tam.x+tam.y*.028, ve=max(el,smoothstep(uCorte-.05,uCorte+.05,im)), k=mix(mix(6.5+tam.x*4.+tam.y*1.1, 2.6+im*im*11., smoothstep(.02,.2,uLejos)), 1.6+im*im*11., uLejos); if(ve<=0.){ gl_Position=vec4(2.,2.,2.,1.); gl_PointSize=1.; c=vec4(0.); s=1.; return; } s=(k*mix(.5,1.,ve)+el*6.)*uPx; gl_Position=projectionMatrix*viewMatrix*vec4(position*1.0012,1.); gl_PointSize=s+2.*uPx; c=vec4(col,f*uA*ve*mix(1.,.45+im*.6,uLejos)); }`,
        fragmentShader: `precision highp float; in vec4 c; in float s; out vec4 f; uniform float uPx; void main(){ float r=length(gl_PointCoord-.5)*(s+2.*uPx), R=s*.5; float a=clamp(R+.5*uPx-r,0.,1.); vec3 h=mix(c.rgb,vec3(1.),smoothstep(R*.55,0.,r)*.55); h=mix(h,c.rgb*.18,smoothstep(R-1.6*uPx,R-.4*uPx,r)*.75); f=vec4(h,a*min(1.,c.a)); if(f.a<.01) discard; }` })); pts.frustumCulled = false; pts.renderOrder = 9; A.escena.add(pts);
      A.sinNubes = true; A.sinProvincias = true; A.aplicar(); A.alfaFr = .6; A.rot.filtro = { ciudades: false, fisico: false }; A.rot.propias = nombres; motor.forzarDia = 1; motor.aire = .6; G.estilo({ uGris: .5, uBrillo: .40, uAmb: .03 });
      J = new Reproductor(A, G, { dur: 80, puntas: ['1500 a. C.', 'Todas las épocas'], anda: false, titulo: 'Personajes', cambia: x => { T = x >= .995 ? null : enAno(x); }, chips: GRUPOS.map(([n, k]) => ({ n, f: () => { gpo = k; J.marca(GRUPOS.findIndex(q => q[1] === k)); calcular(); texto(); } })) });
      e = J.e; const q = document.createElement('div'); q.className = 'quien'; q.hidden = true; J.q('.txt').after(q); J.ir(1); J.marca(0); Tv = T; calcular(); if (ir) elegir(ir, true, quien); else { texto(); if (pais) { const L = delPais(pais); if (L) elegir(L); C.volar({ lat: pais.l[1], lon: pais.l[0], ran: lim((pais.tam || 10) * .06, .3, 1.9) }); } else if (C.ran > C.entero * 1.05 || C.ran < .3) C.volar({ lat: lim(C.lat, -50, 50), lon: C.lon, ran: C.entero * .92 }); }
      J.alMover = () => { if (sel) elegir(null); };
    },
    paso(dt, t) {
      if (!J || !pts) return; J.paso(dt); if (J.anda && sel) elegir(null); u.uPx.value = motor.pxAct; u.uA.value = Math.min(1, u.uA.value + dt * 1.6); u.uLejos.value = lim((C.altura - .35) / 1.6, 0, 1); { const lleno = lim(orden.length / 2600, .12, 1); u.uCorte.value = lim((C.altura - .5) / 1.7, 0, 1) * .5 * lleno - .06; }
      if (T !== Tv && (t - listo > .2 || T === null)) { listo = t; Tv = T; calcular(); texto(); }
    },
    tap(l, x, y) {
      const r = A.rot.bajo(x, y); if (r && r[4]) { elegir(r, C.ran > 1.4); return; } if (!l) { if (sel) elegir(null); return; }
      let m = null, b = 26; const q = {}, w = aVec(l.lat, l.lon), cerca = Math.cos(Math.min(.5, C.ran * .16 + .01)); for (const s of orden) { if (s.vx * w.x + s.vy * w.y + s.vz * w.z < cerca) continue; C.proyecta(s[2], s[3], 1.0012, q); if (!q.ok) continue; const d = Math.hypot(q.x - x, q.y - y) - 2 - s.t[4] * .05; if (d < b) { b = d; m = s; } } if (m) elegir(m, C.ran > 1.4); else { const p = A.mundo.paisEn(l.lat, l.lon, .4)?.p, L = !sel && p && C.ran < 2.4 ? delPais(p) : null; if (L) elegir(L); else if (sel) elegir(null); }
    },
    salir() { if (pts) { A.escena.remove(pts); pts.geometry.dispose(); pts.material.dispose(); pts = null; } for (const s of S) { s.et = s.t = s.primero = null; } A.marcar(null); }
  };
}
