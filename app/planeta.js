// El planeta: malla por mosaicos que se subdivide al acercarse, con relieve real, día, noche y modos especiales.
import * as THREE from '../lib/three.module.min.js';
import { GLSL_BASE, GLSL_AIRE, RUIDO } from './luz.js';
import { existe } from './mosaicos.js';
import { lim, suave } from './geo.js';

const VERT = GLSL_BASE + GLSL_AIRE + /* glsl */`
in vec3 position;
uniform mat4 projectionMatrix, viewMatrix; uniform mat3 uGiro;
uniform vec3 uTes, uCam, uSol; uniform vec4 uRelT; uniform sampler2D uRel;
uniform float uExag, uMar, uSube, uFalda, uCasq;
out vec2 vUv, vM; out vec3 vG, vP, vLuz, vPasa;
float altura(float v){ v*=255.; float a=max(v-128.,0.)/127., b=max(128.-v,0.)/128.; return a*a*8848.-b*b*11000.; }
void main(){
  vUv=position.xy; vM=uTes.xy+position.xy*uTes.z;
  float my=PI*(1.-2.*vM.y), sl=tanh(my), cl=1./cosh(my), lo=(vM.x-.5)*2.*PI;
  if(uCasq!=0.){ float la=mix(84.5,90.,position.y)*.01745329252*uCasq; sl=sin(la); cl=cos(la); vM.y=uCasq>0.?.0004:.9996; vUv=vec2(vM.x,vM.y); }
  vG=vec3(cl*cos(lo),sl,-cl*sin(lo));
  vec2 r=vUv*uRelT.xy+uRelT.zw; float h=altura(textureLod(uRel,vec2(r.x,clamp(r.y,.0004,.9996)),0.).b);
  float R=1.+max(h,uMar)*uExag/6371000.+uSube-position.z*uFalda;
  if(uCasq!=0.) R-=.0014*(1.-smoothstep(.0,.10,position.y)); // el casquete entra por debajo del borde de los mosaicos y tapa la unión
  vP=uGiro*vG*R;
  vec3 a0=uGiro*vG*(R-uSube); vec3 d=a0-uCam; float t=length(d); d/=t; vec2 k=corteAire(uCam,d);
  if(k.y<k.x){ vLuz=vec3(0.); vPasa=vec3(1.); } else aire(uCam,d,min(k.x,t),t,uSol,6,vLuz,vPasa);
  gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);
}`;

const FRAG = GLSL_BASE + GLSL_AIRE + /* glsl */`
in vec2 vUv, vM; in vec3 vG, vP, vLuz, vPasa; out vec4 frag;
uniform mat3 uGiro; uniform vec3 uCam, uSol; uniform vec2 uMascT; uniform int uModo;
uniform sampler2D uDia,uDiaP,uNoc,uNocP,uRel,uNube,uMasc,uEstA,uEstB,uEst0,uCapaA,uCapaB,uOla; uniform vec2 uCapaY; uniform float uCapaK,uCapaF,uOlaF,uOlaM,uHieloF,uHieloT,uEstepa; uniform sampler3D uHielos;
uniform vec4 uDiaT,uDiaPT,uNocT,uNocPT,uRelT,uMascR;
uniform vec4 uHoyo; uniform float uAhorro,uCiu,uReflejo,uDet,uSolF,uAireF,uDiaM,uNocM,uRelieve,uMar,uSeco,uNubes,uNubeD,uNubeL,uLuces,uGris,uBrillo,uCorte,uCorteLon,uSel,uEst,uEstK,uCuad,uAmb,uCasq,uT;
float altura(float v){ v*=255.; float a=max(v-128.,0.)/127., b=max(128.-v,0.)/128.; return a*a*8848.-b*b*11000.; }
vec3 lecho(float h){ // color del fondo marino al quedar al descubierto
  vec3 c=mix(vec3(.56,.42,.22),vec3(.40,.27,.14),smoothstep(0.,-250.,h));
  c=mix(c,vec3(.215,.135,.080),smoothstep(-250.,-2600.,h)); c=mix(c,vec3(.115,.070,.050),smoothstep(-2600.,-5000.,h));
  return mix(c,vec3(.030,.016,.018),smoothstep(-5000.,-8600.,h)); }
void main(){
  vec3 g0=normalize(vG);
  if(uCorte>0.){ float a=atan(-g0.z,g0.x)-uCorteLon; a=mod(a+PI,2.*PI)-PI; if(abs(a)<uCorte) discard; }
  if(uHoyo.w<1.5&&abs(dot(g0,uHoyo.xyz))>uHoyo.w) discard;
  float m=0., som=0.;
  if(uSel>0.){ vec2 q=vM; if(q.x<uMascR.x&&uMascR.x+uMascR.z>1.) q.x+=1.; q=(q-uMascR.xy)/uMascR.zw; vec2 gx=dFdx(vM)/uMascR.zw*uMascT, gy=dFdy(vM)/uMascR.zw*uMascT; float ml=max(0.,.5*log2(max(max(dot(gx,gx),dot(gy,gy)),1e-9)));
    if(q.x>0.&&q.x<1.&&q.y>0.&&q.y<1.&&uCasq==0.){ m=textureLod(uMasc,q,ml).r; som=max(textureLod(uMasc,q+vec2(-.012,-.012),max(ml,3.5)).r,textureLod(uMasc,q,max(ml,2.)).r); } }
  if(uModo==2&&m<.5) discard;
  vec3 g=uGiro*g0;
  vec3 c=texture(uDia,vUv*uDiaT.xy+uDiaT.zw).rgb;
  if(uDiaM<1.) c=mix(texture(uDiaP,vUv*uDiaPT.xy+uDiaPT.zw).rgb,c,uDiaM);
  if(uDet>0.&&uAhorro<.5){ vec2 q=vUv*uDiaT.xy+uDiaT.zw; vec3 b=textureLod(uDia,q,2.6).rgb; c+=(c-b)*.32*uDet; float n=ruidoG(vM*98304.)*.5+ruidoG(vM*262144.+7.)*.32+ruidoG(vM*40960.+3.)*.35-.585; c*=1.+n*.34*uDet*(1.-smoothstep(.55,.85,c.b)); c=clamp(c,0.,1.); }
  if(uCasq!=0.){ float t=(abs(asin(clamp(g0.y,-1.,1.)))*57.29578-85.0511)/4.9489; c=mix(c,uCasq>0.?vec3(.085,.235,.475):vec3(.945,.955,.965),smoothstep(.0,.30,t)); }
  vec3 rel=texture(uRel,vUv*uRelT.xy+uRelT.zw).rgb; float h=altura(rel.b); if(uCasq!=0.) h=mix(h,uCasq>0.?-3400.:2700.,smoothstep(0.,.22,(abs(asin(clamp(g0.y,-1.,1.)))*57.29578-85.0511)/4.9489)); vec2 s=(rel.rg*255.-128.)/127.; // pendientes y altura en una sola lectura
  float ln=(vM.x-.5)*2.*PI, la=uNubes>0.||uEst>0.||uCuad>0.||uHieloF>0.?asin(clamp(g0.y,-1.,1.)):0.;
  if(uEst>0.){ vec2 eq=vec2(vM.x,.5-la/PI); vec3 e=mix(textureLod(uEstA,eq,0.).rgb,textureLod(uEstB,eq,0.).rgb,uEstK)-textureLod(uEst0,eq,0.).rgb; c=clamp(c+e*uEst,0.,1.); }
  float mar=smoothstep(3.,-14.,h), prof=uMar-h, agua=mar;
  c=aLineal(c);
  if(uSeco>0.){
    float bajo=smoothstep(-6.,10.,prof); // 1 = sigue cubierto por agua
    float n=ruido3(g0*420.)*.5+ruido3(g0*1300.)*.5;
    vec3 fondo=mix(lecho(h),mix(vec3(.105,.120,.052),vec3(.235,.205,.115),n),uEstepa)*(.82+.36*n);
    vec3 mojado=mix(vec3(.05,.30,.34),vec3(.010,.055,.15),1.-exp(-max(prof,0.)/700.));
    float cerca=mix(1.,smoothstep(0.,60.,abs(uMar)),step(h,0.));
    vec3 nueva=mix(mix(c,fondo,mar),mojado,bajo);
    nueva+=vec3(.55,.62,.6)*exp(-abs(prof)/(18.+abs(uMar)*.012))*step(-400.,prof)*mar*.35*smoothstep(0.,200.,abs(uMar));
    c=mix(c,nueva,uSeco*max(cerca,bajo*(1.-mar))); agua=mix(mar,bajo,uSeco);
  }
  float hielo=0.; if(uHieloF>0.){                          // casquetes de la era de hielo: distancia al borde, interpolada entre fechas
    float L=la*57.29578; if(abs(L)>30.){ float d=texture(uHielos,vec3(vM.x,L>0.?(90.-L)/120.:.5+(-30.-L)/120.,uHieloT)).r+(ruido3(g0*140.)-.5)*.018; hielo=smoothstep(.494,.516,d)*uHieloF;
      if(hielo>0.){ float in2=smoothstep(.50,.72,d); c=mix(c,mix(vec3(.50,.60,.70),vec3(.80,.845,.89),in2)*(.93+.12*ruido3(g0*60.)),hielo); agua*=1.-hielo; mar*=1.-hielo; } } }
  if(uCapaF>0.&&uCasq==0.){                                // mapa de colores: tiñe el terreno sin taparlo y termina en la costa
    vec2 q=vec2(vM.x,(vM.y-uCapaY.x)/uCapaY.y);
    if(q.y>0.&&q.y<1.){ vec4 p=mix(textureLod(uCapaA,q,0.),textureLod(uCapaB,q,0.),uCapaK), b=mix(textureLod(uCapaA,q,3.6),textureLod(uCapaB,q,3.6),uCapaK);
      float bo=clamp(distance(p,b)*1.5,0.,1.), a=p.a*min(.97,uCapaF*(.72+.28*bo))*(1.-smoothstep(-8.,-60.,h)), l=dot(c,vec3(.25,.65,.10));
      vec3 t=aLineal(p.rgb/max(p.a,.004)); t=max(mix(vec3(dot(t,vec3(.3,.6,.1))),t,1.4),0.); c=mix(c,t*(.42+.60*sqrt(max(l,0.))),a); agua*=1.-a; } }
  s*=uRelieve*mix(1.+.75*uSeco,.30,agua)*(1.-.62*hielo); if(uCasq!=0.) s=vec2(0.);
  if(uOlaF>0.&&mar>.01&&uCasq==0.){                       // tsunami: altura del mar calculada en vivo, exagerada para que se vea
    vec2 q=vec2(vM.x,(vM.y-.25)*2.), px=1./vec2(textureSize(uOla,0)); float bd=smoothstep(.002,.03,q.y)*smoothstep(.998,.97,q.y);
    if(bd>0.){ vec2 a=textureLod(uOla,q,0.).rg; float o=(a.r*255.-128.)/127.*bd, dx=textureLod(uOla,q+vec2(px.x,0.),0.).r-textureLod(uOla,q-vec2(px.x,0.),0.).r, dy=textureLod(uOla,q+vec2(0.,px.y),0.).r-textureLod(uOla,q-vec2(0.,px.y),0.).r;
      s+=vec2(-dx,dy)*2.1*uOlaF*mar*bd; c=mix(c,mix(vec3(.020,.30,.46),vec3(.86,.97,1.),smoothstep(.30,.85,o)),smoothstep(.03,.55,o)*.88*uOlaF*mar); c=mix(c,vec3(.003,.010,.045),smoothstep(-.03,-.5,o)*.75*uOlaF*mar);
      if(uOlaM>0.){ float z=a.g*a.g; vec3 k=z<.10?mix(vec3(.02,.09,.22),vec3(.03,.40,.52),z*10.):z<.35?mix(vec3(.03,.40,.52),vec3(.95,.80,.20),(z-.10)*4.):mix(vec3(.95,.80,.20),vec3(.85,.07,.03),min((z-.35)*2.2,1.)); c=mix(c,k*k*.55+k*.12,uOlaM*mar*bd*.9); } } }
  vec3 E=normalize(vec3(g.z,0.,-g.x)+vec3(1e-6,0.,0.)), No=cross(g,E);
  if(uModo==2){ E=normalize(uGiro*vec3(g0.z,0.,-g0.x)); No=cross(g,E); }
  vec3 N=normalize(E*s.x+No*s.y+g*sqrt(max(1.-dot(s,s),.06)));
  vec3 V=normalize(uCam-vP);
  float mu=dot(g,uSol), nl=dot(N,uSol), dia=smoothstep(-.035,.14,mu);
  float nub=0.;
  if(uNubes>0.){ vec3 d=(uSol-g*mu)*.0045; vec2 u=vec2(vM.x+uNubeD+dot(d,E)/(2.*PI)/max(sqrt(1.-g0.y*g0.y),.05),.5-(la+dot(d,No))/PI); nub=textureLod(uNube,u,uNubeL+1.).r; nub=nub*nub*uNubes; }
  vec3 solC=solEn(g,uSol);
  float dif=mix(max(nl,0.),max(mu,0.),.18)*dia, canto=1.-max(dot(g,V),0.); canto*=canto;
  if(uGris>0.||uBrillo<1.) c=mix(c,vec3(dot(c,vec3(.22,.70,.08))),uGris)*uBrillo;
  vec3 col=c*(solC*dif*(1.-.55*nub)*uSolF+vec3(.075,.10,.15)*smoothstep(-.24,.22,mu)*(.75+.25*N.y*g.y)+uAmb*(.5+.5*max(dot(N,normalize(V+g)),0.)));
  // Sol reflejado en el agua
  vec3 H=normalize(uSol+V); float br=max(dot(normalize(mix(N,g,.7)),H),0.);
  float rf=agua*dia*uReflejo*uBrillo*(1.-.8*nub);
  if(rf>.004&&br>.6){ float o1=smoothstep(.30,.72,fbm3(g0*vec3(7.,19.,7.)+3.)), o2=mix(1.,.55+.9*ruido3(g0*260.),uDet); // el viento riza el mar y rompe el reflejo
    col+=solC*rf*o2*(pow(br,520.)*(.30+.55*o1)+pow(br,95.)*(.07+.20*o1)+pow(br,16.)*(.012+.022*o1)); }
  float fr=pow(1.-max(dot(g,V),0.),4.); col+=agua*fr*vec3(.05,.10,.19)*dia*.8*uBrillo;
  // luces de las ciudades
  float l=texture(uNoc,vUv*uNocT.xy+uNocT.zw).r; if(uNocM<1.) l=mix(texture(uNocP,vUv*uNocPT.xy+uNocPT.zw).r,l,uNocM);
  float noche=1.-smoothstep(-.13,.05,mu);
  l=max(l-.035,0.); vec3 lc=mix(vec3(1.,.47,.15),vec3(1.,.86,.62),smoothstep(.25,.95,l));
  col+=lc*mix(l*l*1.5+pow(l,4.)*2.2,pow(l,3.5)*.85+pow(l,11.)*.75,uCiu)*noche*uLuces;
  col+=(c*(1.-.75*agua)+.010)*vec3(.115,.165,.31)*noche*uBrillo*(.7+.6*max(dot(N,V),0.)); // claro de luna
  if(uModo==0&&uSel>0.){ col*=mix(1.-.42*uSel,1.,m); col*=1.-.72*uSel*som; }
  if(uCuad>0.){ vec2 q=vec2(ln,la)*57.29578/15.; vec2 f=abs(fract(q-.5)-.5)/max(fwidth(q),vec2(1e-5)); col=mix(col,vec3(.8),(1.-min(min(f.x,f.y),1.))*.35*uCuad); }
  col=col*mix(vec3(1.),vPasa,mix(.55,1.,canto))+vLuz*(K_RAY*mix(vec3(.22,.27,.32),vec3(.56,.76,1.),canto)+K_MIE*canto*.5)*uAireF*mix(.62,1.,uBrillo);
  frag=vec4(aPantalla(revelar(col))+(azar(gl_FragCoord.xy)-.5)/255.,1.);
}`;

const PASOS = 32, ID3 = new THREE.Matrix3();
function malla(n, vuelta) {                             // cuadrícula con faldón para tapar uniones; vuelta: caras al revés para el casquete norte
  const p = [], ix = [], w = n + 3;
  for (let j = -1; j <= n + 1; j++) for (let i = -1; i <= n + 1; i++) {
    const f = i < 0 || j < 0 || i > n || j > n ? 1 : 0; p.push(lim(i, 0, n) / n, lim(j, 0, n) / n, f);
  }
  for (let j = 0; j < w - 1; j++) for (let i = 0; i < w - 1; i++) { const a = j * w + i, b = a + 1, c = a + w, d = c + 1; vuelta ? ix.push(a, b, c, b, d, c) : ix.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix);
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 2); return g;
}

export class Planeta {
  constructor(mosaicos, { movil }) {
    this.m = mosaicos; this.movil = movil; this.grupo = new THREE.Group(); this.pieza = new THREE.Group();
    this.nodos = new Map(); this.bolsa = []; this.usados = []; this.bolsa2 = []; this.usados2 = [];
    this.geo = malla(PASOS); this.geoN = malla(PASOS, true); this.fr = new THREE.Frustum(); this.mat4 = new THREE.Matrix4(); this.vis = [];
    const v = x => ({ value: x }), negro = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); negro.needsUpdate = true;
    const plano = new THREE.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1); plano.needsUpdate = true;
    this.negro = negro; this.base = { d: negro, n: negro, r: plano };
    this.u = {
      uCam: v(new THREE.Vector3()), uSol: v(new THREE.Vector3(1, 0, 0)), uExag: v(2), uMar: v(0), uSeco: v(0), uRelieve: v(1),
      uNube: v(negro), uNubes: v(0), uNubeD: v(0), uNubeL: v(0), uLuces: v(1), uGris: v(0), uBrillo: v(1), uAmb: v(0),
      uCorte: v(0), uCorteLon: v(0), uMasc: v(negro), uMascR: v(new THREE.Vector4(0, 0, 1, 1)), uMascT: v(new THREE.Vector2(1, 1)), uSel: v(0),
      uEstA: v(negro), uEstB: v(negro), uEst0: v(negro), uEst: v(0), uEstK: v(0), uCuad: v(0), uT: v(0), uCiu: v(0), uReflejo: v(1), uDet: v(0), uSolF: v(1.7), uAireF: v(1), uHoyo: v(new THREE.Vector4(0, 0, 0, 2)), uAhorro: v(0), uCapaA: v(negro), uCapaB: v(negro), uCapaY: v(new THREE.Vector2(0, 1)), uCapaK: v(0), uCapaF: v(0), uOla: v(negro), uOlaF: v(0), uOlaM: v(0), uHielos: v(RUIDO.value), uHieloF: v(0), uHieloT: v(0), uEstepa: v(0), uRuido: RUIDO
    };
    this.uSube = v(0); this.uGiro2 = v(new THREE.Matrix3());
    this.casq = [1, -1].map(s => { const o = this.#nueva(0); if (s > 0) o.geometry = this.geoN; o.material.uniforms.uCasq.value = s; o.material.uniforms.uTes.value.set(0, 0, 1); o.visible = true; o.renderOrder = 1; return o; });
    this.raices = []; for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) this.raices.push(this.#nodo(2, x, y));
  }
  ponBase(d, n, r) {
    this.base = { d, n, r };
    for (const o of this.casq) { const u = o.material.uniforms; u.uDia.value = u.uDiaP.value = d; u.uNoc.value = u.uNocP.value = n; u.uRel.value = r; u.uFalda.value = 0; }
  }
  #nueva(modo) {
    const v = x => ({ value: x }), V4 = () => new THREE.Vector4(1, 1, 0, 0);
    const mat = new THREE.RawShaderMaterial({
      glslVersion: THREE.GLSL3, vertexShader: VERT, fragmentShader: FRAG,
      uniforms: {
        ...this.u, uTes: v(new THREE.Vector3()), uDia: v(this.base.d), uDiaP: v(this.base.d), uDiaT: v(V4()), uDiaPT: v(V4()), uDiaM: v(1),
        uNoc: v(this.base.n), uNocP: v(this.base.n), uNocT: v(V4()), uNocPT: v(V4()), uNocM: v(1), uRel: v(this.base.r), uRelT: v(V4()),
        uFalda: v(.004), uCasq: v(0), uModo: v(modo), uGiro: modo ? this.uGiro2 : v(ID3), uSube: modo ? this.uSube : v(0)
      }
    });
    if (modo) { mat.side = THREE.DoubleSide; mat.transparent = true; } // en la lista transparente para respetar el orden con las fronteras
    const o = new THREE.Mesh(this.geo, mat); o.frustumCulled = false; o.matrixAutoUpdate = false; o.visible = false; o.renderOrder = modo ? 6 : 1;
    (modo ? this.pieza : this.grupo).add(o); return o;
  }
  #nodo(L, x, y) {
    const k = L + '_' + x + '_' + y; let n = this.nodos.get(k); if (n) return n;
    const N = 2 ** L, lat = v => Math.atan(Math.sinh(Math.PI * (1 - 2 * v))), a = lat(y / N), b = lat((y + 1) / N), m = lat((y + .5) / N);
    const dir = (la, u) => { const lo = (u / N - .5) * 2 * Math.PI, c = Math.cos(la); return new THREE.Vector3(c * Math.cos(lo), Math.sin(la), -c * Math.sin(lo)); };
    const c = new THREE.Vector3(); for (const la of [a, b]) for (const u of [x, x + .5, x + 1]) c.add(dir(la, u)); c.add(dir(m, x + .5)); c.normalize();
    let ang = 0; for (const la of [a, m, b]) for (const u of [x, x + .5, x + 1]) ang = Math.max(ang, c.angleTo(dir(la, u)));
    const ancho = 2 * Math.PI / N * Math.cos(Math.min(Math.abs(a), Math.abs(b), Math.abs(m)));
    n = { L, x, y, k, c, ang, rad: 2 * Math.sin(ang / 2), ancho, hijos: null, d: null, dp: null, dm: 1, n: null, np: null, nm: 1, v: -1 };
    this.nodos.set(k, n); return n;
  }
  #hijos(n) { return n.hijos ||= [0, 1, 2, 3].map(i => this.#nodo(n.L + 1, n.x * 2 + (i & 1), n.y * 2 + (i >> 1))); }
  elegir(cam, altoPx) {                                  // qué mosaicos se dibujan desde esta posición
    const p = cam.position, D = p.length(), alt = D - 1, hor = Math.acos(1 / Math.max(D, 1.0001)), px = 2 * Math.tan(cam.fov * Math.PI / 360) / altoPx;
    this.mat4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); this.fr.setFromProjectionMatrix(this.mat4);
    const esf = new THREE.Sphere(), dir = p.clone().divideScalar(D), out = this.vis; out.length = 0; const tope = this.movil ? 60 : 110;
    const ver = n => {
      const a = Math.acos(lim(n.c.dot(dir), -1, 1)); if (a > hor + n.ang + .075) return;
      esf.center.copy(n.c); esf.radius = n.rad + .012; if (!this.fr.intersectsSphere(esf)) return;
      const dist = Math.max(alt * .9, p.distanceTo(n.c) - n.rad * .92, .004), t = n.ancho / (dist * px); n.t = t;
      const L = n.L, propia = existe('d', L, n.x, n.y); let corte = 1700;
      if (L < 6) corte = propia ? 1330 : L === 5 && existe('d', 6, n.x * 2, n.y * 2) ? 860 : 1500;
      if (t > corte * (this.u.uAhorro.value ? 1.35 : 1) && L < 9 && out.length < tope) { for (const h of this.#hijos(n)) ver(h); return; }
      out.push(n);
    };
    for (const r of this.raices) ver(r);
    return out;
  }
  #vestir(n, o, dt, tam) {                               // asigna las mejores texturas, con fundido suave
    const u = o.material.uniforms, N = 2 ** n.L, M = this.m;
    u.uTes.value.set(n.x / N, n.y / N, 1 / N);
    const poner = (campo, e, t, T) => { const U = u[t], W = u[T].value; if (e && e.tex) { U.value = e.tex; const s = 2 ** (e.l - n.L); W.set(s, s, n.x * s - e.X, n.y * s - e.Y); e.usa = M.cuadro; } else { U.value = this.base[campo]; const s = 1 / N; W.set(s, s, n.x * s, n.y * s); } };
    const canal = (tipo, a, b, mx, t, T, tp, Tp, um) => {
      const e = M.mejor(tipo, n.L, n.x, n.y, tam);
      if (e !== n[a]) { const viejo = n[a]; n[b] = viejo && viejo.tex ? viejo : null; n[mx] = n.v === M.cuadro - 1 || n.v < 0 && !e ? 0 : n.v < 0 ? 1 : 0; n[a] = e; }
      n[mx] = Math.min(1, n[mx] + dt / .38);
      poner(tipo, n[a], t, T); if (n[mx] < 1) poner(tipo, n[b], tp, Tp); else { u[tp].value = u[t].value; }
      u[um].value = n[mx] * n[mx] * (3 - 2 * n[mx]);
    };
    canal('d', 'd', 'dp', 'dm', 'uDia', 'uDiaT', 'uDiaP', 'uDiaPT', 'uDiaM');
    if (this.u.uLuces.value > .01) canal('n', 'n', 'np', 'nm', 'uNoc', 'uNocT', 'uNocP', 'uNocPT', 'uNocM');
    else { u.uNoc.value = u.uNocP.value = this.base.n; u.uNocM.value = 1; const s = 1 / N; u.uNocT.value.set(s, s, n.x * s, n.y * s); }
    poner('r', M.mejor('r', n.L, n.x, n.y, tam * .8), 'uRel', 'uRelT');
    u.uFalda.value = Math.min(.012, .05 / N + .0015);
  }
  reservar(n) { while (this.usados.length < n) this.usados.push(this.#nueva(0)); while (this.usados2.length < 4) this.usados2.push(this.#nueva(2)); }
  dibujar(cam, altoPx, dt) {
    const lista = this.elegir(cam, altoPx), M = this.m, us = this.usados; let i = 0;
    for (const n of lista) { const o = us[i] || (us[i] = this.#nueva(0)); o.visible = true; this.#vestir(n, o, dt, n.t); n.v = M.cuadro; i++; }
    for (; i < us.length; i++) us[i].visible = false;
    return lista.length;
  }
  // Copia del terreno que se eleva con la forma de un país
  dibujarPieza(rect, cam, altoPx, dt) {
    const us = this.usados2; let i = 0;
    if (rect) {
      const px = 2 * Math.tan(cam.fov * Math.PI / 360) / altoPx, d = Math.max(.02, cam.position.length() - 1), an = rect.z * 2 * Math.PI * Math.cos(Math.atan(Math.sinh(Math.PI * (1 - 2 * (rect.y + rect.w / 2)))));
      let L = 2; const lado = Math.max(rect.z, rect.w); while (L < 8 && lado * 2 ** (L + 1) < 4.6 && an / (d * px) / (rect.z * 2 ** L) > 620) L++;
      const N = 2 ** L;
      for (let y = Math.max(0, Math.floor(rect.y * N)); y < Math.min(N, (rect.y + rect.w) * N); y++) for (let x = Math.floor(rect.x * N); x < (rect.x + rect.z) * N; x++) {
        const X = ((x % N) + N) % N, n = this.#nodo(L, X, y), o = us[i] || (us[i] = this.#nueva(2)); o.visible = true;
        const n2 = (n.gemelo ||= { L, x: X, y, d: null, dp: null, dm: 1, n: null, np: null, nm: 1, v: -1 }); this.#vestir(n2, o, dt, 900); n2.v = this.m.cuadro; o.material.uniforms.uFalda.value = 0; i++; if (i > 40) break;
      }
    }
    for (; i < us.length; i++) us[i].visible = false;
  }
}
