// Cámara y gestos: arrastrar pegado al dedo, pellizcar, girar, inclinar, inercia y vuelos cinematográficos.
import * as THREE from '../lib/three.module.min.js';
import { RAD, DEG, lim, mez, suave, envLon, aVec, aLL, angulo } from './geo.js';

const V = () => new THREE.Vector3(), t1 = V(), t2 = V(), t3 = V(), q1 = new THREE.Quaternion();
const facil = t => t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
const giroCorto = (a, b) => a + ((((b - a) % 360) + 540) % 360 - 180);

export class Camara {
  constructor(lienzo, { movil, quieto }) {
    this.el = lienzo; this.cam = new THREE.PerspectiveCamera(38, 1, .01, 20); this.movil = movil; this.quieto = quieto;
    this.lat = -10; this.lon = -58; this.ran = 9; this.rum = 0; this.inc = 0;       // punto mirado, distancia, rumbo e inclinación
    this.ranO = 9; this.rumO = 0; this.incO = 0;                                    // valores a los que tiende
    this.vx = 0; this.vy = 0; this.vuelo = null; this.orbita = 0; this.desv = 0; this.desvO = 0; this.desvX = 0; this.desvXO = 0;
    this.minR = .034; this.maxR = 14; this.cerca = false; this.suelo = this.sueloO = 0; this.bajo = this.bajoO = 0; // suelo: altura del terreno mirado; bajo: la del que queda debajo de la cámara
    this.activo = true; this.tocado = 0; this.oyentes = {}; this.P = new Map(); this.w = this.h = 1;
    this.rayo = new THREE.Raycaster(); this.#gestos();
  }
  al(n, f) { (this.oyentes[n] ||= []).push(f); return this; }
  quita(n, f) { this.oyentes[n] = (this.oyentes[n] || []).filter(g => g !== f); }
  #avisa(n, x) { for (const f of this.oyentes[n] || []) f(x); }
  medida(w, h) { this.w = w; this.h = h; this.caja = null; this.cam.aspect = w / h; this.cam.fov = w < h ? 40 : 36; this.cam.updateProjectionMatrix(); this.limites(); }
  limites(cerca = this.cerca) { this.cerca = cerca; const k = 844 / Math.max(500, this.h); this.minR = cerca ? lim(.0009 * k, .0007, .0013) : lim(.030 * k, .022, .040); } // con fotos de cerca se baja hasta unos 6 km
  // distancia a la que el globo entero entra en pantalla
  get entero() { const v = this.cam.fov * RAD / 2, a = Math.atan(Math.tan(v) * Math.min(1, this.cam.aspect * (this.w < this.h ? 1 : .8))); return 1 / Math.sin(a * .88) - 1; }
  get altura() { return this.cam.position.length() - 1; }
  topeInc(r) { return r < .08 ? mez(80, 74, suave(.015, .08, r)) : mez(74, 0, suave(Math.log(.5), Math.log(5), Math.log(r))); }
  colocar() {
    const n = aVec(this.lat, this.lon, 1, t1), a = this.lat * RAD, o = this.lon * RAD;
    const e = t2.set(-Math.sin(o), 0, -Math.cos(o)), no = t3.set(-Math.sin(a) * Math.cos(o), Math.cos(a), Math.sin(a) * Math.sin(o));
    const R = this.rum * RAD, I = this.inc * RAD, f = no.multiplyScalar(Math.cos(R)).addScaledVector(e, Math.sin(R)), c = this.cam;
    const G = 1 + this.suelo; c.position.copy(n).multiplyScalar(G + this.ran * Math.cos(I)).addScaledVector(f, -this.ran * Math.sin(I));
    c.up.copy(f).multiplyScalar(Math.cos(I)).addScaledVector(n, Math.sin(I)); let D = c.position.length();
    if (this.ran < .3) { const piso = 1 + this.bajo + Math.max(.0001, this.ran * .05); if (D < piso) { c.position.multiplyScalar(piso / D); D = piso; } } // nunca por debajo de una montaña
    c.lookAt(n.multiplyScalar(G)); const al = Math.max(D - 1 - this.bajo, .0001); c.near = Math.max(al * .22, .00003); c.far = D + 1.6;
    if (Math.abs(this.desv) > .5 || Math.abs(this.desvX) > .5) c.setViewOffset(this.w, this.h, this.desvX, this.desv, this.w, this.h); else c.clearViewOffset();
    c.updateProjectionMatrix(); c.updateMatrixWorld();
  }
  rayoEn(x, y) { this.rayo.setFromCamera({ x: x / this.w * 2 - 1, y: 1 - y / this.h * 2 }, this.cam); return this.rayo.ray; }
  toca(x, y) {                                            // lat/lon bajo un punto de la pantalla, o null si es espacio
    const r = this.rayoEn(x, y), b = r.origin.dot(r.direction), h = b * b - r.origin.lengthSq() + (1 + this.suelo) ** 2; if (h < 0) return null;
    return aLL(t1.copy(r.origin).addScaledVector(r.direction, -b - Math.sqrt(h)));
  }
  #punto(x, y, out) {                                     // igual, pero en el espacio usa el borde más cercano
    const r = this.rayoEn(x, y), b = r.origin.dot(r.direction), h = b * b - r.origin.lengthSq() + (1 + this.suelo) ** 2;
    return out.copy(r.origin).addScaledVector(r.direction, h < 0 ? -b : -b - Math.sqrt(h)).normalize();
  }
  proyecta(lat, lon, r = 1, out = {}) {
    aVec(lat, lon, r, t1); const p = this.cam.position; out.frente = t1.dot(p) - r * r > -.002 * 1; const k = t1.dot(p) / r; out.borde = lim((k - 1) / Math.max(.02, p.length() - 1), 0, 1);
    t1.project(this.cam); out.x = (t1.x + 1) / 2 * this.w; out.y = (1 - t1.y) / 2 * this.h; out.ok = out.frente && t1.z < 1 && t1.z > -1; return out;
  }
  // Gira el globo para que g quede bajo el dedo. Lejos de los polos conserva el rumbo (norte arriba);
  // cerca de ellos gira libre, así se puede dar la vuelta completa en cualquier dirección.
  #pegar(x, y, g) {
    for (let i = 0; i < 4; i++) {
      const p = this.#punto(x, y, t2); if (p.distanceToSquared(g) < 1e-13) return; q1.setFromUnitVectors(p, g); this.#girar(q1); this.colocar();
    }
  }
  #girar(q) {
    const a = this.lat * RAD, o = this.lon * RAD, R = this.rum * RAD, n = aVec(this.lat, this.lon, 1, t3), e = V().set(-Math.sin(o), 0, -Math.cos(o)), no = V().set(-Math.sin(a) * Math.cos(o), Math.cos(a), Math.sin(a) * Math.sin(o));
    const f = no.clone().multiplyScalar(Math.cos(R)).addScaledVector(e, Math.sin(R)); n.applyQuaternion(q); f.applyQuaternion(q);
    const c = aLL(n), A = c.lat * RAD, O = c.lon * RAD; e.set(-Math.sin(O), 0, -Math.cos(O)); no.set(-Math.sin(A) * Math.cos(O), Math.cos(A), Math.sin(A) * Math.sin(O));
    const libre = Math.atan2(f.dot(e), f.dot(no)) * DEG, k = suave(58, 80, Math.max(Math.abs(c.lat), Math.abs(this.lat)));
    this.lat = c.lat; this.lon = c.lon; this.rum = this.rumO = giroCorto(this.rum, this.rum + (giroCorto(this.rum, libre) - this.rum) * k); if (k > 0) this.torcido = true;
  }
  #dentro(x, y) { const r = this.rayoEn(x, y), b = r.origin.dot(r.direction), h = b * b - r.origin.lengthSq() + (1 + this.suelo) ** 2; if (h < 0) return false; t1.copy(r.origin).addScaledVector(r.direction, -b - Math.sqrt(h)); return -t1.dot(r.direction) > .26; }
  // Arrastre desde fuera del disco, o impulso: gira como si se empujara el centro. Horizontal = sobre el eje de la Tierra.
  #rodar(dx, dy) {
    const m = 2 * Math.tan(this.cam.fov * RAD / 2) * this.ran / this.h, R = this.rum * RAD, a = -dx * m, u = Math.min(dy * m / Math.max(.3, Math.cos(this.inc * RAD)), .5), es = a * Math.cos(R) + u * Math.sin(R), no = u * Math.cos(R) - a * Math.sin(R), k = suave(56, 74, Math.abs(this.lat));
    if (k < 1) { const f = 1 - k; this.lat += no * DEG * f; this.lon = envLon(this.lon + es * DEG * f / Math.max(.25, Math.cos(this.lat * RAD))); }
    if (k > 0) { const d = Math.hypot(es, no) * k; if (d > 1e-9) { const A = aVec(this.lat, this.lon, 1, V()), o = this.lon * RAD, l = this.lat * RAD, t = V().set(-Math.sin(o), 0, -Math.cos(o)).multiplyScalar(es).addScaledVector(V().set(-Math.sin(l) * Math.cos(o), Math.cos(l), Math.sin(l) * Math.sin(o)), no).normalize(); this.#girar(new THREE.Quaternion().setFromAxisAngle(A.cross(t).normalize(), d)); } }
    this.colocar();
  }
  tocar() { this.tocado = performance.now(); this.orbita = 0; if (this.vuelo && this.vuelo.libre !== false) { const v = this.vuelo; this.vuelo = null; v.fin(false); } }
  #gestos() {
    const el = this.el, pos = e => { const r = this.caja ||= el.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    let g = null, dos = null, hist = [], mov = 0, ini = 0, ultTap = 0, ultX = 0, ultY = 0, der = false, tapT = 0, iniE = 0, uno = null;
    const agarrar = (x, y) => { this.vx = this.vy = 0; g = this.#dentro(x, y) ? this.#punto(x, y, V()) : null; hist = []; };
    el.addEventListener('pointerdown', e => {
      if (!this.activo) return; el.setPointerCapture && el.setPointerCapture(e.pointerId); const [x, y] = pos(e);
      this.tocar(); this.#avisa('inicio'); this.P.set(e.pointerId, { x, y }); this.ranO = this.ran; this.rumO = this.rum; this.incO = this.inc;
      if (this.P.size === 1) { mov = 0; ini = performance.now(); iniE = e.timeStamp || ini; if (iniE - ultTap < 340) clearTimeout(tapT); der = e.button === 2 || e.ctrlKey || e.shiftKey; agarrar(x, y); uno = iniE - ultTap < 340 && Math.hypot(x - ultX, y - ultY) < 40 && e.pointerType !== 'mouse' ? { y, r: this.ran, g: this.#punto(x, y, V()), x } : null; this.#avisa('abajo', { x, y }); }
      if (this.P.size === 2) { mov = 99; uno = null; const [a, b] = [...this.P.values()]; dos = { d: Math.hypot(a.x - b.x, a.y - b.y), a: Math.atan2(b.y - a.y, b.x - a.x), cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2, modo: 0, ay: a.y, by: b.y, ax: a.x, bx: b.x }; dos.g = this.#punto(dos.cx, dos.cy, V()); this.#avisa('dos'); }
      e.preventDefault();
    });
    el.addEventListener('pointermove', e => {
      const p = this.P.get(e.pointerId); if (!p) { if (e.pointerType === 'mouse') { const [x, y] = pos(e); this.#avisa('pasa', { x, y }); } return; }
      const [x, y] = pos(e), dx = x - p.x, dy = y - p.y; p.x = x; p.y = y; this.tocado = performance.now();
      if (this.P.size === 1) {
        mov += Math.abs(dx) + Math.abs(dy); if (mov < 5) return; if (uno) { this.ran = this.ranO = lim(uno.r * Math.exp((uno.y - y) * .0085), this.minR, this.maxR); this.inc = this.incO = Math.min(this.inc, this.topeInc(this.ran)); this.colocar(); this.#pegar(uno.x, uno.y, uno.g); this.#avisa('zoom'); return; } if (this.arrastre && this.arrastre(x, y, dx, dy)) return;
        if (der) { this.rumO = this.rum = this.rum + dx * .3; this.incO = this.inc = lim(this.inc - dy * .3, 0, this.topeInc(this.ran)); this.colocar(); return; }
        const den = this.#dentro(x, y); if (g && den) this.#pegar(x, y, g); else { this.#rodar(dx, dy); g = den ? this.#punto(x, y, V()) : null; }
        const t = performance.now(); hist.push([t, dx, dy]); while (hist.length && t - hist[0][0] > 90) hist.shift();
      } else if (this.P.size === 2 && dos) {
        const [a, b] = [...this.P.values()], d = Math.hypot(a.x - b.x, a.y - b.y), an = Math.atan2(b.y - a.y, b.x - a.x), cx = (a.x + b.x) / 2, cy = (a.y + b.y) / 2;
        const da = a.y - dos.ay, db = b.y - dos.by, gi = ((an - dos.a + 3 * Math.PI) % (2 * Math.PI)) - Math.PI;
        if (!dos.modo) {
          const abre = Math.abs(d - dos.d), sube = Math.min(Math.abs(da), Math.abs(db));
          if (sube > 14 && da * db > 0 && abre < sube * .7 && Math.abs(a.x - b.x) > Math.abs(a.y - b.y) * .8) dos.modo = 2; else if (abre > 12 || Math.abs(gi) > .10 || Math.hypot(cx - dos.cx, cy - dos.cy) > 22) dos.modo = 1; else return;
          dos.d = d; dos.a = an; dos.ay = a.y; dos.by = b.y; this.torcido = false; dos.r = this.ran; dos.h = this.rum; dos.i = this.inc; dos.g = this.#punto(cx, cy, V()); return;
        }
        if (dos.modo === 2) { this.inc = this.incO = lim(dos.i - (da + db) / 2 * .32, 0, this.topeInc(this.ran)); this.colocar(); return; }
        this.ran = this.ranO = lim(dos.r * dos.d / Math.max(20, d), this.minR, this.maxR); this.rum = this.rumO = dos.h - gi * DEG; this.inc = this.incO = Math.min(this.inc, this.topeInc(this.ran));
        this.colocar(); this.#pegar(cx, cy, dos.g); this.#avisa('zoom');
      }
    });
    const suelta = e => {
      if (!this.P.has(e.pointerId)) return; const era = this.P.size, p = this.P.get(e.pointerId); this.P.delete(e.pointerId);
      if (era === 2) { dos = null; const [r] = this.P.values(); if (r) { agarrar(r.x, r.y); mov = 99; } return; }
      if (e.type === 'pointercancel') return; this.#avisa('arriba', { x: p.x, y: p.y, mov });
      const t = performance.now(), te = e.timeStamp || t;
      if (mov < 6 && te - iniE < 420 && !der) {
        if (this.directo) { this.#avisa('tap', { x: p.x, y: p.y }); return; } // en los juegos el toque responde en el acto, sin esperar un posible doble toque
        if (te - ultTap < 340 && Math.hypot(p.x - ultX, p.y - ultY) < 34) { clearTimeout(tapT); ultTap = 0; const l = this.toca(p.x, p.y); if (l) this.acercarA(l, .42); return; }
        ultTap = te; ultX = p.x; ultY = p.y; clearTimeout(tapT); tapT = setTimeout(() => this.#avisa('tap', { x: p.x, y: p.y }), 250);
      } else if (hist.length > 1 && t - hist[hist.length - 1][0] < 60) {
        const s = Math.max(16, hist[hist.length - 1][0] - hist[0][0]) / 1000; let a = 0, o = 0; for (let i = 1; i < hist.length; i++) { a += hist[i][1]; o += hist[i][2]; }
        this.vx = lim(a / s, -4200, 4200); this.vy = lim(o / s, -4200, 4200);
      }
    };
    el.addEventListener('pointerup', suelta); el.addEventListener('pointercancel', suelta);
    el.addEventListener('contextmenu', e => e.preventDefault());
    for (const n of ['touchstart', 'touchmove']) el.addEventListener(n, e => { if (e.cancelable) e.preventDefault(); }, { passive: false }); // que la página no se mueva mientras se gira el globo
    for (const n of ['gesturestart', 'gesturechange']) document.addEventListener(n, e => e.preventDefault(), { passive: false });
    el.addEventListener('wheel', e => {
      e.preventDefault(); if (!this.activo) return; this.tocar(); const [x, y] = pos(e), k = Math.exp(lim(e.deltaY * (e.deltaMode ? 24 : 1), -240, 240) * (e.ctrlKey ? .008 : .0016));
      this.ranO = lim(this.ranO * k, this.minR, this.maxR); const l = this.toca(x, y); this.rueda = l ? { x, y, g: this.#punto(x, y, V()) } : null; this.#avisa('zoom');
    }, { passive: false });
    el.addEventListener('keydown', e => {
      const k = e.key, p = 620; if (e.altKey || e.metaKey) return; let si = true, vx = this.vx, vy = this.vy;
      if (k === 'ArrowLeft') vx = p; else if (k === 'ArrowRight') vx = -p; else if (k === 'ArrowUp') vy = p; else if (k === 'ArrowDown') vy = -p;
      else if (k === '+' || k === '=') this.ranO = lim(this.ranO * .72, this.minR, this.maxR); else if (k === '-') this.ranO = lim(this.ranO * 1.38, this.minR, this.maxR);
      else if (k === 'n') this.norte(); else si = false; if (si) { e.preventDefault(); const r = this.ranO; this.tocar(); this.ranO = r; this.vx = vx; this.vy = vy; }
    });
  }
  norte() { this.tocar(); this.rumO = giroCorto(this.rum, 0); this.rum = this.rum % 360; this.rumO = giroCorto(this.rum, 0); this.incO = 0; }
  alternarInc() { this.tocar(); this.incO = this.inc > 12 ? 0 : Math.min(58, this.topeInc(this.ranO)); if (this.incO < 8 && this.inc <= 12) { this.volar({ lat: this.lat, lon: this.lon, ran: .55, inc: 55, rum: this.rum }); } }
  acercar(k) { this.tocar(); this.rueda = null; this.ranO = lim(this.ranO * k, this.minR, this.maxR); }
  acercarA(l, k) { this.volar({ lat: l.lat, lon: l.lon, ran: Math.max(this.minR, this.ran * k), inc: Math.min(this.inc, this.topeInc(this.ran * k)), rum: this.rum, dur: .9, recto: true }); }
  // Vuelo óptimo de van Wijk: sube lo justo, cruza el planeta y baja sobre el destino
  volar({ lat, lon, ran = this.ran, rum = 0, inc = 0, dur, recto, libre = true, rho = 1.25 }) {
    if (this.vuelo) { const v = this.vuelo; this.vuelo = null; v.fin(false); }
    this.vx = this.vy = 0; this.rueda = null; this.orbita = 0; ran = lim(ran, this.minR, this.maxR); inc = Math.min(inc, this.topeInc(ran));
    const w0 = this.ran, w1 = ran, u = angulo(this.lat, this.lon, lat, lon), r2 = rho * rho; let S, f;
    if (u < 1e-4 || recto) { const k = Math.log(w1 / w0); S = Math.max(.35, Math.abs(k) / rho); f = s => ({ u: recto ? facil(s) : s, w: w0 * Math.exp(k * (recto ? facil(s) : s)) }); }
    else {
      const b = i => { const w = i ? w1 : w0; return (w1 * w1 - w0 * w0 + (i ? -1 : 1) * r2 * r2 * u * u) / (2 * w * r2 * u); }, r = i => { const x = b(i); return Math.log(-x + Math.sqrt(x * x + 1)); }, a0 = r(0), a1 = r(1);
      S = (a1 - a0) / rho; f = s => { const x = rho * s * S + a0; return { u: lim(w0 / r2 * (Math.cosh(a0) * Math.tanh(x) - Math.sinh(a0)) / u, 0, 1), w: w0 * Math.cosh(a0) / Math.cosh(x) }; };
    }
    const d = (dur || lim(S * .95, 1.1, 5.2)) * (this.quieto ? .001 : 1), ini = { lat: this.lat, lon: this.lon, rum: this.rum, inc: this.inc, a: aVec(this.lat, this.lon, 1, V()), b: aVec(lat, lon, 1, V()) };
    return new Promise(ok => { this.vuelo = { t: 0, d, f, ini, a: { lat, lon, ran, rum: giroCorto(this.rum, rum), inc }, ang: u, fin: ok, libre }; });
  }
  // Pone otra cámara como va a quedar esta al terminar el vuelo: así se piden antes las imágenes del destino
  llegada(otra, suelo = 0) {
    const v = this.vuelo, c = this.cam, q = { lat: this.lat, lon: this.lon, ran: this.ran, rum: this.rum, inc: this.inc, desv: this.desv, desvX: this.desvX, suelo: this.suelo, bajo: this.bajo };
    Object.assign(this, v.a, { desv: this.desvO, desvX: this.desvXO, suelo, bajo: 0 }); otra.fov = c.fov; otra.aspect = c.aspect; this.cam = otra; this.colocar(); this.cam = c; Object.assign(this, q); return otra;
  }
  #paso(dt) {
    const v = this.vuelo; v.t += dt; const t = lim(v.t / v.d, 0, 1), e = t < .5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2, k = mez(e, facil(t), .35), { u, w } = v.f(k);
    if (v.ang > 1e-5) { const s = Math.sin(v.ang), a = v.ang > 3.1 ? null : v.ini.a.clone().multiplyScalar(Math.sin((1 - u) * v.ang) / s).addScaledVector(v.ini.b, Math.sin(u * v.ang) / s); const l = a ? aLL(a) : { lat: mez(v.ini.lat, v.a.lat, u), lon: v.ini.lon + 180 * u }; this.lat = lim(l.lat, -89, 89); this.lon = l.lon; }
    this.ran = this.ranO = lim(w, this.minR, this.maxR); this.rum = this.rumO = mez(v.ini.rum, v.a.rum, e); const giro = mez(v.ini.inc, v.a.inc, suave(.25, 1, t)); this.inc = this.incO = Math.min(giro, this.topeInc(this.ran));
    if (t >= 1) { this.vuelo = null; this.lat = v.a.lat; this.lon = envLon(v.a.lon); this.ran = this.ranO = v.a.ran; this.inc = this.incO = v.a.inc; this.rum = this.rumO = ((v.a.rum % 360) + 360) % 360; v.fin(true); }
  }
  seguir(lat, lon, k) {                                   // acompaña de a poco a un punto que se mueve
    const a = envLon(lon - this.lon), b = lat - this.lat, d = Math.abs(a) + Math.abs(b); if (d < .004) return; this.lon = envLon(this.lon + a * k); this.lat += b * k; this.guiada = d > .05;
  }
  actualizar(dt) {                                        // devuelve true si algo se movió
    const k = x => 1 - Math.exp(-dt * x); let m = !!this.guiada; this.guiada = this.paseo = false;
    this.desv += (this.desvO - this.desv) * k(7); if (Math.abs(this.desvO - this.desv) > .4) m = true; else this.desv = this.desvO;
    this.desvX += (this.desvXO - this.desvX) * k(7); if (Math.abs(this.desvXO - this.desvX) > .4) m = true; else this.desvX = this.desvXO;
    { const a = this.sueloO - this.suelo, b = this.bajoO - this.bajo; this.suelo += a * k(this.vuelo ? 4 : 6); this.bajo += b * k(b > 0 ? 12 : 4); if (Math.abs(a) + Math.abs(b) > .0004 * this.ran + 1e-7) m = true; }
    if (this.vuelo) { this.#paso(dt); this.colocar(); return true; }
    if (this.manda) { if (!this.manda(dt)) this.colocar(); return true; }
    if (Math.abs(this.ranO / this.ran - 1) > .0008) {
      this.ran *= Math.exp(Math.log(this.ranO / this.ran) * k(9)); m = true; this.incO = Math.min(this.incO, this.topeInc(this.ran)); if (this.rueda && this.P.size === 0) { this.colocar(); this.#pegar(this.rueda.x, this.rueda.y, this.rueda.g); }
    }
    if (Math.abs(this.rumO - this.rum) > .02) { this.rum += (this.rumO - this.rum) * k(8); m = true; }
    if (Math.abs(this.incO - this.inc) > .02) { this.inc += (this.incO - this.inc) * k(8); m = true; }
    if (Math.abs(this.vx) + Math.abs(this.vy) > 9) { if (!this.P.size) { this.colocar(); this.#rodar(this.vx * dt, this.vy * dt); } const f = Math.exp(-dt * 2.6); this.vx *= f; this.vy *= f; m = true; } else this.vx = this.vy = 0;
    if (this.torcido && !this.P.size && !this.vx && !this.vy && this.inc < 2 && Math.abs(this.lat) < 72 && performance.now() - this.tocado > 500) { // tras pasar por un polo, deja el eje vertical
      const h = ((this.rum % 360) + 540) % 360 - 180, o = Math.abs(h) <= 90 ? 0 : 180 * Math.sign(h); if (Math.abs(o - h) < .15) { this.torcido = false; this.rum = this.rumO = o; } else this.rum = this.rumO = h + (o - h) * k(2.4); m = true;
    }
    if (this.orbita && !this.P.size) { this.rum = this.rumO = this.rum + this.orbita * dt; m = true; }
    this.paseo = !!this.gira && !this.P.size && !m; if (this.gira && !this.P.size) { this.lon = envLon(this.lon + this.gira * dt); m = true; } // paseo: lo único que se mueve es el giro lento en reposo
    this.colocar(); return m || this.P.size > 0;
  }
}
