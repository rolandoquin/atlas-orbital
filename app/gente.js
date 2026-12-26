// Personajes, inventos y empresas: tipos, colores, textos y las pestañas de la ficha de cada país.
import { esc, ico } from './interfaz.js';
import { num, num1, nivel } from './geo.js';

// clave: [nombre, icono, color]
export const TIPO = { c: ['Ciencia e inventos', 'ciencia', '#45d2ea'], l: ['Letras', 'letras', '#ffbd59'], p: ['Ideas y religión', 'idea', '#ffd98a'], m: ['Música', 'musica', '#ff7db0'], a: ['Arte', 'arte', '#b897ff'], x: ['Cine y televisión', 'cine', '#9aa8ff'], d: ['Deporte', 'deporte', '#62d67f'], h: ['Historia', 'columna', '#ff8358'], s: ['Causas', 'causa', '#ffa07a'], e: ['Exploración', 'brujula', '#5ea2ff'], n: ['Negocios', 'maletin', '#c9d2dc'], f: ['Ficción', 'estrella', '#f6e58d'] };
export const GRUPOS = [['Todos', ''], ['Ciencia e inventos', 'c'], ['Letras e ideas', 'lp'], ['Música', 'm'], ['Arte y cine', 'ax'], ['Deporte', 'd'], ['Historia', 'hs'], ['Exploradores', 'e'], ['Negocios', 'n']];
export const RUBRO = { t: ['Tecnología', 'chip', '#45d2ea'], e: ['Energía', 'rayo', '#ffb02e'], f: ['Bancos y seguros', 'banco', '#7c93ff'], a: ['Autos y transporte', 'auto', '#ff7a6b'], c: ['Comercio', 'carro', '#c58cff'], i: ['Industria', 'fabrica', '#c9b39b'], b: ['Alimentos y hogar', 'comida', '#ff9ecb'], s: ['Salud', 'salud', '#5fdc95'] };

const listos = {};
export const trae = n => listos[n] ||= fetch('data/' + n).then(r => { if (!r.ok) throw new Error(n); return r.json(); }).catch(e => { delete listos[n]; throw e; });
export const gentes = () => trae('gente.json');

export function ano(y, ap) {                               // año en palabras: 1928, 776 a. C., hace unos 75.000 años
  if (y === '' || y == null) return ''; if (y <= -10000) { const v = 2026 - y; return v >= 1e6 ? `hace ${v < 1e7 ? num1(v / 1e6) : num(v / 1e6)} millones de años` : `hace unos ${num(Math.round(v / 1e3) * 1e3)} años`; }
  return (ap ? 'hacia ' : '') + (y < 0 ? (ap ? 'el ' : '') + -y + ' a. C.' : y < 1000 ? (ap ? 'el ' : '') + 'año ' + y : y);
}
export const vida = (b, d) => b === '' ? '' : d === '' || d === 0 || d == null ? ano(b) : b < 0 && d < 0 ? `${-b} a ${-d} a. C.` : `${ano(b)} a ${d}`;
export const wiki = n => 'https://es.wikipedia.org/w/index.php?go=Ir&search=' + encodeURIComponent(n.replace(/^(papa|rey) /i, '').replace(/[«»]/g, ''));
export const ventas = v => v >= .95 ? `US$ ${num(v * 1000)} millones` : '';
const FOCO = [['Invento', 'idea', '#45d2ea']], punto = (...a) => a.filter(Boolean).join(' · '), May = s => s && s[0].toUpperCase() + s.slice(1);
export const disco = (T, k) => `<i class="disco" style="--c:${T[k][2]}">${ico(T[k][1])}</i>`;
const lupa = n => `<a href="${wiki(n)}" target="_blank" rel="noopener" aria-label="Leer sobre ${esc(n)} en Wikipedia">${ico('fuera')}</a>`;
const fila = (dat, dis, tit, txt, pie, busca, va) => `<div class="per">${va ? `<button ${dat}>` : '<div class="quieta">'}${dis}<span><b>${esc(tit)}</b>${txt ? `<small>${esc(txt)}</small>` : ''}${pie ? `<small class="pie">${esc(pie)}</small>` : ''}</span>${va ? '</button>' : '</div>'}${lupa(busca)}</div>`;

// Lista para el buscador: se arma de a tandas cortas, así no traba la pantalla
let armado = null;
export const indice = () => armado ||= (async () => {
  const [F, E] = await Promise.all([trae('famosos.json'), trae('empresas.json')]), L = []; let t = performance.now(); const pausa = async () => { if (performance.now() - t > 6) { await new Promise(r => setTimeout(r)); t = performance.now(); } };
  for (const s of F.l) { for (const p of s[4]) L.push({ es: 'per', n: p[0], b: ' ' + nivel(p[0]), v: p[4] + (p[5] ? 8 : 0), p, s, k: p[6] || F.o[p[3] % 100]?.[2] || 'h', of: p[3] < 0 ? '' : F.o[p[3] % 100][p[3] >= 100 ? 1 : 0] }); await pausa(); }
  for (const x of E) { L.push({ es: 'emp', n: x[0], b: ' ' + nivel(x[0]), v: 45 + Math.sqrt(x[2]) * 2, x }); await pausa(); } return L;
})().catch(e => { armado = null; throw e; });

// Pestañas «Famosos» y «Empresas»: devuelve [título, html]
export function pestanas(g) {
  const L = []; if (!g) return L;
  if (g.g || g.i) L.push(['Famosos', (g.g ? `<div class="pers">${g.g.map((x, i) => fila(`data-per="${i}"`, disco(TIPO, x[3]), x[0], x[4], May(punto(ano(x[1], x[2]) + '', x[5])), x[0], x[6] != null)).join('')}</div>` : '')
    + (g.i ? `<h3 class="sub">Inventos y aportes</h3><div class="pers">${g.i.map((x, i) => fila(`data-inv="${i}"`, disco(FOCO, 0), x[0], punto(x[3], x[4]), May(punto(ano(x[1], x[2]) + '', x[5])), x[0].length > 34 ? x[3] : x[0], x[6] != null)).join('')}</div>` : '')
    + `<div class="chips"><button data-ver="famosos">${ico('globo')}Ver en el globo</button></div><p class="nota">El año es el de nacimiento. El lugar es donde nació o con el que más se lo relaciona.</p>`]);
  if (g.e) { const M = Math.max(...g.e.map(x => x[3])), hay = M > 0, todas = g.e.every(x => x[3]); L.push(['Empresas', `<div class="pers emp">${g.e.map((x, i) => `<div class="per"><button data-emp="${i}">${disco(RUBRO, x[2])}<span><b>${esc(x[0])}</b><small>${esc(punto(x[1], x[4]))}</small>${x[3] ? `<u style="--w:${Math.max(3, x[3] / M * 100)}%"></u><small class="pie">${ventas(x[3])}</small>` : ''}</span></button>${lupa(x[0].replace(/ \(.*/, ''))}</div>`).join('')}</div>
    <div class="chips"><button data-ver="empresas">${ico('globo')}Ver en el globo</button></div><p class="nota">${hay ? 'Ventas de un año, según Forbes y Fortune (2026).' + (todas ? '' : ' Las que no tienen cifra son otras empresas destacadas.') : 'Empresas destacadas. Las listas de Forbes y Fortune no incluyen a las de este país.'}</p>`]); }
  return L;
}
