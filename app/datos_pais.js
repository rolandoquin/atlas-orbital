// Líderes, gobierno y cifras de cada país: se cargan una vez y sirven para la ficha y para pintar el mundo.
import { esc, ico } from './interfaz.js';
import { num, num1, gente } from './geo.js';

const n2 = v => new Intl.NumberFormat('es-PY', { maximumFractionDigits: 2 }).format(v), pct = v => num1(v) + ' %';
const plata = v => v >= 1e12 ? `US$ ${num1(v / 1e12)} ${Math.round(v / 1e11) === 10 ? 'billón' : 'billones'}` : v >= 1e6 ? `US$ ${num(v / 1e6)} ${v < 1.5e6 ? 'millón' : 'millones'}` : 'US$ ' + num(v);
const tn = v => v >= 1e6 ? `${v < 1e7 ? num1(v / 1e6) : num(v / 1e6)} ${Math.round(v / 1e5) === 10 ? 'millón' : 'millones'} de t` : num(v) + ' t';
// clave: [nombre, formato, grupo, tipo de escala (l: logarítmica, r: por puestos), aclaración]
export const IND = {
  pob: ['Población', gente, 'g', 'l', 'Habitantes de cada país.'],
  sup: ['Superficie', v => num(v) + ' km²', 't', 'l', 'Tierra y aguas interiores.'],
  den: ['Habitantes por km²', num1, 'g', 'l', 'Cuánta gente vive, en promedio, en cada kilómetro cuadrado.'],
  vid: ['Esperanza de vida', v => num1(v) + ' años', 'g', 'n', 'Años que viviría en promedio una persona nacida ahora.'],
  eda: ['Edad mediana', v => num1(v) + ' años', 'g', 'n', 'La mitad de la gente es menor que esta edad y la otra mitad, mayor.'],
  fec: ['Hijos por mujer', n2, 'g', 'n', 'Con unos 2,1 hijos por mujer la población se mantiene estable.'],
  dem: ['Crece la población', v => pct(v) + ' al año', 'g', 'd', 'Cuánto crece o se achica la población en un año.'],
  urb: ['Viven en ciudades', pct, 'g', 'n', 'Parte de la población que vive en zonas urbanas.'],
  alf: ['Saben leer y escribir', pct, 'g', 'n', 'Alfabetización de los adultos. Muchos países ricos ya no la miden.'],
  red: ['Usan internet', pct, 'g', 'n', 'Parte de la población que usa internet.'],
  med: ['Médicos cada 1.000 personas', n2, 'g', 'n', 'Médicos en actividad cada mil habitantes.'],
  inm: ['Mortalidad infantil', v => num1(v) + ' por mil', 'g', 'l', 'Bebés que mueren antes de cumplir un año, cada mil nacidos.'],
  pib: ['Tamaño de la economía', plata, 'e', 'l', 'Producto interno bruto al cambio oficial: todo lo que produce el país en un año. Un billón es un millón de millones.'],
  ppa: ['PIB por persona', v => 'US$ ' + num(v), 'e', 'l', 'Producto por habitante, corregido por lo que cuestan las cosas en cada país.'],
  cre: ['Crecimiento económico', v => pct(v) + ' al año', 'e', 'd', 'Cuánto creció la economía en el último año con datos.'],
  inf: ['Inflación', v => pct(v) + ' al año', 'e', 'r', 'Cuánto subieron los precios al consumidor en un año.'],
  des: ['Desempleo', pct, 'e', 'r', 'Personas que buscan trabajo y no encuentran.'],
  gin: ['Desigualdad (Gini)', num1, 'e', 'n', 'Va de 0, todos ganan lo mismo, a 100, uno solo se queda con todo.'],
  exp: ['Exportaciones', plata, 'e', 'l', 'Bienes y servicios vendidos al exterior en un año.'],
  mil: ['Gasto militar', v => pct(v) + ' del PIB', 'e', 'r', 'Parte de la economía que se gasta en defensa.'],
  bos: ['Bosques', v => pct(v) + ' del territorio', 't', 'n', 'Parte de la tierra cubierta por bosques.'],
  cos: ['Costa', v => v ? num(v) + ' km' : 'Sin salida al mar', 't', 'l', 'Kilómetros de costa. Depende mucho de cuánto detalle se mida.'],
  ren: ['Electricidad renovable', pct, 't', 'n', 'Agua, viento, sol, calor de la tierra y biomasa.'],
  co2: ['Emisiones de CO₂', tn, 't', 'l', 'Dióxido de carbono por quemar carbón, petróleo y gas, en un año.'],
  cop: ['CO₂ por persona', v => n2(v) + ' t al año', 't', 'l', 'Emisiones del país repartidas entre sus habitantes.'],
  pat: ['Patrimonio mundial', v => num(v) + (v === 1 ? ' sitio' : ' sitios'), 't', 'l', 'Lugares en la lista de la Unesco.'],
  aer: ['Aeropuertos y pistas', num, 't', 'l', 'Aeropuertos y pistas de aterrizaje que se ven desde el aire.']
};
let P = null; export let AL = '';
export const cargar = () => P ||= fetch('data/fichas.json').then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }).then(j => { AL = j.al; for (const c in j.f) j.f[c].n = j.n; return j; }).catch(e => { P = null; throw e; });

const MES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
export const fecha = d => { const [a, m, x] = d.split('-'); return (x ? +x + ' ' : '') + (m ? MES[m - 1] + ' ' : '') + a; };
const lista = a => a.length > 1 ? a.slice(0, -1).join(', ') + ' y ' + a.at(-1) : a[0] || '', May = s => s && s[0].toUpperCase() + s.slice(1);
const dato = (k, v, an) => v ? `<div${an ? ' class="an"' : ''}><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>` : '';
function cifra(k, f) {                                    // dato con su puesto en el mundo; al tocarlo se pinta el globo
  const x = f.d?.[k]; if (!x) return ''; const [nom, fmt] = IND[k], [v, a, r] = x, viejo = a && a < 2021 ? ` (${a})` : '';
  return `<div class="cif" role="button" tabindex="0" data-ind="${k}"><dt>${esc(nom)}${viejo}</dt><dd>${esc(fmt(v))}${r && f.l && !(k === 'cos' && !v) ? `<small>${r}.º de ${f.n[k]}</small>` : ''}</dd></div>`;
}
export function lideres(f, mundo, J) {
  if (f.l) return `<div class="lids">${f.l.map(([t, n, d, o]) => `<div><small>${esc(t)}</small><b>${esc(n)}</b><span>${d ? 'desde ' + (d.length > 7 ? 'el ' : '') + esc(fecha(d)) : ''}${o ? (d ? '; ' : '') + esc(o) : ''}</span></div>`).join('')}</div>`;
  if (f.de) { const s = J.f[f.de], q = mundo.porIso[f.de], x = s?.l?.[0]; return x ? `<div class="lids"><div><small>Territorio de ${esc(q.n)}</small><b>${esc(x[1])}</b><span>${esc(x[0].toLowerCase())} de ${esc(q.n)}</span></div></div>` : ''; }
  return '';
}
// base: datos esenciales que ya arma la ficha; vecinos: nombres; extra: pestañas ya armadas, [título, html]
export function secciones(f, p, base, mundo, vecinos, extra = []) {
  for (const [k, t] of [['pob', 'Población'], ['sup', 'Superficie'], ['den', 'Habitantes por km²']]) { const r = f.d?.[k]?.[2]; if (r) base = base.replace(new RegExp(`<div><dt>(${t}[^<]*)</dt><dd>([^<]*)</dd>`), (_, a, b) => `<div class="cif" role="button" tabindex="0" data-ind="${k}"><dt>${a}</dt><dd>${b}<small>${r}.º de ${f.n[k]}</small></dd>`); }
  const G = [['General', base + dato('Gobierno', f.g, true) + dato('Nombre oficial', f.o, true) + dato('Independencia', f.in, true) + dato('Fiesta nacional', f.fi) + dato('Símbolo nacional', May(f.si)) + dato('Prefijo telefónico', f.tel) + dato('Dominio de internet', f.dom) + dato('Se maneja por', f.man === 1 ? 'La izquierda' : f.man === 0 ? 'La derecha' : '')],
    ...extra.map(x => [...x, true]),
    ['Población', ['vid', 'eda', 'fec', 'dem', 'urb', 'red', 'alf', 'inm', 'med'].map(k => cifra(k, f)).join('') + (f.rel ? dato('Religión', May(lista(f.rel.map(([n, v]) => `${n} ${v} %`))), true) : '')],
    ['Economía', ['pib', 'ppa', 'cre', 'inf', 'des', 'gin', 'exp', 'mil'].map(k => cifra(k, f)).join('') + (f.ve ? dato('Lo que más vende', May(lista(f.ve)), true) : '') + (f.so ? dato('A quién le vende', lista(f.so.map(([c, v]) => `${mundo.porIso[c]?.n || c} ${v} %`)), true) : '') + (f.re ? dato('Recursos naturales', May(lista(f.re)), true) : '')],
    ['Territorio', (f.al ? dato('Punto más alto', (f.al[0] ? f.al[0] + ', ' : '') + num(f.al[1]) + ' m', true) : '') + ['cos', 'bos', 'ren', 'co2', 'cop', 'pat', 'aer'].map(k => cifra(k, f)).join('') + dato('Limita con', vecinos, true)]].filter(x => x[1]);
  const pie = `<p class="nota">Los puestos van de mayor a menor. Tocá una cifra para verla en todo el mundo.</p>`;
  return `<div class="seg pes" role="tablist">${G.map(([t], i) => `<button role="tab" aria-selected="${!i}" data-pes="${t}">${t}</button>`).join('')}</div>${G.map(([t, h, suelto], i) => `<div class="pan" data-pan="${t}"${i ? ' hidden' : ''}>${suelto ? h : `<dl class="hechos">${h}</dl>${i ? pie : ''}`}</div>`).join('')}`;
}
