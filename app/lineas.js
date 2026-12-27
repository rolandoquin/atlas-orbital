// Líneas nítidas sobre el globo (fronteras, provincias, contornos y rutas) con grosor en píxeles.
import * as THREE from '../lib/three.module.min.js';
import { GLSL_BASE } from './luz.js';
import { segmentos } from './tareas.js';

const V = GLSL_BASE + /* glsl */`
in vec3 position; in vec4 ab; in vec2 lon; // ab: lon,lat inicio y fin (grados); lon: distancia acumulada
uniform mat4 projectionMatrix,viewMatrix; uniform mat3 uGiro; uniform vec3 uCam; uniform vec2 uPant; uniform float uAncho,uSube,uExag; uniform sampler2D uRel;
uniform vec4 uCen; uniform vec3 uEs,uNo,uAr,uPie; uniform float uCerca,uPiso; // de cerca se calcula alrededor del punto mirado: así las líneas no tiemblan
out float vB,vL,vV;
float altura(vec2 q){ float m=.5-log(tan(.78539816339+clamp(q.y*.01745329252,-1.4844,1.4844)*.5))/(2.*PI), v=textureLod(uRel,vec2(q.x/360.+.5,m),0.).b*255., a=max(v-128.,0.)/127.; return a*a*8848.; }
vec3 pos(vec2 q){ // posición respecto de la cámara
  if(uCerca>.5&&uGiro[0].x==1.&&uGiro[1].y==1.){ vec2 d=(q-uCen.xy)*.01745329252; d.x=mod(d.x+PI,2.*PI)-PI; vec2 d2=d*d; if(abs(d.x)<.6&&abs(d.y)<.6){
    vec2 s=d*(1.-d2/6.*(1.-d2/20.)), k=d2*.5*(1.-d2/12.*(1.-d2/30.)); float cl=uCen.w*(1.-k.y)-uCen.z*s.y;
    vec3 r=uEs*(cl*s.x)+uNo*(s.y+uCen.z*cl*k.x)-uAr*(k.y+uCen.w*cl*k.x); float h=mix(uPiso,altura(q)*uExag/6371000.,smoothstep(.002,.03,length(r))); return uPie+r+(uAr+r)*(h+uSube+uCerca*.00001); } }
  vec2 r=q*.01745329252; float c=cos(r.y); vec3 g=vec3(c*cos(r.x),sin(r.y),-c*sin(r.x)); return uGiro*g*(1.+altura(q)*uExag/6371000.+uSube+.0002)-uCam; }
void main(){
  vec3 A=pos(ab.xy), B=pos(ab.zw); float K=length(uCam);
  vec3 a0=normalize(A+uCam), b0=normalize(B+uCam); float va=dot(a0,uCam)-1.+uSube*2., vb=dot(b0,uCam)-1.+uSube*2.;
  if(va<0.&&vb<0.||distance(a0,b0)>.6){ gl_Position=vec4(2.,2.,2.,1.); return; }
  mat3 mv=mat3(viewMatrix); vec4 ca=projectionMatrix*vec4(mv*A,1.), cb=projectionMatrix*vec4(mv*B,1.); float eps=1e-5;
  if(ca.w<=eps&&cb.w<=eps){ gl_Position=vec4(2.,2.,2.,1.); return; }
  if(ca.w<eps) ca=mix(ca,cb,(eps-ca.w)/(cb.w-ca.w)); else if(cb.w<eps) cb=mix(cb,ca,(eps-cb.w)/(ca.w-cb.w)); // un extremo detrás de la cámara: se corta la línea, no desaparece
  vec2 sa=ca.xy/ca.w*uPant, sb=cb.xy/cb.w*uPant, d=sb-sa; float l=length(d); d=l>1e-4?d/l:vec2(1.,0.); vec2 n=vec2(-d.y,d.x);
  float w=uAncho*.5+1.; vec4 c=position.x<.5?ca:cb; vec2 o=n*position.y*w+d*(position.x*2.-1.)*min(w*.45,1.2);
  c.xy+=o*2./uPant*c.w*.5; gl_Position=c; vB=position.y*w; vL=mix(lon.x,lon.y,position.x); float v=position.x<.5?va:vb; vV=smoothstep(0.,.05*min(1.,K-1.)+.004*smoothstep(0.,.05,K-1.)+.0002,v); if(uCerca>.5) vV*=1.-smoothstep(9.,20.,min(length(A),length(B))/max(K-1.,.0005)); // hacia el horizonte se apagan
}`;
const F = GLSL_BASE + /* glsl */`
in float vB,vL,vV; out vec4 f; uniform vec4 uColor; uniform vec3 uPulso; uniform float uAncho,uRaya,uProg,uBrilla,uT,uPaso,uCola,uFunda;
void main(){ float a=clamp(uAncho*.5+.5-abs(vB),0.,1.)*vV; if(uRaya>0.) a*=smoothstep(.56,.50,abs(fract(vL/uRaya)*2.-1.)); if(uProg<1.&&vL>uProg) discard;
  vec3 c=uColor.rgb; if(uBrilla>0.){ float k=fract(vL*uPaso-uT*.16); c=mix(c,uPulso,smoothstep(uCola,1.,k)*uBrilla); } if(uFunda>0.) c=mix(vec3(.02,.03,.07),c,clamp(uAncho*.5-uFunda+.5-abs(vB),0.,1.)); // borde oscuro para que se lea sobre cualquier fondo
  f=vec4(c,a*uColor.a); if(f.a<.004) discard; }`;

export class Trazos {
  constructor(planeta, { color = [1, 1, 1, .8], ancho = 1.3, raya = 0, orden = 10, profundidad = false } = {}) {
    this.p = planeta; const v = x => ({ value: x });
    this.u = { ...planeta.uL, uCam: planeta.u.uCam, uExag: planeta.u.uExag, uRel: v(planeta.base.r), uPant: v(new THREE.Vector2(1, 1)), uAncho: v(ancho), uColor: v(new THREE.Vector4(...color)), uRaya: v(raya), uSube: v(0), uGiro: v(new THREE.Matrix3()), uProg: v(2), uBrilla: v(0), uT: v(0), uPulso: v(new THREE.Vector3(1, 1, 1)), uPaso: v(1), uCola: v(.94), uFunda: v(0) };
    this.geo = new THREE.InstancedBufferGeometry(); this.geo.setAttribute('position', new THREE.Float32BufferAttribute([0, -1, 0, 0, 1, 0, 1, -1, 0, 1, 1, 0], 3)); this.geo.setIndex([0, 2, 1, 1, 2, 3]); this.geo.instanceCount = 0;
    this.malla = new THREE.Mesh(this.geo, new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: V, fragmentShader: F, uniforms: this.u, transparent: true, depthTest: profundidad, depthWrite: false, side: THREE.DoubleSide }));
    this.malla.frustumCulled = false; this.malla.renderOrder = orden; this.malla.visible = false; this.alfa = color[3];
  }
  // tiras: arreglos [lon,lat,lon,lat,...]; normal: distancias 0..1 por tira en lugar de km
  poner(tiras, op) { return this.ponerListo(segmentos(tiras, op)); }
  ponerListo({ ab, lo, k }) {
    const g = this.geo; g.dispose(); g.setAttribute('ab', new THREE.InstancedBufferAttribute(ab, 4)); g.setAttribute('lon', new THREE.InstancedBufferAttribute(lo, 2)); g.instanceCount = k; this.malla.visible = k > 0; return this;
  }
  // Muchas líneas fijas, repartidas en zonas (las arma enZonas, en tareas.js). lejos: versión liviana para el globo entero
  ponerZonas({ dat, zonas, k }, lejos = null) {
    const ib = new THREE.InstancedInterleavedBuffer(dat, 6), hija = g => { const m = new THREE.Mesh(g, this.malla.material); m.renderOrder = this.malla.renderOrder; m.visible = false; this.malla.add(m); return m; }, nueva = n => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', this.geo.attributes.position); g.setIndex(this.geo.index); g.instanceCount = n; return g; };
    this.zonas = zonas.map(z => { const g = nueva(z.n), c = new THREE.Vector3(z.x, z.y, z.z); g.setAttribute('ab', new THREE.InterleavedBufferAttribute(ib, 4, z.i * 6)); g.setAttribute('lon', new THREE.InterleavedBufferAttribute(ib, 2, z.i * 6 + 4)); g.boundingSphere = new THREE.Sphere(c, z.r + .006); return { m: hija(g), c, r: 2 * Math.asin(Math.min(1, z.r / 2)) }; });
    if (lejos) { const g = nueva(lejos.k); g.setAttribute('ab', new THREE.InstancedBufferAttribute(lejos.ab, 4)); g.setAttribute('lon', new THREE.InstancedBufferAttribute(lejos.lo, 2)); this.lejos = hija(g); this.lejos.frustumCulled = false; }
    this.hay = k > 0; this.malla.visible = this.hay; return this;
  }
  // cam: hace falta solo para las líneas por zonas; decide cuáles pueden verse (lo que cae fuera de la pantalla lo descarta three.js)
  alDia(w, h, px, reloj, cam) {
    if (this.zonas && cam && this.malla.visible) { const p = cam.position, D = p.length(), hor = Math.acos(Math.min(1, 1 / D)) + .06, lejos = !!this.lejos && D > 2.35; if (this.lejos) this.lejos.visible = lejos; for (const z of this.zonas) z.m.visible = !lejos && Math.acos(Math.max(-1, Math.min(1, z.c.dot(p) / D))) < hor + z.r; }
    this.u.uPant.value.set(w * px, h * px); this.u.uRel.value = this.p.base.r; this.u.uT.value = reloj; }
}
