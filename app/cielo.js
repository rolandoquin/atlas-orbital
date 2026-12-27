// Todo lo que rodea al planeta: estrellas reales, Vía Láctea, Sol, Luna, nubes y el borde azul de la atmósfera.
import * as THREE from '../lib/three.module.min.js';
import { GLSL_BASE, GLSL_AIRE, ESP, RUIDO } from './luz.js';
import { aVec, gmst, lim, luna, suave, RAD } from './geo.js';

const v = x => ({ value: x });
// Prepara los sombreados de una escena en segundo plano si el navegador sabe hacerlo
export async function compila(r, escena, cam) { try { if (r.extensions.has('KHR_parallel_shader_compile')) await r.compileAsync(escena, cam); else r.compile(escena, cam); } catch {} }

export class Cielo {
  constructor(planeta, { movil }) {
    this.p = planeta; const u = planeta.u;
    this.escena = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(40, 1, .1, 400);
    // --- estrellas y Vía Láctea (giran con la hora sidérea)
    this.esfera = new THREE.Group(); this.escena.add(this.esfera);
    this.uE = { uBrillo: v(1), uPx: v(2), uT: v(0), uFondo: v(planeta.negro), uK: v(.4) }; this.movil = movil;
    const via = this.via = new THREE.Mesh(new THREE.SphereGeometry(150, 48, 24), new THREE.RawShaderMaterial({
      glslVersion: THREE.GLSL3, side: THREE.BackSide, depthWrite: false, depthTest: false, uniforms: this.uE,
      vertexShader: GLSL_BASE + `in vec3 position; in vec2 uv; uniform mat4 projectionMatrix,modelViewMatrix; out vec2 q; void main(){ q=vec2(uv.x,1.-uv.y); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
      fragmentShader: GLSL_BASE + `in vec2 q; out vec4 f; uniform sampler2D uFondo; uniform float uK;
      void main(){ f=vec4(max(textureLod(uFondo,q,0.).rgb*uK-.055,vec3(0.))+(azar(gl_FragCoord.xy)-.5)/255.,1.); }`
    })); via.frustumCulled = false; via.renderOrder = 0; this.esfera.add(via);
    // --- Sol
    this.uS = { uDir: v(new THREE.Vector3(1, 0, 0)), uTam: v(1), uAsp: v(1), uVer: v(1), uCor: v(1), uTin: v(new THREE.Vector3(1, 1, 1)) };
    this.solM = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.RawShaderMaterial({
      glslVersion: THREE.GLSL3, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, uniforms: this.uS,
      vertexShader: GLSL_BASE + `in vec3 position; uniform mat4 projectionMatrix,viewMatrix; uniform vec3 uDir; uniform float uTam,uAsp; out vec2 q;
      void main(){ q=position.xy; vec4 c=projectionMatrix*vec4(mat3(viewMatrix)*uDir*100.,1.); gl_Position=c.w>0.?vec4(c.xy/c.w+position.xy*uTam*vec2(1./uAsp,1.),0.,1.):vec4(2.,2.,2.,1.); }`,
      fragmentShader: GLSL_BASE + `in vec2 q; out vec4 f; uniform float uVer,uCor; uniform vec3 uTin;
      void main(){ float r=length(q), a=atan(q.y,q.x); if(r>1.) discard; float b=smoothstep(1.,.0,r);
        float d=smoothstep(.030,.022,r)*uVer; float h=(exp(-r*26.)*1.5+exp(-r*8.)*.42+exp(-r*3.2)*.13)*b*uVer;
        float e=pow(max(0.,1.-abs(q.y)*42.),2.)*exp(-abs(q.x)*4.6)*.30*b*uVer;
        float y=(.5+.5*sin(a*7.+1.3))*(.5+.5*sin(a*13.-.7))*exp(-r*7.)*.16*uVer;
        vec3 c=vec3(1.,.97,.92)*d*3.+mix(vec3(1.,.80,.58),vec3(1.,.95,.88),exp(-r*9.))*(h+y)+vec3(.75,.86,1.)*e; f=vec4(c*uCor*uTin,1.); }`
    })); this.solM.frustumCulled = false; this.solM.renderOrder = 30; // se dibuja al final: el resplandor invade el borde del planeta
    // --- Luna, en su posición y fase reales (tamaño ampliado para poder verla)
    this.uL = { uSol: u.uSol, uTex: v(planeta.negro), uC: v(new THREE.Vector3()) };
    this.lunaM = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 24), new THREE.RawShaderMaterial({
      glslVersion: THREE.GLSL3, uniforms: this.uL, depthTest: false, depthWrite: false,
      vertexShader: GLSL_BASE + `in vec3 position; in vec2 uv; uniform mat4 projectionMatrix,modelViewMatrix,modelMatrix; out vec3 n; out vec2 q; void main(){ n=mat3(modelMatrix)*position; q=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
      fragmentShader: GLSL_BASE + `in vec3 n; in vec2 q; out vec4 f; uniform vec3 uSol; uniform sampler2D uTex;
      void main(){ float t=texture(uTex,vec2(q.x,1.-q.y)).r, l=max(dot(normalize(n),uSol),0.); vec3 c=vec3(1.,.97,.93)*(t*t*1.15)*(pow(l,.75)*1.25+.012); f=vec4(aPantalla(revelar(c)),1.); }`
    })); this.lunaM.renderOrder = 6; this.escena.add(this.lunaM);
    // --- nubes
    this.uN = { uCam: u.uCam, uSol: u.uSol, uTex: v(planeta.negro), uD: u.uNubeD, uA: v(0), uT: v(0), uCorte: u.uCorte, uCorteLon: u.uCorteLon, uGris: u.uGris, uBrillo: u.uBrillo, uAmb: u.uAmb, uHoyo: u.uHoyo, uAhorro: u.uAhorro, uRuido: RUIDO };
    this.nubes = new THREE.Mesh(new THREE.SphereGeometry(1.0055, movil ? 96 : 144, movil ? 64 : 96), new THREE.RawShaderMaterial({
      glslVersion: THREE.GLSL3, transparent: true, depthWrite: false, uniforms: this.uN,
      vertexShader: GLSL_BASE + GLSL_AIRE + `in vec3 position; in vec2 uv; uniform mat4 projectionMatrix,viewMatrix; uniform vec3 uCam,uSol; out vec3 vP,vLuz,vPasa,vSolC; out vec2 q;
      void main(){ vP=position; vSolC=solEn(position,uSol); q=vec2(uv.x,1.-uv.y); vec3 d=vP-uCam; float t=length(d); d/=t; vec2 k=corteAire(uCam,d);
        if(k.y<k.x){ vLuz=vec3(0.); vPasa=vec3(1.); } else aire(uCam,d,min(k.x,t),t,uSol,5,vLuz,vPasa); gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`,
      fragmentShader: GLSL_BASE + GLSL_AIRE + `in vec3 vP,vLuz,vPasa,vSolC; in vec2 q; out vec4 f; uniform sampler2D uTex; uniform vec4 uHoyo; uniform vec3 uCam,uSol; uniform float uAhorro,uD,uA,uT,uCorte,uCorteLon,uGris,uBrillo,uAmb;
      void main(){ vec3 g=normalize(vP); if(uHoyo.w<1.5&&abs(dot(g,uHoyo.xyz))>uHoyo.w) discard;
        if(uCorte>0.){ float a=atan(-g.z,g.x)-uCorteLon; a=mod(a+PI,2.*PI)-PI; if(abs(a)<uCorte) discard; }
        float la=(.5-q.y)*PI, vel=.35*sin(la*3.)-.12; // los vientos arrastran las nubes a distinto ritmo según la latitud
        float f1=fract(uT), f2=fract(uT+.5), w=abs(f1*2.-1.);
        vec2 q1=vec2(q.x+uD+vel*(f1-.5)*.035,q.y), q2=vec2(q.x+uD+vel*(f2-.5)*.035+.0,q.y);
        float c=mix(texture(uTex,q1).r,texture(uTex,q2).r,w); if(c<.045) discard; // cielo limpio: no hay nada más que calcular
        float n=uAhorro>.5?.47:ruido3(g*95.)*.5+ruido3(g*193.+7.1)*.25+ruido3(g*392.+21.5)*.125+.03; c=clamp(c*(.80+.42*n)-.035,0.,1.);
        float d=smoothstep(.02,.95,c); d=d*(.35+.65*d);
        float mu=dot(g,uSol), dia=smoothstep(-.09,.20,mu); vec3 sc=vSolC;
        float som=clamp(1.-(textureLod(uTex,q1+vec2(.0018,0.)*sign(dot(cross(vec3(0,1,0),g),uSol)+1e-4),1.).r-c)*.55,.55,1.15);
        vec3 col=sc*max(mu,.0)*dia*1.72*som+vec3(.10,.13,.19)*smoothstep(-.26,.2,mu)+vec3(.010,.015,.030)+uAmb*.6;
        col*=uBrillo; vec3 V=normalize(uCam-vP); float canto=smoothstep(.0,.28,dot(g,V)), k=1.-max(dot(g,V),0.); k*=k;
        col=col*mix(vec3(1.),vPasa,mix(.55,1.,k))+vLuz*(K_RAY*mix(vec3(.22,.27,.32),vec3(.56,.76,1.),k)+K_MIE*k*.5)*mix(.62,1.,uBrillo);
        f=vec4(aPantalla(revelar(col)),d*uA*canto*mix(1.,.55,uGris)*smoothstep(1.495,1.40,abs(la))); }`
    })); this.nubes.renderOrder = 8; this.nubes.frustumCulled = false; this.nubes.rotation.y = 0;
    { // UV coherentes con longitudes: 0 en 180° O
      const p = this.nubes.geometry.attributes.position, t = this.nubes.geometry.attributes.uv, W = this.nubes.geometry.parameters.widthSegments + 1;
      for (let i = 0; i < p.count; i++) { const a = (i % W) / (W - 1), la = Math.PI / 2 - Math.floor(i / W) / this.nubes.geometry.parameters.heightSegments * Math.PI, lo = (a - .5) * 2 * Math.PI, R = 1.0055; p.setXYZ(i, Math.cos(la) * Math.cos(lo) * R, Math.sin(la) * R, -Math.cos(la) * Math.sin(lo) * R); t.setXY(i, a, 1 - (.5 - la / Math.PI)); }
      p.needsUpdate = t.needsUpdate = true;
      const ix = this.nubes.geometry.index.array; for (let i = 0; i < ix.length; i += 3) { const a = new THREE.Vector3().fromBufferAttribute(p, ix[i]), b = new THREE.Vector3().fromBufferAttribute(p, ix[i + 1]), c = new THREE.Vector3().fromBufferAttribute(p, ix[i + 2]); const n = b.clone().sub(a).cross(c.clone().sub(a)); if (n.dot(a.add(b).add(c)) < 0) { const s = ix[i + 1]; ix[i + 1] = ix[i + 2]; ix[i + 2] = s; } }
    }
    // --- atmósfera (solo se calcula en el anillo que rodea al globo)
    this.uA = { uCam: u.uCam, uSol: u.uSol, uFuerza: u.uAireF, uTinte: u.uTinte, uBajo: u.uBajo, uTono: { value: new THREE.Vector3(1, 1, 1) } };
    const NF = 144, NR = 6, gA = new THREE.BufferGeometry(), pA = [], iA = []; for (let r = 0; r <= NR; r++) for (let k = 0; k <= NF; k++) pA.push(k / NF, r / NR, 0);
    for (let r = 0; r < NR; r++) for (let k = 0; k < NF; k++) { const a = r * (NF + 1) + k, b = a + NF + 1; iA.push(a, b, a + 1, a + 1, b, b + 1); }
    gA.setAttribute('position', new THREE.Float32BufferAttribute(pA, 3)); gA.setIndex(iA);
    this.aire = new THREE.Mesh(gA, new THREE.RawShaderMaterial({
      glslVersion: THREE.GLSL3, transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: this.uA,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendEquation: THREE.AddEquation,
      vertexShader: GLSL_BASE + GLSL_AIRE + `in vec3 position; uniform mat4 projectionMatrix,viewMatrix; uniform vec3 uCam; out vec3 vP;
      void main(){ // un aro que sigue al borde del planeta: el resto de la pantalla no se calcula
        float D=length(uCam), a0=asin(min(1.,.984/D)), a1=D>RA*1.0005?asin(RA/D)*1.002:PI; vec3 n=-uCam/D, e=normalize(cross(n,abs(n.y)<.9?vec3(0.,1.,0.):vec3(1.,0.,0.))), f=cross(n,e);
        float a=mix(a0,a1,position.y), o=position.x*2.*PI; vP=uCam+(n*cos(a)+(e*cos(o)+f*sin(o))*sin(a))*(sqrt(max(D*D-1.,0.))+.45); gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`,
      fragmentShader: GLSL_BASE + GLSL_AIRE + `in vec3 vP; out vec4 f; uniform vec3 uCam,uSol,uTono,uTinte; uniform float uFuerza,uBajo;
      void main(){ vec3 d=normalize(vP-uCam); vec2 k=corteAire(uCam,d); if(k.y<=k.x){ f=vec4(0.); return; }
        float b=dot(uCam,d), c=dot(uCam,uCam)-1., h=b*b-c; if(h>0.&&-b-sqrt(h)>0.) k.y=min(k.y,-b-sqrt(h));
        vec3 l,p; aire(uCam,d,k.x,k.y,uSol,${movil ? 8 : 10},l,p); float cs=dot(d,uSol), g=-.985, g2=g*g;
        float mie=1.5*((1.-g2)/(2.+g2))*(1.+cs*cs)/pow(1.+g2+2.*g*cs,1.5), ray=.75*(1.+cs*cs);
        float lo=clamp((uTinte.r-1.)/.13,0.,1.); vec3 col=(l*K_RAY*vec3(.56,.76,1.)*uTinte*mix(1.,ray,.7)+l*K_MIE*mix(vec3(1.),vec3(1.,.66,.27),lo)*(.5+mix(min(mie,60.),mie/(1.+mie*.034),lo)))*uFuerza*uTono;
        float hm=sqrt(max(dot(uCam,uCam)-b*b,0.))-1.; if(h<0.&&b<0.){ vec3 pt=normalize(uCam-d*b); float no=1.-smoothstep(-.30,.02,dot(pt,uSol)); // luminiscencia nocturna: la línea verdosa que se ve desde la órbita
          col+=(vec3(.030,.062,.036)*exp(-pow((hm-.0105)/.0022,2.))+vec3(.006,.010,.017)*exp(-hm/.0052))*no*(1.-uBajo); }
        if(uBajo>0.){ float D=length(uCam); col+=vec3(.0045,.0080,.0165)*exp(-abs(b/D+.02)*5.)*uBajo*(1.-smoothstep(-.32,.02,dot(uCam,uSol)/D)); } // cielo nocturno visto desde abajo: algo más claro hacia el horizonte
        float a=clamp(max(col.r,max(col.g,col.b))*1.7,0.,1.); f=vec4(aPantalla(revelar(col)),a); }`
    })); this.aire.renderOrder = 9; this.aire.frustumCulled = false;
    this.verNubes = 1; this.nubeA = 0; this.solVer = 1; this.tapado = 0; // tapado: una montaña se interpone
  }
  // La Vía Láctea se dibuja una sola vez en una imagen y después solo se copia: antes se recalculaba entera en cada cuadro.
  async revelarVia(r, tex) {
    const W = this.movil ? 1024 : 2048, rt = new THREE.WebGLRenderTarget(W, W / 2, { depthBuffer: false, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, uniforms: { uVia: v(tex), uRuido: RUIDO },
      vertexShader: GLSL_BASE + `in vec3 position; out vec2 q; void main(){ q=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }`,
      fragmentShader: GLSL_BASE + `in vec2 q; out vec4 f; uniform sampler2D uVia;
      void main(){ float la=(.5-q.y)*PI, lo=(q.x-.5)*2.*PI; vec3 p=vec3(cos(la)*cos(lo),sin(la),-cos(la)*sin(lo)); float m=textureLod(uVia,q,0.).r;
        float n=fbm3(p*14.)*.75+fbm3(p*46.)*.45; m=max(m-.16,0.)*smoothstep(.18,.92,n+m*.35);
        vec3 c=mix(vec3(.12,.16,.28),vec3(.42,.38,.38),clamp(m*1.6,0.,1.))*m*m*.19+vec3(.0005,.0008,.0018); f=vec4(pow(max(c,vec3(0.)),vec3(.416666667))*2.532+(azar(gl_FragCoord.xy)-.5)/255.,1.); }` })); m.frustumCulled = false; // ya con la curva de la pantalla: así el cielo es solo una lectura por punto
    const e = new THREE.Scene(); e.add(m); await compila(r, e, this.cam); const antes = r.getRenderTarget(); r.setRenderTarget(rt); r.render(e, this.cam); r.setRenderTarget(antes); m.geometry.dispose(); m.material.dispose(); tex.dispose(); this.uE.uFondo.value = rt.texture;
  }
  ponEstrellas({ p, c }) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('color', new THREE.BufferAttribute(c, 4));
    this.puntos = new THREE.Points(g, new THREE.RawShaderMaterial({
      glslVersion: THREE.GLSL3, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, uniforms: this.uE,
      vertexShader: GLSL_BASE + `in vec3 position; in vec4 color; uniform mat4 projectionMatrix,modelViewMatrix; uniform float uPx,uT,uBrillo; out vec4 c;
      void main(){ float f=color.a, s=clamp(1.55+1.9*pow(f,.45),1.7,6.5); c=vec4(color.rgb,clamp(pow(f,.55)*2.1,.10,2.8)*uBrillo*(.92+.08*sin(uT*2.4+position.x*3.1+position.y))); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); gl_PointSize=s*uPx; }`,
      fragmentShader: GLSL_BASE + `in vec4 c; out vec4 f; void main(){ float r=length(gl_PointCoord-.5)*2.; float a=exp(-r*r*3.4); f=vec4(c.rgb*c.a*a,1.); }`
    })); this.puntos.frustumCulled = false; this.puntos.renderOrder = 1; this.esfera.add(this.puntos);
  }
  // cam: cámara principal; t: instante simulado; reloj: segundos reales
  actualizar(cam, t, reloj, px, dt) {
    const c = this.cam; c.fov = cam.fov; c.aspect = cam.aspect; c.near = .1; c.far = 400; c.view = cam.view ? { ...cam.view } : null; c.updateProjectionMatrix(); c.quaternion.copy(cam.quaternion); c.updateMatrixWorld();
    const D = cam.position.length(), S = this.p.u.uSol.value;
    this.esfera.rotation.y = -gmst(t) * RAD; this.uE.uT.value = reloj; this.uE.uPx.value = Math.max(1, px * .95);
    // el Sol se apaga suavemente al ponerse detrás del planeta
    const mira = new THREE.Vector3(0, 0, -1).applyQuaternion(cam.quaternion), b = -cam.position.dot(S) / D, borde = Math.sqrt(Math.max(0, 1 - 1 / (D * D)));
    const libre = (b > 0 ? suave(borde + .004, borde - .010, b) : 1) * (1 - this.tapado); { const k = this.p.u.uBajo.value * (1 - suave(.01, .40, -b)), g = 1 - .45 * k; this.uS.uTin.value.set(g, g * (1 - .30 * k), g * (1 - .66 * k)); } // dentro del aire, el Sol bajo se ve anaranjado
    this.solVer += (libre - this.solVer) * Math.min(1, dt * 14);
    this.uS.uDir.value.copy(S); this.uS.uVer.value = this.solVer; this.uS.uAsp.value = cam.aspect; this.uS.uTam.value = cam.aspect < 1 ? .62 : .95; this.solM.visible = this.solVer > .002 && mira.dot(S) > .1;
    this.uE.uK.value = 1.055 / 2.532 * this.uE.uBrillo.value ** .416666667; this.uE.uBrillo.value += ((this.solM.visible ? 1 - .55 * this.solVer * suave(.80, .99, mira.dot(S)) : 1) - this.uE.uBrillo.value) * Math.min(1, dt * 4);
    const l = luna(t), m = aVec(l.lat, l.lon, l.r, new THREE.Vector3()).sub(cam.position); this.lunaM.position.copy(m).multiplyScalar(1); const dm = m.length(), r = .2727 * 2.1; this.lunaM.scale.setScalar(r); this.lunaM.lookAt(0, 0, 0); this.lunaM.rotateY(-Math.PI / 2);
    const cl = -cam.position.dot(m) / (D * dm); this.lunaM.visible = !(cl > 0 && Math.acos(lim(cl, -1, 1)) < Math.asin(1 / D) - .002 && dm > D);
    // nubes: se desvanecen al acercarse para dejar ver el suelo
    const alt = D - 1, obj = this.nuevas ? 0 : this.verNubes * suave(.10, .46, alt); this.nubeA += (obj - this.nubeA) * Math.min(1, dt * (this.nuevas ? 5 : 3.5));
    if (this.nuevas && this.nubeA < .03) { const v = this.uN.uTex.value; this.uN.uTex.value = this.p.u.uNube.value = this.nuevas.t; this.deHoy = this.nuevas.d; this.nuevas = null; if (v.propia) v.dispose(); } // las nubes de hoy reemplazan a las del atlas cuando no se ven
    this.uN.uA.value = this.nubeA; this.nubes.visible = this.nubeA > .004; this.p.u.uNubes.value = this.nubeA;
    this.p.u.uNubeL.value = Math.max(0, Math.log2((this.deHoy ? 2048 : 4096) / (2 * Math.PI) * alt * 2 * Math.tan(cam.fov * RAD / 2) / Math.max(600, this.altoPx || 1600)));
  }
}
