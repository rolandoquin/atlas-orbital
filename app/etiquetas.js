// Nombres sobre el mapa: elige los importantes según la altura, evita choques y los funde con suavidad.
import { lim, suave, DEG, RAD } from './basico.js';

const SANS = 'Geologica, system-ui, sans-serif', SERIF = 'Spectral, Georgia, serif';
const AGUA = new Set(['océano', 'mar', 'golfo', 'bahía', 'estrecho', 'canal', 'lago', 'laguna', 'fiordo', 'río', 'arrecife', 'fosa oceánica']);
const EST = {
  pais: { f: 600, t: 15, c: '#ffffff', h: 'rgba(5,10,20,.78)' }, cap: { f: 600, t: 13, c: '#ffffff', h: 'rgba(5,10,20,.8)', pto: 2 }, ciudad: { f: 400, t: 12.5, c: '#f4f6f8', h: 'rgba(5,10,20,.8)', pto: 1 },
  agua: { f: 500, t: 14.5, c: '#cfe9ff', h: 'rgba(4,22,50,.62)', s: 1 }, fis: { f: 400, t: 12.5, c: '#ffe6c4', h: 'rgba(30,16,4,.72)' }, monte: { f: 400, t: 12, c: '#ffffff', h: 'rgba(20,14,8,.78)', pto: 3 }, prov: { f: 400, t: 12, c: 'rgba(255,255,255,.80)', h: 'rgba(5,10,20,.55)' }, sitio: { f: 600, t: 12.5, c: '#ffd9cc', h: 'rgba(40,8,0,.72)', pto: 4 },
  sale: { f: 600, t: 15, c: '#ffffff', h: 'rgba(96,24,2,.92)', pto: 5 }, meta: { f: 600, t: 15, c: '#ffffff', h: 'rgba(0,58,78,.92)', pto: 6 },
  gente: { f: 600, t: 13, c: '#ffffff', h: 'rgba(5,10,20,.86)', pto: 7 }, torre: { f: 600, t: 13, c: '#ffffff', h: 'rgba(5,10,20,.86)' },
  ...Object.fromEntries(['#b9c4ff', '#9fd2ff', '#a4f0ec', '#d8f5a6', '#ffe37d', '#ffb75f', '#ff8a63'].map((c, i) => ['clima' + i, { f: 600, t: 17, z: .68, c, cs: '#ffffff', h: 'rgba(5,10,20,.88)' }])) // temperaturas, de muy frío a muy caluroso
};

const LIMITE_MONTE = [9, 1.1, .5, .34, .26, .2, .17, .13, .10, .08];
const vec = (o, lat, lon, r = 1) => { const a = lat * RAD, l = lon * RAD, c = Math.cos(a) * r; o.vx = c * Math.cos(l); o.vy = Math.sin(a) * r; o.vz = -c * Math.sin(l); return o; };

export class Etiquetas {
  constructor(lienzo, mundo, camara) {
    this.l = lienzo; this.x = lienzo.getContext('2d'); this.m = mundo; this.c = camara; this.act = new Set(); this.sello = new Map(); this.t = 0; this.ver = true; this.px = 1; this.filtro = null; this.alfa = 1; this.fijas = []; this.mf = new Map(); this.cand = []; this.quieta = 0; this.tope = 90; this.P = new Float64Array(16);
  }
  medida(w, h, px) { this.w = w; this.h = h; if (px !== this.px) this.fuentes(); this.px = px; const W = Math.round(w * px), H = Math.round(h * px); if (this.l.width !== W || this.l.height !== H) { this.l.width = W; this.l.height = H; } this.t = 0; this.sucio = true; }
  fuentes() { this.sello.clear(); for (const e of this.act) e.s = null; this.t = 0; }
  // Ficha fija de cada lugar: se arma una vez y se reutiliza, sin crear objetos nuevos en cada pasada
  #rec(o, n, lat, lon, est, ref, sub) { return o.et = { n, est, ref, sub, vx: o.vx, vy: o.vy, vz: o.vz, pri: 0, esc: 1, a: 0, ok: false, s: null, X: 0, Y: 0 }; }
  #conDato(p) { const v = this.valor(p); if (!p.ed || p.ed.sub !== v) p.ed = { n: p.n, est: 'pais', ref: p, sub: v, vx: p.vx, vy: p.vy, vz: p.vz, pri: 0, esc: 1, a: p.ed?.a || 0, ok: false, s: null, X: 0, Y: 0 }; return p.ed; } // nombre con su cifra debajo
  #pon(e, pri, esc = 1) { e.pri = pri + (e.a > .3 ? 45 : 0); e.esc = esc; this.cand.push(e); }
  #mide(e) {                                              // medida estimada, para ubicarlo antes de dibujarlo
    const E = EST[e.est], t = E.t * e.esc, L = e.n.length, dos = L > 15 && !E.pto && e.n.includes(' '), pto = E.pto ? 13 : 0, w = (dos ? L * .56 : Math.max(L, e.sub ? e.sub.length * (E.z || .9) : 0)) * t * .55 + 6 + pto, lh = t * 1.16, h = (1 + (dos ? 1 : 0) + (e.sub ? 1 : 0)) * lh + 6, m = this.mm ||= {};
    m.w = w; m.h = h; m.ax = E.pto ? 7 : w / 2; m.ay = E.pto ? 3 + lh / 2 : h / 2; m.k = 1; return m;
  }
  #estampa(e) {                                           // texto ya dibujado con su halo, listo para copiar
    const est = e.est, esc = Math.round(e.esc * 8) / 8, sub = e.sub, txt = e.n, inv = !!e.inv, k = est + '|' + esc + '|' + txt + (sub || '') + (inv ? '|i' : ''); let s = this.sello.get(k); if (s) { this.sello.delete(k); this.sello.set(k, s); return s; }
    const E = EST[est], p = this.px, c = document.createElement('canvas'), x = c.getContext('2d'), t = E.t * esc, f = `${E.s ? 'italic ' : ''}${E.f} ${t}px ${E.s ? SERIF : SANS}`;
    x.font = f; let lin = [txt]; if (txt.length > 15 && !E.pto && txt.includes(' ')) { const w = txt.split(' '); let m = 0, b = 1e9; for (let i = 1; i < w.length; i++) { const d = Math.abs(w.slice(0, i).join(' ').length - w.slice(i).join(' ').length); if (d < b) { b = d; m = i; } } lin = [w.slice(0, m).join(' '), w.slice(m).join(' ')]; }
    if (sub) lin.push(sub); const pto = E.pto ? 13 : 0, w = Math.max(...lin.map(l => x.measureText(l).width)) + 8 + pto, lh = t * 1.16, h = lin.length * lh + 6;
    c.width = Math.ceil(w * p); c.height = Math.ceil(h * p); x.scale(p, p); x.font = f; x.lineJoin = 'round'; x.textBaseline = 'middle'; x.textAlign = inv ? 'right' : E.pto ? 'left' : 'center';
    lin.forEach((l, i) => { if (sub && i === lin.length - 1) x.font = f.replace(t + 'px', t * (E.z || .88) + 'px'); const X = inv ? w - pto - 3 : E.pto ? pto + 3 : w / 2, Y = 3 + lh * (i + .5); x.strokeStyle = E.h; x.lineWidth = 3.4; x.strokeText(l, X, Y); x.fillStyle = sub && i === lin.length - 1 && E.cs || E.c; x.fillText(l, X, Y); });
    if (E.pto && E.pto < 7) { const X = inv ? w - 7 : 7, Y = 3 + lh / 2; x.lineWidth = 1.6; x.strokeStyle = 'rgba(5,10,20,.85)'; x.fillStyle = '#fff'; x.beginPath(); if (E.pto === 3) { x.moveTo(X, Y - 4.2); x.lineTo(X + 4.6, Y + 3.6); x.lineTo(X - 4.6, Y + 3.6); x.closePath(); } else if (E.pto === 4) { x.moveTo(X, Y - 4.6); x.lineTo(X + 4.6, Y); x.lineTo(X, Y + 4.6); x.lineTo(X - 4.6, Y); x.closePath(); x.fillStyle = '#ff5a36'; } else if (E.pto === 6) { x.moveTo(X - 3, Y + 7); x.lineTo(X - 3, Y - 7.5); x.lineTo(X + 7, Y - 3.6); x.lineTo(X - 3, Y + .4); x.fillStyle = '#35d6f0'; } else if (E.pto === 5) { x.arc(X, Y, 4.6, 0, 7); x.fillStyle = '#ff6b45'; } else x.arc(X, Y, E.pto === 2 ? 3.6 : 2.5, 0, 7); x.stroke(); x.fill(); if (E.pto === 2) { x.beginPath(); x.fillStyle = '#10151d'; x.arc(X, Y, 1.5, 0, 7); x.fill(); } }
    s = { c, esc, w: c.width / p, h: c.height / p, ax: inv ? w - 7 : E.pto ? 7 : c.width / p / 2, ay: E.pto ? 3 + lh / 2 : c.height / p / 2 };
    if (this.sello.size > 420) { let n = 120; for (const v of this.sello.keys()) { if (!n--) break; this.sello.delete(v); } } this.sello.set(k, s); return s;
  }
  #candidatas() {
    const c = this.c, m = this.m, r = c.altura, f = this.filtro, D = 1 + r, hor = Math.acos(Math.min(1, 1 / D)) * DEG, v = c.cam.fov * RAD / 2, med = Math.min(hor, Math.atan(Math.tan(v) * Math.hypot(1, c.cam.aspect)) * r * DEG * 1.5 * (1 + c.inc / 26) + 2);
    const la = c.lat * RAD, lo = c.lon * RAD, cx = Math.cos(la) * Math.cos(lo), cy = Math.sin(la), cz = -Math.cos(la) * Math.sin(lo), borde = x => Math.cos(Math.min(180, med + x) * RAD), K = this.h / (DEG * r * 2 * Math.tan(v)), H = this.h; this.cand.length = 0;
    if (this.ver) {
      if (!f || f.paises !== false) { const b = borde(4); for (const p of m.paises) { if (p.vx * cx + p.vy * cy + p.vz * cz < b) continue; const px = p.tam * K; if (px < (p.n.length * 4.2 + 14) * .52 && !(r < .3 && px > 8)) continue; if (px > H * 1.6) continue; this.#pon(this.valor ? this.#conDato(p) : p.et || this.#rec(p, p.n, p.l[1], p.l[0], 'pais', p), 900 + Math.min(300, px) - (p.r || 5) * 10, lim(.80 + px / 620, .80, 1.35)); } }
      if (!f || f.fisico !== false) { const b = borde(3); for (const l of m.lugares) {
        if (l.r > 3 && r > 1.4 || l.vx * cx + l.vy * cy + l.vz * cz < b) continue; const px = l.tam * K, a = AGUA.has(l.tipo);
        if (l.tipo === 'océano') { if (r >= .22) this.#pon(l.et || this.#rec(l, l.n, l.lat, l.lon, 'agua', l), 860, 1.12); continue; } if (l.tipo === 'continente') continue;
        if (l.alt != null) { if (r <= LIMITE_MONTE[lim(l.r, 0, 9)]) this.#pon(l.et || this.#rec(l, l.n, l.lat, l.lon, 'monte', l, l.alt.toLocaleString('es-PY') + ' m'), 420 - l.r * 22 + l.alt / 200); continue; }
        if (l.sitio) { if (r <= .42 && !l.mudo && f?.sitios !== false) this.#pon(l.et || this.#rec(l, l.n, l.lat, l.lon, 'sitio', l), 470); continue; }
        if (px < l.n.length * 6.2 || px > H * 2.4) continue; this.#pon(l.et || this.#rec(l, l.n, l.lat, l.lon, a ? 'agua' : 'fis', l), (a ? 520 : 380) - l.r * 24, a ? lim(.84 + px / 1500, .84, 1.2) : 1);
      } }
      const ciu = !f || f.ciudades !== false;
      if (m.celdas.size && ciu && r < 1.75) { const b = borde(.5), top = r < .3 ? 400 : 240; let n = 0; for (const g of m.cerca(c.lat, c.lon, Math.min(med + 1, 60))) { for (const k of g) { if (k.v < r) { if (k.v < r * .5) break; continue; } if (k.vx * cx + k.vy * cy + k.vz * cz < b) continue; const q = Math.log10(k.p + 10); this.#pon(k.et || this.#rec(k, k.n, k.lat, k.lon, k.cap ? 'cap' : 'ciudad', k), (k.cap ? 700 : 560) + q * 22, k.cap ? 1 : lim(.86 + q * .035, .9, 1.12)); if (++n > top) break; } if (n > top * 2) break; } }
      if (m.provincias && r < .40 && this.verProv !== false && ciu) { const b = borde(1); for (const p of m.provincias) { if (p.vx * cx + p.vy * cy + p.vz * cz < b) continue; const px = p.tam * K; if (px < p.n.length * 7.4 || px > H * 1.3) continue; this.#pon(p.et || this.#rec(p, p.n, p.lat, p.lon, 'prov', null), 300 + Math.min(90, px / 4)); } }
    }
    this.propias?.({ r, med, b: borde(1), cx, cy, cz, pon: (o, est, pri, esc) => this.#pon(o.et || this.#rec(o, o.n, 0, 0, est, o, o.sub), pri, esc) }); // las que agrega un modo
    for (const x of this.fijas) { let e = this.mf.get(x.id); if (!e || e.n !== x.n || e.est !== (x.est || 'cap') || e.sub !== x.sub) this.mf.set(x.id, e = { ...this.#rec(vec({}, x.lat, x.lon), x.n, x.lat, x.lon, x.est || 'cap', x.ref || null, x.sub), fija: true, a: e?.a || 0 }); else vec(e, x.lat, x.lon, 1 + (x.sube || 0)); this.#pon(e, x.pri ?? 2000, x.esc || 1); }
    if (!this.fijas.length && this.mf.size) this.mf.clear();
  }
  #vista() { this.P.set(this.c.cam.projectionMatrix.clone().multiply(this.c.cam.matrixWorldInverse).elements); const p = this.c.cam.position; this.cx = p.x; this.cy = p.y; this.cz = p.z; const al = p.length() - 1; this.cb = Math.max(.02, al); this.kmin = 1 + Math.min(.0006, al * .15); }
  #proy(e, q) {                                           // posición en pantalla; q.borde: 0 en el horizonte, 1 en el centro
    const R = e.R || 1.0008, x = e.vx * R, y = e.vy * R, z = e.vz * R, P = this.P, w = P[3] * x + P[7] * y + P[11] * z + P[15], k = (x * this.cx + y * this.cy + z * this.cz) / R; if (w <= 0 || k < this.kmin) return false;
    q.x = ((P[0] * x + P[4] * y + P[8] * z + P[12]) / w + 1) / 2 * this.w; q.y = (1 - (P[1] * x + P[5] * y + P[9] * z + P[13]) / w) / 2 * this.h; const b = (k - 1) / this.cb; q.borde = b > 1 ? 1 : b; return true;
  }
  #tapado(e) {                                            // ¿hay una montaña entre la cámara y el lugar?
    const p = this.c.cam.position; for (let i = 0; i < 7; i++) { const t = .22 + i * .11, x = p.x + (e.vx * e.R - p.x) * t, y = p.y + (e.vy * e.R - p.y) * t, z = p.z + (e.vz * e.R - p.z) * t, r = Math.hypot(x, y, z); if (r < 1 + this.alto(Math.asin(y / r) * DEG, Math.atan2(-z, x) * DEG) - .00002) return true; }
    return false;
  }
  mover(x) { const e = this.mf.get(x.id); if (e) { vec(e, x.lat, x.lon, 1 + (x.sube || 0)); this.sucio = true; } } // corre un nombre fijo sin esperar a la próxima pasada
  elegir(mueve, listas) {                                 // qué nombres caben, por prioridad
    const c = this.c, lista = this.cand, q = this.q ||= {}, oc = this.oc ||= [], puestos = this.puestos ||= new Set(), W0 = this.w; if (!listas) this.#candidatas(); for (const e of this.act) e.ok = false; lista.sort((a, b) => b.pri - a.pri); oc.length = 0; puestos.clear();
    let n = 0; const tope = Math.min(this.tope, W0 < 600 ? 46 : 90), lejos = c.altura > .5;
    const bajo = c.altura < .12 && this.alto, tapa = bajo && c.altura < .02 && c.inc > 25; if (!bajo && this.conAlto) { for (const e of this.act) e.R = 0; for (const e of lista) e.R = 0; } this.conAlto = !!bajo;
    for (const e of lista) {
      if (n >= tope) break; if (bajo && !e.fija) { if (!e.R) e.R = 1 + c.suelo; if (!this.#proy(e, q) || q.x < -90 || q.x > W0 + 90 || q.y < -140 || q.y > this.h + 140) continue; const h = this.alto(Math.asin(lim(e.vy, -1, 1)) * DEG, Math.atan2(-e.vz, e.vx) * DEG); e.R = 1 + h + c.altura * .004; } if (!this.#proy(e, q) || q.x < -20 || q.x > W0 + 20 || q.y < 4 || q.y > this.h - 4 || (q.borde < .10 && lejos)) continue;
      const s = e.s || this.#mide(e); let ax = s.ax; if (EST[e.est].pto > 4) { const v = q.x + s.w - 8 > W0 - (e.inv ? 30 : 3) && q.x - s.w > 0; if (v !== !!e.inv) { e.inv = v; e.gira = true; } ax = v ? s.w - 7 : 7; } // si no entra a la derecha de la marca, el nombre va a la izquierda
      e.nueva = !e.s || e.gira || Math.abs(e.s.esc - e.esc) > (mueve ? .34 : .07);
      const k = !e.s || s.esc === Math.round(e.esc * 8) / 8 ? 1 : e.esc / s.esc, X = q.x - ax * k, Y = q.y - s.ay * k, W = s.w * k, H = s.h * k, fija = e.pri >= 2000, fue = fija && e.est !== 'pais' ? .3 : e.a > .3 ? .04 : 0;
      if (X < 2 - W * fue || X + W > W0 - 2 + W * fue) continue; // sin nombres cortados por el borde
      let ch = false; if (!fija && this.zonas) for (const z of this.zonas) if (X < z[2] && X + W > z[0] && Y < z[3] && Y + H > z[1]) { ch = true; break; } if (ch) continue;
      const rep = e.est + '|' + e.n + (e.sub || ''); if (e.est !== 'ciudad' && puestos.has(rep)) continue;
      for (let i = 0; i < oc.length; i += 4) if (X < oc[i + 2] && X + W > oc[i] && Y < oc[i + 3] && Y + H > oc[i + 1]) { ch = true; break; } if (ch || tapa && !e.fija && this.#tapado(e)) continue;
      oc.push(X - 3, Y - 1, X + W + 3, Y + H + 1); n++; puestos.add(rep); e.ok = true; this.act.add(e);
    }
  }
  dibujar(dt, mueve) {
    this.t -= dt; if (mueve) this.quieta = 0;
    if (this.listas) { this.listas = false; this.#vista(); this.elegir(mueve, true); this.t = .16; this.sucio = true; }
    else if (mueve && this.t <= 0) { this.#candidatas(); this.listas = true; } // en movimiento, la elección se reparte en dos cuadros
    else if (this.t <= 0 || (!mueve && this.quieta < 2 && this.t < .1)) { this.#vista(); this.elegir(mueve); this.t = mueve ? .16 : ++this.quieta > 2 ? 4 : .3; this.sucio = true; }
    let fun = false; for (const e of this.act) if (e.ok ? e.a < 1 || e.nueva : e.a > 0) { fun = true; break; } if (!mueve && !fun && !this.sucio) return; this.sucio = false; this.#vista();
    const x = this.x, p = this.px, q = this.q ||= {}, lejos = this.c.altura > .5; x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, this.l.width, this.l.height);
    { let n = mueve ? 1 : 3, m; while (n-- > 0) { m = null; for (const e of this.act) if (e.ok && e.nueva && (!m || e.pri > m.pri)) m = e; if (!m) break; m.nueva = m.gira = false; m.s = this.#estampa(m); } } // dibuja de a uno por cuadro: así no corta el movimiento
    for (const e of this.act) {
      if (e.s || !e.ok) e.a = lim(e.a + (e.ok ? dt * 3.6 : -dt * 5), 0, 1); if (!e.ok && e.a <= 0) { this.act.delete(e); e.X = -1e4; continue; } const s = e.s; if (!s || !this.#proy(e, q)) { e.X = -1e4; continue; }
      const k = s.esc === Math.round(e.esc * 8) / 8 ? 1 : e.esc / s.esc; let X = (q.x - s.ax * k) * p, Y = (q.y - s.ay * k) * p; e.X = X / p; e.Y = Y / p; if (!mueve) { X = Math.round(X); Y = Math.round(Y); }
      const al = e.a * this.alfa * (lejos ? suave(.05, .26, q.borde) : 1); if (al > .01) { x.globalAlpha = al; if (k === 1) x.drawImage(s.c, X, Y); else x.drawImage(s.c, X, Y, s.c.width * k, s.c.height * k); }
    }
    x.globalAlpha = 1; if (this.encima) { x.setTransform(p, 0, 0, p, 0, 0); this.encima(x); x.setTransform(1, 0, 0, 1, 0, 0); this.sucio = true; }
  }
  bajo(x, y) { for (const e of this.act) if (e.ok && e.a > .25 && e.ref && e.s && x > e.X - 4 && x < e.X + e.s.w + 4 && y > e.Y - 6 && y < e.Y + e.s.h + 6) return e.ref; return null; }
}
