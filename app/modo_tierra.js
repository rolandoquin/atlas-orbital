// Modos sobre el propio planeta: vaciar el mar, cortarlo, atravesarlo, ver las estaciones y orbitarlo.
import * as THREE from '../lib/three.module.min.js';
import { GLSL_BASE, RUIDO } from './luz.js';
import { ico, esc } from './interfaz.js';
import { lim, mez, suave, RAD, DEG, KM, aVec, aLL, envLon, antipoda, num, km, rumbo, enArco, sol } from './geo.js';

const v = x => ({ value: x });

// ---------------------------------------------------------------- océanos vacíos
export function oceano(A, G) {
  const { motor, planeta: P, camara: C } = A; let e, auto = 0, nivel = 0, y0 = null; const F = [
    [70, 'Si se derritiera todo el hielo del planeta, el mar subiría unos 70 metros y taparía casi toda Florida, los Países Bajos y el delta del Ganges.'], [0, 'Así está el mar hoy. Movelo para vaciarlo o hacerlo subir.'],
    [-60, 'El mar empieza a bajar y aparecen las plataformas continentales, el borde sumergido de los continentes.'], [-200, 'Hace unos 20.000 años el mar estaba unos 120 metros más abajo: se podía caminar de Siberia a Alaska y de Francia a Inglaterra.'],
    [-1600, 'Quedan al aire las laderas de los continentes, cortadas por cañones más profundos que el del Colorado.'], [-4200, 'Asoma la dorsal oceánica: una cordillera de unos 65.000 km que da la vuelta al planeta como la costura de una pelota.'],
    [-7600, 'Ya casi no queda agua. Se ven las llanuras abisales, la mayor parte del fondo del mar.'], [-11001, 'Solo resisten las fosas. La más honda, la de las Marianas, baja casi 11.000 metros: el Everest entraría entero.']];
  const deP = p => p > .82 ? (p - .82) / .18 * 70 : -11000 * ((.82 - p) / .82) ** 2.35, aP = n => n >= 0 ? .82 + n / 70 * .18 : .82 - .82 * (-n / 11000) ** (1 / 2.35);
  const poner = (n, mano) => { nivel = lim(n, -11000, 70); G.obj.uMar = nivel; if (mano) auto = -1; else e.querySelector('input').value = aP(nivel) * 1000; const t = nivel > 1 ? F[0][1] : F.slice(1).find(f => nivel >= f[0])?.[1] || F.at(-1)[1]; e.querySelector('.grande').textContent = Math.abs(nivel) < 1 ? 'Nivel de hoy' : (nivel > 0 ? '+' : '−') + num(Math.abs(nivel) < 200 ? Math.round(Math.abs(nivel)) : Math.round(Math.abs(nivel) / 10) * 10) + ' m'; const p = e.querySelector('.txt'); if (p.textContent !== t) { p.textContent = t; A.hoja.encuadrar(); } };
  return {
    titulo: 'Océanos vacíos', async entrar() {
      A.sinNubes = true; A.aplicar(); A.exagO = 7; A.rot.filtro = { ciudades: false, fisico: false }; A.alfaFr = .5; G.rapidez = 5; G.estilo({ uSeco: 1 }); motor.forzarDia = 1;
      e = G.hud(`<h2 class="grande">Nivel de hoy</h2><p class="txt"></p><div class="ctl"><input type="range" min="0" max="1000" value="820" aria-label="Nivel del mar"></div><div class="chips"><button data-n="-11000">Vacío</button><button data-n="-4000">−4.000 m</button><button data-n="-120">Era de hielo</button><button data-n="0">Hoy</button><button data-n="70">Sin hielo</button></div>`);
      e.querySelector('input').oninput = ev => poner(deP(ev.target.value / 1000), true); e.querySelector('.chips').onclick = ev => { const b = ev.target.closest('button'); if (b) { auto = -1; y0 = { a: nivel, b: +b.dataset.n, t: 0 }; } }; poner(0);
      if (C.ran < .5 || C.ran > C.entero * 1.02) C.volar({ lat: C.lat, lon: C.lon, ran: Math.min(C.entero, 4.2) });
    },
    paso(dt) {
      if (y0) { y0.t = Math.min(1, y0.t + dt / 2.6); const k = y0.t * y0.t * (3 - 2 * y0.t), a = aP(y0.a), b = aP(y0.b); poner(deP(mez(a, b, k))); if (y0.t >= 1) y0 = null; return; }
      if (auto >= 0 && e) { auto += dt; if (auto > 1.6) { const k = lim((auto - 1.6) / 17, 0, 1); poner(deP(mez(.82, 0, k < .5 ? 2 * k * k * .9 + k * .1 : k * .955 + .0 + (k - .5) * .09))); if (k >= 1) auto = -1; } }
    },
    salir() { G.rapidez = 3.4; }
  };
}

// ---------------------------------------------------------------- corte del planeta
const CAPAS = [
  { n: 'Corteza', r: [.9945, 1], p: '0 a 70 km', t: 'hasta 1.000 °C', x: 'La capa donde vivimos. En proporción es más fina que la cáscara de una manzana: de 5 a 10 km bajo el mar y de 30 a 70 km bajo los continentes.' },
  { n: 'Manto', r: [.546, .9945], p: '70 a 2.890 km', t: '1.000 a 3.700 °C', x: 'Roca sólida que, con siglos de paciencia, fluye como un plástico. Su lento movimiento empuja los continentes. Es más del 80 % del volumen del planeta.' },
  { n: 'Núcleo externo', r: [.1915, .546], p: '2.890 a 5.150 km', t: '4.000 a 5.000 °C', x: 'Un océano de hierro y níquel líquidos. Al girar genera el campo magnético que nos protege del viento solar y mueve las brújulas.' },
  { n: 'Núcleo interno', r: [0, .1915], p: '5.150 a 6.371 km', t: 'unos 5.400 °C', x: 'Una bola de hierro sólido casi tan caliente como la superficie del Sol. No se derrite porque soporta la presión de todo el planeta.' }];
const MAT = GLSL_BASE + `
vec3 material(vec3 p, float r, float T){ // color y brillo de cada capa
  float n=fbm3(p*5.+vec3(0.,T*.05,T*.03)), n2=fbm3(p*13.-vec3(T*.05,0.,T*.04)); vec3 c;
  if(r>.9945) c=mix(vec3(.30,.20,.13),vec3(.52,.38,.26),n2);
  else if(r>.546){ float k=(r-.546)/.4485; float vet=smoothstep(.42,.62,fbm3(p*vec3(6.,6.,6.)+vec3(n*2.2,T*.06,n2*1.4)));
    c=mix(vec3(1.,.42,.10),mix(vec3(.74,.17,.05),vec3(.30,.07,.035),smoothstep(.25,1.,k)),smoothstep(0.,.6,k)); c*=.72+.55*n; c+=vec3(1.,.36,.07)*vet*.36*(1.-k*.6); if(r>.893&&r<.900) c*=.62; }
  else if(r>.1915){ float k=(r-.1915)/.3545; float s=fbm3(vec3(p.x*7.+n*3.,p.y*7.-T*.22,p.z*7.+T*.17)); c=mix(vec3(1.,.86,.46),vec3(1.,.52,.12),k); c*=.70+.75*s; c+=vec3(1.,.8,.4)*pow(s,4.)*1.2; }
  else { c=mix(vec3(1.,.985,.90),vec3(1.,.90,.62),smoothstep(0.,.19,r)); c*=1.02+.22*(n2-.5); }
  return c; }`;
export function interior(A, G) {
  const { motor, planeta: P, camara: C } = A; let g, e, ab = 0, obj = 0, elegida = -1; const u = { uA: v(0), uA2: v(0), uLon: v(0), uT: v(0), uCam: P.u.uCam, uSel: v(-1), uFoco: v(0), uRuido: RUIDO };
  const vs = `in vec3 position; uniform mat4 projectionMatrix,viewMatrix; uniform float uA,uA2,uLon; uniform vec2 uCual; out vec3 p; out float r; void main(){ float an=uLon+uCual.x*(uCual.y<.5?uA:uA2); r=length(position.xy); p=vec3(position.x*cos(an),position.y,-position.x*sin(an)); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`;
  const fsF = MAT + `in vec3 p; in float r; out vec4 f; uniform float uT,uSel,uFoco; uniform vec3 uCam; void main(){ vec3 c=material(p,r,uT); float cap=r>.9945?0.:r>.546?1.:r>.1915?2.:3.; float ao=smoothstep(0.,.10,length(p.xz))*.35+.65; c*=ao; c*=mix(1.,abs(cap-uSel)<.5?1.25:.34,uFoco); float d=min(abs(r-.546),abs(r-.9945)); c+=vec3(1.,.6,.3)*smoothstep(.006,.0,d)*.25; f=vec4(aPantalla(c*.86),1.); }`;
  const cara = (r0, r1, s, cual) => { const p = [], ix = [], nr = 3, na = 90; for (let i = 0; i <= nr; i++) for (let j = 0; j <= na; j++) { const r = mez(r0, r1, i / nr), a = (j / na - .5) * Math.PI; p.push(Math.cos(a) * r, Math.sin(a) * r, 0); } for (let i = 0; i < nr; i++) for (let j = 0; j < na; j++) { const a = i * (na + 1) + j, b = a + na + 1; ix.push(a, b, a + 1, a + 1, b, b + 1); } const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); q.setIndex(ix); return new THREE.Mesh(q, new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, uniforms: { ...u, uCual: v(new THREE.Vector2(s, cual)) }, vertexShader: GLSL_BASE + vs, fragmentShader: fsF })); };
  const bola = (r, corta) => new THREE.Mesh(new THREE.SphereGeometry(r, 72, 48), new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: u, vertexShader: GLSL_BASE + `in vec3 position; uniform mat4 projectionMatrix,viewMatrix; out vec3 p; void main(){ p=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }`, fragmentShader: MAT + `in vec3 p; out vec4 f; uniform float uT,uA2,uLon,uSel,uFoco; uniform vec3 uCam; void main(){ ${corta ? 'float a=atan(-p.z,p.x)-uLon; a=mod(a+PI,2.*PI)-PI; if(abs(a)<uA2) discard;' : ''} float r=length(p)-.0015; vec3 n=normalize(p), V=normalize(uCam-p); float k=max(dot(n,V),0.); vec3 c=material(p,r,uT)*(.42+.72*pow(k,.7)); c+=vec3(1.,.62,.25)*pow(1.-k,3.)*.55; c*=mix(1.,abs(${corta ? '2.' : '3.'}-uSel)<.5?1.2:.34,uFoco); f=vec4(aPantalla(c*.92),1.); }` }));
  const mostrar = i => { elegida = elegida === i ? -1 : i; u.uSel.value = elegida < 0 ? u.uSel.value : elegida; const c = CAPAS[elegida]; e.querySelector('h2').textContent = c ? c.n : 'El interior de la Tierra'; e.querySelector('.txt').innerHTML = c ? `<b>${c.p} de profundidad, ${c.t}</b><br>${esc(c.x)}` : 'Tocá una capa para conocerla. Podés girar el planeta para mirar el corte desde otro lado.'; e.querySelectorAll('.chips button').forEach((b, j) => b.classList.toggle('si', j === elegida)); A.hoja.encuadrar(); };
  return {
    titulo: 'El interior de la Tierra', async entrar() {
      g = new THREE.Group(); for (const o of [cara(.545, 1, 1, 0), cara(.545, 1, -1, 0), cara(.19, .5455, 1, 1), cara(.19, .5455, -1, 1), bola(.545, true), bola(.1912, false)]) { o.frustumCulled = false; o.renderOrder = 0; g.add(o); } g.visible = false; A.escena.add(g);
      P.u.uCorteLon.value = u.uLon.value = envLon(C.lon + 18) * RAD; obj = 1; A.sinNombres = true; A.sinFronteras = true; A.aplicar(); motor.forzarDia = 1; C.volar({ lat: lim(C.lat, 8, 22) || 16, lon: C.lon, ran: Math.min(C.entero * 1.02, 6.4), dur: 1.6 });
      e = G.hud(`<h2></h2><p class="txt"></p><div class="chips">${CAPAS.map(c => `<button>${c.n}</button>`).join('')}</div>`); e.querySelector('.chips').onclick = ev => { const b = ev.target.closest('button'); if (b) mostrar([...b.parentElement.children].indexOf(b)); }; mostrar(-1);
      A.rot.encima = x => { if (ab < .75) return; const q = {}, al = suave(.75, 1, ab), lado = this.lado ?? 1, L = u.uLon.value; x.font = '600 14px Geologica, system-ui, sans-serif'; x.textBaseline = 'middle'; const ya = []; CAPAS.forEach((c, i) => { const an = (L + lado * (i > 1 ? u.uA2.value : u.uA.value)), r = i === 0 ? .997 : i === 3 ? .06 : (c.r[0] + c.r[1]) / 2, la = [48, 22, 14, 0][i] * RAD, p3 = new THREE.Vector3(Math.cos(la) * r * Math.cos(an), Math.sin(la) * r, -Math.cos(la) * r * Math.sin(an)).project(C.cam); if (p3.z > 1) return; const X = (p3.x + 1) / 2 * motor.w, Y = (1 - p3.y) / 2 * motor.h, w = x.measureText(c.n).width, d = X + w + 46 > motor.w ? -1 : 1, X2 = lim(X + d * 26, 8, motor.w - w - 14), tx = d > 0 ? X2 : X - 24 - w; let ty = Y - 17; for (const [a, b, m] of ya) if (tx < a + m + 6 && tx + w > a - 6 && Math.abs(ty - b) < 19) ty = b + 19; ya.push([tx, ty, w]); x.globalAlpha = al * (elegida < 0 || elegida === i ? 1 : .35); x.strokeStyle = '#fff'; x.lineWidth = 1.5; x.beginPath(); x.moveTo(X, Y); x.lineTo(d > 0 ? X2 - 4 : X - 20, ty + 1); x.stroke(); x.beginPath(); x.arc(X, Y, 3, 0, 7); x.fillStyle = '#fff'; x.fill(); x.lineWidth = 4; x.strokeStyle = 'rgba(20,4,0,.72)'; x.lineJoin = 'round'; x.strokeText(c.n, tx, ty); x.fillText(c.n, tx, ty); }); x.globalAlpha = 1; };
    },
    paso(dt, t) { if (!g) return; ab += (obj - ab) * (1 - Math.exp(-dt * 1.7)); if (obj && ab > .995) ab = 1; const a = ab * .98; P.u.uCorte.value = a; u.uA.value = a; u.uA2.value = suave(.35, 1, ab) * .62; u.uT.value = t; g.visible = a > .003; u.uFoco.value += ((elegida < 0 ? 0 : 1) - u.uFoco.value) * Math.min(1, dt * 6); let dl = envLon(C.lon - u.uLon.value * DEG); this.lado = dl > 0 ? -1 : 1; A.rot.sucio = true; },
    tap(l, x, y) { const r = C.rayoEn(x, y), L = u.uLon.value; let m = -1, d = 1e9; const o = r.origin, w = r.direction, bola = (R, i, corta) => { const b = o.dot(w), h = b * b - o.lengthSq() + R * R; if (h < 0) return; const t = -b - Math.sqrt(h); if (corta) { const p = o.clone().addScaledVector(w, t), a = envLon((Math.atan2(-p.z, p.x) - L) * DEG); if (Math.abs(a) < u.uA2.value * DEG) return; } if (t > 0 && t < d) { d = t; m = i; } }; bola(.1912, 3); bola(.545, 2, true); for (const s of [1, -1]) for (const i of [0, 1]) { const an = L + s * (i ? u.uA2.value : u.uA.value), n = new THREE.Vector3(Math.sin(an), 0, Math.cos(an)), k = w.dot(n); if (Math.abs(k) < 1e-5) continue; const t = -o.dot(n) / k, p = o.clone().addScaledVector(w, t), rr = p.length(); if (t > 0 && t < d && p.x * Math.cos(an) - p.z * Math.sin(an) > 0 && (i ? rr > .19 && rr < .5455 : rr > .545 && rr < 1)) { d = t; m = i ? 2 : rr > .985 ? 0 : 1; } } if (m >= 0 && m !== elegida) mostrar(m); else if (m < 0 && elegida >= 0) mostrar(elegida); },
    salir() { let k = ab; const cierra = dt => { k = Math.max(0, k - dt * 1.9); const a = k * .98; if (G.activo?.id === 'interior') { quitar(); return; } P.u.uCorte.value = a; u.uA.value = a; u.uA2.value = suave(.35, 1, k) * .62; motor.mover = 1; if (k <= 0) quitar(); }, quitar = () => { motor.capas.splice(motor.capas.indexOf(cierra), 1); if (!(G.activo?.id === 'interior')) P.u.uCorte.value = 0; g.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); }); A.escena.remove(g); }; if (g) motor.capas.push(cierra); }
  };
}

// ---------------------------------------------------------------- túnel a las antípodas
export function tunel(A, G) {
  const { motor, planeta: P, camara: C } = A; let e, g, u, t = 0, d, no, fase = 0, q0, fin, saltar = false, pre = null; const R = .052;
  const gema = [[0, 15], [35, 600], [100, 1300], [660, 1650], [2700, 2700], [2890, 3900], [5150, 5100], [6371, 5400]], temp = k => { for (let i = 1; i < gema.length; i++) if (k <= gema[i][0]) return mez(gema[i - 1][1], gema[i][1], (k - gema[i - 1][0]) / (gema[i][0] - gema[i - 1][0])); return 5400; };
  const pos = x => x < 2.4 ? mez(1.9, 1.0, (x / 2.4) ** 2.2) : x < 13.4 ? (() => { const k = (x - 2.4) / 11, s = k < .5 ? .5 * (2 * k) ** 1.28 : 1 - .5 * (2 - 2 * k) ** 1.28; return mez(1, -1, s); })() : mez(-1, -1.42, 1 - (1 - lim((x - 13.4) / 1.8, 0, 1)) ** 2);
  return {
    titulo: 'Túnel', sinLado: true, async entrar({ lat = C.lat, lon = C.lon } = {}) {
      this.o = { lat, lon }; this.f = antipoda(lat, lon); d = aVec(lat, lon); no = aVec(lat + 90 > 90 ? lat - 90 : lat + 90, lon).multiplyScalar(lat + 90 > 90 ? -1 : 1).normalize(); { const a = lat * RAD, o = lon * RAD; no.set(-Math.sin(a) * Math.cos(o), Math.cos(a), Math.sin(a) * Math.sin(o)); }
      A.sinNombres = A.sinFronteras = true; A.aplicar(); motor.forzarDia = 1; e = G.hud(`<h2 class="grande">0 km</h2><p class="txt">Vamos a atravesar la Tierra en línea recta.</p>`);
      const q = new THREE.CylinderGeometry(R, R, 2, 56, 260, true); q.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d)); u = { uD: v(d), uCam: P.u.uCam, uT: v(0), uA: v(1), uRuido: RUIDO };
      g = new THREE.Mesh(q, new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.BackSide, uniforms: u, vertexShader: GLSL_BASE + `in vec3 position; uniform mat4 projectionMatrix,viewMatrix; out vec3 p; void main(){ p=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }`,
        fragmentShader: MAT + `in vec3 p; out vec4 f; uniform vec3 uD,uCam; uniform float uT; void main(){ float y=dot(p,uD), r=abs(y); vec3 w=normalize(p-uD*y); vec3 q=vec3(w*2.6)+uD*y*46.; float a=fbm3(q*1.3), b=fbm3(q*vec3(3.1)+4.), g2=abs(fbm3(q*.9+9.)*2.-1.);
          vec3 c=material(p*2.4+w*.35,r,uT); float hondo=1.-r; float grieta=smoothstep(.13,.0,g2)*smoothstep(.02,.12,hondo); c*=mix(.34,1.,smoothstep(.0,.45,hondo))*(.42+.95*a)*(.65+.6*b); c+=vec3(1.,.50,.14)*grieta*1.15*smoothstep(1.,.3,r); 
          if(r>.9945) c=mix(vec3(.10,.075,.055),vec3(.30,.23,.17),a)*(.5+b); float dis=length(p-uCam); vec3 luz=r<.1915?vec3(1.,.95,.78):r<.546?vec3(1.,.66,.24):mix(vec3(.62,.15,.04),vec3(.10,.03,.02),smoothstep(.55,1.,r)); c=mix(luz*.95,c,exp(-dis*3.0)); f=vec4(aPantalla(c),1.); }` })); g.frustumCulled = false; g.renderOrder = 0; A.escena.add(g);
      if (motor.quieto) { this.salida(); return; }
      const ok = await C.volar({ lat, lon, ran: .9, rum: 0, inc: 0, dur: C.ran > 3 ? 2.2 : 1.6, libre: false }); if (G.activo !== this) return; C.activo = false; fase = 1; t = 0; P.u.uHoyo.value.set(d.x, d.y, d.z, Math.cos(R * 1.0));
      e.querySelector('.txt').insertAdjacentHTML('afterend', '<div class="chips"><button>Saltar al final</button></div>'); e.querySelector('.chips button').onclick = () => { t = Math.max(t, 13.2); saltar = true; }; A.hoja.encuadrar();
      C.manda = dt => this.mando(dt);
    },
    mando(dt) {
      const c = C.cam;
      if (fase === 1) {
        t += dt; const s = pos(t), L = s >= 0 ? this.o : this.f; C.lat = L.lat; C.lon = L.lon; c.position.copy(d).multiplyScalar(s); c.up.copy(no); c.lookAt(c.position.clone().addScaledVector(d, -1)); c.rotateZ(Math.sin(t * .45) * .35); c.near = .0015; c.far = 9; c.clearViewOffset(); c.updateProjectionMatrix(); c.updateMatrixWorld(); u.uT.value = t;
        const dentro = Math.abs(s) < .998; P.grupo.visible = !dentro; A.cielo.nubes.material.visible = A.cielo.aire.visible = !dentro; const k = KM * (1 - Math.abs(Math.max(-1, Math.min(1, s)))), i = k < 70 ? 0 : k < 2890 ? 1 : k < 5150 ? 2 : 3;
        e.querySelector('h2').textContent = Math.abs(s) >= 1 ? (s > 0 ? 'Entrando…' : 'Salimos del otro lado') : num(Math.round(k / 10) * 10) + ' km de profundidad';
        const tx = Math.abs(s) >= 1 ? 'La Tierra mide 12.742 km de lado a lado.' : k > 6000 ? 'Estás en el centro de la Tierra. Acá no pesarías nada: la gravedad tira igual hacia todos lados.' : `${CAPAS[i].n}. Unos ${num(Math.round(temp(k) / 100) * 100 || 15)} °C.`; if (tx !== this.tx) { this.tx = tx; e.querySelector('.txt').textContent = tx; A.hoja.encuadrar(); }
        if (t > 15.2) { fase = 2; t = 0; q0 = c.quaternion.clone(); this.p0 = c.position.length(); } return true;
      }
      if (fase === 2) { // media vuelta para mirar el lugar de salida
        t += dt; const k = lim(t / 2.8, 0, 1), s = k * k * (3 - 2 * k); c.quaternion.copy(q0).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI * s)); c.position.copy(d).multiplyScalar(-mez(this.p0, 2.5, s)); c.near = .02; c.far = 12; c.updateProjectionMatrix(); c.updateMatrixWorld(); if (k >= 1) this.salida(); return true;
      }
      return false;
    },
    salida() {
      fase = 3; C.manda = null; C.activo = true; P.grupo.visible = true; A.cielo.nubes.material.visible = A.cielo.aire.visible = true; P.u.uHoyo.value.set(0, 0, 0, 2); g.visible = false; Object.assign(C, { lat: this.f.lat, lon: this.f.lon, ran: 1.5, ranO: 1.5, rum: 0, rumO: 0, inc: 0, incO: 0, vx: 0, vy: 0 }); C.colocar();
      A.sinNombres = A.sinFronteras = false; A.aplicar(); A.marcar(this.f); const m = A.mundo, en = m.paisEn(this.f.lat, this.f.lon), ag = !en && m.aguaEn(this.f.lat, this.f.lon), ce = m.completo && m.ciudadCercana(this.f.lat, this.f.lon);
      e = G.hud(`<h2>${en ? 'Saliste en ' + esc(en.p.n) : 'Saliste en el agua: ' + esc(ag ? ag.n : 'mar abierto')}</h2><p class="txt">${ce ? `La ciudad más cercana es ${esc(ce.c.n)}${m.porIso[ce.c.c] ? ' (' + esc(m.porIso[ce.c.c].n) + ')' : ''}, a ${km(ce.km)}. ` : ''}${en ? 'Tuviste suerte: solo cerca del 15 % de la tierra firme tiene tierra en sus antípodas.' : 'Es lo normal: casi todo punto de tierra firme tiene mar del otro lado.'}</p><div class="chips"><button class="si">Explorar acá</button><button>Volver por donde vine</button></div>`);
      const [a, b] = e.querySelectorAll('.chips button'), F = this.f; a.onclick = () => { G.salir(); A.ficha.mostrar(null, F.lat, F.lon); C.volar({ ...F, ran: .5 }); }; b.onclick = () => G.entrar('tunel', F);
    },
    salir() { C.manda = null; C.activo = true; P.grupo.visible = true; A.cielo.nubes.material.visible = A.cielo.aire.visible = true; P.u.uHoyo.value.set(0, 0, 0, 2); if (g) { A.escena.remove(g); g.geometry.dispose(); g.material.dispose(); } if (fase === 1 || fase === 2) { const s = C.cam.position.dot(d) >= 0 ? this.o : this.f; Object.assign(C, { ...s, ran: 1.5, ranO: 1.5, rum: 0, rumO: 0, inc: 0, incO: 0 }); } A.marcar(null); }
  };
}

// ---------------------------------------------------------------- estaciones del año
export function estaciones(A, G) {
  const { motor, planeta: P, camara: C } = A, MES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre']; let T = {}, base, e, t = new Date().getMonth(), anda = true, tx = -1;
  const FR = ['La nieve cubre casi la mitad de la tierra firme del hemisferio norte.', 'Siberia y Canadá siguen blancas; en Sudamérica es la época más verde.', 'El deshielo empieza a subir desde el sur.', 'Europa y China reverdecen mientras la nieve se retira.', 'La primavera llega a Siberia. En el sur empieza a secarse el pasto.', 'La nieve queda solo en las montañas y en el Ártico.', 'Pleno verano en el norte: los bosques boreales, en su punto más verde.', 'Las lluvias llegan al Sahel y el borde del Sahara se pinta de verde.', 'El Sahel está en su mejor momento; el Ártico empieza a enfriarse.', 'Vuelve la nieve a Siberia y al Tíbet.', 'El blanco avanza hacia el sur por Rusia y Canadá.', 'Invierno en el norte y verano en el sur: el ciclo vuelve a empezar.'];
  const real = m => m === 4 ? null : T[m + 1];
  return {
    titulo: 'Estaciones', async entrar() {
      const M = A.motor.mosaicos, pide = async m => { if (!T[m]) T[m] = await M.fija(`m${m}.webp`); return T[m]; }; this.viva = true; const ini = new Date().getMonth() + 1; [base] = await Promise.all([M.fija('m0.webp'), pide(ini === 5 ? 4 : ini)]); if (G.activo !== this) { base.dispose(); Object.values(T).forEach(x => x.dispose()); return; }
      P.u.uEst0.value = base; (async () => { for (let k = 0; k < 12 && this.viva; k++) { const m = (ini - 1 + k) % 12 + 1; if (m !== 5) { try { await pide(m); if (!this.viva) T[m].dispose(); } catch {} } } })();
      A.sinNubes = true; A.aplicar(); A.rot.filtro = { ciudades: false, fisico: false }; A.alfaFr = .45; motor.forzarDia = 1; G.estilo({ uEst: 1 });
      e = G.hud(`<h2 class="grande"></h2><p class="txt"></p><div class="ctl"><button class="pp" aria-label="Pausar">${ico('pausa')}</button><input type="range" min="0" max="1200" value="${t * 100}" aria-label="Mes"></div>`); const b = e.querySelector('.pp'), r = e.querySelector('input'); b.onclick = () => { anda = !anda; b.innerHTML = ico(anda ? 'pausa' : 'play'); b.setAttribute('aria-label', anda ? 'Pausar' : 'Reproducir'); }; r.oninput = () => { t = r.value / 100 % 12; if (anda) b.click(); };
      C.volar({ lat: Math.max(C.lat, 34), lon: C.lon, ran: Math.max(3.4, Math.min(C.entero, 5.2)) });
    },
    paso(dt) {
      if (!e) return; if (anda) t = (t + dt / 2.1) % 12; const m = Math.floor(t), k = suave(.38, 1, t - m), ant = i => { let j = i; while (!real(((j % 12) + 12) % 12)) { j--; if (i - j > 12) return base; } return real(((j % 12) + 12) % 12); };
      let a = ant(m), b = real((m + 1) % 12) || a, q = k; if (m === 3 && T[4] && T[6]) { a = T[4]; b = T[6]; q = k * .5; } else if (m === 4 && T[4] && T[6]) { a = T[4]; b = T[6]; q = .5 + k * .5; }
      P.u.uEstA.value = a; P.u.uEstB.value = b; P.u.uEstK.value = q; const n = (m + (t - m > .72 ? 1 : 0)) % 12; if (n !== tx) { tx = n; e.querySelector('h2').textContent = MES[n]; e.querySelector('.txt').textContent = FR[n]; A.hoja.encuadrar(); } if (anda) e.querySelector('input').value = t * 100;
    },
    salir() {                                              // suelta las imágenes solo cuando ya nadie las dibuja
      this.viva = false; const L = [base, ...Object.values(T)].filter(Boolean), U = [P.u.uEstA, P.u.uEstB, P.u.uEst0];
      const q = () => { const usa = U.filter(u => L.includes(u.value)); if (usa.length && P.u.uEst.value > .003) return; motor.capas.splice(motor.capas.indexOf(q), 1); for (const u of usa) u.value = P.negro; L.forEach(x => x.dispose()); }; motor.capas.push(q);
    }
  };
}

// ---------------------------------------------------------------- vuelo en órbita, como la Estación Espacial
export function orbita(A, G) {
  const { motor, camara: C, mundo: M } = A, I = 51.64 * RAD, VEL = 45; let e, f = 0, nodo = 0, T0, t = 0, lugar = '', cu = 0, ant = null, mira = 0, incl = 66;
  const punto = a => ({ lat: Math.asin(Math.sin(I) * Math.sin(a)) * DEG, lon: envLon(Math.atan2(Math.cos(I) * Math.sin(a), Math.cos(a)) * DEG + nodo - (a - f) / (2 * Math.PI) * 23.2) });
  return {
    titulo: 'En órbita', sinLado: true, async entrar() {
      const la = lim(C.lat, -50, 50); f = Math.asin(lim(Math.sin(la * RAD) / Math.sin(I), -1, 1)); nodo = 0; nodo = envLon(C.lon - punto(f).lon); T0 = Date.now(); const p = punto(f + .02), q = punto(f + .06);
      A.sinFronteras = true; A.aplicar(); A.rot.filtro = { fisico: false }; motor.forzarDia = 0; e = G.hud(`<h2>En órbita</h2><p class="txt">Volás a unos 420 km de altura y 27.600 km/h, como la Estación Espacial, pero con el tiempo ${VEL} veces más rápido.</p><p class="txt" id="oL" style="color:var(--tinta)"></p>`);
      await C.volar({ ...p, ran: .165, rum: rumbo(p.lat, p.lon, q.lat, q.lon), inc: 66, dur: 3.4, libre: false }); if (G.activo !== this) return; motor.real = false; motor.ritmo = VEL;
      { // arranca un poco antes del amanecer, que es lo mejor del viaje
        const sen = (t, l) => { const s = sol(t); return aVec(s.lat, s.lon).dot(aVec(l.lat, l.lon)); }, o = punto(f), ad = punto(f + .35); let m = 9; motor.tiempo = T0; for (let k = 0; k < 288; k++) { const t = T0 + k * 3e5, a = sen(t, o), b = sen(t, ad); if (b > a && Math.abs(a + .30) < m) { m = Math.abs(a + .30); motor.tiempo = t; if (m < .02) break; } }
      } A.camara.minR = Math.min(C.minR, .03);
      C.arrastre = (x, y, dx, dy) => { mira += dx * .18; incl = lim(incl - dy * .12, 30, 74); return true; };
      C.manda = dt => { t += dt; f += dt * VEL / 5560 * 2 * Math.PI; nodo = envLon(nodo - dt * VEL / 86164 * 360); if (!C.P.size) mira *= Math.exp(-dt * .5); const a = punto(f + .022), b = punto(f + .05); C.lat = a.lat; C.lon = a.lon; C.rum = C.rumO = rumbo(a.lat, a.lon, b.lat, b.lon) - mira; C.inc = C.incO = incl; C.ran = C.ranO = .165; };
    },
    paso(dt) {
      cu -= dt; if (cu > 0 || !e || !M.paises.length) return; cu = .6; const p = aLL(C.cam.position), en = M.paisEn(p.lat, p.lon), ag = !en && M.aguaEn(p.lat, p.lon), S = motor.solV, s = C.cam.position.clone().normalize().dot(S), n = en ? en.p.n : ag ? ag.n : 'mar abierto';
      const luz = s > .06 ? 'Es de día' : s > -.10 ? (ant !== null && s > ant ? 'Está amaneciendo' : 'Está atardeciendo') : 'Es de noche'; ant = s; const tx = `${luz} sobre ${n}.`; if (tx !== lugar) { lugar = tx; e.querySelector('#oL').textContent = tx; }
    },
    tap() {}, salir() { motor.real = true; motor.ritmo = 1; C.manda = null; C.arrastre = null; C.medida(C.w, C.h); C.volar({ lat: C.lat, lon: C.lon, ran: 1.9, rum: 0, inc: 0, dur: 2 }); }
  };
}
