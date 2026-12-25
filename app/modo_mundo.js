// El mundo pintado según un dato: población, economía, esperanza de vida…
import { Capa } from './capa.js';
import { Trazos } from './lineas.js';
import { contornos } from './pieza.js';
import { IND, cargar } from './datos_pais.js';
import { esc, ico } from './interfaz.js';
import { marca } from './ficha.js';
import { lim, num, num1 } from './geo.js';

const RAMPA = ['#30206e', '#3c4ba6', '#2b83b8', '#2db39f', '#8fd168', '#f8e858'], DOBLE = ['#1f5fc4', '#86b1e6', '#ece8df', '#f2a25a', '#c8430f'], SIN = '#717a87';
const hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)), H = { n: RAMPA.map(hex), d: DOBLE.map(hex) };
const tono = (t, d) => { const R = d ? H.d : H.n, x = lim(t, 0, 1) * (R.length - 1), i = Math.min(R.length - 2, Math.floor(x)), f = x - i; return '#' + R[i].map((v, j) => Math.round(v + (R[i + 1][j] - v) * f).toString(16).padStart(2, '0')).join(''); };
const GRUPO = { g: 'Gente', e: 'Economía', t: 'Territorio' };

export function datos(A, G) {
  const { motor, camara: C, mundo: M } = A; let J, capa, e, k, val, orden, E, sel = null, borde, lista = false;
  const cuantil = (v, q) => { const x = (v.length - 1) * q, i = Math.floor(x); return v[i] + ((v[i + 1] ?? v[i]) - v[i]) * (x - i); };
  const mide = () => {                                     // de valor a color, sin que un caso extremo aplaste al resto
    val = new Map(); orden = []; for (const p of M.paises) { const f = J.f[p.c], x = f?.d?.[k]; if (!x || (p.c === 'AU' && p.i !== 'AUS')) continue; val.set(p.i, x); if (f.l && p.i !== 'SAH') orden.push([p, x[0], x[1], x[2]]); } orden.sort((a, b) => b[1] - a[1]);
    const T = IND[k][3], v = orden.map(o => o[1]).filter(x => T !== 'l' || x > 0).sort((a, b) => a - b), a = cuantil(v, .03), b = cuantil(v, .97), L = Math.log;
    if (T === 'l') E = { f: x => x <= 0 ? 0 : (L(x) - L(a)) / (L(b) - L(a)), m: [a, Math.sqrt(a * b), b] }; else if (T === 'd') { const z = Math.max(Math.abs(a), Math.abs(b)); E = { f: x => .5 + x / z / 2, m: [-z, 0, z], d: true }; } else if (T === 'r') E = { f: x => { let i = 0, j = v.length; while (i < j) { const m = i + j >> 1; v[m] < x ? i = m + 1 : j = m; } return i / (v.length - 1); }, m: [v[0], cuantil(v, .5), v.at(-1)] }; else E = { f: x => (x - a) / (b - a), m: [a, (a + b) / 2, b] };
  };
  const redondo = x => { if (!x) return 0; const p = 10 ** (Math.floor(Math.log10(Math.abs(x))) - 1); return Math.round(x / p) * p; }, corto = v => { const t = IND[k][1](v).replace(/ (de t|al año|del PIB|del territorio|años|por mil|km²|km|sitios?|t al año)$/, '').replace('US$ ', ''); return t; };
  const chico = t => t.replace(/ (de t|al año|del PIB|del territorio|años|por mil|km²|km|sitios?|t al año)$/, '').replace('US$ ', '').replace(/ mil millones$/, ' mil M').replace(/ mill[oó]n(es)?$/, ' M').replace(/ bill[oó]n(es)?$/, ' B'); // la cifra que va debajo del nombre
  const texto = () => {
    const [nom, fmt, , , que] = IND[k], x = sel && val.get(sel.i), p = e.querySelector('.txt'), f = sel && J.f[sel.c]; e.querySelector('h2').textContent = nom;
    p.innerHTML = !sel ? `${esc(que)} Tocá un país para ver su dato.` : `<b style="color:var(--tinta)">${esc(sel.n)}: ${x ? esc(fmt(x[0])) : 'sin datos'}</b>${x ? `<br>${x[2] ? `Puesto ${x[2]} de ${J.n[k]}, de mayor a menor.` : 'Territorio, no entra en los puestos.'}${x[1] ? ` Dato de ${x[1]}.` : ''}` : ''}`;
    const i = e.querySelector('.escala i'); i.hidden = !x; if (x) i.style.left = lim(E.f(x[0]), 0, 1) * 100 + '%';
  };
  const elegir = (p, ir) => {
    sel = p; if (p) { const pols = M.piezas(p), t = contornos(pols, M.rect(pols), 1500); borde.poner(t); if (ir) { const b = pols[0].caja, R = Math.max((b[2] - b[0]) * Math.cos((b[1] + b[3]) / 2 * .01745), b[3] - b[1]) * .01745 / 2; C.volar({ lat: p.l[1], lon: p.l[0], ran: lim(R * 4.2, .45, C.entero * .9) }); } } else borde.malla.visible = false;
    motor.mover = 1; texto(); A.hoja.encuadrar();
  };
  const tabla = () => { const c = e.querySelector('.pues'); c.hidden = !lista; e.querySelector('[data-lista]').classList.toggle('si', lista); if (!lista) { c.replaceChildren(); A.hoja.encuadrar(); return; } c.innerHTML = orden.map(([p, v, a, r]) => `<button data-i="${p.i}"><small>${r}</small>${marca(p.c)}<span>${esc(p.n)}</span><b>${esc(corto(v))}</b></button>`).join(''); c.scrollTop = 0; A.hoja.encuadrar(); };
  const pinta = async () => {
    const col = {}; for (const p of M.paises) { const x = val.get(p.i); col[p.i] = x ? (k === 'cos' && !x[0] ? SIN : tono(E.f(x[0]), E.d)) : p.i === 'ATA' ? '' : SIN; }
    const quien = k; A.rot.valor = p => { const x = val.get(p.i); return x ? chico(IND[quien][1](x[0])) : ''; }; A.rot.t = 0; await capa.pinta('paises', { col }, { dura: .6 });
  };
  const cambia = n => {
    k = n; mide(); const g = e.querySelector('.escala'), R = E.d ? DOBLE : RAMPA; g.style.background = `linear-gradient(90deg,${R.join(',')})`; const u = IND[k][1]; e.querySelector('.esct').innerHTML = E.m.map(v => `<span>${esc(u(redondo(v)).replace(/ (del territorio|del PIB|al año|por mil)$/, ''))}</span>`).join('');
    e.querySelectorAll('.inds button').forEach(b => { const s = b.dataset.k === k; b.classList.toggle('si', s); if (s) { const c = b.parentElement; c.scrollLeft = b.offsetLeft - c.clientWidth / 2 + b.offsetWidth / 2; } }); texto(); tabla(); pinta().catch(() => {});
  };
  return {
    titulo: 'El mundo en datos', async entrar({ ind = 'pob', pais = null } = {}) {
      J = await cargar(); if (G.activo !== this) return; capa = new Capa(A); capa.max = 1.3; borde = new Trazos(A.planeta, { color: [1, 1, 1, 1], ancho: 3, orden: 5 }); A.escena.add(borde.malla);
      A.sinNubes = true; A.sinProvincias = true; A.aplicar(); A.rot.filtro = { ciudades: false, fisico: false }; motor.forzarDia = 1; motor.aire = .5; G.estilo({ uGris: .62, uBrillo: .62, uAmb: .05 });
      e = G.hud(`<h2></h2><p class="txt"></p><div class="escala"><i hidden></i></div><div class="esct"></div><div class="chips"><button data-lista>${ico('puestos')}Ver los puestos</button><button data-g="g">Gente</button><button data-g="e">Economía</button><button data-g="t">Territorio</button></div><div class="pues" hidden></div><div class="chips inds">${Object.entries(IND).sort((a, b) => 'get'.indexOf(a[1][2]) - 'get'.indexOf(b[1][2])).map(([n, d]) => `<button data-k="${n}" data-de="${d[2]}">${esc(d[0])}</button>`).join('')}</div>`);
      e.onclick = ev => { const b = ev.target.closest('button'); if (!b) return; const d = b.dataset; if (d.k) cambia(d.k); else if (d.i) { lista = false; tabla(); elegir(M.porId[d.i], true); } else if ('lista' in d) { lista = !lista; tabla(); } else if (d.g) e.querySelector(`.inds [data-de="${d.g}"]`)?.click(); };
      cambia(IND[ind] ? ind : 'pob'); if (pais) elegir(pais); if (C.ran > C.entero * 1.02 || C.ran < .4) C.volar({ lat: lim(C.lat, -50, 50), lon: C.lon, ran: lim(C.ran, .9, C.entero) });
    },
    paso() { if (!borde) return; borde.alDia(motor.w, motor.h, motor.pxAct, motor.reloj); borde.u.uAncho.value = 2.6 * motor.pxAct; },
    tap(l) { const p = l && M.paisEn(l.lat, l.lon, Math.min(1.2, C.ran * .5)); elegir(p ? p.p : null); },
    salir() { A.rot.valor = null; e && (e.onclick = null); capa && capa.fin(); if (borde) { A.escena.remove(borde.malla); borde.geo.dispose(); borde.malla.material.dispose(); borde = null; } }
  };
}
