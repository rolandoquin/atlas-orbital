// El planeta: malla por mosaicos que se subdivide al acercarse, con relieve real, día, noche y modos especiales.
import * as THREE from '../lib/three.module.min.js';
import { GLSL_BASE, GLSL_AIRE, RUIDO } from './luz.js';
import { existe, CERCA } from './mosaicos.js';
import { lim, suave } from './geo.js';

const ALTURA = /* glsl */`
uniform vec3 uAltT; // relieve fino: altura mínima y escala de los dos bytes; con escala 0, el relieve de un byte que trae el atlas
float altura(vec4 r){ if(uAltT.y>0.) return uAltT.x+r.b*uAltT.y+r.a*uAltT.z; float v=r.b*255., a=max(v-128.,0.)/127., b=max(128.-v,0.)/128.; return a*a*8848.-b*b*11000.; }
`;
const VERT = GLSL_BASE + GLSL_AIRE + ALTURA + /* glsl */`
in vec3 position;
uniform mat4 projectionMatrix, viewMatrix; uniform mat3 uGiro;
uniform vec3 uTes, uCam, uSol; uniform vec4 uRelT, uRelPT; uniform vec3 uAltPT; uniform sampler2D uRel, uRelP;
uniform vec3 uC, uO, uPu, uPv, uPuu, uPuv, uPvv; uniform float uLoc; // de cerca, cada mosaico se calcula alrededor de su centro: así no tiembla
uniform float uExag, uMar, uSube, uFalda, uCasq, uRelM;
out vec2 vUv, vM; out vec3 vG, vP, vLuz, vPasa, vSolC;
void main(){
  vUv=position.xy; vM=uTes.xy+position.xy*uTes.z; vec3 dl=vec3(0.);
  if(uLoc>.5){ vec2 q=position.xy-.5; dl=uPu*q.x+uPv*q.y+uPuu*(.5*q.x*q.x)+uPuv*(q.x*q.y)+uPvv*(.5*q.y*q.y); vG=normalize(uC+dl); }
  else {
    float my=PI*(1.-2.*vM.y), sl=tanh(my), cl=1./cosh(my), lo=(vM.x-.5)*2.*PI;
    if(uCasq!=0.){ float la=mix(84.5,90.,position.y)*.01745329252*uCasq; sl=sin(la); cl=cos(la); vM.y=uCasq>0.?.0004:.9996; vUv=vec2(vM.x,vM.y); }
    vG=vec3(cl*cos(lo),sl,-cl*sin(lo));
  }
  vec2 r=vUv*uRelT.xy+uRelT.zw; float h=altura(textureLod(uRel,vec2(r.x,clamp(r.y,.0004,.9996)),0.));
  if(uRelM<1.){ r=vUv*uRelPT.xy+uRelPT.zw; vec4 p=textureLod(uRelP,vec2(r.x,clamp(r.y,.0004,.9996)),0.); float v=p.b*255., a=max(v-128.,0.)/127., b=max(128.-v,0.)/128.; h=mix(uAltPT.y>0.?uAltPT.x+p.b*uAltPT.y+p.a*uAltPT.z:a*a*8848.-b*b*11000.,h,uRelM); } // el relieve nuevo crece de a poco
  float R=1.+max(h,uMar)*uExag/6371000.+uSube-position.z*uFalda; vec3 d;
  if(uCasq!=0.) R-=.0014*(1.-smoothstep(.0,.10,position.y)); // el casquete entra por debajo del borde de los mosaicos y tapa la unión
  if(uLoc>.5){ d=uO+dl+vG*(R-1.); vP=uCam+d; } else { vP=uGiro*vG*R; d=uGiro*vG*(R-uSube)-uCam; }
  gl_Position=uLoc>.5?projectionMatrix*vec4(mat3(viewMatrix)*d,1.):projectionMatrix*viewMatrix*vec4(vP,1.);
  float t=length(d); d/=t; vec2 k=corteAire(uCam,d);
  if(k.y<k.x){ vLuz=vec3(0.); vPasa=vec3(1.); } else aire(uCam,d,min(k.x,t),t,uSol,uLoc>.5?4:6,vLuz,vPasa); vSolC=solEn(vP,uSol);
}`;

// Hay dos versiones del mismo sombreado. La común no lleva nada de los modos especiales (es la que se ve casi siempre y la que tiene que volar);
// la completa, con PLENO, se usa solo cuando un modo la pide y en los casquetes de los polos.
const FRAG = GLSL_BASE + GLSL_AIRE + ALTURA + /* glsl */`
in vec2 vUv, vM; in vec3 vG, vP, vLuz, vPasa, vSolC; out vec4 frag;
uniform mat3 uGiro; uniform vec3 uCam, uSol; uniform vec2 uMascT; uniform int uModo;
uniform sampler2D uDia,uDiaP,uNoc,uNocP,uRel,uNube,uMasc,uEstA,uEstB,uEst0,uCapaA,uCapaB,uOla; uniform vec2 uCapaY; uniform float uCapaK,uCapaF,uOlaF,uOlaM,uHieloF,uHieloT,uEstepa; uniform sampler3D uHielos;
uniform vec4 uDiaT,uDiaPT,uNocT,uNocPT,uRelT,uMascR;
uniform vec4 uHoyo; uniform vec3 uTinte; uniform float uAhorro,uCiu,uReflejo,uDet,uSolF,uAireF,uDiaM,uNocM,uRelieve,uMar,uSeco,uNubes,uNubeD,uNubeL,uLuces,uGris,uBrillo,uCorte,uCorteLon,uSel,uEst,uEstK,uCuad,uAmb,uCasq,uT,uFoto,uOlas;
vec3 lecho(float h){ // color del fondo marino al quedar al descubierto
  vec3 c=mix(vec3(.56,.42,.22),vec3(.40,.27,.14),smoothstep(0.,-250.,h));
  c=mix(c,vec3(.215,.135,.080),smoothstep(-250.,-2600.,h)); c=mix(c,vec3(.115,.070,.050),smoothstep(-2600.,-5000.,h));
  return mix(c,vec3(.030,.016,.018),smoothstep(-5000.,-8600.,h)); }
float grano(vec2 p){ return ruido3(vec3(mod(p,64.),floor(p.x/64.)*.37+floor(p.y/64.)*.61)); } // azar fino, con una sola lectura
void main(){
  vec3 g0=normalize(vG);
#ifdef PLENO
  if(uCorte>0.){ float a=atan(-g0.z,g0.x)-uCorteLon; a=mod(a+PI,2.*PI)-PI; if(abs(a)<uCorte) discard; }
  if(uHoyo.w<1.5&&abs(dot(g0,uHoyo.xyz))>uHoyo.w) discard;
  float m=0., som=0.;
  if(uSel>0.){ vec2 q=vM; if(q.x<uMascR.x&&uMascR.x+uMascR.z>1.) q.x+=1.; q=(q-uMascR.xy)/uMascR.zw; vec2 gx=dFdx(vM)/uMascR.zw*uMascT, gy=dFdy(vM)/uMascR.zw*uMascT; float ml=max(0.,.5*log2(max(max(dot(gx,gx),dot(gy,gy)),1e-9)));
    if(q.x>0.&&q.x<1.&&q.y>0.&&q.y<1.&&uCasq==0.){ m=textureLod(uMasc,q,ml).r; som=max(textureLod(uMasc,q+vec2(-.012,-.012),max(ml,3.5)).r,textureLod(uMasc,q,max(ml,2.)).r); } }
  if(uModo==2&&m<.5) discard;
  vec3 g=uGiro*g0;
#else
  vec3 g=g0;
#endif
  vec4 c4=texture(uDia,vUv*uDiaT.xy+uDiaT.zw); if(uDiaM<1.) c4=mix(texture(uDiaP,vUv*uDiaPT.xy+uDiaPT.zw),c4,uDiaM); vec3 c=c4.rgb;
  float det=uDet*(1.-uFoto); // la foto de cerca ya trae su propio detalle y sus sombras
  if(det>0.&&uAhorro<.5){ vec2 q=vUv*uDiaT.xy+uDiaT.zw; vec3 b=textureLod(uDia,q,2.6).rgb; c+=(c-b)*.32*det; float n=grano(vM*98304.)*.5+grano(vM*262144.+7.)*.32+grano(vM*40960.+3.)*.35-.585; c*=1.+n*.34*det*(1.-smoothstep(.55,.85,c.b)); c=clamp(c,0.,1.); }
#ifdef PLENO
  if(uCasq!=0.){ float t=(abs(asin(clamp(g0.y,-1.,1.)))*57.29578-85.0511)/4.9489; c=mix(c,uCasq>0.?vec3(.085,.235,.475):vec3(.945,.955,.965),smoothstep(.0,.30,t)); }
#endif
  vec4 rel=texture(uRel,vUv*uRelT.xy+uRelT.zw); float h=altura(rel); vec2 s=(rel.rg*255.-128.)/127.; // pendientes y altura en una sola lectura
  float mar=smoothstep(3.,-14.,h), agua=mix(mar,1.-c4.a,uFoto); // las fotos de cerca traen marcada el agua
#ifdef PLENO
  if(uCasq!=0.) h=mix(h,uCasq>0.?-3400.:2700.,smoothstep(0.,.22,(abs(asin(clamp(g0.y,-1.,1.)))*57.29578-85.0511)/4.9489)); mar=smoothstep(3.,-14.,h); agua=mix(mar,1.-c4.a,uFoto);
  float ln=(vM.x-.5)*2.*PI, la=uEst>0.||uCuad>0.||uHieloF>0.?asin(clamp(g0.y,-1.,1.)):0., prof=uMar-h;
  if(uEst>0.){ vec2 eq=vec2(vM.x,.5-la/PI); vec3 e=mix(textureLod(uEstA,eq,0.).rgb,textureLod(uEstB,eq,0.).rgb,uEstK)-textureLod(uEst0,eq,0.).rgb; c=clamp(c+e*uEst,0.,1.); }
#endif
  c=aLineal(c); vec3 V=normalize(uCam-vP);
  vec2 ola=vec2(0.); if(uOlas>0.&&agua>.02){                // de cerca el mar se oscurece y se mueve
    float px=max(fwidth(vM.x),fwidth(vM.y)), z=.5, k=9e4; c*=mix(vec3(1.),vec3(.42,.52,.64),uOlas*agua*smoothstep(.05,.75,dot(g,V)));
    if(uAhorro<.5) for(int i=0;i<3;i++){ float v=1.-smoothstep(.20,.62,px*k); if(v>0.){ vec3 q=vec3(vM*k+uT*vec2(.21,-.13)*z*2.,uT*(.16+.1*float(i))); q.xy=mod(q.xy,64.); float a=ruido3(q); ola+=vec2(a-ruido3(q+vec3(.4,0.,0.)),ruido3(q+vec3(0.,.4,0.))-a)*v*z; c*=1.+(a-.5)*.22*v*uOlas*agua; } k*=2.6; z*=.8; } ola*=uOlas*agua; }
#ifdef PLENO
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
  s*=uRelieve*mix(1.+.75*uSeco,.30*(1.-uFoto*(1.-uSeco)),agua)*(1.-.62*hielo)*(1.-.45*uFoto); s+=ola*.16; if(uCasq!=0.) s=vec2(0.);
  if(uOlaF>0.&&mar>.01&&uCasq==0.){                       // tsunami: altura del mar calculada en vivo, exagerada para que se vea
    vec2 q=vec2(vM.x,(vM.y-.25)*2.), px=1./vec2(textureSize(uOla,0)); float bd=smoothstep(.002,.03,q.y)*smoothstep(.998,.97,q.y);
    if(bd>0.){ vec2 a=textureLod(uOla,q,0.).rg; float o=(a.r*255.-128.)/127.*bd, dx=textureLod(uOla,q+vec2(px.x,0.),0.).r-textureLod(uOla,q-vec2(px.x,0.),0.).r, dy=textureLod(uOla,q+vec2(0.,px.y),0.).r-textureLod(uOla,q-vec2(0.,px.y),0.).r;
      s+=vec2(-dx,dy)*2.1*uOlaF*mar*bd; c=mix(c,mix(vec3(.020,.30,.46),vec3(.86,.97,1.),smoothstep(.30,.85,o)),smoothstep(.03,.55,o)*.88*uOlaF*mar); c=mix(c,vec3(.003,.010,.045),smoothstep(-.03,-.5,o)*.75*uOlaF*mar);
      if(uOlaM>0.){ float z=a.g*a.g; vec3 k=z<.10?mix(vec3(.02,.09,.22),vec3(.03,.40,.52),z*10.):z<.35?mix(vec3(.03,.40,.52),vec3(.95,.80,.20),(z-.10)*4.):mix(vec3(.95,.80,.20),vec3(.85,.07,.03),min((z-.35)*2.2,1.)); c=mix(c,k*k*.55+k*.12,uOlaM*mar*bd*.9); } } }
#else
  s*=uRelieve*mix(1.,.30*(1.-uFoto),agua)*(1.-.45*uFoto); s+=ola*.16;
#endif
  vec3 E=normalize(vec3(g.z,0.,-g.x)+vec3(1e-6,0.,0.)), No=cross(g,E);
#ifdef PLENO
  if(uModo==2){ E=normalize(uGiro*vec3(g0.z,0.,-g0.x)); No=cross(g,E); }
#endif
  vec3 N=normalize(E*s.x+No*s.y+g*sqrt(max(1.-dot(s,s),.06)));
  float mu=dot(g,uSol), nl=dot(N,uSol), dia=smoothstep(-.035,.14,mu);
  float nub=0.;
  if(uNubes>0.&&mu>-.04){ vec3 d=(uSol-g*mu)*.0045; float co=max(sqrt(1.-g0.y*g0.y),.05); vec2 u=vec2(vM.x+uNubeD+dot(d,E)/(2.*PI)/co,.5-(atan(g0.y,co)+dot(d,No))/PI); nub=textureLod(uNube,u,uNubeL+1.).r; nub=nub*nub*uNubes; }
  vec3 solC=vSolC;
  float dif=mix(max(nl,0.),max(mu,0.),.18)*dia, canto=1.-max(dot(g,V),0.); canto*=canto;
  if(uGris>0.||uBrillo<1.) c=mix(c,vec3(dot(c,vec3(.22,.70,.08))),uGris)*uBrillo;
  vec3 col=c*(solC*dif*(1.-.55*nub)*uSolF+vec3(.075,.10,.15)*smoothstep(-.24,.22,mu)*(.75+.25*N.y*g.y)+uAmb*(.5+.5*max(dot(N,normalize(V+g)),0.)));
  // Sol reflejado en el agua
  vec3 H=normalize(uSol+V); float br=max(dot(normalize(mix(N,g,.7)),H),0.);
  float rf=agua*dia*uReflejo*uBrillo*(1.-.8*nub);
  if(rf>.004&&br>.6){ float o1=smoothstep(.30,.72,fbm3(g0*vec3(7.,19.,7.)+3.)), o2=mix(1.,.55+.9*ruido3(g0*260.),uDet); // el viento riza el mar y rompe el reflejo
    col+=solC*rf*o2*(pow(br,520.)*(.30+.55*o1)+pow(br,95.)*(.07+.20*o1)+pow(br,16.)*(.012+.022*o1)); }
  float fr=canto*canto; col+=agua*fr*vec3(.05,.10,.19)*dia*.8*uBrillo;
  float noche=1.-smoothstep(-.13,.05,mu);                 // luces de las ciudades y claro de luna: solo donde es de noche
  { vec2 q=vUv*uNocT.xy+uNocT.zw, qx=dFdx(q), qy=dFdy(q); if(noche>0.){
    float l=textureGrad(uNoc,q,qx,qy).r; if(uNocM<1.) l=mix(textureGrad(uNocP,vUv*uNocPT.xy+uNocPT.zw,qx,qy).r,l,uNocM);
    float edif=1., calle=0.; { float k=uFoto*uDet; if(k>0.){ float y=dot(c,vec3(.25,.65,.10)), z=smoothstep(.030,.25,y)*(1.-agua); float n=grano(vM*1398101.); edif=mix(1.,z*(.03+.62*z*z*n*n*n+.07*n),k); calle=k*(1.-.55*z*n); } } // de cerca, la foto dice dónde hay calles y edificios
    l=max(l-.035,0.); if(l>0.){ vec3 lc=mix(mix(vec3(1.,.47,.15),vec3(1.,.86,.62),smoothstep(.25,.95,l)),vec3(1.,.50,.17),calle);
      col+=lc*mix(l*l*1.5+pow(l,4.)*2.2,pow(l,3.5)*.85+pow(l,11.)*.75,uCiu)*edif*noche*uLuces; }
    col+=(c*(1.-.75*agua)+.010)*vec3(.115,.165,.31)*noche*uBrillo*(.7+.6*max(dot(N,V),0.)); } }
#ifdef PLENO
  if(uModo==0&&uSel>0.){ col*=mix(1.-.42*uSel,1.,m); col*=1.-.72*uSel*som; }
  if(uCuad>0.){ vec2 q=vec2(ln,la)*57.29578/15.; vec2 f=abs(fract(q-.5)-.5)/max(fwidth(q),vec2(1e-5)); col=mix(col,vec3(.8),(1.-min(min(f.x,f.y),1.))*.35*uCuad); }
#endif
  col=col*mix(vec3(1.),vPasa,mix(.55,1.,canto))+vLuz*(K_RAY*mix(vec3(.22,.27,.32),vec3(.56,.76,1.),canto)+K_MIE*canto*.5)*uTinte*uAireF*mix(.62,1.,uBrillo);
  frag=vec4(aPantalla(revelar(col))+(azar(gl_FragCoord.xy)-.5)/255.,1.);
}`;

const PASOS = 32, LOCAL = 7, ID3 = new THREE.Matrix3(); // desde el nivel LOCAL los mosaicos se calculan alrededor de su centro
function malla(n, vuelta) {                             // cuadrícula con faldón para tapar uniones; vuelta: caras al revés para el casquete norte
  const p = [], ix = [], w = n + 3;
  for (let j = -1; j <= n + 1; j++) for (let i = -1; i <= n + 1; i++) {
    const f = i < 0 || j < 0 || i > n || j > n ? 1 : 0; p.push(lim(i, 0, n) / n, lim(j, 0, n) / n, f);
  }
  for (let j = 0; j < w - 1; j++) for (let i = 0; i < w - 1; i++) { const a = j * w + i, b = a + 1, c = a + w, d = c + 1; vuelta ? ix.push(a, b, c, b, d, c) : ix.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix);
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 2); return g;
}

// Centro de un mosaico y cómo cambia la esfera a su alrededor (desarrollo de segundo orden, en doble precisión)
function local(L, x, y) {
  const a = 2 * Math.PI / 2 ** L, lo = (x + .5) * a - Math.PI, m = Math.PI - (y + .5) * a, s = Math.tanh(m), c = 1 / Math.cosh(m), C = Math.cos(lo), S = Math.sin(lo), k = a * a;
  return { c: [c * C, s, -c * S], u: [-c * S * a, 0, -c * C * a], v: [c * s * C * a, -c * c * a, -c * s * S * a], uu: [-c * C * k, 0, c * S * k], uv: [-c * s * S * k, 0, -c * s * C * k], vv: [c * C * (s * s - c * c) * k, -2 * s * c * c * k, c * S * (c * c - s * s) * k] };
}

export class Planeta {
  constructor(mosaicos, { movil }) {
    this.m = mosaicos; this.movil = movil; this.grupo = new THREE.Group(); this.pieza = new THREE.Group();
    this.nodos = new Map(); this.bolsa = []; this.usados = []; this.bolsa2 = []; this.usados2 = [];
    this.geo = malla(PASOS); this.geoF = malla(64); this.geoG = malla(16); this.geoN = malla(PASOS, true); this.inc = 0; // tres finuras de malla: la fina, solo donde el relieve se ve de costado y de cerca
    this.ex = 2 / 6371000; this.suelo = null; this.fr = new THREE.Frustum(); this.mat4 = new THREE.Matrix4(); this.vis = [];
    const v = x => ({ value: x }), negro = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); negro.needsUpdate = true;
    const plano = new THREE.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1); plano.needsUpdate = true;
    this.negro = negro; this.base = { d: negro, n: negro, r: plano };
    this.u = {
      uCam: v(new THREE.Vector3()), uSol: v(new THREE.Vector3(1, 0, 0)), uExag: v(2), uMar: v(0), uSeco: v(0), uRelieve: v(1),
      uNube: v(negro), uNubes: v(0), uNubeD: v(0), uNubeL: v(0), uLuces: v(1), uGris: v(0), uBrillo: v(1), uAmb: v(0),
      uCorte: v(0), uCorteLon: v(0), uMasc: v(negro), uMascR: v(new THREE.Vector4(0, 0, 1, 1)), uMascT: v(new THREE.Vector2(1, 1)), uSel: v(0),
      uEstA: v(negro), uEstB: v(negro), uEst0: v(negro), uEst: v(0), uEstK: v(0), uCuad: v(0), uT: v(0), uCiu: v(0), uReflejo: v(1), uDet: v(0), uSolF: v(1.7), uAireF: v(1), uHoyo: v(new THREE.Vector4(0, 0, 0, 2)), uAhorro: v(0), uCapaA: v(negro), uCapaB: v(negro), uCapaY: v(new THREE.Vector2(0, 1)), uCapaK: v(0), uCapaF: v(0), uOla: v(negro), uOlaF: v(0), uOlaM: v(0), uHielos: v(RUIDO.value), uHieloF: v(0), uHieloT: v(0), uEstepa: v(0), uOlas: v(0), uTinte: v(new THREE.Vector3(1, 1, 1)), uBajo: v(0), uRuido: RUIDO
    };
    this.uL = { uCen: v(new THREE.Vector4()), uEs: v(new THREE.Vector3()), uNo: v(new THREE.Vector3()), uAr: v(new THREE.Vector3()), uPie: v(new THREE.Vector3()), uCerca: v(0), uPiso: v(0) }; // para las líneas vistas de cerca
    this.uSube = v(0); this.uGiro2 = v(new THREE.Matrix3());
    this.casq = [1, -1].map(s => { const o = this.#nueva(0, true); if (s > 0) o.geometry = this.geoN; o.un.uCasq.value = s; o.un.uTes.value.set(0, 0, 1); o.visible = true; o.renderOrder = 1; return o; });
    this.raices = []; for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) this.raices.push(this.#nodo(2, x, y));
  }
  ponBase(d, n, r) {
    this.base = { d, n, r };
    for (const o of this.casq) { const u = o.un; u.uDia.value = u.uDiaP.value = d; u.uNoc.value = u.uNocP.value = n; u.uRel.value = r; u.uFalda.value = 0; }
  }
  #material(uniforms, pleno) { return new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VERT, fragmentShader: FRAG, defines: pleno ? { PLENO: '' } : {}, uniforms }); }
  #nueva(modo, pleno = !!modo) {
    const v = x => ({ value: x }), V4 = () => new THREE.Vector4(1, 1, 0, 0), un = {
        ...this.u, uTes: v(new THREE.Vector3()), uDia: v(this.base.d), uDiaP: v(this.base.d), uDiaT: v(V4()), uDiaPT: v(V4()), uDiaM: v(1),
        uNoc: v(this.base.n), uNocP: v(this.base.n), uNocT: v(V4()), uNocPT: v(V4()), uNocM: v(1), uRel: v(this.base.r), uRelT: v(V4()), uAltT: v(new THREE.Vector3()), uRelP: v(this.base.r), uRelPT: v(V4()), uAltPT: v(new THREE.Vector3()), uRelM: v(1), uFoto: v(0),
        uLoc: v(0), uC: v(new THREE.Vector3()), uO: v(new THREE.Vector3()), uPu: v(new THREE.Vector3()), uPv: v(new THREE.Vector3()), uPuu: v(new THREE.Vector3()), uPuv: v(new THREE.Vector3()), uPvv: v(new THREE.Vector3()),
        uFalda: v(.004), uCasq: v(0), uModo: v(modo), uGiro: modo ? this.uGiro2 : v(ID3), uSube: modo ? this.uSube : v(0)
      }, mat = this.#material(un, pleno);
    if (modo) { mat.side = THREE.DoubleSide; mat.transparent = true; } // en la lista transparente para respetar el orden con las fronteras
    const o = new THREE.Mesh(this.geo, mat); o.frustumCulled = false; o.matrixAutoUpdate = false; o.visible = false; o.renderOrder = modo ? 6 : 1; o.un = un; o.comun = pleno ? null : mat; o.pleno = pleno ? mat : null;
    (modo ? this.pieza : this.grupo).add(o); return o;
  }
  #nodo(L, x, y) {
    const k = L + '_' + x + '_' + y; let n = this.nodos.get(k); if (n) return n;
    const N = 2 ** L, lat = v => Math.atan(Math.sinh(Math.PI * (1 - 2 * v))), a = lat(y / N), b = lat((y + 1) / N), m = lat((y + .5) / N);
    const dir = (la, u) => { const lo = (u / N - .5) * 2 * Math.PI, c = Math.cos(la); return new THREE.Vector3(c * Math.cos(lo), Math.sin(la), -c * Math.sin(lo)); };
    const c = new THREE.Vector3(); for (const la of [a, b]) for (const u of [x, x + .5, x + 1]) c.add(dir(la, u)); c.add(dir(m, x + .5)); c.normalize();
    let ang = 0; for (const la of [a, m, b]) for (const u of [x, x + .5, x + 1]) ang = Math.max(ang, c.angleTo(dir(la, u)));
    const ancho = 2 * Math.PI / N * Math.cos(Math.min(Math.abs(a), Math.abs(b), Math.abs(m)));
    n = { L, x, y, k, c, ang, rad: 2 * Math.sin(ang / 2), ancho, hijos: null, d: null, dp: null, dm: 1, n: null, np: null, nm: 1, r: null, rp: null, rm: 1, v: -1 };
    if (L >= LOCAL) n.loc = local(L, x, y); this.nodos.set(k, n); return n;
  }
  #hijos(n) { return n.hijos ||= [0, 1, 2, 3].map(i => this.#nodo(n.L + 1, n.x * 2 + (i & 1), n.y * 2 + (i >> 1))); }
  // Altura media y margen de un mosaico, en metros, según el mejor relieve que haya llegado
  #cota(n) {
    const e = this.m.finaDe(n);
    if (n.cota && n.cotaE === e) return n.cota; n.cotaE = e;
    if (!e) { const c = n.c, h = this.suelo ? Math.max(0, this.suelo(Math.asin(c.y) * 57.29578, Math.atan2(-c.z, c.x) * 57.29578)) : 0; return n.cota = { m: h, r: n.L < 9 ? 2600 : 1500 }; }
    const d = n.L - e.l, k = 64 >> d, i0 = (n.x - (e.X << d)) * k, j0 = (n.y - (e.Y << d)) * k; let a = 1e9, b = -1e9; for (let j = j0; j <= j0 + k; j++) for (let i = i0; i <= i0 + k; i++) { const h = e.alt[j * 65 + i]; if (h < a) a = h; if (h > b) b = h; }
    a = Math.max(0, a); b = Math.max(0, b); return n.cota = { m: (a + b) / 2, r: (b - a) / 2 + 30 + (d ? 150 : 0) };
  }
  elegir(cam, altoPx) {                                  // qué mosaicos se dibujan desde esta posición
    const p = cam.position, D = p.length(), alt = D - 1, hor = Math.acos(1 / Math.max(D, 1.0001)), px = 2 * Math.tan(cam.fov * Math.PI / 360) / altoPx, ex = this.ex, hd = CERCA.si;
    this.mat4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); this.fr.setFromProjectionMatrix(this.mat4);
    const esf = this.esf ||= new THREE.Sphere(), dir = p.clone().divideScalar(D), out = this.vis; out.length = 0; const tope = this.movil ? 60 : 110, ultimo = hd ? CERCA.tope : 9, lerdo = this.u.uAhorro.value ? 1.35 : 1, datos = (this.ligero ? 1.5 : 1) * (this.estira || 1); // ligero: con datos móviles, fotos de cerca más estiradas y menos descargas; estira: lo mismo, pero lo pide un modo
    const c = this.m.cuadro; if (c % 240 === 0 && this.nodos.size > 2400) for (const [k, n] of this.nodos) if (n.L > 6 && c - (n.u || 0) > 900) { this.nodos.delete(k); const q = this.nodos.get((n.L - 1) + '_' + (n.x >> 1) + '_' + (n.y >> 1)); if (q) q.hijos = null; } // suelta lo que hace rato no se mira
    const ver = n => {
      n.u = c; const L = n.L, fino = L >= LOCAL, a = Math.acos(lim(n.c.dot(dir), -1, 1)); if (a > hor + n.ang + (fino ? .055 : .075)) return;
      let dist;
      if (fino) { const q = this.#cota(n); esf.center.copy(n.c).multiplyScalar(1 + q.m * ex); esf.radius = n.rad + q.r * ex + 2e-5; if (!this.fr.intersectsSphere(esf)) return; dist = Math.max(p.distanceTo(esf.center) - n.rad * .92, .0004); }
      else { esf.center.copy(n.c); esf.radius = n.rad + .012; if (!this.fr.intersectsSphere(esf)) return; dist = Math.max(alt * .9, p.distanceTo(n.c) - n.rad * .92, .004); }
      const t = n.ancho / (dist * px); n.t = t; n.dist = dist;
      const propia = existe('d', L, n.x, n.y); let corte = 1700;
      if (L < 6) corte = propia ? 1330 : L === 5 && existe('d', 6, n.x * 2, n.y * 2) ? 860 : 1500;
      else if (hd && L < ultimo) corte = (propia || L === 6 ? this.movil ? 1450 : 1330 : 2600) * datos;
      if (t > corte * lerdo && L < ultimo && out.length < tope) { for (const h of this.#hijos(n)) ver(h); return; }
      out.push(n);
    };
    for (const r of this.raices) ver(r);
    return out.sort((a, b) => a.dist - b.dist);          // primero lo cercano: lo que queda tapado no se calcula
  }
  #vestir(n, o, dt, tam) {                               // asigna las mejores texturas, con fundido suave
    const u = o.un, N = 2 ** n.L, M = this.m, lado = this.inc > 14;
    u.uTes.value.set(n.x / N, n.y / N, 1 / N); const q = n.loc; o.geometry = lado && tam > 1000 && n.L >= LOCAL && !this.u.uAhorro.value ? this.geoF : tam > (lado ? 420 : 820) || n.L < 5 ? this.geo : this.geoG; u.uLoc.value = q ? 1 : 0;
    if (q) { const c = this.u.uCam.value, k = q.c; u.uC.value.set(...k); u.uO.value.set(k[0] - c.x, k[1] - c.y, k[2] - c.z); u.uPu.value.set(...q.u); u.uPv.value.set(...q.v); u.uPuu.value.set(...q.uu); u.uPuv.value.set(...q.uv); u.uPvv.value.set(...q.vv); }
    const poner = (campo, e, t, T) => { const U = u[t], W = u[T].value; if (e && e.tex) { U.value = e.tex; const s = 2 ** (e.l - n.L); W.set(s, s, n.x * s - e.X, n.y * s - e.Y); e.usa = M.cuadro; } else { U.value = this.base[campo]; const s = 1 / N; W.set(s, s, n.x * s, n.y * s); } };
    const canal = (tipo, a, b, mx, t, T, tp, Tp, um) => {
      const e = M.mejor(tipo, n, tam);
      if (e !== n[a]) { const viejo = n[a]; n[b] = viejo && viejo.tex ? viejo : null; n[mx] = n.v === M.cuadro - 1 || n.v < 0 && !e ? 0 : n.v < 0 ? 1 : 0; n[a] = e; }
      n[mx] = Math.min(1, n[mx] + dt / .38);
      poner(tipo, n[a], t, T); if (n[mx] < 1) poner(tipo, n[b], tp, Tp); else { u[tp].value = u[t].value; }
      u[um].value = n[mx] * n[mx] * (3 - 2 * n[mx]);
    };
    canal('d', 'd', 'dp', 'dm', 'uDia', 'uDiaT', 'uDiaP', 'uDiaPT', 'uDiaM');
    if (this.u.uLuces.value > .01 && (!n.c || n.c.dot(this.u.uSol.value) < .05 + Math.min(1, n.ang * 1.1 + .06))) canal('n', 'n', 'np', 'nm', 'uNoc', 'uNocT', 'uNocP', 'uNocPT', 'uNocM');
    else { n.n = n.np = null; n.nm = 1; u.uNoc.value = u.uNocP.value = this.base.n; u.uNocM.value = 1; // de día no hace falta bajar las luces
      const s = 1 / N; u.uNocT.value.set(s, s, n.x * s, n.y * s); }
    { // relieve: el nuevo entra creciendo desde el anterior
      const e = M.mejor('r', n, tam * .8); if (e !== n.r) { const viejo = n.r; n.rp = viejo; n.rm = n.v < 0 || n.v < M.cuadro - 1 || viejo && !viejo.tex ? 1 : 0; n.r = e; } n.rm = Math.min(1, n.rm + dt / .5);
      this.#alto(n, n.r, u.uRel, u.uRelT.value, u.uAltT.value, N); if (n.rm < 1 && (!n.rp || n.rp.tex)) { this.#alto(n, n.rp, u.uRelP, u.uRelPT.value, u.uAltPT.value, N); if (n.rp) n.rp.usa = M.cuadro; u.uRelM.value = n.rm * n.rm * (3 - 2 * n.rm); } else { u.uRelP.value = u.uRel.value; u.uRelM.value = 1; }
    }
    { const f = e => e && e.l > 6 ? 1 : 0; u.uFoto.value = f(n.d) * u.uDiaM.value + f(n.dm < 1 ? n.dp : n.d) * (1 - u.uDiaM.value); }
    u.uFalda.value = n.L >= LOCAL ? .05 / N + .0002 : Math.min(.012, .05 / N + .0015);
  }
  #alto(n, e, tex, W, A, N) {
    if (e && e.tex) { tex.value = e.tex; const s = 2 ** (e.l - n.L); W.set(s, s, n.x * s - e.X, n.y * s - e.Y); e.usa = this.m.cuadro; if (e.alt) { W.multiplyScalar(256 / 257); W.z += .5 / 257; W.w += .5 / 257; A.set(e.mi, e.ran * 65280 / 65535, e.ran * 255 / 65535); } else A.set(0, 0, 0); }
    else { tex.value = this.base.r; W.set(1 / N, 1 / N, n.x / N, n.y / N); A.set(0, 0, 0); }
  }
  mirar(c) {                                             // c: la cámara. Marco local del punto mirado
    const L = this.uL, a = c.lat * Math.PI / 180, o = c.lon * Math.PI / 180, s = Math.sin(a), k = Math.cos(a), S = Math.sin(o), C = Math.cos(o), p = c.cam.position; L.uCerca.value = c.altura < .12 ? 1 : 0; if (!L.uCerca.value) return;
    L.uCen.value.set(c.lon, c.lat, s, k); L.uEs.value.set(-S, 0, -C); L.uNo.value.set(-s * C, k, s * S); L.uAr.value.set(k * C, s, -k * S); L.uPie.value.set(k * C - p.x, s - p.y, -k * S - p.z); L.uPiso.value = c.suelo;
  }
  reservar(n) { while (this.usados.length < n) this.usados.push(this.#nueva(0)); while (this.usados2.length < 4) this.usados2.push(this.#nueva(2)); }
  // Lo que se va a ver al terminar un vuelo: se pide desde que arranca
  apunta(cam, altoPx) { this.meta = cam ? this.elegir(cam, altoPx).filter(n => n.L > 6).slice(0, this.movil ? 18 : 28).map(n => ({ n, t: n.t })) : null; }
  dibujar(cam, altoPx, dt) {
    const lista = this.elegir(cam, altoPx), M = this.m, us = this.usados, e = this.u, pleno = e.uSel.value > 0 || e.uEst.value > 0 || e.uSeco.value > 0 || e.uMar.value !== 0 || e.uHieloF.value > 0 || e.uCapaF.value > 0 || e.uOlaF.value > 0 || e.uCorte.value > 0 || e.uCuad.value > 0 || e.uHoyo.value.w < 1.5; let i = 0, hd = false;
    for (const n of lista) { const o = us[i] || (us[i] = this.#nueva(0)); o.visible = true; o.material = pleno ? o.pleno ||= this.#material(o.un, true) : o.comun; this.#vestir(n, o, dt, n.t); n.v = M.cuadro; if (n.d?.l > 6) hd = true; i++; } this.hd = hd;
    if (this.meta) for (const { n, t } of this.meta) { M.mejor('d', n, t * 2, true); M.mejor('r', n, t * 1.6, true); }
    for (; i < us.length; i++) us[i].visible = false;
    { const p = cam.position, D = p.length(), hor = Math.acos(Math.min(1, 1 / D)) + .13; for (const o of this.casq) o.visible = Math.acos(lim(p.y / D * o.un.uCasq.value, -1, 1)) < hor || e.uHoyo.value.w < 1.5 || e.uCorte.value > 0; } // los polos, solo si pueden verse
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
        const n2 = (n.gemelo ||= { L, x: X, y, d: null, dp: null, dm: 1, n: null, np: null, nm: 1, r: null, rp: null, rm: 1, v: -1 }); this.#vestir(n2, o, dt, 900); n2.v = this.m.cuadro; o.un.uFalda.value = 0; i++; if (i > 40) break;
      }
    }
    for (; i < us.length; i++) us[i].visible = false;
  }
}
