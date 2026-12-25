// Matemática del globo: coordenadas, distancias, Sol, Luna y formatos en español.
// Marco fijo a la Tierra, radio 1: x hacia (0°,0°), y hacia el polo norte, z hacia 90° O.
import * as THREE from '../lib/three.module.min.js';
import { RAD, DEG, KM, lim, envLon, angulo } from './basico.js';
export * from './basico.js';


export function aVec(lat, lon, r = 1, out = new THREE.Vector3()) {
  const a = lat * RAD, o = lon * RAD, c = Math.cos(a) * r;
  return out.set(c * Math.cos(o), r * Math.sin(a), -c * Math.sin(o));
}
export function aLL(v) {
  const l = v.length();
  return { lat: Math.asin(lim(v.y / l, -1, 1)) * DEG, lon: Math.atan2(-v.z, v.x) * DEG };
}

export function rumbo(la1, lo1, la2, lo2) {
  const a = la1 * RAD, b = la2 * RAD, d = (lo2 - lo1) * RAD;
  return (Math.atan2(Math.sin(d) * Math.cos(b), Math.cos(a) * Math.sin(b) - Math.sin(a) * Math.cos(b) * Math.cos(d)) * DEG + 360) % 360;
}
const _a = new THREE.Vector3(), _b = new THREE.Vector3();
// Une puntos [lon, lat] con una curva suave sobre la esfera. Devuelve { l: [lon, lat, ...], c: índice de cada punto original }
export function curva(P, paso = 110) {
  const v = P.map(([o, a]) => { const x = a * RAD, y = o * RAD, c = Math.cos(x); return [c * Math.cos(y), Math.sin(x), -c * Math.sin(y)]; }), l = [], c = [0]; const pon = p => { const n = Math.hypot(...p); l.push(Math.atan2(-p[2], p[0]) * DEG, Math.asin(p[1] / n) * DEG); }; pon(v[0]);
  for (let i = 0; i + 1 < v.length; i++) { const a = v[i], b = v[i + 1], an = Math.acos(Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]))), n = Math.max(2, Math.ceil(an * KM / paso)), z = v[i - 1] || a, w = v[i + 2] || b, da = Math.hypot(a[0] - z[0], a[1] - z[1], a[2] - z[2]) || 1, db = Math.hypot(w[0] - b[0], w[1] - b[1], w[2] - b[2]) || 1, L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) || 1e-9, ka = Math.min(1, da / L) * .5, kb = Math.min(1, db / L) * .5;
    const ta = [0, 1, 2].map(k => ((b[k] - a[k]) / L + (a[k] - z[k]) / da) * L * ka), tb = [0, 1, 2].map(k => ((b[k] - a[k]) / L + (w[k] - b[k]) / db) * L * kb), s0 = Math.sin(an) || 1e-9;
    for (let j = 1; j <= n; j++) { const t = j / n, h1 = t * t * t - 2 * t * t + t, h2 = t * t * t - t * t, A = Math.sin((1 - t) * an) / s0, B = Math.sin(t * an) / s0, lin = [0, 1, 2].map(k => A * a[k] + B * b[k]), dl = [0, 1, 2].map(k => b[k] - a[k]); pon([0, 1, 2].map(k => lin[k] + h1 * (ta[k] - dl[k]) + h2 * (tb[k] - dl[k]))); } c.push(l.length / 2 - 1); }
  const s = [0]; for (let i = 2; i < l.length; i += 2) { l[i] = l[i - 2] + envLon(l[i] - l[i - 2]); s.push(s.at(-1) + angulo(l[i - 1], l[i - 2], l[i + 1], l[i]) * KM); } // longitudes corridas: la línea no se corta en el meridiano 180
  const km = s.at(-1) || 1; return { l, c, s: s.map(x => x / km), km };
}
export function enArco(la1, lo1, la2, lo2, t) {        // punto intermedio del círculo máximo
  aVec(la1, lo1, 1, _a); aVec(la2, lo2, 1, _b);
  const w = _a.angleTo(_b); if (w < 1e-6) return { lat: la1, lon: lo1 };
  const s = Math.sin(w); _a.multiplyScalar(Math.sin((1 - t) * w) / s).addScaledVector(_b, Math.sin(t * w) / s);
  return aLL(_a);
}
export const antipoda = (lat, lon) => ({ lat: -lat, lon: envLon(lon + 180) });

// ---------- Sol, Luna y rotación (fórmulas de baja precisión del Almanaque Astronómico)
const dias = t => t / 864e5 - 10957.5;                 // días desde J2000
export const gmst = t => (((280.46061837 + 360.98564736629 * dias(t)) % 360) + 360) % 360;
const S = g => Math.sin(g * RAD), C = g => Math.cos(g * RAD);
export function sol(t) {                                // punto donde el Sol está en el cenit
  const n = dias(t), L = 280.46 + 0.9856474 * n, g = 357.528 + 0.9856003 * n;
  const la = L + 1.915 * S(g) + 0.02 * S(2 * g), e = 23.439 - 4e-7 * n;
  const ra = Math.atan2(C(e) * S(la), C(la)) * DEG;
  return { lat: Math.asin(S(e) * S(la)) * DEG, lon: envLon(ra - gmst(t)) };
}
export function luna(t) {
  const T = dias(t) / 36525;
  const l = 218.32 + 481267.881 * T + 6.29 * S(135 + 477198.87 * T) - 1.27 * S(259.3 - 413335.36 * T) + 0.66 * S(235.7 + 890534.22 * T) + 0.21 * S(269.9 + 954397.74 * T) - 0.19 * S(357.5 + 35999.05 * T) - 0.11 * S(186.5 + 966404.03 * T);
  const b = 5.13 * S(93.3 + 483202.02 * T) + 0.28 * S(228.2 + 960400.89 * T) - 0.28 * S(318.3 + 6003.15 * T) - 0.17 * S(217.6 - 407332.21 * T);
  const p = 0.9508 + 0.0518 * C(135 + 477198.87 * T) + 0.0095 * C(259.3 - 413335.36 * T) + 0.0078 * C(235.7 + 890534.22 * T);
  const e = 23.439, x = C(b) * C(l), y = C(e) * C(b) * S(l) - S(e) * S(b), z = S(e) * C(b) * S(l) + C(e) * S(b);
  return { lat: Math.asin(z) * DEG, lon: envLon(Math.atan2(y, x) * DEG - gmst(t)), r: 1 / S(p) };
}
export function salidaPuesta(lat, lon, t) {             // horas UTC (ms) de salida y puesta del Sol ese día
  const s = sol(t), h = (C(90.833) - S(lat) * S(s.lat)) / (C(lat) * C(s.lat));
  if (h > 1) return { noche: true }; if (h < -1) return { dia: true };
  const H = Math.acos(h) * DEG, medio = t + envLon(s.lon - lon) / 15 * 36e5;
  return { sale: medio - H / 15 * 36e5, pone: medio + H / 15 * 36e5 };
}

// ---------- formatos
const nf0 = new Intl.NumberFormat('es-PY', { maximumFractionDigits: 0 }), nf1 = new Intl.NumberFormat('es-PY', { maximumFractionDigits: 1 });
export const num = v => nf0.format(v), num1 = v => nf1.format(v);
export function gente(v) {
  if (v >= 1e9) return nf0.format(v / 1e6) + ' millones';
  if (v >= 1e6) return nf1.format(v / 1e6) + (Math.round(v / 1e5) === 10 ? ' millón' : ' millones');
  if (v >= 1e4) return nf0.format(Math.round(v / 1e3) * 1e3);
  return nf0.format(v);
}
export const km = d => d < 10 ? nf1.format(d) + ' km' : nf0.format(d < 1000 ? Math.round(d) : Math.round(d / 10) * 10) + ' km';
export function coord(lat, lon) {
  const f = (v, p, n) => nf1.format(Math.abs(v)) + '° ' + (v >= 0 ? p : n);
  return f(lat, 'N', 'S') + ', ' + f(lon, 'E', 'O');
}
export const espera = ms => new Promise(r => setTimeout(r, ms));
