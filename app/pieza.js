// Levanta un país del planeta como si fuera una pieza de rompecabezas, y permite moverlo por el globo.
import * as THREE from '../lib/three.module.min.js';
import { GLSL_BASE } from './luz.js';
import { Trazos } from './lineas.js';
import { RAD, aVec, lim, mercY, suave, angulo } from './geo.js';

const CORTE = (a, b, c, d) => (Math.abs(a) > 179.98 && Math.abs(c) > 179.98) || (b < -89.5 && d < -89.5);
const base = (lat, lon) => { const a = lat * RAD, o = lon * RAD; return new THREE.Matrix3().set(-Math.sin(o), -Math.sin(a) * Math.cos(o), Math.cos(a) * Math.cos(o), 0, Math.cos(a), Math.sin(a), -Math.cos(o), Math.sin(a) * Math.sin(o), -Math.cos(a) * Math.sin(o)); };

// Bordes con el detalle justo: los puntos que caen casi encima de otro no se ven y se saltan
export function contornos(pols, R, n) {
  const tol = Math.max(R.z, R.w) * 360 / n, tiras = [], a0 = pols[0].area;
  for (const o of pols) { if (o.area < a0 * 1e-5 && pols.length > 60) continue; for (const a of o.anillos) { const n = a.length, t = new Float32Array(n); let k = 0, x = 1e9, y = 1e9; for (let i = 0; i < n; i += 2) { const dx = a[i] - x, dy = a[i + 1] - y; if (i + 2 < n && dx * dx + dy * dy < tol * tol) continue; t[k++] = x = a[i]; t[k++] = y = a[i + 1]; } if (k >= 8) tiras.push(t.subarray(0, k)); } }
  return tiras;
}
// Dibuja en blanco sobre negro la forma del país dentro de su caja Mercator; devuelve el tamaño
export function silueta(x, tiras, R, M) {
  const w = R.z > R.w ? M : Math.max(64, Math.round(M * R.z / R.w)), h = R.z > R.w ? Math.max(64, Math.round(M * R.w / R.z)) : M, kx = w / R.z, x0 = (.5 - R.x) * kx, sx = kx / 360, ky = h / R.w;
  x.canvas.width = w; x.canvas.height = h; x.fillStyle = '#000'; x.fillRect(0, 0, w, h); x.fillStyle = '#fff'; x.beginPath();
  for (const a of tiras) { for (let i = 0; i < a.length; i += 2) { const X = a[i] * sx + x0 + (R.cruza && a[i] < 0 ? kx : 0), Y = (mercY(a[i + 1]) - R.y) * ky; i ? x.lineTo(X, Y) : x.moveTo(X, Y); } x.closePath(); } x.fill('evenodd'); return [w, h];
}

export class Pieza {
  constructor(motor, mundo) {
    this.m = motor; this.mundo = mundo; const P = motor.planeta, v = x => ({ value: x }); this.P = P; this.k = 0; this.obj = 0;
    this.linea = new Trazos(P, { color: [1, .42, .24, 1], ancho: 2.6, orden: 12 }); this.linea.u.uGiro = this.linea.malla.material.uniforms.uGiro = P.uGiro2; this.linea.u.uSube = this.linea.malla.material.uniforms.uSube = P.uSube; motor.escena.add(this.linea.malla);
    this.uP = { uSube: P.uSube, uGiro: P.uGiro2, uExag: P.u.uExag, uRel: v(P.base.r), uSol: P.u.uSol, uSel: P.u.uSel, uSeco: P.u.uSeco };
    this.pared = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.RawShaderMaterial({
      glslVersion: THREE.GLSL3, side: THREE.DoubleSide, transparent: true, uniforms: this.uP,
      vertexShader: GLSL_BASE + `in vec3 position; in vec2 lado; uniform mat4 projectionMatrix,viewMatrix; uniform mat3 uGiro; uniform float uSube,uExag; uniform sampler2D uRel; out float t; out vec3 n;
      void main(){ vec2 r=position.xy*.01745329252; float c=cos(r.y); vec3 g=vec3(c*cos(r.x),sin(r.y),-c*sin(r.x)); vec3 e=vec3(-sin(r.x),0.,-cos(r.x)), no=cross(g,e);
        float m=.5-log(tan(.78539816339+clamp(r.y,-1.48,1.48)*.5))/(2.*PI), v=textureLod(uRel,vec2(position.x/360.+.5,m),0.).b*255., a=max(v-128.,0.)/127.;
        t=position.z; n=uGiro*(e*lado.x+no*lado.y); gl_Position=projectionMatrix*viewMatrix*vec4(uGiro*g*(1.+a*a*8848.*uExag/6371000.+uSube*t-(1.-t)*.002),1.); }`,
      fragmentShader: GLSL_BASE + `in float t; in vec3 n; out vec4 f; uniform vec3 uSol; uniform float uSel;
      void main(){ float l=.42+.58*abs(dot(normalize(n),normalize(uSol+vec3(.3,.5,.2)))); vec3 c=mix(vec3(.10,.035,.02),vec3(.52,.20,.10),smoothstep(0.,.75,t)); c=mix(c,vec3(.80,.55,.38),smoothstep(.80,.84,t)); c*=.86+.14*sin(t*22.); f=vec4(aPantalla(c*l*1.5),min(1.,uSel*3.)); }`
    })); this.pared.frustumCulled = false; this.pared.renderOrder = 5; this.pared.visible = false; motor.escena.add(this.pared);
    this.lienzo = document.createElement('canvas'); motor.capas.push((dt, t) => this.#paso(dt, t));
  }
  // Se reparte en tres cuadros (silueta, contorno, paredes) para que tocar un país no corte el movimiento
  levantar(p, q) {
    const pols = this.mundo.piezas(p, q), R = this.mundo.rect(pols); this.pais = p; this.pols = pols; this.rect = R; this.P.uGiro2.value.identity(); this.obj = 1; this.k = Math.min(this.k, .25); this.prog = 0; this.uP.uRel.value = this.P.base.r;
    const c = q || pols[0], b = c.caja; this.c0 = { lat: (b[1] + b[3]) / 2, lon: (b[0] + b[2]) / 2 }; this.c1 = { ...this.c0 };
    const tiras = contornos(pols, R, 1700);
    this.linea.malla.visible = this.pared.visible = false; this.lista = false; this.pasos = [() => this.#silueta(tiras, R), () => { this.linea.poner(tiras, { normal: true, filtro: CORTE }); this.linea.malla.visible = false; }, () => { this.#paredes(tiras); this.lista = true; }];
  }
  #silueta(tiras, R) {
    const [w, h] = silueta(this.lienzo.getContext('2d'), tiras, R, this.m.movil ? 768 : 1536);
    if (this.tex) this.tex.dispose(); const t = this.tex = new THREE.CanvasTexture(this.lienzo); t.flipY = false; t.colorSpace = THREE.NoColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
    this.P.u.uMasc.value = t; this.P.u.uMascR.value.set(R.x, R.y, R.z, R.w); this.P.u.uMascT.value.set(w, h);
  }
  #paredes(tiras) {
    let n = 0; for (const a of tiras) n += a.length / 2 - 1; const pos = new Float32Array(n * 12), lad = new Float32Array(n * 8), ix = new Uint32Array(n * 6); let k = 0;
    for (const a of tiras) for (let i = 0; i + 3 < a.length; i += 2) {
      const x0 = a[i], y0 = a[i + 1], x1 = a[i + 2], y1 = a[i + 3]; if (CORTE(x0, y0, x1, y1)) continue; const c = Math.cos((y0 + y1) / 2 * RAD), dx = (x1 - x0) * c, dy = y1 - y0, l = Math.sqrt(dx * dx + dy * dy) || 1, p = k * 12, q = k * 8, r = k * 6, v = k * 4;
      pos[p] = pos[p + 6] = x0; pos[p + 1] = pos[p + 7] = y0; pos[p + 3] = pos[p + 9] = x1; pos[p + 4] = pos[p + 10] = y1; pos[p + 8] = pos[p + 11] = 1; for (let j = 0; j < 8; j += 2) { lad[q + j] = dy / l; lad[q + j + 1] = -dx / l; }
      ix[r] = v; ix[r + 1] = v + 1; ix[r + 2] = v + 2; ix[r + 3] = v + 2; ix[r + 4] = v + 1; ix[r + 5] = v + 3; k++;
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos.subarray(0, k * 12), 3)); g.setAttribute('lado', new THREE.BufferAttribute(lad.subarray(0, k * 8), 2)); g.setIndex(new THREE.BufferAttribute(ix.subarray(0, k * 6), 1)); this.pared.geometry.dispose(); this.pared.geometry = g;
  }
  bajar() { this.obj = 0; this.llevada = false; }
  mover(lat, lon) { this.c1 = { lat: lim(lat, -84, 84), lon }; this.P.uGiro2.value.copy(base(this.c1.lat, this.c1.lon)).multiply(base(this.c0.lat, this.c0.lon).transpose()); this.llevada = true; }
  // ¿Este punto del globo cae sobre la pieza (donde esté ahora)?
  sobre(lat, lon) {
    if (!this.pais || !this.obj) return false; const v = aVec(lat, lon).applyMatrix3(this.P.uGiro2.value.clone().transpose()), la = Math.asin(lim(v.y, -1, 1)) / RAD, lo = Math.atan2(-v.z, v.x) / RAD;
    return this.pols.some(q => { const c = q.caja; return lo >= c[0] - .2 && lo <= c[2] + .2 && la >= c[1] - .2 && la <= c[3] + .2 && this.mundo.constructor.dentro(q.anillos[0], lo, la); });
  }
  // Radio angular de la pieza, para encuadrarla
  get radio() { let r = .01; for (const q of this.pols) { const c = q.caja; for (const [x, y] of [[c[0], c[1]], [c[2], c[1]], [c[0], c[3]], [c[2], c[3]], [(c[0] + c[2]) / 2, c[1]], [(c[0] + c[2]) / 2, c[3]]]) r = Math.max(r, angulo(this.c0.lat, this.c0.lon, y, x)); } return r; }
  #paso(dt, t) {
    if (this.pasos?.length) { this.pasos.shift()(); this.m.mover = 1; if (!this.lista) { this.m.rectPieza = this.k > .004 ? this.rect : null; this.P.u.uSel.value = this.k = Math.min(this.k, .02); this.pared.visible = this.linea.malla.visible = false; return; } }
    const d = this.obj - this.k; if (!d && !this.k) { this.m.rectPieza = null; this.pared.visible = this.linea.malla.visible = false; return; }
    this.k = Math.abs(d) < .002 ? this.obj : this.k + d * (1 - Math.exp(-dt * (this.obj ? 5.2 : 8))); this.prog = Math.min(1.02, (this.prog || 0) + dt / 1.1);
    const a = this.m.camara.altura, alto = lim(a * .042, .0035, .055) * (this.llevada ? 1.25 : 1), reb = this.obj ? 1 + Math.sin(Math.min(1, this.k) * Math.PI) * .22 : 1;
    this.P.uSube.value = alto * this.k * reb; this.P.u.uSel.value = this.k; this.m.rectPieza = this.k > .004 ? this.rect : null; this.pared.visible = this.k > .01; this.linea.malla.visible = this.k > .01;
    this.linea.u.uProg.value = this.prog >= 1 ? 2 : this.prog; this.linea.u.uBrilla.value = this.prog >= 1 ? .55 : 0; this.linea.u.uColor.value.w = Math.min(1, this.k * 1.6); this.linea.alDia(this.m.w, this.m.h, this.m.pxAct, t); if (d) this.m.mover = 1;
  }
}
