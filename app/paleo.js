// La Tierra en el pasado remoto: cada placa se gira hasta donde estaba, con el terreno de hoy pintado encima.
import * as THREE from '../lib/three.module.min.js';
import { GLSL_BASE, GLSL_AIRE, RUIDO } from './luz.js';
import { compila } from './cielo.js';
import { abrir } from './trozos.js';
import { b64, lim, RAD, DEG, envLon } from './geo.js';

const v = x => ({ value: x });
// Latitud desde la que hay hielo en cada época (91: sin hielo en los polos; 0: el planeta entero congelado)
const FRIO = [[0, 91], [34, 91], [255, 91], [270, 72], [300, 58], [328, 66], [345, 91], [439, 91], [444, 63], [449, 91], [632, 91], [636, 0], [649, 0], [653, 62], [657, 62], [661, 0], [716, 0], [721, 68], [750, 86]];
export const hieloEn = t => { for (let i = 1; i < FRIO.length; i++) if (t <= FRIO[i][0]) { const [a, x] = FRIO[i - 1], [b, y] = FRIO[i]; return x + (y - x) * (t - a) / (b - a); } return 86; };
const LUZ = GLSL_BASE + GLSL_AIRE + /* glsl */`
uniform vec3 uCam,uSol,uImp,uTono; uniform float uEdad,uHielo,uT,uAireF,uFrente,uBrasa,uFuego,uBola,uPolvo,uManto,uSolF; uniform mat4 projectionMatrix,viewMatrix;`;
const VISTA = /* glsl */`
void bruma(vec3 g, out vec3 luz, out vec3 pasa){ vec3 d=g-uCam; float t=length(d); d/=t; vec2 k=corteAire(uCam,d); if(k.y<k.x){ luz=vec3(0.); pasa=vec3(1.); } else aire(uCam,d,min(k.x,t),t,uSol,6,luz,pasa); }`;
const TINTE = /* glsl */`
float helado(vec3 g){ if(uHielo<1.) return 1.; float la=abs(asin(clamp(g.y,-1.,1.)))*57.29578, n=fbm3(g*5.)*15.-7.; return smoothstep(uHielo-1.5,uHielo+4.,la+n); }
vec3 final(vec3 c, vec3 g, vec3 N, float agua, vec3 vLuz, vec3 vPasa){
  vec3 V=normalize(uCam-g); float mu=dot(g,uSol), nl=dot(N,uSol), dia=smoothstep(-.035,.14,mu), dif=mix(max(nl,0.),max(mu,0.),.18)*dia, ca=1.-max(dot(g,V),0.); ca*=ca; vec3 so=solEn(g,uSol);
  vec3 col=c*(so*dif*uSolF+vec3(.075,.10,.15)*smoothstep(-.24,.22,mu)+.05);
  if(agua>.01){ float br=max(dot(normalize(mix(N,g,.7)),normalize(uSol+V)),0.), o=smoothstep(.30,.72,fbm3(g*vec3(7.,19.,7.)+3.)); col+=so*agua*dia*pow(br,40.)*(.010+.016*o); col+=agua*pow(1.-max(dot(g,V),0.),4.)*vec3(.05,.10,.19)*dia*.8; }
  col+=c*vec3(.10,.15,.28)*(1.-smoothstep(-.13,.05,mu))*.8;
  if(uFrente>0.){ float an=acos(clamp(dot(g,uImp),-1.,1.)), n=fbm3(g*7.+vec3(0.,uT*.04,0.)), n2=fbm3(g*31.), d=uFrente-an+(n-.5)*.22;
    float ma=smoothstep(.115,.018,an+(n-.5)*.06)*uManto; col=mix(col,vec3(.085,.062,.046)*(so*dif*1.5+.05)*(.7+.6*n2),ma*.9);                      // manto de escombros
    float cr=smoothstep(.0180,.0120,an+(n2-.5)*.005); col=mix(col,mix(vec3(.030,.022,.020),vec3(1.9,.62,.10)*(.35+1.3*n2),clamp(uFuego*2.4,0.,1.)),cr*uManto); // cráter
    float po=uPolvo*smoothstep(-.02,.40,d)*mix(smoothstep(.62-uPolvo*.75,.80-uPolvo*.55,fbm3(g*vec3(2.6,5.5,2.6)+vec3(uT*.012,0.,uT*.009))+.12),1.,.35*uPolvo);
    col=mix(col,vec3(.100,.074,.054)*(so*max(mu,0.)*1.25+.07)*(.75+.5*n),clamp(po,0.,.97));                                                          // polvo que tapa el Sol
    float ce=clamp(exp(-d*d*46.)*.95+step(0.,d)*exp(-max(d,0.)*.60)*.72,0.,1.)*uBrasa; col=mix(col,col*.16,ce*.92); col+=mix(vec3(.75,.085,.012),vec3(1.,.42,.075),clamp(n*n2*3.2,0.,1.))*ce*(.22+1.15*n); // el cielo al rojo
    float on=exp(-pow((an-uBola)/.0050,2.)); col+=vec3(1.,.92,.80)*on*clamp(uFuego*1.7,0.,1.)*.75; float f4=uFuego*uFuego; col+=vec3(1.,.66,.32)*uFuego*2.6*exp(-an/(.014+.075*f4*f4)); }
  col=col*mix(vec3(1.),vPasa,mix(.55,1.,ca))+vLuz*(K_RAY*mix(vec3(.22,.27,.32),vec3(.56,.76,1.),ca)+K_MIE*ca*.5)*uAireF*uTono;
  return aPantalla(revelar(col))+(azar(gl_FragCoord.xy)-.5)/255.; }`;

export class Paleo {
  constructor(A) { this.A = A; this.t = -1; }
  async cargar() {
    const [j, im] = await Promise.all([fetch('data/placas.json').then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }), fetch('t/placas.webp').then(r => { if (!r.ok) throw new Error(r.status); return r.blob(); }).then(abrir)]);
    const W = this.W = im.width, H = this.H = im.height, l = document.createElement('canvas'); l.width = W; l.height = H; const x = l.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0); im.close?.(); const d = x.getImageData(0, 0, W, H).data, P = this.P = new Uint8Array(W * H * 2); for (let i = 0; i < W * H; i++) { P[i * 2] = d[i * 4]; P[i * 2 + 1] = d[i * 4 + 1]; }
    this.n = j.n; this.pasos = (j.t[1] - j.t[0]) / j.t[2] + 1; this.dt = j.t[2]; const q = b64(j.q, Int16Array); this.Q = new Float32Array(q.length); for (let i = 0; i < q.length; i++) this.Q[i] = q[i] / 32767; this.q = new Float32Array(this.n * 4);
    this.tQ = new THREE.DataTexture(this.q, this.n, 1, THREE.RGBAFormat, THREE.FloatType); this.tQ.minFilter = this.tQ.magFilter = THREE.NearestFilter; this.tP = new THREE.DataTexture(P, W, H, THREE.RGFormat, THREE.UnsignedByteType); this.tP.minFilter = this.tP.magFilter = THREE.NearestFilter; this.tP.unpackAlignment = 1; this.tP.needsUpdate = true;
    const { planeta: PL, escena, motor } = this.A, u = this.u = { uCam: PL.u.uCam, uSol: PL.u.uSol, uSolF: PL.u.uSolF, uAireF: PL.u.uAireF, uRuido: RUIDO, uT: v(0), uEdad: v(0), uHielo: v(91), uImp: v(new THREE.Vector3(1, 0, 0)), uFrente: v(0), uBrasa: v(0), uFuego: v(0), uBola: v(.02), uPolvo: v(0), uManto: v(0), uTono: this.A.cielo.uA.uTono, uDia: v(PL.base.d), uRel: v(PL.base.r), uPl: v(this.tP), uQ: v(this.tQ) };
    const mat = (vertexShader, fragmentShader, op) => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: u, vertexShader: LUZ + VISTA + vertexShader, fragmentShader: LUZ + TINTE + fragmentShader, ...op });
    this.mar = new THREE.Mesh(new THREE.SphereGeometry(.9988, 160, 96), mat(`in vec3 position; out vec3 vG,vLuz,vPasa; void main(){ vG=normalize(position); bruma(vG,vLuz,vPasa); gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }`,
      `in vec3 vG,vLuz,vPasa; out vec4 f; void main(){ vec3 g=normalize(vG); float n=fbm3(g*4.), n2=fbm3(g*18.+4.); vec3 c=mix(vec3(.0035,.018,.066),vec3(.006,.034,.098),n)*(.86+.3*n2); float h=helado(g); if(h>0.){ float gr=abs(fbm3(g*26.)*2.-1.)+abs(fbm3(g*9.+3.)*2.-1.); vec3 hi=mix(vec3(.40,.56,.70),vec3(.80,.86,.92),smoothstep(.10,.34,gr)); c=mix(c,hi,h); } f=vec4(final(c,g,g,1.-h,vLuz,vPasa),1.); }`));
    // malla: un cuadrito por cada placa presente en cada celda de 3 grados
    const C = 3, nx = 360 / C, ny = 180 / C, px = W / nx, py = H / ny, pos = [], ix = []; for (let j2 = 0; j2 < ny; j2++) for (let i = 0; i < nx; i++) { const S = new Set(); for (let y = Math.max(0, j2 * py - 1 | 0); y < Math.min(H, (j2 + 1) * py + 1); y++) for (let x2 = (i * px | 0) - 1; x2 <= (i + 1) * px; x2++) { const p = P[(y * W + (x2 + W) % W) * 2]; if (p) S.add(p); } for (const p of S) { const a = pos.length / 3, o = i * C - 180, la = 90 - j2 * C; pos.push(o, la, p, o + C, la, p, o, la - C, p, o + C, la - C, p); ix.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ix); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 2);
    this.tierra = new THREE.Mesh(g, mat(`in vec3 position; uniform highp sampler2D uQ; out vec3 vG,vLuz,vPasa; flat out vec4 vQ; flat out float vI; vec3 gira(vec4 q,vec3 p){ return p+2.*cross(q.xyz,cross(q.xyz,p)+q.w*p); }
      void main(){ vec2 r=position.xy*.01745329252; float c=cos(r.y); vG=vec3(c*cos(r.x),sin(r.y),-c*sin(r.x)); vI=position.z; vQ=normalize(texelFetch(uQ,ivec2(int(position.z)-1,0),0)); vec3 g=gira(vQ,vG); bruma(g,vLuz,vPasa); gl_Position=projectionMatrix*viewMatrix*vec4(g*(1.+position.z*.0000035),1.); }`,
      `in vec3 vG,vLuz,vPasa; flat in vec4 vQ; flat in float vI; out vec4 f; uniform highp sampler2D uPl; uniform sampler2D uDia,uRel; vec3 gira(vec4 q,vec3 p){ return p+2.*cross(q.xyz,cross(q.xyz,p)+q.w*p); }
      float esta(ivec2 p){ ivec2 T=textureSize(uPl,0); p.x=(p.x+T.x)%T.x; p.y=clamp(p.y,0,T.y-1); vec2 m=texelFetch(uPl,p,0).rg*255.; return abs(m.x-vI)<.5&&m.y*4.+3.>=uEdad?1.:0.; }
      void main(){ vec3 g0=normalize(vG); float la=asin(clamp(g0.y,-1.,1.)); vec2 e=vec2(atan(-g0.z,g0.x)/(2.*PI)+.5,.5-la/PI), T=vec2(textureSize(uPl,0)), k0=e*T-.5, w0=fract(k0); ivec2 b0=ivec2(floor(k0)); if(mix(mix(esta(b0),esta(b0+ivec2(1,0)),w0.x),mix(esta(b0+ivec2(0,1)),esta(b0+ivec2(1,1)),w0.x),w0.y)<.5) discard;
        vec2 q=vec2(e.x,.5-log(tan(PI*.25+clamp(la,-1.482,1.482)*.5))/(2.*PI)), dx=dFdx(q), dy=dFdy(q); dx.x-=round(dx.x); dy.x-=round(dy.x); vec3 c=textureGrad(uDia,q,dx,dy).rgb, r=textureGrad(uRel,q,dx,dy).rgb; float z=r.b*255., a=max(z-128.,0.)/127., b=max(128.-z,0.)/128., h=a*a*8848.-b*b*11000.; vec2 s=(r.rg*255.-128.)/127.; if(la<-1.478){ c=vec3(.94); h=2500.; s=vec2(0.); }
        vec3 g=gira(vQ,g0); float lat=abs(la)*57.29578, lu=dot(c,vec3(.25,.65,.10)), n=fbm3(g0*11.), bl=smoothstep(.60,.78,min(c.r,min(c.g,c.b)))*smoothstep(52.,62.,lat);
        c=aLineal(c); vec3 bosque=mix(vec3(.040,.075,.026),vec3(.13,.115,.055),smoothstep(.35,.68,n)); c=mix(c,bosque*(1.+h/5000.),bl*smoothstep(18.,40.,uEdad));      // antes de los 34 millones de años no había hielo en la Antártida
        float k=smoothstep(395.,470.,uEdad); vec3 roca=mix(vec3(.17,.095,.055),vec3(.38,.27,.18),smoothstep(.25,.75,n*.6+lu*.7)); c=mix(c,roca,k);                           // sin plantas en tierra, solo roca y polvo
        float ag=smoothstep(6.,-18.,h); vec3 som=mix(vec3(.020,.122,.165),vec3(.005,.030,.088),smoothstep(-20.,-650.,h)); c=mix(c,som,ag); float al=1.-smoothstep(-500.,-2600.,h); float he=helado(g); c=mix(c,vec3(.83,.88,.93)*(.86+.2*n),he*(1.-ag*.15)); al=max(al,he*al);
        s*=mix(1.,.25,ag)*(1.-.35*he); vec3 E=normalize(vec3(g0.z,0.,-g0.x)+vec3(1e-6,0.,0.)), N=normalize(gira(vQ,E*s.x+cross(g0,E)*s.y+g0*sqrt(max(1.-dot(s,s),.06)))); f=vec4(final(c,g,N,ag*(1.-he),vLuz,vPasa),al); if(al<.01) discard; }`, { transparent: true, depthWrite: false }));
    this.mar.frustumCulled = this.tierra.frustumCulled = false; this.mar.renderOrder = 1; this.tierra.renderOrder = 2; this.grupo = new THREE.Group(); this.grupo.add(this.mar, this.tierra); escena.add(this.grupo); this.poner(0); await Promise.race([compila(motor.r, escena, motor.camara.cam), new Promise(r => setTimeout(r, 5000))]); return this;
  }
  poner(t) {                                               // lleva todas las placas a su lugar hace t millones de años
    if (t === this.t) return; this.t = t; const k = lim(t / this.dt, 0, this.pasos - 1), a = Math.min(this.pasos - 2, Math.floor(k)), f = k - a, Q = this.Q, q = this.q; for (let i = 0; i < this.n; i++) { const o = (i * this.pasos + a) * 4; let l = 0; for (let c = 0; c < 4; c++) { const x = q[i * 4 + c] = Q[o + c] * (1 - f) + Q[o + 4 + c] * f; l += x * x; } l = 1 / Math.sqrt(l); for (let c = 0; c < 4; c++) q[i * 4 + c] *= l; }
    this.tQ.needsUpdate = true; this.u.uEdad.value = t; this.u.uHielo.value = hieloEn(t); this.A.motor.mover = 1;
  }
  #placa(lat, lon) { const x = Math.floor((envLon(lon) + 180) / 360 * this.W) % this.W, y = lim(Math.floor((90 - lat) / 180 * this.H), 0, this.H - 1), i = (y * this.W + x) * 2; return [this.P[i], this.P[i + 1] * 4]; }
  #gira(i, p, s) { const q = this.q, o = (i - 1) * 4, x = q[o] * s, y = q[o + 1] * s, z = q[o + 2] * s, w = q[o + 3], [a, b, c] = p, tx = y * c - z * b + w * a, ty = z * a - x * c + w * b, tz = x * b - y * a + w * c; return [a + 2 * (y * tz - z * ty), b + 2 * (z * tx - x * tz), c + 2 * (x * ty - y * tx)]; }
  donde(lat, lon) { const [i, e] = this.#placa(lat, lon); if (!i || e + 3 < this.t) return null; const a = lat * RAD, l = lon * RAD, r = this.#gira(i, [Math.cos(a) * Math.cos(l), Math.sin(a), -Math.cos(a) * Math.sin(l)], 1); return { lat: Math.asin(lim(r[1], -1, 1)) * DEG, lon: Math.atan2(-r[2], r[0]) * DEG }; } // de hoy a entonces
  hoy(lat, lon) { const a = lat * RAD, l = lon * RAD, p = [Math.cos(a) * Math.cos(l), Math.sin(a), -Math.cos(a) * Math.sin(l)]; for (let i = this.n; i > 0; i--) { const r = this.#gira(i, p, -1), la = Math.asin(lim(r[1], -1, 1)) * DEG, lo = Math.atan2(-r[2], r[0]) * DEG, [k, e] = this.#placa(la, lo); if (k === i && e + 3 >= this.t) return { lat: la, lon: lo }; } return null; } // de entonces a hoy
  centro() {                                               // hacia dónde queda la mayor parte de la tierra firme
    if (!this.mu) { this.mu = []; let k = 7; for (let i = 0; i < 9000 && this.mu.length < 700; i++) { k = k * 16807 % 2147483647; const a = Math.asin(2 * (k / 2147483647) - 1) * DEG; k = k * 16807 % 2147483647; const l = k / 2147483647 * 360 - 180, [p, e] = this.#placa(a, l); if (p && e > 200) this.mu.push([p, e, [Math.cos(a * RAD) * Math.cos(l * RAD), Math.sin(a * RAD), -Math.cos(a * RAD) * Math.sin(l * RAD)]]); } }
    let x = 0, y = 0, z = 0, n = 0; for (const [p, e, w] of this.mu) { if (e + 3 < this.t) continue; const r = this.#gira(p, w, 1); x += r[0]; y += r[1]; z += r[2]; n++; } const l = Math.hypot(x, y, z) / Math.max(1, n); if (l < .12) return null; return { lat: Math.asin(y / l / n) * DEG, lon: Math.atan2(-z, x) * DEG, f: lim(l * 2, .3, 1) };
  }
  ver(si) { this.grupo.visible = si; this.A.planeta.grupo.visible = !si; }
  fin() { this.A.planeta.grupo.visible = true; this.A.cielo.uA.uTono.value.set(1, 1, 1); if (!this.grupo) return; this.A.escena.remove(this.grupo); for (const o of [this.mar, this.tierra]) { o.geometry.dispose(); o.material.dispose(); } this.tQ.dispose(); this.tP.dispose(); this.grupo = null; }
}
