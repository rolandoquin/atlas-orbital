// Comparar tamaños (mover un país por el globo) y medir distancias con un viaje en avión.
import * as THREE from '../lib/three.module.min.js';
import { esc, ico, aviso } from './interfaz.js';
import { Trazos } from './lineas.js';
import { distKm, enArco, km, num, num1, rumbo, lim, aVec, angulo, KM, envLon, RAD, suave } from './geo.js';
import { zona } from './ficha.js';

// ---------------------------------------------------------------- comparar tamaños
export function comparar(A, G) {
  const { camara: C, mundo: M, pieza: Z } = A; let e, p = null, off = null, lleva = false, sobre = null;
  const veces = (a, b) => { const k = a / b; return k >= .95 && k <= 1.05 ? 'casi igual a' : k >= 1 ? (k < 10 ? num1(k) : num(k)) + ' veces' : null; };
  const texto = () => {
    if (!p) { e.querySelector('h2').textContent = 'Comparar tamaños'; e.querySelector('.txt').textContent = 'Tocá un país para levantarlo.'; e.querySelector('.chips').hidden = false; A.hoja.encuadrar(); return; }
    e.querySelector('h2').textContent = p.n; e.querySelector('.chips').hidden = !!Z.llevada; const t = e.querySelector('.txt'); let s = `${num(p.a)} km². Arrastralo y ponelo encima de otro lugar.`;
    if (sobre && sobre !== p && sobre.a && p.a) { const k = p.a / sobre.a; s = Math.abs(k - 1) < .06 ? `Es casi del mismo tamaño que <b>${esc(sobre.n)}</b> (${num(sobre.a)} km²).` : k > 1 ? `En ${esc(p.n)} entra <b>${k < 10 ? num1(k) : num(k)} veces ${esc(sobre.n)}</b> (${num(sobre.a)} km²).` : `En <b>${esc(sobre.n)}</b> (${num(sobre.a)} km²) entra <b>${1 / k < 10 ? num1(1 / k) : num(1 / k)} veces</b> ${esc(p.n)}.`; }
    if (t.innerHTML !== s) { t.innerHTML = s; A.hoja.encuadrar(); }
  };
  const tomar = (q, pol) => { p = q; sobre = null; Z.levantar(q, pol); A.sel = null; texto(); };
  return {
    titulo: 'Comparar tamaños', async entrar({ pais, pol } = {}) {
      e = G.hud(`<h2></h2><p class="txt"></p><div class="chips">${['PRY', 'BRA', 'USA', 'GRL', 'ESP', 'JPN', 'AUS', 'RUS'].filter(i => M.porId?.[i]).map(i => `<button data-i="${i}">${esc(M.porId[i].n)}</button>`).join('')}</div>`); e.querySelector('.chips').onclick = ev => { const b = ev.target.closest('button'); if (!b) return; const q = M.porId[b.dataset.i]; tomar(q); this.ver(q); };
      motorDia(A, 1); A.rot.filtro = { ciudades: false, fisico: false }; if (pais) { tomar(pais, pol); this.ver(pais); } else texto();
      C.al && !this.oye && (this.oye = true);
      C.arrastre = (x, y) => { if (!lleva) return false; const l = C.toca(x, y); if (!l) return true; Z.mover(l.lat + off.la, envLon(l.lon + off.lo)); const c = M.paisEn(Z.c1.lat, Z.c1.lon); const s = c?.p || null; if (s !== sobre) { sobre = s; texto(); } return true; };
      this.abajo = ({ x, y }) => { if (G.activo !== this) return; const l = C.toca(x, y); lleva = !!(l && p && Z.sobre(l.lat, l.lon)); if (lleva) off = { la: Z.c1.lat - l.lat, lo: envLon(Z.c1.lon - l.lon) }; }; C.al('abajo', this.abajo); this.dos = () => { lleva = false; }; this.arriba = () => { if (lleva) { lleva = false; texto(); } }; C.al('dos', this.dos); C.al('arriba', this.arriba);
    },
    ver(q) { const R = Z.radio, m = Math.tan(C.cam.fov * RAD / 2) * Math.min(1, C.cam.aspect); C.volar({ lat: Z.c0.lat, lon: Z.c0.lon, ran: lim(R * 2.6 / m, .3, C.entero), inc: 0, dur: 1.6 }); },
    tap(l) { if (!l) return; if (p && Z.sobre(l.lat, l.lon)) return; const c = M.paisEn(l.lat, l.lon, Math.min(1.2, C.ran * .4)); if (!c) return; if (c.p === p && !Z.llevada) return; tomar(c.p, c.q); },
    salir() { C.arrastre = null; for (const k of ['abajo', 'dos', 'arriba']) C.quita(k, this[k]); Z.bajar(); }
  };
}
const motorDia = (A, x) => { A.motor.forzarDia = x; };

// ---------------------------------------------------------------- medir y viajar
export function medir(A, G) {
  const { motor, planeta: P, camara: C, mundo: M } = A; let e, a = null, b = null, linea, avion, pr = 0, viaje = null, hechas = false;
  const nombre = l => { if (l.n) return l.n; const c = M.completo && M.ciudadCercana(l.lat, l.lon); if (c && c.km < 40) return c.c.n; const p = M.paisEn(l.lat, l.lon); return p ? p.p.n : (M.aguaEn(l.lat, l.lon)?.n || 'Mar abierto'); };
  const arco = () => { const n = Math.max(24, Math.ceil(angulo(a.lat, a.lon, b.lat, b.lon) * 60)), o = new Float32Array((n + 1) * 2); for (let i = 0; i <= n; i++) { const p = enArco(a.lat, a.lon, b.lat, b.lon, i / n); o[i * 2] = p.lon; o[i * 2 + 1] = p.lat; } return o; };
  const texto = () => {
    const h = e.querySelector('h2'), t = e.querySelector('.txt'), c = e.querySelector('.chips'); c.hidden = !b; A.rot.fijas = [a, b].filter(Boolean).map((l, i) => ({ id: 'm' + i, n: nombre(l), lat: l.lat, lon: l.lon, est: 'sitio' })); A.rot.t = 0;
    if (!a) { h.textContent = 'Medir distancias'; t.textContent = 'Tocá el punto de partida.'; } else if (!b) { h.textContent = 'Desde ' + nombre(a); t.textContent = 'Ahora tocá el punto de llegada.'; }
    else { const d = distKm(a.lat, a.lon, b.lat, b.lon), hs = d / 860 + .5, H = Math.floor(hs), m = Math.round((hs - H) * 6) * 10, z1 = zona(a.lat, a.lon), z2 = zona(b.lat, b.lon); let dif = ''; try { const f = z => { const p = new Intl.DateTimeFormat('en-US', { timeZone: z, timeZoneName: 'longOffset' }).formatToParts(Date.now()).find(x => x.type === 'timeZoneName').value.match(/([+-]\d+):?(\d+)?/); return p ? +p[1] + (p[2] ? Math.sign(+p[1]) * p[2] / 60 : 0) : 0; }, k = f(z2) - f(z1); dif = k ? ` Allá son ${num1(Math.abs(k))} h ${k > 0 ? 'más' : 'menos'}.` : ' Tienen la misma hora.'; } catch {} h.innerHTML = `<span class="grande">${km(d)}</span>`; t.innerHTML = `De ${esc(nombre(a))} a ${esc(nombre(b))}, en línea recta sobre el globo. Unas <b>${m === 60 ? H + 1 : H} h${m && m < 60 ? ' ' + m + ' min' : ''}</b> en avión.${dif}`; }
    A.hoja.encuadrar();
  };
  const listo = () => { linea.poner([arco()], { normal: true }); pr = 0; linea.u.uProg.value = 0; texto(); const w = angulo(a.lat, a.lon, b.lat, b.lon), m = enArco(a.lat, a.lon, b.lat, b.lon, .5), v = Math.tan(C.cam.fov * RAD / 2) * Math.min(1, C.cam.aspect); C.volar({ lat: m.lat, lon: m.lon, ran: lim(Math.sin(Math.min(w / 2, 1.4)) * 1.5 / v + (1 - Math.cos(Math.min(w / 2, 1.4))) * .3, .12, C.entero * 1.02), dur: 1.8 }); };
  return {
    titulo: 'Medir distancias', async entrar(o = {}) {
      linea = new Trazos(P, { color: [1, .42, .24, 1], ancho: 3, orden: 12 }); linea.u.uBrilla.value = 1; linea.u.uSube.value = .0012; A.escena.add(linea.malla);
      const s = document.createElement('canvas'); s.width = s.height = 96; const x = s.getContext('2d'); x.translate(48, 48); x.fillStyle = '#fff'; x.strokeStyle = 'rgba(10,14,22,.75)'; x.lineWidth = 5; x.lineJoin = 'round'; const f = new Path2D('M0-42C5-42 7-34 7-26V-10L40 10V18L7 9V26L17 34V40L0 35-17 40V34L-7 26V9L-40 18V10L-7-10V-26C-7-34-5-42 0-42Z'); x.stroke(f); x.fill(f); const tx = new THREE.CanvasTexture(s); tx.colorSpace = THREE.NoColorSpace;
      avion = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: tx, transparent: true, depthTest: false, toneMapped: false })); avion.renderOrder = 13; avion.visible = false; avion.frustumCulled = false; A.escena.add(avion); hechas = true;
      e = G.hud(`<h2></h2><p class="txt"></p><div class="chips" hidden><button class="si">Volar el recorrido</button><button>Dar la vuelta</button><button>Medir otra</button></div>`); const [v, i, n] = e.querySelectorAll('.chips button'); v.onclick = () => this.volar(); i.onclick = () => { this.parar(); [a, b] = [b, a]; listo(); }; n.onclick = () => { this.parar(); a = b = null; linea.malla.visible = false; texto(); };
      A.rot.filtro = { fisico: false }; if (o.lat != null) a = { lat: o.lat, lon: o.lon, n: o.n }; if (o.b) { b = o.b; listo(); } else { texto(); if (C.ran < 1.4 && a) C.volar({ lat: a.lat, lon: a.lon, ran: 2.6 }); }
    },
    tap(l, x, y) { if (viaje) { this.parar(); return; } if (!l) return; const r = A.rot.bajo(x, y), q = r && r.es !== 'pais' && r.tipo !== 'océano' && !(r.tam > 3) ? { lat: r.lat, lon: r.lon, n: r.n } : l; if (!a || b) { a = q; b = null; linea.malla.visible = false; texto(); } else { if (distKm(a.lat, a.lon, q.lat, q.lon) < 1) return; b = q; listo(); } },
    async volar() {
      if (viaje) return; const w = angulo(a.lat, a.lon, b.lat, b.lon), o = lim(w * .42, .10, .75), ini = enArco(a.lat, a.lon, b.lat, b.lon, .001); e.querySelector('.chips button').textContent = 'Volando…'; viaje = { t: -1 }; const yo = viaje;
      await C.volar({ lat: ini.lat, lon: ini.lon, ran: o, rum: rumbo(a.lat, a.lon, b.lat, b.lon), inc: Math.min(56, C.topeInc(o)), dur: 2, libre: false }); if (viaje !== yo || G.activo !== this) return; yo.t = 0; const D = lim(5 + w * 6, 6, 21); avion.visible = true;
      C.manda = dt => { yo.t = Math.min(1, yo.t + dt / D); const k = yo.t < .5 ? 2 * yo.t * yo.t * .7 + yo.t * .3 : 1 - ((2 - 2 * yo.t) ** 2 / 2 * .7 + (1 - yo.t) * .3), p = enArco(a.lat, a.lon, b.lat, b.lon, lim(k, 0, .9995)), q = enArco(a.lat, a.lon, b.lat, b.lon, Math.min(1, k + .002)); C.lat = p.lat; C.lon = p.lon; if (k < .997) { const r = rumbo(p.lat, p.lon, q.lat, q.lon); C.rum = C.rumO = C.rum + ((((r - C.rum) % 360) + 540) % 360 - 180) * Math.min(1, dt * 5); yo.r = r; } C.ran = C.ranO = o * (1 + .9 * Math.sin(Math.PI * k) * Math.min(1, w)); C.inc = C.incO = Math.min(58, C.topeInc(C.ran)); yo.p = p; yo.k = k; if (yo.t >= 1) { this.parar(); C.volar({ lat: b.lat, lon: b.lon, ran: lim(o * .7, .1, .5), inc: 40, rum: C.rum, dur: 1.6 }).then(ok => { if (ok) C.orbita = 2; }); } };
    },
    parar() { if (!viaje) return; viaje = null; C.manda = null; avion.visible = false; const v = e.querySelector('.chips button'); if (v) v.textContent = 'Volar el recorrido'; C.activo = true; },
    paso(dt, t) { if (!hechas) return; pr = Math.min(1.02, pr + dt / 1.2); linea.u.uProg.value = pr >= 1 ? 2 : pr; linea.alDia(motor.w, motor.h, motor.pxAct, t); linea.u.uAncho.value = 3 * motor.pxAct; if (viaje?.p) { const p = viaje.p, v = aVec(p.lat, p.lon, 1.012 + .02 * Math.sin(Math.PI * viaje.k)), s = C.ran * .085; avion.position.copy(v); const n = v.clone().normalize(), la = p.lat * RAD, lo = p.lon * RAD, no = new THREE.Vector3(-Math.sin(la) * Math.cos(lo), Math.cos(la), Math.sin(la) * Math.sin(lo)), es = new THREE.Vector3(-Math.sin(lo), 0, -Math.cos(lo)), r = viaje.r * RAD, f = no.multiplyScalar(Math.cos(r)).addScaledVector(es, Math.sin(r)); avion.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(f, n), f, n)); avion.scale.setScalar(s); } },
    salir() { this.parar && e && this.parar(); if (!hechas) return; for (const o of [linea.malla, avion]) { A.escena.remove(o); o.geometry.dispose(); o.material.map?.dispose(); o.material.dispose(); } }
  };
}
