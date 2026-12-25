// Modos con datos reales: viento (GFS), vuelos (OpenFlights) y terremotos (USGS).
import * as THREE from '../lib/three.module.min.js';
import { GLSL_BASE } from './luz.js';
import { Trazos } from './lineas.js';
import { $, ico, esc } from './interfaz.js';
import { b64, lim, RAD, DEG, KM, aVec, angulo, envLon, num, suave, distKm, km } from './geo.js';

const guardados = {}, trae = n => guardados[n] ||= fetch('data/' + n).then(r => { if (!r.ok) throw new Error(n); return r.json(); }).catch(e => { delete guardados[n]; throw e; });
const v = x => ({ value: x });
const tirar = o => { if (!o) return; o.parent && o.parent.remove(o); o.geometry && o.geometry.dispose(); o.material && o.material.dispose(); };

// ---------------------------------------------------------------- viento
export function viento(A, G) {
  const { motor, planeta: P, camara: C } = A, N = A.movil ? 2300 : 6200, H = A.movil ? 18 : 22, W = 256, R = Math.ceil(N / W); let d, U, Ve, tex, buf, m, cab = 0, paso = 0, ac = 0, lat, lon, vida, gen, vel;
  const RUMBOS = ['norte', 'noreste', 'este', 'sudeste', 'sur', 'sudoeste', 'oeste', 'noroeste'];
  const lee = (la, lo, o) => { const x = ((lo % 360) + 360) % 360, y = lim(90 - la, 0, 179.99), i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, i2 = (i + 1) % 360, k = j * 360, k2 = k + 360; const f = T => ((T[k + i] * (1 - a) + T[k + i2] * a) * (1 - b) + (T[k2 + i] * (1 - a) + T[k2 + i2] * a) * b) / 4; o.u = f(U); o.v = f(Ve); return o; };
  const q = {}, nace = i => { const r = Math.min(1.45, Math.acos(1 / (1 + C.altura)) * 1.05, C.ran * (.62 + C.inc / 60)) , a = Math.random() * 6.2832, s = Math.acos(1 - Math.random() * (1 - Math.cos(r))), la = C.lat * RAD, l2 = Math.asin(Math.sin(la) * Math.cos(s) + Math.cos(la) * Math.sin(s) * Math.cos(a)); lat[i] = l2 * DEG; lon[i] = envLon(C.lon + Math.atan2(Math.sin(a) * Math.sin(s) * Math.cos(la), Math.cos(s) - Math.sin(la) * Math.sin(l2)) * DEG); vida[i] = 1.4 + Math.random() * 3.6; gen[i] ^= 1; };
  const t3 = new THREE.Vector3();
  const escribe = fila => { const o = fila * R * W * 4; for (let i = 0; i < N; i++) { aVec(lat[i], lon[i], 1.0045, t3); const k = o + i * 4; buf[k] = t3.x; buf[k + 1] = t3.y; buf[k + 2] = t3.z; buf[k + 3] = vel[i] + gen[i] * 100; } };
  const sube = fila => { const gl = motor.r.getContext(), t = motor.r.properties.get(tex).__webglTexture; if (!t) { tex.needsUpdate = true; return; } motor.r.state.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, fila * R, W, R, gl.RGBA, gl.FLOAT, buf, fila * R * W * 4); };
  return {
    titulo: 'Viento', async entrar() {
      d = await trae('viento.json'); if (G.activo !== this) return; U = b64(d.u, Int8Array); Ve = b64(d.v, Int8Array); lat = new Float32Array(N); lon = new Float32Array(N); vida = new Float32Array(N); vel = new Float32Array(N); gen = new Uint8Array(N); buf = new Float32Array(W * R * H * 4);
      for (let i = 0; i < N; i++) { nace(i); vida[i] *= Math.random(); } for (let h = 0; h < H; h++) escribe(h);
      tex = new THREE.DataTexture(buf, W, R * H, THREE.RGBAFormat, THREE.FloatType); tex.minFilter = tex.magFilter = THREE.NearestFilter; tex.generateMipmaps = false; tex.needsUpdate = true;
      const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, -1, 0, 0, 1, 0, 1, -1, 0, 1, 1, 0], 3)); g.setIndex([0, 2, 1, 1, 2, 3]); g.instanceCount = N * (H - 1);
      this.u = { uPos: v(tex), uH: v(H), uR: v(R), uCab: v(0), uPant: v(new THREE.Vector2()), uAncho: v(2), uCam: P.u.uCam, uA: v(0) };
      m = new THREE.Mesh(g, new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: this.u, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
        vertexShader: GLSL_BASE + `in vec3 position; uniform sampler2D uPos; uniform int uH,uR,uCab; uniform vec2 uPant; uniform float uAncho,uA; uniform vec3 uCam; uniform mat4 projectionMatrix,viewMatrix; out vec4 c; out float b;
        vec3 tono(float k){ vec3 a=vec3(.20,.42,.72),d=vec3(.42,.80,.86),e=vec3(.97,.97,.90),f=vec3(1.,.66,.28),g=vec3(1.,.24,.14); return k<12.?mix(a,d,k/12.):k<30.?mix(d,e,(k-12.)/18.):k<55.?mix(e,f,(k-30.)/25.):mix(f,g,clamp((k-55.)/30.,0.,1.)); }
        void main(){ int n=uH-1, i=gl_InstanceID/n, s=gl_InstanceID-i*n; ivec2 p=ivec2(i%256,i/256); int a=(uCab-s+2*uH)%uH, d=(uCab-s-1+2*uH)%uH;
          vec4 A=texelFetch(uPos,ivec2(p.x,p.y+a*uR),0), B=texelFetch(uPos,ivec2(p.x,p.y+d*uR),0); gl_Position=vec4(2.,2.,2.,1.); c=vec4(0.); b=0.;
          if(floor(A.w/100.)!=floor(B.w/100.)||distance(A.xyz,B.xyz)>.2) return; float f=smoothstep(.0,.10,dot(normalize(A.xyz),uCam)-1.); if(f<=0.) return;
          mat4 M=projectionMatrix*viewMatrix; vec4 ca=M*vec4(A.xyz,1.), cb=M*vec4(B.xyz,1.); if(ca.w<=0.||cb.w<=0.) return; vec2 sa=ca.xy/ca.w*uPant, sb=cb.xy/cb.w*uPant, q=sa-sb; float l=length(q); q=l>1e-3?q/l:vec2(1.,0.);
          float k=float(s)+1.-position.x, w=uAncho*mix(1.,.35,k/float(n)); vec4 z=position.x>.5?ca:cb; z.xy+=vec2(-q.y,q.x)*position.y*w/uPant*z.w; gl_Position=z; b=position.y;
          float ve=mod(A.w,100.)*3.6; c=vec4(tono(ve),pow(1.-k/float(n),1.35)*f*uA*mix(.55,1.,clamp(ve/40.,0.,1.))); }`,
        fragmentShader: `precision highp float; in vec4 c; in float b; out vec4 f; void main(){ f=vec4(c.rgb*c.a*(1.-b*b*.55),1.); }` }));
      m.frustumCulled = false; m.renderOrder = 7; A.escena.add(m);
      A.sinNubes = true; A.aplicar(); A.alfaFr = .5; A.rot.filtro = { fisico: false }; motor.forzarDia = 1; G.estilo({ uGris: .80, uBrillo: .30, uAmb: .02 });
      const e = G.hud(`<h2>Viento en movimiento</h2><p id="vtx">Tocá el globo para medir el viento en ese punto. Datos reales del modelo GFS: 31 de enero de 2014.</p>
        <div class="escala" style="background:linear-gradient(90deg,#336bb8,#6bccdb 14%,#f7f7e6 35%,#ffa847 65%,#ff3d24)"></div><div class="esct"><span>0</span><span>20</span><span>40</span><span>60</span><span>85 km/h</span></div>`); this.e = e; if (C.ran < .5) C.volar({ lat: C.lat, lon: C.lon, ran: 1.6 }); else if (C.ran > C.entero * 1.05) C.ranO = C.entero;
    },
    paso(dt) {
      if (!m) return; this.u.uA.value = Math.min(.95, this.u.uA.value + dt * 1.2); this.u.uPant.value.set(motor.w * motor.pxAct, motor.h * motor.pxAct); this.u.uAncho.value = 1.7 * motor.pxAct; ac = Math.min(ac + dt, .1); const f = 1 / 40, k = .30 * Math.pow(lim(C.altura, .03, 4.5) / 4.5, .72);
      while (ac >= f) {
        ac -= f; for (let i = 0; i < N; i++) { vida[i] -= f; if (vida[i] <= 0 || Math.abs(lat[i]) > 88) { nace(i); lee(lat[i], lon[i], q); vel[i] = Math.hypot(q.u, q.v); continue; } lee(lat[i], lon[i], q); vel[i] = Math.hypot(q.u, q.v); lat[i] += q.v * k * f; lon[i] = envLon(lon[i] + q.u * k * f / Math.max(.05, Math.cos(lat[i] * RAD))); }
        if (++paso % 3 === 0) cab = (cab + 1) % H; escribe(cab); sube(cab);
      }
      this.u.uCab.value = cab;
    },
    tap(l) { if (!l || !U) return; lee(l.lat, l.lon, q); const s = Math.hypot(q.u, q.v) * 3.6, de = (Math.atan2(-q.u, -q.v) * DEG + 360) % 360, B = [1, 6, 12, 20, 29, 39, 50, 62, 75, 89], n = B.findIndex(b => s < b), no = ['calma', 'aire ligero', 'brisa muy débil', 'brisa débil', 'brisa moderada', 'brisa fresca', 'brisa fuerte', 'viento fuerte', 'temporal', 'temporal fuerte'][n < 0 ? 9 : n], p = A.mundo.paisEn(l.lat, l.lon); A.marcar(l); this.e.querySelector('#vtx').innerHTML = `<b class="grande" style="color:var(--tinta)">${Math.round(s)} km/h</b><br>${esc(no[0].toUpperCase() + no.slice(1))} desde el ${RUMBOS[Math.round(de / 45) % 8]}${p ? ', en ' + esc(p.p.n) : ', sobre el mar'}.`; A.hoja.encuadrar(); },
    salir() { tirar(m); tex && tex.dispose(); m = null; A.marcar(null); }
  };
}

// ---------------------------------------------------------------- vuelos
const ARCO = GLSL_BASE + `in vec3 position; in vec4 ab; in vec4 dat; uniform mat4 projectionMatrix,viewMatrix; uniform vec3 uCam; uniform vec2 uPant; uniform float uT,uAncho,uProg,uA,uAlto; out vec4 c; out float b;
vec3 g(vec2 q){ q*=.01745329252; float k=cos(q.y); return vec3(k*cos(q.x),sin(q.y),-k*sin(q.x)); }
vec3 en(vec3 A,vec3 B,float w,float t,float h){ float s=sin(w); vec3 p=(A*sin((1.-t)*w)+B*sin(t*w))/s; return p*(1.003+h*4.*t*(1.-t)); }`;
export function vuelos(A, G) {
  const { motor, planeta: P, camara: C } = A; let d, aire, aviones, puntos, rutas, sel = null, vec = null; const u = { uCam: P.u.uCam, uPant: v(new THREE.Vector2()), uT: v(0), uAncho: v(2), uProg: v(1), uA: v(0), uAlto: v(.06), uPx: v(1), uSel: v(-1) };
  const tira = n => { const p = [], ix = []; for (let i = 0; i <= n; i++) { p.push(i / n, -1, 0, i / n, 1, 0); if (i < n) { const a = i * 2; ix.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } } const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); return g; };
  const mat = (vs, uni = u) => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: uni, transparent: true, depthWrite: false, depthTest: true, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, vertexShader: ARCO + vs, fragmentShader: `precision highp float; in vec4 c; in float b; out vec4 f; void main(){ f=vec4(c.rgb*c.a*(1.-b*b*.6),1.); }` });
  const cuerpo = (T, col) => `void main(){ vec3 A=g(ab.xy), B=g(ab.zw); float w=acos(clamp(dot(A,B),-1.,1.)), h=uAlto*smoothstep(0.,1.6,w)*1.6+.004; b=position.y; ${T}
    vec3 p=en(A,B,w,t,h), p2=en(A,B,w,min(t+.004,1.004),h); mat4 M=projectionMatrix*viewMatrix; vec4 a=M*vec4(p,1.), e=M*vec4(p2,1.); if(a.w<=0.||e.w<=0.){ gl_Position=vec4(2.,2.,2.,1.); c=vec4(0.); return; } vec2 q=(e.xy/e.w-a.xy/a.w)*uPant; float l=length(q); q=l>1e-4?q/l:vec2(1.,0.); ${col} a.xy+=vec2(-q.y,q.x)*position.y*an/uPant*a.w; gl_Position=a; }`;
  const armar = (idx) => { const n = idx.length / 2, ab = new Float32Array(n * 4), da = new Float32Array(n * 4); for (let i = 0; i < n; i++) { let a = d.aeropuertos[idx[i * 2]], b = d.aeropuertos[idx[i * 2 + 1]]; const vuelta = Math.random() < .5; if (sel == null && vuelta) [a, b] = [b, a]; const w = Math.max(.02, angulo(a[2], a[3], b[2], b[3])); ab.set([a[3], a[2], b[3], b[2]], i * 4); da.set([Math.random(), .021 / w * (.85 + Math.random() * .3), w, sel == null ? 0 : vuelta ? 1 : 0], i * 4); } return [n, ab, da]; };
  const pon = (g, idx) => { const [n, ab, da] = armar(idx); g.setAttribute('ab', new THREE.InstancedBufferAttribute(ab, 4)); g.setAttribute('dat', new THREE.InstancedBufferAttribute(da, 4)); g.instanceCount = n; };
  const muestra = () => { const n = A.movil ? 1300 : 2600, r = d.rutas, o = []; for (let i = 0; i < n; i++) { const k = Math.floor(Math.random() ** 1.25 * r.length / 2); o.push(r[k * 2], r[k * 2 + 1]); } return o; };
  const texto = () => { const e = G.el; if (sel == null) { e.querySelector('h2').textContent = 'Vuelos por el mundo'; e.querySelector('.txt').innerHTML = `Tocá un aeropuerto para ver a dónde llega. ${num(d.aeropuertos.length)} aeropuertos y ${num(d.rutas.length / 2)} rutas reales de OpenFlights (2014); el movimiento de los aviones es simulado.`; e.querySelector('.chips').hidden = true; } else { const a = d.aeropuertos[sel], D = vec.map(i => d.aeropuertos[i]).sort((x, y) => y[4] - x[4]), l = [...D].sort((x, y) => angulo(a[2], a[3], y[2], y[3]) - angulo(a[2], a[3], x[2], x[3]))[0]; e.querySelector('h2').textContent = `${a[1]} (${a[0]})`; e.querySelector('.txt').innerHTML = `<b>${D.length} destino${D.length > 1 ? 's' : ''} directo${D.length > 1 ? 's' : ''}</b>. El más lejano: ${esc(l[1])}, a ${km(distKm(a[2], a[3], l[2], l[3]))}.`; const c = e.querySelector('.chips'); c.hidden = false; c.innerHTML = '<button class="si">Ver todos los vuelos</button>' + D.slice(0, 24).map(x => `<button data-i="${d.aeropuertos.indexOf(x)}">${esc(x[1])}</button>`).join(''); c.onclick = ev => { const b = ev.target.closest('button'); if (!b) return; b.dataset.i ? elegir(+b.dataset.i, true) : elegir(null); }; c.scrollLeft = 0; } A.hoja.encuadrar(); };
  const elegir = (i, ir) => {
    sel = i; u.uSel.value = i ?? -1; if (i == null) { vec = null; rutas.visible = false; pon(aviones.geometry, muestra()); A.rot.fijas = []; texto(); return; }
    vec = []; const p = [], r = d.rutas; for (let k = 0; k < r.length; k += 2) if (r[k] === i || r[k + 1] === i) { const o = r[k] === i ? r[k + 1] : r[k]; vec.push(o); p.push(i, o); }
    pon(rutas.geometry, p); rutas.visible = true; u.uProg.value = 0; const m = []; while (m.length < Math.min(700, p.length * 5)) m.push(...p); pon(aviones.geometry, m); const a = d.aeropuertos[i]; A.rot.fijas = [{ id: 'aer', n: a[1], lat: a[2], lon: a[3], est: 'sitio' }]; A.rot.t = 0; texto(); if (ir) C.volar({ lat: a[2], lon: a[3], ran: Math.max(1.3, Math.min(C.ran, 3)) });
  };
  return {
    titulo: 'Vuelos', async entrar() {
      d = await trae('vuelos.json'); if (G.activo !== this) return; aire = new THREE.Group(); A.escena.add(aire);
      aviones = new THREE.Mesh(tira(8), mat(cuerpo(`float x=position.x, L=.052/max(dat.z,.12); float t0=fract(dat.x+uT*dat.y)*(1.+L); float t=t0-(1.-x)*L; if(dat.w>.5) t=1.-t; float ok=step(0.,t)*step(t,1.); t=clamp(t,0.,1.);`, `float an=uAncho*mix(.25,1.15,x*x); c=vec4(mix(vec3(1.,.42,.20),vec3(1.,.95,.86),x*x*x),x*x*ok*uA*1.25);`)));
      rutas = new THREE.Mesh(tira(44), mat(cuerpo(`float t=position.x*uProg;`, `float an=uAncho*.62; c=vec4(vec3(.98,.50,.30),.42*uA*smoothstep(uProg,uProg-.12,t*.999));`))); rutas.visible = false;
      const n = d.aeropuertos.length, p = new Float32Array(n * 3), k = new Float32Array(n * 2), t = new THREE.Vector3(); d.aeropuertos.forEach((a, i) => { aVec(a[2], a[3], 1.0032, t); p.set([t.x, t.y, t.z], i * 3); k.set([a[4], i], i * 2); }); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('k', new THREE.BufferAttribute(k, 2));
      puntos = new THREE.Points(g, new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: u, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, vertexShader: GLSL_BASE + `in vec3 position; in vec2 k; uniform mat4 projectionMatrix,viewMatrix; uniform vec3 uCam; uniform float uPx,uA,uSel; out float a; void main(){ float K=length(uCam)-1., f=smoothstep(0.,.05,dot(normalize(position),uCam)-1.); gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); float s=sqrt(k.x); a=f*uA*clamp(s*.16+.10+.4*(1.-smoothstep(.2,1.4,K)),0.,.9); gl_PointSize=(2.2+s*.42*(1.+.8*(1.-smoothstep(.3,3.,K))))*uPx*(abs(k.y-uSel)<.5?2.2:1.); }`, fragmentShader: `precision highp float; in float a; out vec4 f; void main(){ float r=length(gl_PointCoord-.5)*2.; f=vec4(vec3(1.,.80,.62)*a*(smoothstep(1.,.2,r)*.8+smoothstep(.5,.2,r)*.6),1.); }` }));
      for (const [o, r] of [[rutas, 10], [aviones, 11], [puntos, 9]]) { o.frustumCulled = false; o.renderOrder = r; aire.add(o); } pon(aviones.geometry, muestra());
      A.sinNubes = true; A.aplicar(); A.alfaFr = .42; A.rot.filtro = { fisico: false }; motor.forzarNoche = true; G.estilo({ uGris: .25, uBrillo: .85, uAmb: .025 });
      G.hud(`<h2></h2><p class="txt"></p><div class="chips" hidden></div>`); texto(); if (C.ran > C.entero * 1.05 || C.ran < .35) C.volar({ lat: C.lat, lon: C.lon, ran: 2.6 });
    },
    paso(dt, t) { if (!aviones) return; u.uT.value += dt; u.uA.value = Math.min(1, u.uA.value + dt); u.uProg.value = Math.min(1, u.uProg.value + dt * .9); u.uPant.value.set(motor.w * motor.pxAct, motor.h * motor.pxAct); u.uPx.value = motor.pxAct; u.uAncho.value = lim(2.1 + (1 - suave(.3, 3, C.altura)) * 1.0, 1.6, 3.4) * motor.pxAct; u.uAlto.value = .05; },
    tap(l, x, y) { if (!l || !d) return; let m = null, b = 34; const q = {}; d.aeropuertos.forEach((a, i) => { if (angulo(l.lat, l.lon, a[2], a[3]) > C.ran * .16 + .01) return; C.proyecta(a[2], a[3], 1.003, q); if (!q.ok) return; const e = Math.hypot(q.x - x, q.y - y) - Math.sqrt(a[4]) * .9; if (e < b) { b = e; m = i; } }); if (m != null) elegir(m); else if (sel != null) elegir(null); },
    salir() { if (!aire) return; for (const o of [aviones, rutas, puntos]) tirar(o); A.escena.remove(aire); }
  };
}

// ---------------------------------------------------------------- terremotos
const FAMOSOS = [['1965-02-04', 'Islas Rat, Alaska'], ['1970-05-31', 'Áncash, Perú'], ['1976-07-27', 'Tangshan, China'], ['1985-09-19', 'México'], ['1994-06-09', 'Bolivia (muy profundo)'], ['1995-01-16', 'Kobe, Japón'], ['1999-08-17', 'İzmit, Turquía'], ['2001-06-23', 'Sur del Perú'], ['2003-09-25', 'Hokkaidō, Japón'], ['2004-12-26', 'Sumatra, Indonesia'], ['2005-03-28', 'Nias, Indonesia'], ['2005-10-08', 'Cachemira'], ['2008-05-12', 'Sichuan, China'], ['2010-01-12', 'Haití'], ['2010-02-27', 'Maule, Chile'], ['2011-03-11', 'Tōhoku, Japón'], ['2012-04-11', 'Océano Índico'], ['2013-05-24', 'Mar de Ojotsk'], ['2014-04-01', 'Iquique, Chile'], ['2015-04-25', 'Nepal'], ['2015-09-16', 'Illapel, Chile'], ['2016-04-16', 'Ecuador']];
export function sismos(A, G) {
  const { motor, planeta: P, camara: C } = A; let d, m, placas, dia, mag, la, lo, total, t = 0, anda = true, fam = [], fijo = null; const DUR = 62, u = { uDia: v(0), uPx: v(1), uCam: P.u.uCam, uA: v(0), uEsc: v(1) };
  const MES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  return {
    titulo: 'Terremotos', async entrar() {
      d = await trae('sismos.json'); if (G.activo !== this) return; dia = b64(d.dia, Uint16Array); mag = b64(d.mag, Uint8Array); la = b64(d.lat, Int16Array); lo = b64(d.lon, Int16Array); total = dia[d.n - 1];
      const p = new Float32Array(d.n * 3), k = new Float32Array(d.n * 2), a = new THREE.Vector3(); for (let i = 0; i < d.n; i++) { aVec(la[i] / 300, lo[i] / 180, 1.004, a); p.set([a.x, a.y, a.z], i * 3); k.set([dia[i], mag[i] / 10], i * 2); }
      for (const [f, n] of FAMOSOS) { const D = Math.round((Date.parse(f) - Date.parse(d.desde)) / 864e5); let b = -1; for (let i = 0; i < d.n; i++) if (Math.abs(dia[i] - D) <= 1 && (b < 0 || mag[i] > mag[b])) b = i; if (b >= 0) fam.push({ d: dia[b], n, lat: la[b] / 300, lon: lo[b] / 180, m: mag[b] / 10 }); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('k', new THREE.BufferAttribute(k, 2));
      m = new THREE.Points(g, new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: u, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
        vertexShader: GLSL_BASE + `in vec3 position; in vec2 k; uniform mat4 projectionMatrix,viewMatrix; uniform vec3 uCam; uniform float uDia,uPx,uA,uEsc; out vec3 q; void main(){ float e=(uDia-k.x)/mix(170.,620.,smoothstep(6.6,8.8,k.y)); float f=smoothstep(0.,.06,dot(normalize(position),uCam)-1.); if(e<0.||f<=0.){ gl_Position=vec4(2.,2.,2.,1.); gl_PointSize=1.; q=vec3(0.); return; }
          float M=pow(2.05,k.y-5.5), s=(e<1.?mix(7.+M*4.6,5.+M*5.6,e):2.1+M*.16)*uEsc; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); gl_PointSize=min(s*uPx,260.); q=vec3(e,f*uA,k.y); }`,
        fragmentShader: `precision highp float; in vec3 q; out vec4 f; void main(){ float r=length(gl_PointCoord-.5)*2.; if(r>1.) discard; vec3 h=mix(vec3(1.,.55,.22),vec3(1.,.22,.12),smoothstep(6.,8.,q.z)); if(q.x<1.){ float o=smoothstep(.16,.0,abs(r-q.x*.86))*(1.-q.x)*1.1, n=exp(-r*r*16.)*(1.-q.x)*1.5; f=vec4(mix(h,vec3(1.,.95,.86),n*.6)*(o+n)*q.y,1.); } else f=vec4(h*smoothstep(1.,.2,r)*.34*q.y,1.); }` })); m.frustumCulled = false; m.renderOrder = 11; A.escena.add(m);
      placas = new Trazos(P, { color: [1, .74, .55, .62], ancho: 1.5, orden: 4 }); placas.poner(d.placas.map(a => { const o = new Float32Array(a.length); let x = 0, y = 0; for (let i = 0; i < a.length; i += 2) { x += a[i]; y += a[i + 1]; o[i] = x / 100; o[i + 1] = y / 100; } return o; })); A.escena.add(placas.malla);
      A.sinNubes = true; A.sinFronteras = true; A.aplicar(); A.rot.filtro = { ciudades: false, fisico: false }; motor.forzarDia = 1; G.estilo({ uGris: .72, uBrillo: .36, uAmb: .02 });
      const e = this.e = G.hud(`<h2 class="grande" id="sF"></h2><p class="txt" id="sT"></p><div class="ctl"><button class="pp" id="sP" aria-label="Pausar">${ico('pausa')}</button><input type="range" id="sR" min="0" max="1000" value="0" aria-label="Fecha"></div>`);
      e.querySelector('#sP').onclick = () => { anda = !anda; if (anda && t >= DUR) t = 0; this.boton(); }; e.querySelector('#sR').oninput = ev => { t = ev.target.value / 1000 * DUR; anda = false; this.boton(); }; if (C.ran < 1.2 || C.ran > C.entero * 1.05) C.volar({ lat: C.lat * .5, lon: C.lon, ran: C.entero });
    },
    boton() { const b = this.e.querySelector('#sP'); b.innerHTML = ico(anda ? 'pausa' : 'play'); b.setAttribute('aria-label', anda ? 'Pausar' : 'Reproducir'); },
    paso(dt, r) {
      if (!m) return; if (anda) { t = Math.min(DUR, t + dt); if (t >= DUR) { anda = false; this.boton(); } } const D = t / DUR * (total + 500); u.uDia.value = D; u.uPx.value = motor.pxAct; u.uA.value = Math.min(1, u.uA.value + dt); u.uEsc.value = lim(1.15 + (1 - suave(.3, 5, C.altura)) * .7, 1, 2); placas.alDia(motor.w, motor.h, motor.pxAct, r); placas.u.uAncho.value = 1.6 * motor.pxAct;
      const f = new Date(Date.parse(d.desde) + Math.min(D, total) * 864e5), tx = MES[f.getUTCMonth()] + ' de ' + f.getUTCFullYear(); if (tx !== this.tx) { this.tx = tx; let a = 0, b = d.n; while (a < b) { const c = (a + b) >> 1; dia[c] <= D ? a = c + 1 : b = c; } this.e.querySelector('#sF').textContent = tx[0].toUpperCase() + tx.slice(1); if (!fijo) this.e.querySelector('#sT').textContent = `${num(a)} terremotos de magnitud 5,5 o más (USGS). Las líneas son los bordes de las placas.`; if (anda) this.e.querySelector('#sR').value = t / DUR * 1000; }
      const x = fam.filter(q => D >= q.d && D < q.d + 720).at(-1) || null; if (x !== fijo) { fijo = x; A.rot.fijas = x ? [{ id: 'q' + x.d, n: x.n, lat: x.lat, lon: x.lon, est: 'sitio', sub: 'Magnitud ' + x.m.toLocaleString('es-PY', { minimumFractionDigits: 1 }) }] : []; A.rot.t = 0; if (x) this.e.querySelector('#sT').innerHTML = `<b>${esc(x.n)}, magnitud ${x.m.toLocaleString('es-PY', { minimumFractionDigits: 1 })}</b><br>Año ${new Date(Date.parse(d.desde) + x.d * 864e5).getUTCFullYear()}.`; else this.tx = ''; A.hoja.encuadrar(); }
    },
    tap(l) { if (!l) return; const f = 2 + C.ran * 1.2; let b = -1; for (let i = 0; i < d.n; i++) { if (dia[i] > u.uDia.value) break; if (Math.abs(la[i] / 300 - l.lat) < f && angulo(la[i] / 300, lo[i] / 180, l.lat, l.lon) * DEG < f && (b < 0 || mag[i] > mag[b])) b = i; } if (b < 0) return; const q = new Date(Date.parse(d.desde) + dia[b] * 864e5); anda = false; this.boton(); A.marcar({ lat: la[b] / 300, lon: lo[b] / 180 }); this.e.querySelector('#sT').innerHTML = `<b>El más fuerte de esta zona: magnitud ${(mag[b] / 10).toLocaleString('es-PY', { minimumFractionDigits: 1 })}</b><br>${q.getUTCDate()} de ${MES[q.getUTCMonth()]} de ${q.getUTCFullYear()}.`; },
    salir() { tirar(m); if (placas) tirar(placas.malla); A.marcar(null); }
  };
}
