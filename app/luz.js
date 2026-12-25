// Trozos de GLSL compartidos: dispersión de la luz en la atmósfera y utilidades.
// La atmósfera se dibuja unas cinco veces más gruesa que la real para que el borde se aprecie.
import * as THREE from '../lib/three.module.min.js';
export const ESP = 0.025;                               // grosor de la atmósfera (radios terrestres)

// Bloque de azar de 64×64×64 que comparten nubes, Vía Láctea, mar e interior: así el teléfono no lo calcula en cada punto.
const dados = new Uint8Array(64 ** 3); { let x = 20261224; for (let i = 0; i < dados.length; i++) { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; dados[i] = x >>> 24; } }
const cubo = new THREE.Data3DTexture(dados, 64, 64, 64); cubo.format = THREE.RedFormat; cubo.type = THREE.UnsignedByteType; cubo.minFilter = cubo.magFilter = THREE.LinearFilter; cubo.wrapS = cubo.wrapT = cubo.wrapR = THREE.RepeatWrapping; cubo.unpackAlignment = 1; cubo.needsUpdate = true;
export const RUIDO = { value: cubo };

export const GLSL_BASE = /* glsl */`
precision highp float; precision highp int; precision highp sampler2D; precision mediump sampler3D;
uniform sampler3D uRuido;
#define PI 3.14159265359
vec3 aLineal(vec3 c){ return c*(c*(c*.305306011+.682171111)+.012522878); }
vec3 aPantalla(vec3 c){ c=max(c,vec3(0.)); return max(1.055*pow(c,vec3(.416666667))-.055,vec3(0.)); }
vec3 revelar(vec3 c){ // curva suave: conserva el color y no quema los blancos
  c*=1.02; vec3 a=c*(2.51*c+.03), b=c*(2.43*c+.59)+.14; c=clamp(a/b,0.,1.); float l=dot(c,vec3(.25,.65,.10)); return clamp(mix(vec3(l),c,1.10),0.,1.);
}
float azar(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float ruido(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(azar(i),azar(i+vec2(1,0)),f.x),mix(azar(i+vec2(0,1)),azar(i+vec2(1,1)),f.x),f.y); }
float ruidoG(vec2 p){ vec2 i=floor(p),f=p-i; f=f*f*(3.-2.*f); i=mod(i,512.); vec2 j=mod(i+1.,512.); // igual que ruido, pero apto para coordenadas enormes
  return mix(mix(azar(i),azar(vec2(j.x,i.y)),f.x),mix(azar(vec2(i.x,j.y)),azar(j),f.x),f.y); }
float ruido3(vec3 x){ vec3 i=floor(x),f=x-i; f=f*f*(3.-2.*f); return textureLod(uRuido,(i+f+.5)/64.,0.).r; } // una sola lectura en vez de ocho cuentas por punto
float fbm3(vec3 p){ float a=.5,s=0.; for(int i=0;i<4;i++){ s+=a*ruido3(p); p=p*2.03+7.1; a*=.5; } return s; }
`;

// Integra la luz dispersada entre la cámara y un punto. Rayleigh + Mie, un solo rebote.
export const GLSL_AIRE = /* glsl */`
#define ESP ${ESP.toFixed(4)}
#define RA (1.+ESP)
const vec3 B_RAY=vec3(.176,.298,.617); const float B_MIE=.0126;
const vec3 K_RAY=vec3(.28,.474,.982);  const float K_MIE=.02;
float columna(float c){ float x=1.-c; return .25*exp(-.00287+x*(.459+x*(3.83+x*(-6.80+x*5.25)))); }
float densidad(float r){ return exp(-max(r-1.,0.)/(ESP*.25)); }
vec2 corteAire(vec3 o, vec3 d){ float b=dot(o,d), c=dot(o,o)-RA*RA, h=b*b-c; if(h<0.) return vec2(1.,-1.); h=sqrt(h); return vec2(max(-b-h,0.),-b+h); }
void aire(vec3 cam, vec3 dir, float t0, float t1, vec3 S, int N, out vec3 luz, out vec3 pasa){
  float dt=(t1-t0)/float(N), od=0.; vec3 s=vec3(0.); float w=dt/ESP;
  for(int i=0;i<N;i++){
    vec3 p=cam+dir*(t0+(float(i)+.5)*dt); float r=length(p), de=densidad(r);
    float cs=dot(p,S)/r; od+=de*w*.5;
    s+=de*w*exp(-(B_RAY+B_MIE)*min(od+de*columna(max(cs,-.45)),60.)); od+=de*w*.5;
  }
  luz=s; pasa=exp(-(B_RAY+B_MIE)*od);
}
vec3 solEn(vec3 p, vec3 S){ // color del Sol al llegar a la superficie: rojizo en el amanecer
  float c=dot(normalize(p),S); return exp(-(B_RAY+B_MIE)*columna(max(c,-.12))*1.15);
}
`;
