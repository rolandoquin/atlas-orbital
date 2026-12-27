// El avión del modo Volar: un modelo armado con cuentas, sin archivos, que se dibuja encima del planeta con la luz del lugar.
import * as THREE from '../lib/three.module.min.js';
import { GLSL_BASE, GLSL_AIRE } from './luz.js';
import { lim, suave, RAD } from './geo.js';

const v = x => ({ value: x });
// pintura: color y tipo (0 chapa, 1 vidrio, 2 motor encendido, 3 luz de navegación)
const BLANCO = [.80, .83, .87, 0], GRIS = [.20, .23, .27, 0], PANZA = [.34, .39, .45, 0], NARANJA = [.80, .085, .015, 0], OSCURO = [.030, .034, .040, 0], VIDRIO = [.010, .022, .045, 1], FUEGO = [1, .42, .10, 2], ROJA = [1, .05, .03, 3], VERDE = [.05, 1, .25, 3];

function modelo() {
  const P = [], N = [], K = [], T = [];
  const punto = (p, n, k) => { P.push(...p); N.push(...n); K.push(...k); }, cruz = (a, b, c) => { const x = b.map((q, i) => q - a[i]), y = c.map((q, i) => q - a[i]), n = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]], l = Math.hypot(...n) || 1; return n.map(q => q / l); };
  const tri = (a, b, c, k) => { const n = cruz(a, b, c); for (const p of [a, b, c]) punto(p, n, k); }, cara = (a, b, c, d, k) => { tri(a, b, c, k); tri(a, c, d, k); };
  // cuerpo de sección ovalada: anillos [z, x, y, ancho, alto, color de arriba, color de abajo]
  const tubo = (A, n, tapa) => {
    const q = (a, i) => { const t = i / n * 2 * Math.PI; return [a[1] + Math.sin(t) * a[3], a[2] + Math.cos(t) * a[4], a[0]]; }, nn = (j, i) => { const a = A[Math.max(0, j - 1)], b = A[Math.min(A.length - 1, j + 1)], m = q(A[j], i), m1 = q(A[j], i + .5), m0 = q(A[j], i - .5), u = [m1[0] - m0[0], m1[1] - m0[1], 0], w = q(b, i).map((x, k) => x - q(a, i)[k]); let r = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; const l = Math.hypot(...r) || 1, s = r[0] * (m[0] - A[j][1]) + r[1] * (m[1] - A[j][2]) < 0 ? -1 : 1; return r.map(x => x / l * s); };
    for (let j = 0; j + 1 < A.length; j++) for (let i = 0; i < n; i++) { const alto = Math.cos((i + .5) / n * 2 * Math.PI) > -.25, k = A[j][alto ? 5 : 6]; const a = [j, i], b = [j, i + 1], c = [j + 1, i + 1], d = [j + 1, i]; for (const [J, I] of [a, b, c, a, c, d]) punto(q(A[J], I), nn(J, I), k); }
    if (tapa) { const a = A.at(-1); for (let i = 0; i < n; i++) tri([a[1], a[2], a[0] - .05], q(a, i), q(a, i + 1), tapa); }
  };
  // plano con espesor (alas, timones): borde de adelante y de atrás en la raíz y en la punta
  const plano = (r0, r1, p1, p0, e0, e1, dir, k, kb) => { const d = (p, e) => p.map((x, i) => x + dir[i] * e), m = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t), rm = m(r0, r1, .36), pm = m(p0, p1, .36); cara(r0, p0, d(pm, e1), d(rm, e0), k); cara(d(rm, e0), d(pm, e1), p1, r1, k); cara(r0, d(rm, -e0), d(pm, -e1), p0, kb); cara(d(rm, -e0), r1, p1, d(pm, -e1), kb); tri(p0, d(pm, -e1), d(pm, e1), k); tri(d(pm, e1), d(pm, -e1), p1, k); };
  const L = (z, r, y = 0, a = BLANCO, b = PANZA) => [z, 0, y, r * 1.02, r * .92, a, b];
  tubo([L(-8.6, .02, -.10, GRIS, GRIS), L(-8.2, .16, -.09, GRIS, GRIS), L(-7.3, .37, -.05, GRIS, GRIS), L(-6.9, .45, -.03), L(-5.6, .66), L(-4.2, .82, .02), L(-2.4, .93, .03), L(.2, .98, .02), L(2.8, .96), L(5, .82, -.02), L(6.5, .55, -.02)], 20);
  tubo([[-5.7, 0, .50, .05, .04, VIDRIO, VIDRIO], [-5.2, 0, .62, .30, .26, VIDRIO, VIDRIO], [-4.3, 0, .74, .41, .43, VIDRIO, VIDRIO], [-3.3, 0, .78, .40, .43, VIDRIO, VIDRIO], [-2.2, 0, .76, .30, .28, BLANCO, BLANCO], [-.6, 0, .74, .16, .22, BLANCO, BLANCO], [1.6, 0, .72, .08, .16, BLANCO, BLANCO]], 14);
  for (const s of [-1, 1]) {
    tubo([[-2.6, s * .98, -.08, .30, .42, GRIS, GRIS], [-2.5, s * .98, -.08, .40, .50, BLANCO, PANZA], [0, s * .92, -.08, .46, .54, BLANCO, PANZA], [4.2, s * .72, -.04, .50, .52, BLANCO, PANZA], [6.6, s * .62, -.02, .44, .44, GRIS, GRIS], [7.6, s * .60, -.02, .36, .36, OSCURO, OSCURO]], 14, FUEGO);
    const x = a => s * a, or = s > 0 ? a => a : a => a, w = (r0, r1, p1, p0, e0, e1, dir, k, kb) => s > 0 ? plano(r0, r1, p1, p0, e0, e1, dir, k, kb) : plano(r0, r1, p1, p0, e0, e1, dir, k, kb);
    w([x(1.0), -.05, -2.1], [x(1.0), -.05, 4.7], [x(5.3), -.02, 5.05], [x(5.3), -.02, 2.75], .17, .055, [0, 1, 0], BLANCO, PANZA); // ala
    w([x(5.3), -.02, 2.75], [x(5.3), -.02, 5.05], [x(6.35), 0, 5.15], [x(6.35), 0, 3.55], .055, .03, [0, 1, 0], NARANJA, NARANJA); // punta del ala
    w([x(.95), .0, 5.5], [x(.95), .0, 7.5], [x(3.0), .02, 8.05], [x(3.0), .02, 7.15], .08, .03, [0, 1, 0], BLANCO, PANZA); // timón de profundidad
    w([x(.92), .35, 3.9], [x(.92), .35, 6.9], [x(1.55), 2.15, 7.25], [x(1.55), 2.15, 5.65], .08, .04, [s, -.35, 0], BLANCO, BLANCO); // deriva
    w([x(1.55), 2.15, 5.65], [x(1.55), 2.15, 7.25], [x(1.76), 2.75, 7.35], [x(1.76), 2.75, 6.2], .04, .03, [s, -.35, 0], NARANJA, NARANJA);
    const z = s > 0 ? VERDE : ROJA, c = [x(6.4), .01, 3.9]; for (const [a, b] of [[[0, .09, 0], [0, 0, .26]], [[0, 0, .26], [0, -.09, 0]], [[0, -.09, 0], [0, 0, -.26]], [[0, 0, -.26], [0, .09, 0]]]) { tri([c[0] + s * .1, c[1], c[2]], c.map((q, i) => q + a[i]), c.map((q, i) => q + b[i]), z); tri([c[0] - s * .1, c[1], c[2]], c.map((q, i) => q + a[i]), c.map((q, i) => q + b[i]), z); }
  }
  // franja naranja del lomo
  cara([-.10, 1.0, -1.9], [.10, 1.0, -1.9], [.06, .94, 5.2], [-.06, .94, 5.2], NARANJA);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('tinta', new THREE.Float32BufferAttribute(K, 4)); return g;
}
// Cintas de vapor que salen de las puntas de las alas, y rayas de velocidad
function cintas() {
  const p = [], ix = [], n = 18; for (const s of [-1, 1]) { const b = p.length / 4; for (let i = 0; i <= n; i++) for (const l of [-1, 1]) p.push(s, i / n, l, 0); for (let i = 0; i < n; i++) { const a = b + i * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
  let sem = 5; const az = () => (sem = (sem * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 44; i++) { const a = p.length / 4, x = az(), y = az(); for (const [u, l] of [[0, -1], [0, 1], [1, -1], [1, 1]]) p.push(x, u, l, y + 1); ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p.filter((_, i) => i % 4 < 3), 3)); g.setAttribute('az', new THREE.Float32BufferAttribute(p.filter((_, i) => i % 4 === 3), 1)); g.setIndex(ix); return g;
}

export function avion(motor, C) {
  const esc = new THREE.Scene(), cam = new THREE.PerspectiveCamera(40, 1, 1, 400), G = new THREE.Group(), u = { uL: v(new THREE.Vector3()), uU: v(new THREE.Vector3(0, 1, 0)), uP: v(new THREE.Vector3(1, 0, 0)), uSol: v(new THREE.Vector3(1, 0, 0)), uMot: v(1), uT: v(0), uA: v(0) };
  const m = new THREE.Mesh(modelo(), new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: u, side: THREE.DoubleSide,
    vertexShader: GLSL_BASE + GLSL_AIRE + `in vec3 position,normal; in vec4 tinta; uniform mat4 projectionMatrix,modelViewMatrix; uniform mat3 normalMatrix; uniform vec3 uP,uSol; out vec3 n,p,sc; out vec4 k;
      void main(){ vec4 q=modelViewMatrix*vec4(position,1.); p=q.xyz; n=normalMatrix*normal; k=tinta; float mu=dot(normalize(uP),uSol); sc=solEn(uP,uSol)*smoothstep(-.10,.06,mu); gl_Position=projectionMatrix*q; }`,
    fragmentShader: GLSL_BASE + `in vec3 n,p,sc; in vec4 k; out vec4 f; uniform vec3 uL,uU,uP,uSol; uniform float uMot,uT;
      void main(){
        vec3 N=normalize(n), Vi=normalize(-p); if(dot(N,Vi)<0.) N=-N; float mu=dot(normalize(uP),uSol), dia=smoothstep(-.16,.20,mu), arr=.5+.5*dot(N,uU), d=max(dot(N,uL),0.);
        vec3 cielo=mix(vec3(.030,.045,.085),vec3(.23,.34,.52),dia), suelo=mix(vec3(.050,.034,.020),vec3(.20,.17,.13),dia), amb=mix(suelo,cielo,arr); // luz del cielo por arriba y del terreno por abajo
        vec3 c=k.rgb*(sc*d*1.75+amb*1.15), H=normalize(uL+Vi); float fr=pow(1.-max(dot(N,Vi),0.),4.), vid=step(.5,k.a)*step(k.a,1.5), e=max(dot(N,H),0.);
        c+=sc*(pow(e,mix(60.,420.,vid))*mix(.35,2.2,vid)); vec3 r=reflect(-Vi,N); c+=mix(suelo,cielo*1.5,smoothstep(-.15,.25,dot(r,uU)))*mix(.05+.30*fr,.30+.70*fr,vid);
        if(k.a>1.5&&k.a<2.5) c=mix(vec3(.05),k.rgb*2.4,uMot); if(k.a>2.5) c=k.rgb*(.25+3.*step(fract(uT*.8),.16)+1.2*(1.-dia));
        f=vec4(aPantalla(revelar(c)),1.); }` }));
  const ue = { uA: v(0), uR: v(0), uT: v(0), uC: v(new THREE.Vector2()), uB: v(new THREE.Vector3(.9, .95, 1)) }, est = new THREE.Mesh(cintas(), new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: ue, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: `precision highp float; in vec3 position; in float az; uniform mat4 projectionMatrix,modelViewMatrix; uniform float uA,uR,uT; uniform vec2 uC; out float a; out float l;
      void main(){ l=position.z; float t=position.y;
        if(az<.5){ float z=t*46.; vec3 p=vec3(position.x*6.38+uC.x*t*t*9.,.02+uC.y*t*t*7.+position.z*(.025+t*.16),4.4+z); p.x+=position.z*(.03+t*.20); a=uA*pow(1.-t,1.6)*smoothstep(0.,.03,t)*.75; gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }
        else { float an=position.x*6.2832*7., r=9.+fract(az*7.31)*26., z=-150.+mod(fract(az*13.7)*170.+uT*210.,170.); vec3 p=vec3(cos(an)*r,sin(an)*r*.8,z+t*13.); a=uR*(1.-t)*smoothstep(-150.,-90.,z)*.30; vec4 q=projectionMatrix*vec4(p,1.); vec4 q2=projectionMatrix*vec4(p+vec3(0.,0.,.5),1.); vec2 d=normalize(q2.xy/q2.w-q.xy/q.w+1e-5); q.xy+=vec2(-d.y,d.x)*position.z*.0016*q.w; gl_Position=q; } }`,
    fragmentShader: `precision highp float; in float a,l; out vec4 f; uniform vec3 uB; void main(){ f=vec4(uB,a*(1.-l*l)); if(f.a<.004) discard; }` }));
  m.frustumCulled = est.frustumCulled = false; est.renderOrder = 2; G.add(m, est); G.rotation.order = 'YXZ'; esc.add(G); let ex = 0, ey = 0;
  const o = {
    ver: false, entra: 0, dt: .016,
    // actitud del avión respecto de la cámara
    pose(rol, cab, x, y, w, ala) {
      const dt = this.dt, k = 1 - Math.exp(-dt * 4); this.entra = Math.min(1, this.entra + dt / 1.3); const s = 1 - (1 - this.entra) ** 3; ex += (x - ex) * k; ey += (y - ey) * k; const ancho = C.w < C.h, D = ancho ? 98 : 74; u.uT.value += dt; ue.uT.value = u.uT.value;
      G.rotation.set(cab + ey * .10 + Math.sin(u.uT.value * 1.3) * .006, -ex * .16, -rol + Math.sin(u.uT.value * .9) * .010); G.position.set(ex * (ancho ? 3.2 : 9), (ancho ? -7.2 : -5.2) + ey * 2.6 - (1 - s) * 20 + Math.sin(u.uT.value * 1.1) * .10, -D + (1 - s) * 40);
      u.uMot.value = lim(.35 + w * .4, 0, 1.3); ue.uA.value = s * Math.max(suave(.45, .95, Math.abs(ala)), w > 2 ? .55 : 0); ue.uR.value = s * suave(1.6, 3, w); ue.uC.value.set(-ex * .9, -ey * .9);
    },
    dibuja(r) {
      if (!this.ver) return; const c = C.cam; cam.fov = c.fov * .94; cam.aspect = c.aspect; if (c.view?.enabled) cam.setViewOffset(c.view.fullWidth, c.view.fullHeight, c.view.offsetX, c.view.offsetY, c.view.width, c.view.height); else cam.clearViewOffset(); cam.updateProjectionMatrix();
      u.uL.value.copy(motor.solV).transformDirection(c.matrixWorldInverse); u.uP.value.copy(c.position); u.uSol.value.copy(motor.solV); u.uU.value.copy(c.position).normalize().transformDirection(c.matrixWorldInverse); const d = lim(motor.solV.dot(c.position) * 3 + .35, .16, 1); ue.uB.value.set(.92 * d, .95 * d, d); r.clearDepth(); r.render(esc, cam);
    },
    fin() { motor.encima = null; m.geometry.dispose(); m.material.dispose(); est.geometry.dispose(); est.material.dispose(); }
  };
  motor.encima = r => o.dibuja(r); motor.r.compile(esc, cam); return o;
}
