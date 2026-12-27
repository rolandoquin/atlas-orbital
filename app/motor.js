// Motor: une cámara, planeta y cielo; lleva el reloj, la calidad automática y el ciclo de dibujo.
import * as THREE from '../lib/three.module.min.js';
import { Mosaicos, CERCA } from './mosaicos.js';
import { Planeta } from './planeta.js';
import { Cielo, compila } from './cielo.js';
import { Camara } from './camara.js';
import { Calidad } from './calidad.js';
import { aVec, aLL, sol, lim, suave, envLon, angulo, RAD } from './geo.js';
import { pedir } from './tareas.js';

const V3 = () => new THREE.Vector3(), S0 = V3(), D0 = V3(), no = V3(), e = V3(), der = V3(), arr = V3();

// Pide la tarjeta gráfica. Si el navegador dibuja sin ella, con el procesador, el globo anda igual, pero sin suavizar bordes: ahí es lo más caro de todo
function tarjeta(lienzo) {
  const o = { alpha: false, stencil: false, antialias: true, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: true }; let gl = lienzo.getContext('webgl2', o), sin = false, placa = '';
  if (!gl) { gl = lienzo.getContext('webgl2', { ...o, antialias: false, failIfMajorPerformanceCaveat: false }); sin = !!gl; }
  if (gl) try { const x = gl.getExtension('WEBGL_debug_renderer_info'); placa = String(gl.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : gl.RENDERER)); sin ||= /swiftshader|llvmpipe|softpipe|basic render/i.test(placa); } catch {}
  return { gl, sin, placa };
}

export class Motor {
  constructor(lienzo, { nivel = 'auto', medido = null } = {}) {   // nivel: 'auto' se ajusta solo, 'fluido' prioriza la velocidad, 'nitido' el detalle
    const { gl, sin, placa } = tarjeta(lienzo); this.sinTarjeta = sin; this.placa = placa; this.tactil = matchMedia('(pointer:coarse)').matches;
    const chico = this.movil = sin || this.tactil || Math.min(innerWidth, innerHeight) < 480; // equipo con menos memoria y potencia: teléfonos, tabletas y navegadores sin tarjeta gráfica
    this.quieto = matchMedia('(prefers-reduced-motion:reduce)').matches;
    this.r = new THREE.WebGLRenderer({ canvas: lienzo, context: gl, stencil: false });
    this.r.autoClear = false; this.r.outputColorSpace = THREE.LinearSRGBColorSpace; this.r.setClearColor(0x000000, 1); this.r.info.autoReset = false; this.r.debug.checkShaderErrors = false; // revisar errores obliga a esperar a la tarjeta gráfica
    this.escena = new THREE.Scene(); this.camara = new Camara(lienzo, this); this.mosaicos = new Mosaicos(this.r, { movil: chico });
    this.planeta = new Planeta(this.mosaicos, { movil: chico }); this.cielo = new Cielo(this.planeta, { movil: chico });
    this.escena.add(this.planeta.grupo, this.cielo.nubes, this.cielo.aire, this.cielo.solM); this.escena.add(this.planeta.pieza);
    this.capas = [];                                      // funciones de cada modo que corren en cada cuadro
    this.tiempo = Date.now(); this.ritmo = 1; this.real = true;  // instante simulado y velocidad del reloj
    this.luz = 'auto'; this.mezclaDia = 0; this.reloj = 0; this.q = new Calidad(); this.cargando = true; this.medido = medido?.v === 2 && !!medido.sin === sin ? medido : null; this.alMedirRitmo = null; this.fijarNivel(nivel, true);
    this.vivo = false; this.exag = this.exagV = 2; this.planeta.suelo = (a, o) => this.alturaBase(a, o); this.solV = new THREE.Vector3(1, 0, 0); this.mover = 0; this.elevar = 0;
    this.medir(); addEventListener('resize', () => this.medir()); if (window.ResizeObserver) new ResizeObserver(() => this.medir()).observe(lienzo.parentElement);
    lienzo.addEventListener('webglcontextlost', e => { e.preventDefault(); this.vivo = false; this.alPerder && this.alPerder(); });
    document.addEventListener('visibilitychange', () => { this.ult = 0; if (!document.hidden) this.arrancar(); });
  }
  // Cuántos puntos se dibujan y qué adornos se permiten según el nivel elegido
  fijarNivel(n, inicio) {
    const d = this.dpr = devicePixelRatio || 1, q = this.q; this.nivel = n; this.pxMin = Math.min(d, n === 'fluido' ? .8 : .95); this.pxMax = Math.min(d, n === 'fluido' ? 1.2 : 2);
    q.empezar({ px: this.sinTarjeta ? this.pxMin : this.movil && n === 'auto' ? Math.min(1.5, this.pxMax) : this.pxMax, min: this.pxMin, max: this.pxMax, maxF: Math.min(d, n === 'fluido' ? 1.5 : 2), ahorro: n === 'fluido' || this.sinTarjeta ? 1 : 0, medido: n === 'auto' ? this.medido : null });
    this.parado = false; this.tAnda = performance.now(); this.pxAct = q.px; this.ahorro = q.ahorro; if (!inicio) { this.medir(); this.alMedir?.(this.w, this.h); this.mover = 1; }
  }
  // En movimiento manda la fluidez; apenas la cámara se queda quieta, se dibuja con todos los puntos que el equipo pueda
  #nitidez(mv, ahora) {
    const q = this.q, lento = this.camara.paseo && !q.pesado; if (mv && !lento || this.animado || this.cargando) this.tAnda = ahora; const f = this.nivel !== 'nitido' && ahora - this.tAnda > 380; // el giro lento en reposo también se dibuja nítido
    if (f !== this.parado) { this.parado = f; this.salta = 3; if (!f) q.arranca(ahora); }
    const px = f ? q.fijo : q.px; if (px !== this.pxAct) { this.pxAct = px; this.#lienzo(); }
  }
  #lienzo() { this.pxPuesto = this.pxAct; this.r.setDrawingBufferSize(this.w, this.h, this.pxAct); this.cielo.altoPx = this.h * this.pxAct; }
  // Prepara todos los sombreados por adelantado, sin frenar la página, para que nada se corte la primera vez que aparece
  async preparar() {
    const r = this.r, t = new Promise(k => setTimeout(k, 6000)); this.planeta.reservar(this.movil ? 22 : 34);
    await Promise.race([Promise.all([compila(r, this.escena, this.camara.cam), compila(r, this.cielo.escena, this.cielo.cam)]), t]);
  }
  medir() {
    const c = this.r.domElement.parentElement, w = c.clientWidth || innerWidth, h = c.clientHeight || innerHeight, otro = w !== this.w || h !== this.h; if (this.dpr !== (devicePixelRatio || 1)) { this.medido = this.nivel === 'auto' ? { ...this.q.aprendido, fijo: 0 } : null; this.w = 0; this.fijarNivel(this.nivel); return; } // cambió de pantalla o de zoom
    if (!otro && this.pxAct === this.pxPuesto) return; this.w = w; this.h = h; this.#lienzo(); if (otro) { this.camara.medida(w, h); this.alMedir && this.alMedir(w, h); } this.mover = 1;
    if (this.vivo && this.listo) this.cuadro(0);           // cambiar el tamaño borra el lienzo: se vuelve a dibujar en el acto para que no parpadee
  }
  async cargarBase(avance) {                              // lo mínimo para ver el planeta; el relieve llega enseguida
    const M = this.mosaicos, P = this.planeta; let n = 0; const paso = x => { avance(++n / 2); return x; };
    M.fija('r0.jpg', { modo: 'relieve' }).then(t => { this.alturas = t.alturas; CERCA.tierra = t.tierra; P.ponBase(P.base.d, P.base.n, t); this.mover = 1; this.relieveListo = true; this.alRelieve?.(); }, () => {});
    const [d, l] = await Promise.all([M.fija('d3_0_0.webp').then(paso), M.fija('n3_0_0.webp', { modo: 'gris' }).then(paso)]);
    P.ponBase(d, l, P.base.r); this.listo = true;
  }
  async cargarCielo() {
    const M = this.mosaicos;
    M.fija('clouds.webp', { modo: 'gris', repite: true }).then(t => { this.cielo.uN.uTex.value = t; this.planeta.u.uNube.value = t; this.cielo.hayNubes = true; }, () => {});
    M.fija('via.jpg', { modo: 'gris', repite: true }).then(async t => { await this.cielo.revelarVia(this.r, t); this.mover = 1; }).catch(() => {}); M.fija('luna.jpg', { modo: 'gris' }).then(t => this.cielo.uL.uTex.value = t, () => {});
    try { this.cielo.ponEstrellas(await pedir('estrellas')); const p = this.cielo.puntos; p.visible = false; await compila(this.r, this.cielo.escena, this.cielo.cam); p.visible = true; this.mover = 1; } catch {}
  }
  // Altura del terreno en metros (negativa bajo el mar): con el relieve fino si ya llegó, o con el general
  altura(lat, lon) { const h = this.mosaicos.alturaFina(lat, lon); return h == null ? this.alturaBase(lat, lon) : h; }
  alturaBase(lat, lon) {
    const alt = this.alturas; if (!alt || Math.abs(lat) > 84.9) return 0; const y = (.5 - Math.log(Math.tan(Math.PI / 4 + lat * RAD / 2)) / (2 * Math.PI)) * 1024 - .5, x = (lon + 180) / 360 * 1024 - .5, i = Math.floor(x), j = lim(Math.floor(y), 0, 1022), a = x - i, b = y - j, q = (X, Y) => alt[Y * 1024 + ((X % 1024) + 1024) % 1024];
    const v = (q(i, j) * (1 - a) + q(i + 1, j) * a) * (1 - b) + (q(i, j + 1) * (1 - a) + q(i + 1, j + 1) * a) * b; return v >= 128 ? ((v - 128) / 127) ** 2 * 8848 : -(((128 - v) / 128) ** 2) * 11000;
  }
  #terreno() {                                            // de cerca la cámara se apoya en el terreno, y las montañas se exageran menos
    const c = this.camara, k = 1 - suave(.012, .10, c.altura), v = this.exagV = this.exag + (1 + (this.exag - 1) * .35 - this.exag) * k, ex = this.planeta.ex = v / 6371000, f = 1 - suave(.05, .30, c.ran);
    if (f <= 0) { c.sueloO = c.bajoO = 0; return; } c.sueloO = Math.max(0, this.altura(c.lat, c.lon)) * ex * f; const p = aLL(c.cam.position); c.bajoO = Math.max(0, this.altura(p.lat, p.lon)) * ex;
  }
  // Nubes de ahora, vistas por los satélites meteorológicos. Si no llegan, quedan las del atlas
  nubesDeHoy() {
    if (this.pidioNubes && Date.now() - this.pidioNubes < 108e5) return; this.pidioNubes = Date.now();
    this.mosaicos.fija('https://clouds.matteason.co.uk/images/2048x1024/clouds.jpg', { modo: 'nubes', repite: true }).then(t => { this.cielo.nuevas = { t, d: Date.now() }; this.mover = 1; }, () => { this.pidioNubes = 0; });
  }
  iluminar(dt) {                                          // dirección del Sol según el modo de luz
    const c = this.camara, a = c.altura, u = this.planeta.u, S = this.solV; if (this.tiempo !== this.tSol) { const s = sol(this.tiempo); this.tSol = this.tiempo; aVec(s.lat, s.lon, 1, S0); } S.copy(S0);
    let dia = this.luz === 'dia' ? 1 : this.luz === 'real' ? 0 : 1 - suave(.30, .95, a); if (this.forzarDia != null) dia = this.forzarDia;
    this.mezclaDia += (dia - this.mezclaDia) * (1 - Math.exp(-dt * 3.2)); const m = this.mezclaDia;
    if (m > .001) {                                       // Sol "de exploración": alto y algo de costado, sin perder el relieve
      const R = c.rum * RAD, la = c.lat * RAD, lo = c.lon * RAD, p = aVec(c.lat, c.lon, 1, D0); no.set(-Math.sin(la) * Math.cos(lo), Math.cos(la), Math.sin(la) * Math.sin(lo)); e.set(-Math.sin(lo), 0, -Math.cos(lo));
      der.copy(e).multiplyScalar(Math.cos(R)).addScaledVector(no, -Math.sin(R)); arr.copy(no).multiplyScalar(Math.cos(R)).addScaledVector(e, Math.sin(R));
      const D = p.addScaledVector(der, -.62).addScaledVector(arr, .50).normalize(), an = S.angleTo(D), g = Math.sin(an); // siempre desde arriba a la izquierda
      if (an > 3.1) S.addScaledVector(der, .1).normalize(); if (g > 1e-3) S.multiplyScalar(Math.sin((1 - m) * an) / g).addScaledVector(D, Math.sin(m * an) / g).normalize();
    }
    this.noche = (this.noche || 0) + ((this.forzarNoche ? 1 : 0) - (this.noche || 0)) * (1 - Math.exp(-dt * 2.8)); // modo nocturno: el Sol queda detrás del planeta
    if (this.noche > .002) { const p = c.cam.position.clone().normalize(), l = new THREE.Vector3().crossVectors(c.cam.up, p).normalize(), D = p.multiplyScalar(-1).addScaledVector(l, -.62).addScaledVector(c.cam.up, .22).normalize(), an = S.angleTo(D), g = Math.sin(an), k = this.noche; if (g > 1e-3) S.multiplyScalar(Math.sin((1 - k) * an) / g).addScaledVector(D, Math.sin(k * an) / g).normalize(); }
    u.uSol.value.copy(S); { const D = c.cam.position.length(), b = u.uBajo.value = 1 - suave(.008, .035, D - 1), k = b * (1 - suave(.03, .34, S.dot(c.cam.position) / D)); u.uTinte.value.set(1 + .13 * k, 1 - .17 * k, 1 + .13 * k); this.solBajo = k; this.#montes(S, D, b); } // dentro del aire, con el Sol bajo: el ozono le saca el verde al cielo
  }
  // ¿Hay una montaña entre la cámara y el Sol?
  #montes(S, D, bajo) {
    const p = this.camara.cam.position; let t = 0; if (bajo > .5 && S.dot(p) < .55 * D && S.dot(p) > -.08 * D) for (const d of [.0003, .0008, .0016, .003, .005, .008, .0125]) { e.copy(p).addScaledVector(S, d); const l = aLL(e); if (e.length() < 1 + Math.max(0, this.altura(l.lat, l.lon)) * this.planeta.ex) { t = 1; break; } } this.cielo.tapado = t;
  }
  cuadro(dt, ciclo) {                                     // calcula y dibuja un cuadro
    const c = this.camara, P = this.planeta, u = P.u; this.reloj += dt;
    if (this.real) this.tiempo = Date.now(); else this.tiempo += dt * 1000 * this.ritmo;
    for (const f of [...this.capas]) f(dt, this.reloj); 
    this.#terreno(); const mv = this.mv = c.actualizar(dt); if (mv) this.mover = 1; else this.mover = Math.max(0, this.mover - dt * 1.4); if (ciclo) this.#nitidez(mv, performance.now());
    const H = this.h * (ciclo ? Math.max(this.q.px, this.q.fijo) : this.pxAct); this.H = H; if (dt > 0) this.#adelanta(dt, H); // el detalle del mapa es el de la imagen quieta: así no cambia al arrancar
    u.uCam.value.copy(c.cam.position); P.mirar(c); this.iluminar(dt); u.uT.value = this.reloj; u.uAhorro.value = this.ahorro;
    const cerca = 1 - suave(.25, 1.6, c.altura); u.uDet.value = 1 - suave(.045, .22, c.altura); u.uOlas.value = 1 - suave(.012, .075, c.altura); u.uReflejo.value = 1 - (.94 - .5 * u.uOlas.value * suave(22, 52, c.inc)) * this.mezclaDia; u.uCiu.value = 1 - suave(.12, 1.7, c.altura); { const o = this.aire ?? 1, v = this.aireV ?? 1; this.aireV = Math.abs(o - v) < .004 ? o : v + (o - v) * (1 - Math.exp(-dt * 3)); } u.uAireF.value = (1 - .42 * cerca) * (1 - .40 * u.uSeco.value) * this.aireV; u.uSolF.value = (1.72 - .34 * cerca) * (1 + 2.2 * this.solBajo); u.uExag.value = this.exagV; u.uRelieve.value = (1 - .42 * cerca) * (this.relieveSombra ?? 1);
    this.cielo.uN.uT.value = this.reloj / 190; u.uNubeD.value = ((this.tiempo - (this.cielo.deHoy || 0)) / 864e5 * .035) % 1;
    P.inc = c.inc; this.nm = P.dibujar(c.cam, H, dt); P.dibujarPieza(this.rectPieza, c.cam, H, dt);
    this.subidas = this.mosaicos.atender((this.movil ? (mv ? 6e5 : 4e6) : mv ? 3.2e6 : 1.2e7) * (mv ? lim(dt * 60, 1, 4) : 1)); // quieto se puede copiar más: no hay movimiento que cortar
    this.cielo.actualizar(c.cam, this.tiempo, this.reloj, this.pxAct, dt);
    const r = this.r; r.info.reset(); r.clear(); if (this.#hayCielo(c.cam)) { r.render(this.cielo.escena, this.cielo.cam); r.clearDepth(); } r.render(this.escena, c.cam); this.encima?.(r);
    this.alDibujar && this.alDibujar(dt, mv);
  }
  // A toda velocidad no se piden fotos de lo que pasa de largo; en un vuelo, se piden desde el principio las del destino. Gasta menos datos y al llegar ya está nítido
  #adelanta(dt, H) {
    const c = this.camara, v = c.vuelo, A = this.antes ||= {}, r = A.ran ? (angulo(c.lat, c.lon, A.lat, A.lon) / Math.max(c.ran, .0004) + Math.abs(Math.log(c.ran / A.ran))) / dt : 0; A.lat = c.lat; A.lon = c.lon; A.ran = c.ran;
    this.prisa = (this.prisa || 0) + (r - (this.prisa || 0)) * (1 - Math.exp(-dt * 9)); this.mosaicos.frena = v && this.planeta.meta && v.d - v.t > .4 && this.prisa > .45 ? 2 : this.prisa > 1.2 ? 1 : 0; if (v === this.vueloV) return; this.vueloV = v;
    this.planeta.apunta(v && CERCA.si && v.a.ran < .25 ? c.llegada(this.camL ||= new THREE.PerspectiveCamera(), Math.max(0, this.altura(v.a.lat, v.a.lon)) * this.planeta.ex) : null, H);
  }
  // ¿Se ve algo de cielo? Si las cuatro esquinas de la pantalla caen sobre el planeta, dibujar las estrellas sería trabajo perdido
  #hayCielo(cam) {
    const u = this.planeta.u; if (u.uHoyo.value.w < 1.5 || u.uCorte.value > 0) return true; const p = cam.position, C = p.lengthSq() - .992; if (C > 3) return true;
    for (let i = 0; i < 4; i++) { const b = der.set(i & 1 ? 1 : -1, i & 2 ? 1 : -1, .5).unproject(cam).sub(p).normalize().dot(p); if (b >= 0 || b * b < C) return true; } return false;
  }
  arrancar() { if (this.vivo && this.pend) return; this.vivo = true; this.mosaicos.directo = false; this.ult = 0; this.pend = requestAnimationFrame(this.#ciclo); }
  parar() { this.vivo = false; cancelAnimationFrame(this.pend); this.pend = 0; }
  #ciclo = t => {
    this.pend = 0; if (!this.vivo || document.hidden) return; this.pend = requestAnimationFrame(this.#ciclo);
    if (!this.ult) { this.ult = t; return; }
    const reposo = !this.mover && !this.animado && !this.mosaicos.pendientes && performance.now() - this.camara.tocado > 2500, lejos = reposo && this.real && this.camara.altura > .08;
    if (t - this.ult < (this.parado && this.q.calma ? 110 : lejos ? 60 : reposo || this.camara.paseo ? 30 : this.q.mitad ? 12.5 : 0)) return; // en reposo dibuja menos cuadros para cuidar la batería y que el equipo no se caliente
    const real = t - this.ult; this.ult = t; const dt = Math.min(this.parado ? .12 : .05, real / 1000); this.cuadro(dt, true);
    if (this.salta > 0) this.salta--; else if (this.parado ? !lejos && !this.q.calma && !this.mosaicos.pendientes : real < 260) this.#calidad(Math.min(real, 400));
  };
  #calidad(real) {
    if (this.nivel === 'nitido') return; const q = this.q; if (!(this.parado ? q.mideFijo(real) : q.mide(real, performance.now(), this.cargando))) return;
    this.ahorro = q.ahorro; this.salta = 3; if (this.nivel === 'auto' && !this.cargando) this.alMedirRitmo?.({ ...q.aprendido, v: 2, sin: this.sinTarjeta });
  }
}
