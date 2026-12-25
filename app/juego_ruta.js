// Conectá países: ir de un país a otro cruzando la menor cantidad de fronteras.
import * as THREE from '../lib/three.module.min.js';
import { esc, lee, guarda } from './interfaz.js';
import { marca } from './ficha.js';
import { Trazos } from './lineas.js';
import { Relleno } from './relleno.js';
import { VECINOS, PUNTAS, CASI } from './fronteras.js';
import { aVec, aLL, distKm, km, lim, num, rumbo, RAD, DEG } from './geo.js';

// Zona: nombre, países que entran y fronteras del camino más corto en cada ronda
const ZONAS = {
  todo: ['Todo el mundo', () => true, [2, 3, 5, 7, 9]], america: ['América', t => t.startsWith('América'), [2, 3, 4, 6, 8]], europa: ['Europa', t => t === 'Europa', [2, 3, 4, 5, 6]],
  asia: ['Asia', t => t === 'Asia', [2, 3, 4, 5, 6]], africa: ['África', t => t === 'África', [2, 3, 4, 5, 7]]
};
const NARANJA = [1, .42, .22, .60], CELESTE = [.10, .80, .94, .62], VECINO = [1, 1, 1, .21], ROJO = [1, .10, .16, .66];
const VIENTOS = ['norte', 'noreste', 'este', 'sureste', 'sur', 'suroeste', 'oeste', 'noroeste'];
// Cuánto se marca en el globo: nombre, puntos de una ronda perfecta y explicación
const NIVELES = { normal: ['Normal', 200, 'En el globo solo ves la salida y la llegada.'], dificil: ['Difícil', 300, 'Tampoco te marco dónde queda la llegada.'], ayudas: ['Con ayudas', 100, 'Te marco nombres, vecinos y hacia dónde ir.'] };
const marcas = () => { const o = lee('mejor.rutas', null); if (o) return o; const v = lee('mejor.ruta', 0); return v ? { [v > 1000 ? 'dificil' : 'normal']: v } : {}; }; // el récord es por dificultad: no todas reparten los mismos puntos
const mezcla = l => l.map(x => [Math.random(), x]).sort((a, b) => a[0] - b[0]).map(x => x[1]), cuantas = n => n === 1 ? '1 frontera' : n + ' fronteras';

// Fronteras que hay que cruzar desde un país hasta cada uno de los demás
const casi = (x, y) => CASI.includes(x < y ? x + '-' + y : y + '-' + x);
function desde(a, sinCasi) { const d = { [a]: 0 }, q = [a]; for (const x of q) for (const y of VECINOS[x]) if (d[y] === undefined && !(sinCasi && casi(x, y))) { d[y] = d[x] + 1; q.push(y); } return d; }

export function conectar(A, G) {
  const { motor, planeta: P, camara: C, mundo: M } = A; let e, tinta, soga, mejorL, guia, fase = 'inicio', zona = 'todo', ronda = 0, puntos = 0, perfectas = 0, hechas = [], a = null, b = null, ruta = [], minimo = 0, dB = {}, pistas = 0, turno = 0, volo = 0, alfaG = 0, prM = 0, nivel = lee('ruta.nivel', 'normal'); if (!NIVELES[nivel]) nivel = 'normal'; const max = () => NIVELES[nivel][1], ayuda = () => nivel === 'ayudas', gente = n => n >= 1e6 ? (n / 1e6).toLocaleString('es-PY', { maximumFractionDigits: n < 1e7 ? 1 : 0 }) + ' millones de habitantes' : num(n) + ' habitantes';
  const pais = i => M.porId[i], centro = p => aVec(p.l[1], p.l[0]), vecinos = p => VECINOS[p.i].map(pais).filter(Boolean), orillas = new Map();

  // ---------- geometría: por dónde se cruza cada frontera
  const orilla = (p, q) => {                              // puntos que comparten los dos países, sin las puntas donde se toca un tercero
    const k = p.i < q.i ? p.i + q.i : q.i + p.i; let r = orillas.get(k); if (r) return r; r = [];
    const S = new Set(), cl = (x, y) => Math.round((x + 180) * 1000) * 262144 + Math.round((y + 90) * 1000), toca = (c, d) => c[0] <= d[2] + .01 && c[2] >= d[0] - .01 && c[1] <= d[3] + .01 && c[3] >= d[1] - .01, B = q.caja;
    for (const o of p.pol) if (toca(o.caja, B)) for (const n of o.anillos) for (let i = 0; i < n.length; i += 2) if (n[i] >= B[0] - .01 && n[i] <= B[2] + .01 && n[i + 1] >= B[1] - .01 && n[i + 1] <= B[3] + .01) S.add(cl(n[i], n[i + 1]));
    for (const o of q.pol) if (toca(o.caja, p.caja)) for (const n of o.anillos) for (let i = 2; i < n.length; i += 2) if (S.has(cl(n[i], n[i + 1]))) r.push(aVec(n[i + 1], n[i]));
    if (!r.length) { let m = null, d = 1e9; const c = centro(q); for (const o of p.pol) for (const n of o.anillos) for (let i = 0; i < n.length; i += 2) { const v = aVec(n[i + 1], n[i]), x = v.distanceTo(c); if (x < d) { d = x; m = v; } } r = [m || centro(p)]; }
    if (r.length > 9) { let g = 0, d = -1; r.forEach((v, i) => { const x = v.distanceTo(r[(i + 1) % r.length]); if (x > d) { d = x; g = i + 1; } }); r = [...r.slice(g), ...r.slice(0, g)]; const c = Math.floor(r.length * .2); r = r.slice(c, r.length - c); }
    const s = Math.ceil(r.length / 48); r = r.filter((_, i) => i % s === (s >> 1) || r.length < 3); orillas.set(k, r); return r;
  };
  const cubre = (p, u, v) => { let n = 0; for (let k = 1; k < 9; k++) { const l = aLL(u.clone().lerp(v, k / 9)); if (p.pol.some(({ caja: c, anillos: a }) => l.lon >= c[0] && l.lon <= c[2] && l.lat >= c[1] && l.lat <= c[3] && M.constructor.dentro(a[0], l.lon, l.lat))) n++; } return n / 8; };
  const vias = new Map(), porCentro = (p, u, v) => {      // si ir derecho se sale del país, conviene pasar por el centro
    const k = p.i + u.x.toFixed(4) + u.y.toFixed(4) + v.x.toFixed(4) + v.y.toFixed(4); let r = vias.get(k); if (r === undefined) { const d = cubre(p, u, v), c = centro(p); r = d < .7 && (cubre(p, u, c) + cubre(p, c, v)) / 2 > d + .15; vias.set(k, r); } return r;
  };
  const clavos = R => {                                   // la soga tensa: el recorrido más corto que cruza esas fronteras en orden
    const L = [[centro(R[0])]]; for (let i = 1; i < R.length; i++) L.push(orilla(R[i - 1], R[i])); if (R.length > 1) L.push([centro(R.at(-1))]); let d = [0]; const de = [];
    for (let i = 1; i < L.length; i++) { const n = [], w = []; for (const v of L[i]) { let m = 1e9, k = 0; for (let j = 0; j < L[i - 1].length; j++) { const x = d[j] + L[i - 1][j].distanceTo(v); if (x < m) { m = x; k = j; } } n.push(m); w.push(k); } d = n; de.push(w); }
    let j = 0; const o = []; for (let i = L.length - 1; i >= 0; i--) { o.unshift(L[i][j]); if (i) j = de[i - 1][j]; }
    const s = []; o.forEach((v, i) => { s.push(v); if (i && i < R.length - 1 && porCentro(R[i], v, o[i + 1])) s.push(centro(R[i])); }); s.cruces = o; return s;
  };
  const curva = K => {                                    // tramos que siguen la curva del planeta, con las esquinas apenas redondeadas para no pisar otro país
    const p = [K[0]], me = (u, v, t) => u.clone().lerp(v, t); for (let i = 1; i + 1 < K.length; i++) { const A = K[i - 1], B = K[i], D = K[i + 1], x = B.distanceTo(A), y = B.distanceTo(D), r = Math.min(x * .45, y * .45, .032); if (r < 1e-5) { p.push(B); continue; } const u = me(B, A, r / x), v = me(B, D, r / y); for (let k = 0; k <= 6; k++) { const t = k / 6; p.push(me(me(u, B, t), me(B, v, t), t)); } } if (K.length > 1) p.push(K.at(-1));
    const o = []; for (let i = 0; i + 1 < p.length; i++) { const m = Math.max(1, Math.ceil(p[i].distanceTo(p[i + 1]) / .022)); for (let k = i ? 1 : 0; k <= m; k++) { const l = aLL(me(p[i], p[i + 1], k / m)); o.push(l.lon, l.lat); } } return Float32Array.from(o);
  };
  const S = { ini: [], fin: [], k: 1 }, llena = (l, n) => { const o = l.slice(); while (o.length < n) o.push(o.at(-1)); return o; };
  const actual = () => { const t = 1 - (1 - S.k) ** 3; return S.k >= 1 ? S.fin : S.fin.map((v, i) => S.ini[i].clone().lerp(v, t).normalize()); };
  const tensar = R => { const n = clavos(R), c = S.fin.length ? actual() : [n[0]], m = Math.max(n.length, c.length); S.ini = llena(c, m); S.fin = llena(n, m); S.corta = n; S.k = 0; };
  const apuntar = () => { const u = ruta.at(-1); if (!ayuda() || !b || !u || u === b || fase !== 'juega') { guia.obj = 0; return; } guia.poner([curva([centro(u), centro(b)])]); guia.obj = .62; alfaG = 0; };

  // ---------- cámara
  const libre = () => C.h <= 560 && C.w >= 640 ? { x: e.offsetWidth + 14, y: C.h - 8 } : { x: 0, y: C.h - e.offsetHeight - 14 }; // lo que el panel deja a la vista
  const lado = () => { const l = libre(); return Math.tan(C.cam.fov * RAD / 2) * Math.min(l.y, C.w - l.x) / C.h; };
  const encuadre = (V, aire = 1.3, piso = .15) => { const c = V[0].clone(); for (let i = 1; i < 40; i++) { let f = c, m = -1; for (const v of V) { const d = v.distanceTo(c); if (d > m) { m = d; f = v; } } c.addScaledVector(f.clone().sub(c), 1 / (i + 1)).normalize(); } let r = 0; for (const v of V) r = Math.max(r, c.angleTo(v)); r = Math.min(r, 1.35); return { ...aLL(c), ran: lim(Math.sin(r) * aire / lado() + (1 - Math.cos(r)) * .3, piso, C.entero) }; };
  const vuela = (o, dur) => { volo = performance.now(); return C.volar({ ...o, dur }); };
  const alrededor = p => { const R = lim(p.tam * RAD * .85, .055, .38), c = centro(p), k = p.pol[0].caja, V = [c]; for (const [x, y] of [[k[0], p.l[1]], [k[2], p.l[1]], [p.l[0], k[1]], [p.l[0], k[3]]]) { const v = aVec(y, x), d = v.distanceTo(c); V.push(c.clone().lerp(v, Math.min(1, .45 / Math.max(d, 1e-6))).normalize()); } for (const q of vecinos(p)) if (!ruta.includes(q) || q === ruta.at(-2)) { const o = orilla(p, q), m = o[o.length >> 1], d = centro(q).sub(m), l = d.length(); V.push(m.clone().addScaledVector(d, Math.min(1, R / Math.max(l, 1e-6))).normalize()); }
    if (b && nivel !== 'dificil' && V.some(v => v.distanceTo(c) > .5)) { const m = centro(b), x = m.distanceTo(c) + .22; return V.filter(v => v === c || v.distanceTo(m) < x); } return V; }; // en los gigantes, como Rusia, alcanza con el lado que da a la meta
  const seguir = fuerza => { const V = alrededor(ruta.at(-1)), o = encuadre(V, 1.4), t = {}, L = libre(); if (!fuerza && C.ran < o.ran * 2 && V.every(v => { const l = aLL(v); C.proyecta(l.lat, l.lon, 1, t); return t.ok && t.x > L.x + 16 && t.x < C.w - 16 && t.y > 30 && t.y < L.y; })) return; vuela(o, 1.15); };
  const todo = () => nivel === 'dificil' ? { lat: ruta.at(-1).l[1], lon: ruta.at(-1).l[0], ran: C.entero } : encuadre([...ruta, b].map(centro), 1.36, .3);

  // ---------- panel
  const $ = s => e.querySelector(s), di = (h, t) => { if (h !== null) $('h2').innerHTML = h; $('.txt').innerHTML = t; A.hoja.encuadrar(); };
  const botones = l => { const c = $('.chips'); c.hidden = !l.length; c.replaceChildren(...l.map(([t, f, si, no]) => { const x = document.createElement('button'); x.textContent = t; if (si) x.className = 'si'; x.disabled = !!no; x.onclick = f; return x; })); c.scrollLeft = 0; A.hoja.encuadrar(); };
  const cadena = (R, { fin = null, toca = false, cel = false } = {}) => {
    const c = $('.cad'); c.hidden = !R; if (!R) return; const f = (p, cl) => `<button class="${cl}" ${toca ? '' : 'tabindex="-1"'} data-i="${p.i}" aria-label="${esc(toca && p !== R.at(-1) && p !== fin ? 'Volver a ' + p.n : p.n)}">${marca(p.c)}</button>`;
    c.classList.toggle('cel', cel); c.innerHTML = R.map((p, i) => (i ? '<i></i>' : '') + f(p, i === R.length - 1 && fin ? 'act' : '')).join('') + (fin ? '<i class="p"></i>' + f(fin, 'meta') : ''); c.scrollLeft = 1e4;
    c.onclick = ev => { const x = ev.target.closest('button'), i = x && ruta.findIndex(p => p.i === x.dataset.i); if (toca && x && fase === 'juega' && i >= 0 && i < ruta.length - 1) volver(i); };
  };
  const nombres = () => {                                 // jugando sin ayudas el mapa va mudo; los nombres aparecen al terminar la ronda
    A.rot.t = 0; if (fase === 'juega' && !ayuda()) { A.rot.fijas = []; return; }
    const F = [], u = ruta.at(-1), va = (p, est, sub, esc) => F.push({ id: 'r' + p.i, n: p.n, lat: p.l[1], lon: p.l[0], est, sub, esc, ref: p }); if (a) va(a, 'sale', fase === 'juega' ? 'Salida' : '', 1); if (b) va(b, 'meta', fase === 'juega' ? 'Llegada' : '', 1);
    if (fase === 'juega') { if (u !== a) va(u, 'sale', '', 1); for (const q of vecinos(u)) if (q !== a && q !== b && !ruta.includes(q)) va(q, 'pais', '', .92); } for (const p of ruta) if (p !== a && p !== b && p !== u) va(p, 'pais', '', .92); if (fase === 'fin') for (const p of mejor) if (p !== a && p !== b && !ruta.includes(p)) va(p, 'pais', '', .92);
    A.rot.fijas = F; A.rot.t = 0;
  };
  const pintar = () => {
    const u = ruta.at(-1), Q = new Map(); if (fase === 'juega' && ayuda()) for (const q of vecinos(u)) Q.set(q, VECINO); if (b && (fase === 'inicio' || (fase === 'juega' && nivel !== 'dificil'))) Q.set(b, CELESTE); for (const p of ruta) Q.set(p, NARANJA);
    for (const p of [...tinta.en.keys(), ...tinta.pide.keys()]) if (!Q.has(p)) tinta.quita(p);
    for (const [p, c] of Q) tinta.pinta(p, c, p === u && ruta.length > 1 ? { desde: S.corta.at(-2) } : {}); if (u) A.marcar({ lat: u.l[1], lon: u.l[0] });
  };
  let mejor = [];
  const estado = aviso => {
    const u = ruta.at(-1), n = ruta.length - 1, d = distKm(u.l[1], u.l[0], b.l[1], b.l[0]), v = VIENTOS[Math.round(rumbo(u.l[1], u.l[0], b.l[1], b.l[0]) / 45) % 8]; cadena(ruta, { fin: b, toca: true });
    di(`De ${esc(a.n)} a ${esc(b.n)}`, aviso || (n ? `Estás en <b>${esc(u.n)}</b>, con ${cuantas(n)}. ${u.k ? `Su capital es ${esc(u.k)} y tiene ${gente(u.p)}.` : ''}` : `Ronda ${ronda + 1} de 5. Salís de <b>${esc(a.n)}</b>: tocá un país vecino.`) + (ayuda() && !aviso ? ` ${esc(b.n)} queda a ${km(d)}, al ${v}.` : ''));
    botones([['Deshacer', () => volver(ruta.length - 2), false, !n], [`Pista −${max() * .15}`, pista], ['Ver todo', () => vuela(todo(), 1.3)], ['Rendirme', rendir]]);
  };
  const rendir = ev => { const x = ev.target; if (x.dataset.va) { cerrar(true); return; } x.dataset.va = 1; x.textContent = 'Sí, rendirme'; x.classList.add('si'); x.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' }); setTimeout(() => { if (x.isConnected && x.dataset.va) { delete x.dataset.va; x.textContent = 'Rendirme'; x.classList.remove('si'); } }, 3500); }; // pide un segundo toque para no perder la ronda por error

  // ---------- jugadas
  const pone = () => { tensar(ruta); pintar(); nombres(); apuntar(); };
  const volver = i => { if (i < 0) return; ruta.length = i + 1; pone(); estado(); seguir(); };
  const entra = p => { ruta.push(p); if (p === b) { cerrar(false); return; } pone(); estado(); seguir(); };
  const pista = () => { const u = ruta.at(-1), s = vecinos(u).filter(q => dB[q.i] === dB[u.i] - 1).sort((x, y) => casi(u.i, x.i) - casi(u.i, y.i) || centro(x).distanceTo(centro(b)) - centro(y).distanceTo(centro(b)))[0]; if (!s) return; pistas++; for (const k of [0, .55, 1.1]) tinta.destello(s, k); seguir(); estado(`Pista: seguí por <b>${esc(s.n)}</b>.`); };
  const optimo = (p, q) => { // de todos los caminos mínimos, el de recorrido más corto y sin fronteras que casi no se ven
    const d = desde(q.i, true), m = new Map(), f = x => { if (x === q) return [0, [q]]; if (m.has(x)) return m.get(x); let r = [1e9, []]; for (const y of vecinos(x)) if (d[y.i] === d[x.i] - 1 && !casi(x.i, y.i)) { const [c, l] = f(y), t = c + centro(x).distanceTo(centro(y)); if (t < r[0]) r = [t, [x, ...l]]; } m.set(x, r); return r; }; return f(p)[1];
  };
  const cerrar = rinde => {
    turno++; const n = ruta.length - 1, sobra = n - minimo, pt = rinde ? 0 : Math.max(max() * .1, max() * (1 - .2 * sobra - .15 * pistas)), bien = !rinde && !sobra; puntos += pt; if (bien) perfectas++; hechas.push([a, b, pt, bien]); fase = 'fin'; mejor = bien ? ruta.slice() : optimo(a, b);
    if (!rinde) tensar(ruta); pintar(); apuntar(); nombres(); A.marcar(null);
    if (bien) { ruta.forEach((p, i) => { tinta.destello(p, .55 + i * .12); tinta.destello(p, 1.25 + i * .12); }); mejorL.obj = 0; }
    else { const K = clavos(mejor); mejorL.poner([curva(K)], { normal: true }); prM = -.55; mejorL.obj = 1; mejor.forEach((p, i) => { if (!ruta.includes(p) || (rinde && p !== a)) tinta.pinta(p, CELESTE, { desde: K.cruces[i], espera: .55 + i * .16 }); }); }
    vuela(encuadre([...ruta, ...mejor].map(centro), 1.4, .3), 1.7); const ult = ronda === 4, total = ` Llevás ${num(puntos)}.`, gana = `<b class="mas">+${pt} puntos.</b>`; cadena(mejor, { cel: !bien });
    di(bien ? '¡El camino más corto!' : rinde ? 'Este era el camino' : sobra === 1 ? 'Casi: sobró 1 frontera' : `Sobraron ${sobra} fronteras`, bien ? `Cruzaste ${cuantas(n)} y no se puede con menos.${pistas ? ` Usaste ${pistas === 1 ? 'una pista' : pistas + ' pistas'}.` : ''} ${gana}${total}` : rinde ? `De ${esc(a.n)} a ${esc(b.n)} alcanza con ${cuantas(minimo)}. No sumás puntos en esta ronda.${total}` : `Cruzaste ${n} y alcanzaba con ${minimo}: el mejor camino está en celeste. ${gana}${total}`);
    botones([[ult ? 'Ver resultado' : 'Siguiente', () => { ronda++; ult ? final() : nueva(); }, true]]);
  };

  // ---------- rondas
  const sortear = () => {                                 // dos países a la distancia de esta ronda, con desvíos que tienten
    const [, entraZ, L] = ZONAS[zona], ya = new Set(hechas.flatMap(h => [h[0].i, h[1].i])), g = mezcla(PUNTAS.filter(i => pais(i) && entraZ(pais(i).t) && !ya.has(i))), quiere = L[ronda];
    for (const pide of [quiere, quiere - 1, quiere + 1, quiere - 2, 2, 1]) for (const exige of [2, 0]) for (const x of g) { const dx = desde(x), dc = desde(x, true); let t = 0; for (const y of g) { if (dx[y] !== pide || dc[y] !== pide) continue; const dy = desde(y); let k = -pide - 1; for (const z in dx) if (dx[z] + dy[z] <= pide + 1) k++; if (k >= exige) return [pais(x), pais(y)]; if (++t > 5) break; } } return [pais('PRY'), pais('COL')];
  };
  const limpia = () => { turno++; ruta = []; mejor = []; a = b = null; tinta.vacia(); S.ini = S.fin = []; S.k = 1; soga.malla.visible = false; mejorL.obj = 0; mejorL.malla.visible = false; guia.obj = 0; A.marcar(null); A.rot.fijas = []; A.rot.t = 0; };
  const nueva = async () => {
    $('.seg').hidden = $('.nota').hidden = true; A.sinNombres = !ayuda(); A.aplicar(); limpia(); const yo = turno; [a, b] = sortear(); dB = desde(b.i); minimo = dB[a.i]; pistas = 0; ruta = [a]; fase = 'juega'; pone(); estado(); const o = todo(); await vuela(o, 1.7); if (yo !== turno || C.tocado > volo) return;
    if (encuadre(alrededor(a), 1.4).ran < o.ran * .62) setTimeout(() => { if (yo === turno && ruta.length === 1 && C.tocado < volo) seguir(true); }, 900); // de lejos se ve la meta; después baja hasta la salida
  };
  const empezar = z => { zona = z; guarda('ruta.zona', z); ronda = 0; puntos = 0; perfectas = 0; hechas = []; nueva(); };
  const inicio = async () => {                            // explica con un ejemplo dibujado en el globo
    limpia(); fase = 'inicio'; const yo = turno, ult = lee('ruta.zona', 'todo'), R = ['PRY', 'BRA', 'COL'].map(pais); cadena(null);
    A.sinNombres = true; A.aplicar(); const sg = $('.seg'), cuenta = () => { sg.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x.dataset.n === nivel)); $('.nota').textContent = `${NIVELES[nivel][2]} El camino más corto vale ${max()} puntos y cada frontera de más resta ${max() * .2}.${marcas()[nivel] ? ` Tu récord: ${num(marcas()[nivel])}.` : ''}`; A.hoja.encuadrar(); };
    sg.hidden = $('.nota').hidden = false; sg.innerHTML = Object.entries(NIVELES).map(([k, [n]]) => `<button data-n="${k}">${n}</button>`).join(''); sg.onclick = ev => { const x = ev.target.closest('button'); if (x) { nivel = x.dataset.n; guarda('ruta.nivel', nivel); cuenta(); } };
    di('Conectá países', `Uní dos países pasando de vecino en vecino, por el camino con menos fronteras.`); cuenta(); botones(Object.entries(ZONAS).map(([k, [n]]) => [n, () => empezar(k), k === ult])); 
    a = R[0]; b = R[2]; ruta = [a]; tensar(ruta); pintar(); tinta.pinta(b, CELESTE); nombres(); vuela(encuadre(R.map(centro), 1.7), 1.8); for (let i = 1; i < 3; i++) { await new Promise(r => setTimeout(r, i === 1 ? 1500 : 1100)); if (yo !== turno) return; ruta.push(R[i]); tensar(ruta); pintar(); } A.marcar(null); setTimeout(() => { if (yo === turno) R.forEach((p, i) => tinta.destello(p, i * .14)); }, 900);
  };
  const final = () => {
    limpia(); fase = 'total'; const R = marcas(), ant = R[nivel] || 0, rec = puntos > ant; if (rec) guarda('mejor.rutas', { ...R, [nivel]: puntos }); cadena(null);
    di(`<span class="grande">${num(puntos)}</span> de ${num(max() * 5)} puntos`, `${perfectas === 5 ? 'Los cinco caminos fueron perfectos.' : perfectas ? `Encontraste el camino más corto en ${perfectas} de 5.` : 'Esta vez no salió ningún camino perfecto.'} ${rec ? (ant ? '¡Nuevo récord!' : '') : ant ? `Tu récord en ${NIVELES[nivel][0]} es ${num(ant)}.` : ''}<span class="res">${hechas.map(([p, q, n, s]) => `<span aria-label="${esc(`De ${p.n} a ${q.n}: ${n} puntos`)}">${marca(p.c)}${marca(q.c)}<b${s ? ' class="mas"' : ''}>${n}</b></span>`).join('')}</span>`);
    hechas.forEach(([p, q, , s]) => { for (const x of [p, q]) tinta.pinta(x, s ? NARANJA : CELESTE); }); botones([['Jugar otra vez', () => empezar(zona), true], ['Cambiar de zona', inicio], ['Salir', () => G.salir()]]); vuela({ lat: 8, lon: C.lon, ran: C.entero }, 1.8);
  };
  // El dedo es grueso: vale el vecino chico que está casi debajo (o cualquiera, si se tocó el agua)
  const cercano = (l, agua) => { const g = 2 * Math.tan(C.cam.fov * RAD / 2) * C.altura / C.h * DEG, tol = 15 * g, kx = Math.cos(l.lat * RAD); let m = null, d = tol * tol; for (const p of vecinos(ruta.at(-1))) if (agua || p.tam < 46 * g) for (const o of p.pol) { const c = o.caja; if (l.lon < c[0] - tol / kx || l.lon > c[2] + tol / kx || l.lat < c[1] - tol || l.lat > c[3] + tol) continue; const n = o.anillos[0]; for (let i = 0; i < n.length; i += 2) { const x = (n[i] - l.lon) * kx, y = n[i + 1] - l.lat, k = x * x + y * y; if (k < d) { d = k; m = p; } } } return m; };

  return {
    titulo: 'Conectá países', async entrar() {
      for (let k = 0; k < 80 && !M.porId; k++) { await new Promise(r => setTimeout(r, 200)); if (G.activo !== this) return; } if (!M.porId) throw new Error('sin países');
      A.sinNubes = A.sinProvincias = true; A.aplicar(); A.alfaFr = 1.25; A.rot.filtro = { ciudades: false, fisico: false }; motor.forzarDia = 1; G.estilo({ uGris: .62, uBrillo: .62, uAmb: .03 }); C.directo = true; tinta = new Relleno(A);
      const L = (o, u) => { const t = new Trazos(P, o); for (const k in u) { if (Array.isArray(u[k])) t.u[k].value.set(...u[k]); else t.u[k].value = u[k]; } t.obj = 0; A.escena.add(t.malla); return t; };
      guia = L({ color: [1, 1, 1, 0], ancho: 2, orden: 11 }, { uSube: .001, uRaya: 200 }); mejorL = L({ color: [.42, .95, 1, 1], ancho: 6, orden: 12 }, { uSube: .001, uFunda: 1.5 }); soga = L({ color: [1, 1, 1, 1], ancho: 7, orden: 13 }, { uSube: .001, uFunda: 1.5, uBrilla: 1, uPulso: [1, .40, .16], uPaso: 1 / 900, uCola: .35 });
      e = G.hud('<h2></h2><div class="cad" hidden></div><p class="txt" role="status"></p><div class="seg" hidden></div><p class="nota" hidden></p><div class="chips" hidden></div>'); inicio();
    },
    tap(l, x, y) {
      if (fase !== 'juega') return; const u = ruta.at(-1), N = vecinos(u), vale = p => p && p !== u && (N.includes(p) || ruta.includes(p)), r = A.rot.bajo(x, y), et = r?.es === 'pais' ? r : null, ex = l ? M.paisEn(l.lat, l.lon)?.p : null;
      const p = vale(et) ? et : vale(ex) ? ex : (l && cercano(l, !ex)) || et || ex; if (!p || p === u) return; const i = ruta.indexOf(p); if (i >= 0) { volver(i); return; } if (N.includes(p)) { entra(p); return; }
      tinta.pinta(p, ROJO); const yo = turno, k = ruta.length; setTimeout(() => { if (yo === turno && !ruta.includes(p) && !(fase === 'juega' && vecinos(ruta.at(-1)).includes(p))) { if (p === b && fase === 'juega') tinta.pinta(b, CELESTE); else if (fase === 'juega') tinta.quita(p); } }, 850);
      estado(p === b ? `Todavía no llegás: <b>${esc(b.n)}</b> no limita con <b>${esc(u.n)}</b>.` : `<b>${esc(p.n)}</b> no limita con <b>${esc(u.n)}</b>. Probá con otro país.`); const t = $('.txt'); t.classList.remove('no'); t.getBoundingClientRect(); t.classList.add('no');
    },
    paso(dt, t) {
      if (!soga) return; const px = motor.pxAct; tinta.paso(dt);
      if (S.fin.length && S.k <= 1) { if (S.k < 1) { S.k = Math.min(1, S.k + dt / .8); if (S.k >= 1) S.fin = S.corta; } const c = curva(actual()); if (c.length > 4 || S.fin.length > 1) soga.poner([c]); if (S.k >= 1) S.k = 1.01; }
      prM = Math.min(1.02, prM + dt / (.5 + mejor.length * .16)); mejorL.malla.visible = !!mejorL.obj && prM > 0; mejorL.u.uProg.value = prM >= 1 ? 2 : Math.max(0, prM); alfaG += (guia.obj - alfaG) * Math.min(1, dt * 3.5); guia.u.uColor.value.w = alfaG; guia.malla.visible = alfaG > .01 && guia.geo.instanceCount > 0; guia.u.uRaya.value = 2 ** Math.round(Math.log2(Math.max(8, C.altura * 130)));
      const g = C.w > 760 ? 8.5 : 7; for (const [l, w] of [[guia, 2], [mejorL, g], [soga, g]]) { l.u.uAncho.value = w * px; if (w > 2) l.u.uFunda.value = 1.5 * px; l.alDia(motor.w, motor.h, px, t); } soga.u.uT.value = t * 3.4;
    },
    salir() { turno++; C.directo = false; A.marcar(null); if (!soga) return; for (const l of [soga, mejorL, guia]) { A.escena.remove(l.malla); l.geo.dispose(); l.malla.material.dispose(); } tinta.fin(); }
  };
}
