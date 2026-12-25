// Cuentas básicas que no necesitan gráficos: las comparten la página y el trabajador de datos.
export const RAD = Math.PI / 180, DEG = 180 / Math.PI, KM = 6371.0088;
export const lim = (v, a, b) => v < a ? a : v > b ? b : v;
export const mez = (a, b, t) => a + (b - a) * t;
export const suave = (a, b, v) => { const t = lim((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const envLon = l => ((l + 180) % 360 + 360) % 360 - 180;
export const mercY = lat => 0.5 - Math.log(Math.tan(Math.PI / 4 + lim(lat, -85.0511, 85.0511) * RAD / 2)) / (2 * Math.PI);
export const mercLat = y => Math.atan(Math.sinh(Math.PI * (1 - 2 * y))) * DEG;

export function angulo(la1, lo1, la2, lo2) {           // ángulo central en radianes
  const a = la1 * RAD, b = la2 * RAD, dl = (lo2 - lo1) * RAD, s1 = Math.sin((b - a) / 2), s2 = Math.sin(dl / 2);
  return 2 * Math.asin(Math.min(1, Math.sqrt(s1 * s1 + Math.cos(a) * Math.cos(b) * s2 * s2)));
}
export const distKm = (a, b, c, d) => angulo(a, b, c, d) * KM;
export const nivel = s => (s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9ñ ]+/g, ' ').trim();
export function b64(s, Tipo) {
  const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i);
  return new Tipo(u.buffer);
}
