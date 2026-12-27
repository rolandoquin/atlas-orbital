// Ficha de un lugar: qué es, sus datos y qué se puede hacer con él.
import { esc, ico, nodo, aviso } from './interfaz.js';
import { estiloBandera, tieneBandera } from './mundo.js';
import { coord, gente, num, num1, km, salidaPuesta, antipoda, distKm, lim, nivel } from './geo.js';
import { cargar, lideres, secciones, AL } from './datos_pais.js';
import { VECINOS } from './fronteras.js';
import { gentes, pestanas, trae } from './gente.js';
import { clima, cielo, grados } from './vivo.js';

export const marca = (c, icono = 'globo') => c && tieneBandera(c) ? `<span class="bd" style="${estiloBandera(c)}"></span>` : `<span class="bd no">${ico(icono)}</span>`;
export function zona(lat, lon) { try { return window.tzlookup ? tzlookup(lim(lat, -89.9, 89.9), lon) : null; } catch { return null; } }
export function horaEn(z, t = Date.now()) { try { return new Intl.DateTimeFormat('es-PY', { timeZone: z, weekday: 'long', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(t); } catch { return ''; } }
const hora = (z, t) => { try { return new Intl.DateTimeFormat('es-PY', { timeZone: z, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(t); } catch { return ''; } };
const dato = (k, v, an) => v ? `<div${an ? ' class="an"' : ''}><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>` : '';
const lista = a => !a || !a.length ? '' : a.length > 4 ? a.slice(0, 4).join(', ') + ` y ${a.length - 4} más` : a.length > 1 ? a.slice(0, -1).join(', ') + ' y ' + a.at(-1) : a[0];

// Desde qué distancia se ve mejor cada tipo de lugar cuando hay fotos de cerca
const CERQUITA = { monumento: .0028, 'sitio histórico': .0028, cascada: .0020, represa: .0035, 'cráter': .0022, 'volcán': .008, glaciar: .007, 'cañón': .008, 'parque nacional': .012, monolito: .0035, arrecife: .0022, canal: .007, isla: .006, islas: .006, 'formación geológica': .013, 'ciudad austral': .008 };

export class Ficha {
  constructor(app) { this.a = app; }
  // r: referencia (país, ciudad, lugar) o null si es un punto cualquiera
  html(r, lat, lon) {
    const A = this.a, m = A.mundo, z = zona(lat, lon), hz = z ? horaEn(z) : ''; let t = '', sub = '', d = '', bd = marca(null), nota = '';
    const sp = salidaPuesta(lat, lon, Date.now()), sol = sp.dia ? 'No se pone hoy' : sp.noche ? 'Hoy no sale' : z ? hora(z, sp.sale) + ' a ' + hora(z, sp.pone) : '';
    if (r && r.es === 'pais') {
      t = r.n; sub = r.t; bd = marca(r.c); nota = r.d || '';
      d = dato('Capital', r.k) + dato(`Población (${r.y})`, r.p > 0 && gente(r.p)) + dato('Superficie', r.a && num(r.a) + ' km²') + dato('Habitantes por km²', r.a && r.p > 0 && num1(r.p / r.a)) + dato(r.L?.length > 1 ? 'Idiomas' : 'Idioma', lista(r.L)) + dato('Moneda', lista(r.m)) + dato('Hora local', r.K ? horaEn(zona(r.K[1], r.K[0])) : hz) + dato('Luz del día', sol);
    } else if (r && r.es === 'ciudad') {
      const p = m.porIso[r.c]; t = r.n; sub = m.ubica(r); bd = marca(r.c); const h = A.altura(lat, lon);
      d = dato('Población aproximada', r.q > 0 && gente(r.q)) + dato('Hora local', hz) + dato('Sol hoy', sol) + dato('Altitud aproximada', h > 0 && num(Math.round(h / 10) * 10) + ' m') + dato('Coordenadas', coord(lat, lon), true); if (r.cap && p) sub = 'Capital de ' + p.n;
    } else {
      const en = m.paisEn(lat, lon), h = A.altura(lat, lon), cer = m.completo ? m.ciudadCercana(lat, lon) : null;
      if (r) { t = r.n; sub = r.tipo[0].toUpperCase() + r.tipo.slice(1) + (en && nivel(en.p.n) !== nivel(r.n) ? ' · ' + en.p.n : ''); bd = marca(en?.p.c); if (r.alt != null) d += dato('Altitud', num(r.alt) + ' m'); }
      else { const ag = !en && m.aguaEn(lat, lon); t = en ? en.p.n : ag ? ag.n : 'Mar abierto'; sub = cer ? (cer.km < 12 ? 'En ' : 'A ' + km(cer.km) + ' de ') + cer.c.n : ''; bd = marca(en?.p.c); }
      if (r?.alt == null) d += h > 1 && en ? dato('Altitud aproximada', num(Math.round(h / 10) * 10) + ' m') : h < -20 ? dato('Profundidad aproximada', num(Math.round(-h / 10) * 10) + ' m') : '';
      d += dato('Hora local', hz) + dato('Sol hoy', sol) + (r && cer && cer.km > 3 ? dato('Ciudad más cercana', `${cer.c.n}, a ${km(cer.km)}`) : '') + dato('Coordenadas', coord(lat, lon), true);
    }
    return `<div><div class="cab">${bd}<div><h2>${esc(t)}</h2><p>${esc(sub)}</p></div></div>
      <div class="acc"></div>${r?.es === 'pais' ? '<div class="resp" hidden></div><div class="lid"></div>' : ''}<div class="mas"><dl class="hechos">${d}</dl></div>${nota ? `<p class="nota">${esc(nota)}</p>` : ''}${r?.es === 'pais' ? '' : '<div class="resp" hidden></div>'}</div>`;
  }
  // Suma a la ficha de un país sus líderes y las pestañas con personajes, empresas y cifras apenas llegan los datos
  async ampliar(n, r) {
    let J, Q; try { [J, Q] = await Promise.all([cargar(), gentes().catch(() => null)]); } catch { return; } if (!n.isConnected) return; const f = J.f[r.c], g = Q?.p[r.c], A = this.a, m = A.mundo; if (!f) return;
    n.querySelector('.lid').innerHTML = lideres(f, m, J); const caja = n.querySelector('.mas'), v = VECINOS[r.i]?.map(i => m.porId[i]?.n).filter(Boolean) || [];
    caja.innerHTML = secciones(f, r, caja.querySelector('.hechos').innerHTML, m, v.length > 1 ? v.slice(0, -1).join(', ') + ' y ' + v.at(-1) : v[0], pestanas(g));
    if (f.l || f.d) n.append(nodo(`<p class="nota fte">${f.l ? `Líderes al ${esc(AL)}. ` : ''}Cifras: World Factbook, con el dato más reciente de cada país.</p>`));
    const elegir = (b, salta) => { caja.querySelectorAll('[data-pes]').forEach(x => x.setAttribute('aria-selected', x === b)); caja.querySelectorAll('[data-pan]').forEach(x => { x.hidden = x.dataset.pan !== b.dataset.pes; }); this.pes = b.dataset.pes; const t = b.parentElement; t.scrollTo({ left: b.offsetLeft - t.offsetLeft - (t.clientWidth - b.offsetWidth) / 2, behavior: salta || A.motor.quieto ? 'auto' : 'smooth' }); };
    const ver = e => {
      const b = e.target.closest('[data-pes],[data-ind],[data-per],[data-inv],[data-emp],[data-ver]'); if (!b) return; const d = b.dataset, M = A.modos;
      if (d.pes) elegir(b); else if (d.ind) M.entrar('datos', { ind: d.ind, pais: r }); else if (d.per) M.entrar('famosos', { pais: r, per: g.g[d.per] }); else if (d.inv) M.entrar('inventos', { pais: r, inv: g.i[d.inv] }); else if (d.emp) M.entrar('empresas', { pais: r, n: g.e[d.emp][0] }); else if (d.ver) M.entrar(d.ver, { pais: r });
    };
    caja.onclick = ver; caja.onkeydown = e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.dataset.ind) { e.preventDefault(); ver(e); } };
    if (this.pes) { const b = caja.querySelector(`[data-pes="${this.pes}"]`); if (b) elegir(b, true); }
  }
  // El tiempo que hace ahora, si hay internet
  async ahora(n, r, lat, lon) {
    const K = r?.es === 'pais' && r.K; if (!this.a.enlinea() || r?.es === 'pais' && !K) return; let w; try { [w] = await clima([K ? { lat: K[1], lon: K[0] } : { lat, lon }]); } catch { return; } if (!w || !n.isConnected) return;
    const c = cielo(w); n.querySelector('.cab').after(nodo(`<div class="ahora">${ico(c.i)}<b>${grados(w.t)}</b><span>${K ? `Ahora en ${esc(r.k)}: ${esc(c.t.toLowerCase())}` : 'Ahora: ' + esc(c.t.toLowerCase())}, sensación de ${grados(w.s)}, viento de ${num(w.v)} km/h</span></div>`)); this.a.hoja.encuadrar();
  }
  // Vuelta lenta a poca altura, con las montañas en relieve
  sobrevolar(r, lat, lon) {
    const A = this.a, C = A.camara, m = r?.alt != null || r?.tipo === 'volcán', ran = m ? .0095 : r?.sitio ? .0030 : r?.es === 'ciudad' ? (r.q > 3e6 ? .0065 : r.q > 3e5 ? .0045 : .0032) : lim(C.ran, .004, .0075); A.hoja.cerrar();
    C.volar({ lat, lon, ran, inc: m ? 72 : 66, rum: C.rum + 40 }).then(ok => { if (ok) C.orbita = 3; });
  }
  // En la ficha de una ciudad: quiénes nacieron ahí
  async nacidos(n, r) {
    let J; try { J = await trae('famosos.json'); } catch { return; } if (!n.isConnected) return; const L = J.l.filter(s => Math.abs(s[2] - r.lat) < .12 && distKm(s[2], s[3], r.lat, r.lon) < (r.q > 1e6 ? 12 : 6)).sort((a, b) => b[4].length - a[4].length)[0]; if (!L) return;
    const g = L[4], c = nodo(`<div class="nac"><h3 class="sub">${g.length > 1 ? 'Nacieron acá' : 'Nació acá'}</h3><div class="chips">${g.slice(0, 5).map((x, i) => `<button data-i="${i}">${esc(x[0])}</button>`).join('')}${g.length > 5 ? `<button data-i="">y ${num(g.length - 5)} más</button>` : ''}</div></div>`);
    c.onclick = e => { const b = e.target.closest('button'); if (b) this.a.modos.entrar('famosos', { sitio: L, per: g[b.dataset.i || -1] }); }; n.append(c);
  }
  mostrar(r, lat, lon, { volar = false, pol = null, texto = '' } = {}) {
    const A = this.a, n = nodo(this.html(r, lat, lon)), acc = n.querySelector('.acc'), c = A.camara;
    const boton = (txt, i, f, pr) => { const b = nodo(`<button${pr ? ' class="pr"' : ''}>${i ? ico(i) : ''}${esc(txt)}</button>`); b.onclick = f; acc.append(b); return b; };
    if (texto) n.insertBefore(nodo(`<p style="margin:0 0 12px">${esc(texto)}</p>`), acc);
    const nombre = n.querySelector('h2').textContent;
    if (A.puedePreguntar) { const b = boton('Preguntale a Claude', '', () => this.preguntar(n, b, nombre, r, lat, lon), true); }
    if (r?.es !== 'pais' && A.hayCerca() && (r?.alt != null || r?.sitio || r?.es === 'ciudad' || A.mundo.paisEn(lat, lon))) { boton('Sobrevolar en 3D', 'globo', () => this.sobrevolar(r, lat, lon), !A.puedePreguntar); boton('Pilotar un avión acá', 'avion', () => A.modos.entrar('volar', { lat, lon, aca: true })); }
    if (r?.es === 'pais') boton('Comparar tamaño', '', () => A.modos.entrar('comparar', { pais: r, pol }));
    boton('Cavar al otro lado', '', () => A.modos.entrar('tunel', { lat, lon }));
    boton('Medir desde acá', '', () => A.modos.entrar('medir', { lat, lon, n: nombre }));
    const za = lim(Math.round(15.6 - Math.log2(Math.max(.006, c.ran) / .035)), 5, 17); acc.append(nodo(`<a href="https://www.google.com/maps/@${lat.toFixed(5)},${lon.toFixed(5)},${r?.es === 'pais' ? 6 : r?.es === 'ciudad' || r?.sitio ? 14 : za}z/data=!3m1!1e3" target="_blank" rel="noopener">${ico('fuera')}Calles en Google Maps</a>`));
    A.sel = { r, lat, lon };
    if (r?.es === 'pais') A.pieza.levantar(r, pol); else A.pieza.bajar();
    A.hoja.abrir(n, { clave: 'ficha', alCerrar: k => { if (k !== 'ficha') { A.sel = null; A.pieza.bajar(); A.marcar(null); } } });
    A.marcar(r?.es === 'pais' ? null : { lat, lon }); this.ahora(n, r, lat, lon); if (r?.es === 'pais') this.ampliar(n, r); else if (r?.es === 'ciudad') this.nacidos(n, r);
    if (volar) {
      if (r?.es === 'pais') { const R = A.pieza.radio, v = c.cam.fov * Math.PI / 360, m = Math.tan(v) * Math.min(1, c.cam.aspect); c.volar({ lat: A.pieza.c0.lat, lon: A.pieza.c0.lon, ran: lim(R * 1.22 / m, .10, c.entero), inc: R < .5 ? 24 : 0 }); }
      else { const hd = A.hayCerca(), ran = r?.ran ? hd && r.ran < .105 && CERQUITA[r.tipo] || r.ran : (r?.es === 'ciudad' ? hd ? (r.q > 3e6 ? .022 : .013) : (r.p > 2e6 ? .13 : .085) : r?.alt != null ? hd ? .018 : .10 : r ? lim((r.tam || 1) / 57 * 2.6, .08, 1.7) : Math.min(c.ran, .35)); c.volar({ lat, lon, ran, inc: r?.alt != null || r?.tipo === 'volcán' ? hd ? 68 : 62 : ran < .03 ? 48 : ran < .2 ? 38 : 0, rum: r?.alt != null ? 20 : 0 }).then(ok => { if (ok && ran < .3) c.orbita = 1.6; }); }
    }
  }
  async preguntar(n, b, nombre, r, lat, lon) {
    const caja = n.querySelector('.resp'); caja.hidden = false; caja.textContent = 'Claude está pensando…'; b.disabled = true; caja.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    const donde = r ? `${nombre}${r.es === 'ciudad' ? ' (' + this.a.mundo.ubica(r) + ')' : ''}` : `el punto ${lat.toFixed(2)}, ${lon.toFixed(2)} (${nombre}${n.querySelector('.cab p').textContent ? ', ' + n.querySelector('.cab p').textContent : ''})`;
    try {
      const s = await window.claude.use('sample'), q = `Alguien mira un globo terráqueo 3D y tocó ${donde}. Contale en español rioplatense, en un párrafo de 70 a 90 palabras, qué hace interesante a ese lugar: paisaje, historia o vida cotidiana. Un solo dato sorprendente vale más que tres genéricos. Si no estás seguro de algo, no lo digas. Sin títulos, sin listas, sin markdown.`;
      const { text } = await s(q, { onText: ({ text }) => { caja.textContent = text; } }); caja.textContent = text; const m = document.createElement('small'); m.textContent = 'Lo escribió Claude y puede tener errores.'; caja.append(m);
    } catch (e) { if (e && e.code === 'not_granted') { b.remove(); caja.hidden = true; aviso('Listo, no uso a Claude en esta página.'); } else caja.textContent = 'Claude no pudo responder ahora. Probá de nuevo en un rato.'; }
    b.disabled = false;
  }
}
