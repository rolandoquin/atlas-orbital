// Pinta países sobre el globo: el color entra por la frontera y se extiende hasta cubrirlos.
import * as THREE from '../lib/three.module.min.js';
import { GLSL_BASE } from './luz.js';
import { compila } from './cielo.js';
import { contornos, silueta } from './pieza.js';
import { aVec, lim, suave } from './geo.js';

const V = GLSL_BASE + /* glsl */`
in vec2 position; uniform mat4 projectionMatrix,viewMatrix; uniform vec4 uCaja; uniform vec3 uCam,uDe; uniform float uExag; uniform sampler2D uRel; out vec2 vU; out float vV,vD;
void main(){ vU=position; vec2 m=uCaja.xy+position*uCaja.zw; float lo=(m.x-.5)*2.*PI, la=atan(sinh(PI*(1.-2.*m.y))), c=cos(la); vec3 g=vec3(c*cos(lo),sin(la),-c*sin(lo));
  float a=max(textureLod(uRel,vec2(fract(m.x),m.y),0.).b*255.-128.,0.)/127.; vV=smoothstep(0.,.05*min(1.,length(uCam)-1.)+.004,dot(g,uCam)-1.); vD=distance(g,uDe);
  gl_Position=projectionMatrix*viewMatrix*vec4(g*(1.+a*a*8848.*uExag/6371000.+.0001),1.); }`;
const F = GLSL_BASE + /* glsl */`
in vec2 vU; in float vV,vD; out vec4 f; uniform sampler2D uMasc; uniform vec4 uA,uB; uniform float uR,uF,uLuz,uBorra,uOla,uFuerza;
void main(){ float m=texture(uMasc,vU).r*vV; if(m<.01) discard; float n=1.-smoothstep(.45,1.,textureLod(uMasc,vU,uBorra).r); // cerca del borde brilla más
  float k=1.-smoothstep(uR-uF,uR,vD), ola=uOla*k*smoothstep(uR-uF*2.6,uR-uF*.8,vD); vec4 c=mix(uA,uB,k); float a=min(c.a*(.62+.95*n),.92), z=max(ola*.8,uLuz*.7);
  f=vec4(mix(c.rgb,vec3(1.),z),max(a,z*.78*step(.001,max(uA.a,uB.a)))*m*uFuerza); if(f.a<.004) discard; }`;

export class Relleno {
  constructor(A) {
    this.A = A; this.r = A.motor.r; this.formas = new Map(); this.en = new Map(); this.cola = []; this.pide = new Map(); this.g = {}; this.x = document.createElement('canvas').getContext('2d');
    this.grupo = new THREE.Group(); A.escena.add(this.grupo);
    const e = new THREE.Scene(); this.base = this.#material(this.#uni()); e.add(new THREE.Mesh(this.#reja(32), this.base)); compila(this.r, e, A.camara.cam); // el sombreado queda listo antes de la primera ronda
  }
  #uni() { const v = x => ({ value: x }), P = this.A.planeta; return { uMasc: v(null), uCaja: v(new THREE.Vector4()), uCam: P.u.uCam, uExag: P.u.uExag, uRel: v(P.base.r), uDe: v(new THREE.Vector3()), uA: v(new THREE.Vector4()), uB: v(new THREE.Vector4()), uR: v(9), uF: v(.1), uLuz: v(0), uBorra: v(4), uOla: v(0), uFuerza: this.fuerza ||= v(1) }; }
  #material(uniforms) { return new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: V, fragmentShader: F, uniforms, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide }); }
  #reja(n) {                                              // malla que se apoya sobre la curva del planeta y su relieve
    if (this.g[n]) return this.g[n]; const p = new Float32Array((n + 1) ** 2 * 2), ix = new Uint16Array(n * n * 6); let k = 0;
    for (let y = 0; y <= n; y++) for (let x = 0; x <= n; x++) { p[k++] = x / n; p[k++] = y / n; } k = 0;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const a = y * (n + 1) + x, b = a + n + 1; ix[k++] = a; ix[k++] = b; ix[k++] = a + 1; ix[k++] = a + 1; ix[k++] = b; ix[k++] = b + 1; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 2)); g.setIndex(new THREE.BufferAttribute(ix, 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1); return this.g[n] = g;
  }
  // Silueta del país con sus partes grandes y las cercanas (Malasia entera, pero no Francia con sus islas lejanas)
  #forma(p) {
    let o = this.formas.get(p); if (o) return o; const cerca = new Set(this.A.mundo.piezas(p)), a0 = p.pol[0].area, pols = p.pol.filter(q => cerca.has(q) || q.area > a0 * .02), R = this.A.mundo.rect(pols), tam = Math.max(R.z, R.w) * 360;
    const M = this.A.movil ? (tam > 30 ? 768 : tam > 10 ? 512 : 320) : tam > 30 ? 1280 : tam > 10 ? 768 : 512, tiras = contornos(pols, R, M * 1.6); silueta(this.x, tiras, R, M);
    const t = new THREE.CanvasTexture(this.x.canvas); t.format = THREE.RedFormat; t.flipY = false; t.colorSpace = THREE.NoColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; this.r.initTexture(t);
    const orilla = []; let n = 0; for (const a of tiras) n += a.length / 2; const s = Math.max(1, Math.ceil(n / 90)); let i = 0; for (const a of tiras) for (let j = 0; j < a.length; j += 2) if (i++ % s === 0) orilla.push(aVec(a[j + 1], a[j]));
    this.formas.set(p, o = { t, R, orilla, n: tam > 22 ? 64 : 32, borra: Math.log2(M / 22) }); return o;
  }
  #pon(p) {
    const f = this.#forma(p), u = this.#uni(), m = new THREE.Mesh(this.#reja(f.n), this.#material(u)); u.uMasc.value = f.t; u.uCaja.value.set(f.R.x, f.R.y, f.R.z, f.R.w); u.uBorra.value = f.borra;
    m.frustumCulled = false; m.renderOrder = 2; this.grupo.add(m); return { p, m, u, f, luz: [] };
  }
  // Deja lista la forma de un país antes de que haga falta (una por cuadro)
  prepara(l) { for (const p of l) if (!this.formas.has(p) && !this.cola.includes(p)) this.cola.push(p); }
  // color: [r,g,b,alfa]; desde: vector por donde entra; espera y dura en segundos
  pinta(p, color, op = {}) {
    if (!this.formas.has(p)) { this.pide.set(p, [color, op]); if (!this.cola.includes(p)) this.cola.push(p); return; } const { desde = null, espera = 0, dura = 0 } = op;
    let e = this.en.get(p); if (e && e.id === color && !e.va) return; if (!e) { e = this.#pon(p); this.en.set(p, e); e.u.uB.value.set(color[0], color[1], color[2], 0); }
    e.va = false; e.id = color; const u = e.u, o = u.uDe.value; u.uA.value.copy(u.uB.value); if (u.uA.value.w === 0) u.uA.value.set(color[0], color[1], color[2], 0); u.uB.value.set(...color); if (color[3] === 0) { u.uB.value.x = u.uA.value.x; u.uB.value.y = u.uA.value.y; u.uB.value.z = u.uA.value.z; }
    if (desde) o.copy(desde); else o.set(p.vx, p.vy, p.vz); let R = 0; for (const q of e.f.orilla) R = Math.max(R, q.distanceTo(o)); e.R = R * 1.02 + .002; u.uF.value = desde ? R * .20 + .003 : R * 1.6 + .01; u.uOla.value = desde ? 1 : 0; e.t = -espera; e.d = dura || (desde ? lim(.55 + R * .7, .55, 1.15) : .34); u.uR.value = -1;
  }
  quita(p) { this.pide.delete(p); const e = this.en.get(p); if (e && !e.va) { this.pinta(p, [0, 0, 0, 0]); e.va = true; } }
  destello(p, espera = 0) { this.en.get(p)?.luz.push(-espera); }
  vacia() { this.pide.clear(); for (const p of [...this.en.keys()]) this.quita(p); if (this.formas.size > 50) for (const [p, f] of this.formas) { if (this.en.has(p)) continue; f.t.dispose(); this.formas.delete(p); if (this.formas.size <= 30) break; } }
  paso(dt) {
    this.fuerza.value = .50 + .50 * suave(.06, .55, this.A.camara.altura); // de cerca el color se aclara para que se vea el terreno
    if (this.cola.length) { const p = this.cola.shift(); this.#forma(p); const q = this.pide.get(p); if (q) { this.pide.delete(p); this.pinta(p, ...q); } } // una forma por cuadro: así no corta el movimiento
    for (const [p, e] of this.en) {
      const u = e.u; u.uRel.value = this.A.planeta.base.r; if (e.t < e.d) { e.t += dt; const k = lim(e.t / e.d, 0, 1); u.uR.value = e.t <= 0 ? -1 : (1 - (1 - k) ** 1.7) * (e.R + u.uF.value * 2.7); if (k >= 1) { u.uA.value.copy(u.uB.value); u.uR.value = 9; if (e.va) { this.grupo.remove(e.m); e.m.material.dispose(); this.en.delete(p); continue; } } }
      let l = 0; if (e.luz.length) { e.luz = e.luz.map(x => x + dt).filter(x => x < .7); for (const x of e.luz) if (x > 0) l = Math.max(l, Math.sin(Math.min(1, x / .7) ** .55 * Math.PI)); } u.uLuz.value = l; e.m.visible = u.uA.value.w + u.uB.value.w > 0;
    }
  }
  fin() { this.base.dispose(); for (const e of this.en.values()) e.m.material.dispose(); for (const f of this.formas.values()) f.t.dispose(); for (const n in this.g) this.g[n].dispose(); this.en.clear(); this.formas.clear(); this.cola = []; this.A.escena.remove(this.grupo); }
}
