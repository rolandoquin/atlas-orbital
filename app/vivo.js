// Datos en vivo: clima, temblores, tormentas, volcanes y la Estación Espacial. Llegan de servicios públicos; sin internet, simplemente no aparecen.
import { aVec, aLL, gmst, sol, envLon, num } from './geo.js';

const guardado = new Map(), espera = ms => new Promise(r => setTimeout(r, ms));
async function pide(url, minutos) {                       // con memoria corta, para no repetir pedidos
  const v = guardado.get(url), t = Date.now(); if (v && t - v.t < minutos * 6e4) return v.d; const c = new AbortController(), k = setTimeout(() => c.abort(), 15000);
  try { const r = await fetch(url, { signal: c.signal }); if (!r.ok) throw new Error('HTTP ' + r.status); const d = await r.json(); if (minutos) { guardado.set(url, { t, d }); if (guardado.size > 40) guardado.delete(guardado.keys().next().value); } return d; } finally { clearTimeout(k); }
}
export const hace = t => { const m = Math.max(0, Math.round((Date.now() - t) / 6e4)); return m < 1 ? 'recién' : m < 60 ? `hace ${m} min` : m < 2880 ? `hace ${Math.round(m / 60)} h` : `hace ${Math.round(m / 1440)} días`; };

// ---------- clima: Open-Meteo y, si no responde, el Instituto Meteorológico de Noruega
const CIELO = [[[0], 'Despejado', 'despejado'], [[1], 'Casi despejado', 'parcial'], [[2], 'Algo nublado', 'parcial'], [[3], 'Nublado', 'nube'], [[45, 48], 'Niebla', 'niebla'], [[51, 53, 55], 'Llovizna', 'lluvia'], [[56, 57], 'Llovizna helada', 'lluvia'], [[61], 'Lluvia débil', 'lluvia'], [[63], 'Lluvia', 'lluvia'], [[65], 'Lluvia fuerte', 'lluvia'], [[66, 67], 'Lluvia helada', 'lluvia'], [[68, 69], 'Aguanieve', 'nieve'], [[71], 'Nevada débil', 'nieve'], [[73], 'Nieve', 'nieve'], [[75], 'Nevada fuerte', 'nieve'], [[77], 'Nieve granulada', 'nieve'], [[80], 'Chaparrones débiles', 'lluvia'], [[81], 'Chaparrones', 'lluvia'], [[82], 'Chaparrones fuertes', 'lluvia'], [[85, 86], 'Chaparrones de nieve', 'nieve'], [[95], 'Tormenta eléctrica', 'tormenta'], [[96, 99], 'Tormenta con granizo', 'tormenta']];
export function cielo({ c, dia }) { const f = CIELO.find(x => x[0].includes(c)) || CIELO[3]; return { t: f[1], i: !dia && f[2] === 'despejado' ? 'luna' : f[2] }; }
let corte = 0;                                            // hasta cuándo no volver a pedirle al primero
export async function clima(L) {                          // L: lugares con lat y lon; devuelve el tiempo de ahora en cada uno, o null donde no se sepa
  if (Date.now() < corte) return noruego(L);
  const a = abierto(L).then(d => { corte = 0; return d; }, e => { corte = Date.now() + 6e5; throw e; }), d = await Promise.race([a.catch(() => null), espera(3500)]); if (d) return d;
  corte = Math.max(corte, Date.now() + 2e4); return Promise.any([a, noruego(L)]); // si falla o se demora, se le pide también al segundo y queda la respuesta que llegue antes
}
async function abierto(L) {
  const q = k => L.map(p => p[k].toFixed(3)).join(','), d = await pide(`https://api.open-meteo.com/v1/forecast?latitude=${q('lat')}&longitude=${q('lon')}&current=temperature_2m,apparent_temperature,relative_humidity_2m,precipitation,weather_code,wind_speed_10m,is_day&timezone=auto`, 12);
  return (Array.isArray(d) ? d : [d]).map(({ current: c }) => ({ t: c.temperature_2m, s: c.apparent_temperature, h: c.relative_humidity_2m, v: c.wind_speed_10m, c: c.weather_code, dia: !!c.is_day, hora: String(c.time).slice(11, 16) }));
}
const SIMBOLO = { clearsky: 0, fair: 1, partlycloudy: 2, cloudy: 3, fog: 45 }, codigo = s => { // los símbolos noruegos, con los mismos números que el otro servicio
  const b = s.replace(/_.*/, ''), n = b.startsWith('light') ? 0 : b.startsWith('heavy') ? 2 : 1; if (b.includes('thunder')) return 95; if (b.includes('sleet')) return n ? 69 : 68; if (b.includes('snowshowers')) return 85;
  if (b.includes('snow')) return [71, 73, 75][n]; if (b.includes('rainshowers')) return [80, 81, 82][n]; if (b.includes('rain')) return [61, 63, 65][n]; return SIMBOLO[b] ?? 3;
};
const horaDe = p => { try { const z = window.tzlookup?.(p.lat, envLon(p.lon)); return z ? new Intl.DateTimeFormat('es-PY', { timeZone: z, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(Date.now()) : ''; } catch { return ''; } };
async function noruego(L) {                               // este servicio responde de a un lugar: se piden solo los primeros, de a cuatro
  const o = new Array(L.length).fill(null), n = Math.min(L.length, L.length > 40 ? 32 : 10), t = Date.now(), s = sol(t), S = aVec(s.lat, s.lon); let i = 0, mal = 0;
  const uno = async p => {
    const d = await pide(`https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=${p.lat.toFixed(2)}&lon=${envLon(p.lon).toFixed(2)}`, 40), h = d.properties.timeseries.slice(0, 12).reduce((a, b) => Math.abs(Date.parse(b.time) - t) < Math.abs(Date.parse(a.time) - t) ? b : a).data, x = h.instant.details, T = x.air_temperature, v = x.wind_speed, H = x.relative_humidity;
    return { t: T, s: T + .33 * H / 100 * 6.105 * Math.exp(17.27 * T / (237.7 + T)) - .7 * v - 4, h: H, v: v * 3.6, c: codigo((h.next_1_hours || h.next_6_hours)?.summary?.symbol_code || 'cloudy'), dia: aVec(p.lat, p.lon).dot(S) > -.0145, hora: horaDe(p) }; // sensación térmica: fórmula de Steadman
  };
  const va = async () => { while (i < n && mal < 3) { const k = i++; try { o[k] = await uno(L[k]); } catch { mal++; } } }; await Promise.all([va(), va(), va(), va()]); if (!o.some(Boolean)) throw new Error('sin clima'); return o;
}
export const grados = v => `${v < -.5 ? '−' : ''}${Math.abs(Math.round(v))}°`;
export const frase = w => `${cielo(w).t.toLowerCase()}, sensación de ${grados(w.s)}, viento de ${num(w.v)} km/h y humedad del ${num(w.h)} %`;

// ---------- temblores (USGS): los del día desde magnitud 2,5, o los de la semana desde 4,5
export async function temblores(semana) {
  const d = await pide(`https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/${semana ? '4.5_week' : '2.5_day'}.geojson`, 4);
  return d.features.map(f => ({ m: f.properties.mag, t: f.properties.time, lon: f.geometry.coordinates[0], lat: f.geometry.coordinates[1], p: f.geometry.coordinates[2] })).filter(x => x.m != null && x.lat != null).sort((a, b) => b.m - a.m);
}

// ---------- tormentas, volcanes, témpanos e incendios (NASA EONET)
const NOMBRES = [[/^(?:Super )?Typhoon (.+)/i, 'Tifón $1'], [/^Hurricane (.+)/i, 'Huracán $1'], [/^Tropical Storm (.+)/i, 'Tormenta tropical $1'], [/^(?:Severe )?Tropical Cyclone (.+)/i, 'Ciclón tropical $1'], [/^Tropical Depression (.+)/i, 'Depresión tropical $1'], [/^(?:Post-tropical )?Cyclone (.+)/i, 'Ciclón $1'], [/^Iceberg (.+)/i, 'Témpano $1'], [/^(.+?) Volcano\b.*/i, 'Volcán $1']];
const CLASE = { severeStorms: 'tormenta', volcanoes: 'volcan', seaLakeIce: 'tempano', wildfires: 'incendio' };
export async function sucesos() {
  const d = await pide('https://eonet.gsfc.nasa.gov/api/v3/events?status=open&days=20&limit=80', 30), o = [];
  for (const x of d.events) {
    const k = CLASE[x.categories?.[0]?.id], g = (x.geometry || []).filter(p => p.type === 'Point'); if (!k || !g.length || k === 'incendio' && /prescribed|\brx\b/i.test(x.title)) continue;
    const u = g.at(-1), v = u.magnitudeValue, r = NOMBRES.find(q => q[0].test(x.title)), t = Date.parse(u.date), n = r ? x.title.replace(r[0], r[1]) : k === 'incendio' ? 'Incendio' : k === 'volcan' ? 'Volcán ' + x.title.split(',')[0] : x.title;
    const dato = v == null ? '' : u.magnitudeUnit === 'kts' ? `vientos de ${num(Math.round(v * 1.852 / 5) * 5)} km/h` : u.magnitudeUnit === 'NM^2' ? `${num(Math.round(v * 3.43 / 10) * 10)} km² de hielo` : u.magnitudeUnit === 'acres' ? `${num(Math.round(v * .4047 / 10) * 10)} hectáreas` : '';
    o.push({ n, k, dato, t, lat: u.coordinates[1], lon: u.coordinates[0], ruta: g.slice(-40).map(p => p.coordinates) });
  }
  const orden = ['tormenta', 'volcan', 'incendio', 'tempano']; return o.sort((a, b) => orden.indexOf(a.k) - orden.indexOf(b.k) || b.t - a.t);
}

// ---------- Estación Espacial (wheretheiss.at): con dos posiciones se calcula toda la vuelta
export async function estacion() {
  const U = 'https://api.wheretheiss.at/v1/satellites/25544', a = await pide(U, 0); await espera(1200); const b = await pide(`${U}?timestamp=${a.timestamp + 90}`, 0);
  const fijo = d => aVec(d.latitude, envLon(d.longitude + gmst(d.timestamp * 1000))), A = fijo(a), B = fijo(b), eje = A.clone().cross(B).normalize(), w = A.angleTo(B) / 90, t0 = a.timestamp * 1000;
  return { alto: a.altitude, vel: a.velocity, vuelta: 2 * Math.PI / w / 60, en(t) { const l = aLL(A.clone().applyAxisAngle(eje, w * (t - t0) / 1000)); return { lat: l.lat, lon: envLon(l.lon - gmst(t)) }; } };
}
