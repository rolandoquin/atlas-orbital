// Un tsunami de verdad: resuelve las ecuaciones de aguas poco profundas sobre el fondo real del mar, en segundo plano.
// La malla sigue la proyección Mercator entre 66,5° N y 66,5° S, así las celdas son cuadradas en todas partes.
const G = 9.81, L0 = 2 * Math.PI * 6371000, RAD = Math.PI / 180, merc = la => .5 - Math.log(Math.tan(Math.PI / 4 + la * RAD / 2)) / (2 * Math.PI), latDe = y => Math.atan(Math.sinh(Math.PI * (1 - 2 * y))) / RAD;
export class Mar {
  constructor(W, alturas) {                                // alturas: 1024 x 1024 valores del relieve, en Mercator
    const H = this.H = W / 2, n = W * H, dX = L0 / W; this.W = W; this.dt = 40 * 1024 / W; this.h = new Float32Array(n); this.e = new Float32Array(n); this.u = new Float32Array(n); this.v = new Float32Array(n); this.max = new Float32Array(n); this.k = new Float32Array(H); this.g = G * this.dt / dX; this.t = 0;
    for (let j = 0; j < H; j++) { const la = latDe(.25 + (j + .5) / W) * RAD, m = 1 / Math.cos(la); this.k[j] = m * m * this.dt / dX; }
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const x = (i + .5) / W * 1024 - .5, y = (.25 + (j + .5) / W) * 1024 - .5, a = Math.floor(x), b = Math.floor(y), fx = x - a, fy = y - b, q = (p, r) => { const v = alturas[Math.min(1023, r) * 1024 + (p + 1024) % 1024]; return v >= 128 ? 0 : ((128 - v) / 128) ** 2 * 11000; }, d = (q(a, b) * (1 - fx) + q(a + 1, b) * fx) * (1 - fy) + (q(a, b + 1) * (1 - fx) + q(a + 1, b + 1) * fx) * fy; this.h[j * W + i] = d > 12 ? Math.max(d, 25) : 0; }
    this.hu = new Float32Array(n); this.hv = new Float32Array(n); this.ro = new Float32Array(n); // profundidad en las caras de cada celda y roce cerca de la costa
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const c = j * W + i, d = j * W + (i + 1) % W, a = this.h[c], b = this.h[d], s = j + 1 < H ? this.h[c + W] : 0; this.hu[c] = a && b ? (a + b) / 2 : 0; this.hv[c] = a && s ? (a + s) / 2 : 0; const hm = a || 1; this.ro[c] = 1 - Math.min(.05, this.dt * .012 / hm * 10) - (j < 6 || j > H - 8 ? .06 : 0); }
    this.y0 = H; this.y1 = 0;
  }
  // fallas: [{ lat, lon, rumbo, largo, ancho, sube, baja }] en km y metros; el lado que sube queda a la izquierda del rumbo si lado = -1
  sacude(fallas) {
    const { W, H, e, h } = this; for (const f of fallas) { const cl = Math.cos(f.lat * RAD), s = Math.sin(f.rumbo * RAD), c = Math.cos(f.rumbo * RAD), la = f.lado || 1; for (let j = 0; j < H; j++) { const lat = latDe(.25 + (j + .5) / W), dy = (lat - f.lat) * 111.2; if (Math.abs(dy) > f.largo + 700) continue; for (let i = 0; i < W; i++) { let dl = (i + .5) / W * 360 - 180 - f.lon; if (dl > 180) dl -= 360; if (dl < -180) dl += 360; const dx = dl * 111.2 * cl; if (Math.abs(dx) > f.largo + 700) continue; const a = dx * s + dy * c, p = (dx * c - dy * s) * la, q = Math.max(0, Math.abs(a) - f.largo / 2), K = Math.exp(-q * q / 9000); if (K < .001) continue; const z = (f.sube * Math.exp(-(((p - f.ancho * .28) / (f.ancho * .30)) ** 2)) - (f.baja || 0) * Math.exp(-(((p + f.ancho * .42) / (f.ancho * .30)) ** 2))) * K, o = j * W + i; if (h[o]) { e[o] += z; if (Math.abs(z) > .002) { this.y0 = Math.min(this.y0, j); this.y1 = Math.max(this.y1, j); } } } } } this.cota();
  }
  bulto(lat, lon, km, alto) { const { W, H, e, h } = this, cl = Math.cos(lat * RAD); for (let j = 0; j < H; j++) { const dy = (latDe(.25 + (j + .5) / W) - lat) * 111.2; if (Math.abs(dy) > km * 3) continue; for (let i = 0; i < W; i++) { let dl = (i + .5) / W * 360 - 180 - lon; if (dl > 180) dl -= 360; if (dl < -180) dl += 360; const r2 = ((dl * 111.2 * cl) ** 2 + dy * dy) / (km * km); if (r2 > 9) continue; const o = j * W + i; if (h[o]) { e[o] += alto * Math.exp(-r2 * 2) * (1 - r2 * .35); this.y0 = Math.min(this.y0, j); this.y1 = Math.max(this.y1, j); } } } this.cota(); }
  cota() { this.y0 = Math.max(0, this.y0 - 2); this.y1 = Math.min(this.H - 2, this.y1 + 2); }
  paso(n) {
    const { W, H, e, u, v, hu, hv, k, g, ro, max } = this;
    for (let s = 0; s < n; s++) {
      const a = this.y0 = Math.max(1, this.y0 - 1), b = this.y1 = Math.min(H - 2, this.y1 + 1);
      for (let j = a; j <= b; j++) { let o = j * W; const f = o + W - 1; for (; o < f; o++) { if (hu[o]) u[o] = (u[o] - g * (e[o + 1] - e[o])) * ro[o]; if (hv[o]) v[o] = (v[o] - g * (e[o + W] - e[o])) * ro[o]; } if (hu[f]) u[f] = (u[f] - g * (e[f - W + 1] - e[f])) * ro[f]; if (hv[f]) v[f] = (v[f] - g * (e[f + W] - e[f])) * ro[f]; }
      for (let j = a; j <= b; j++) { let o = j * W; const f = o + W, q = k[j]; { const w = f - 1; e[o] -= q * (hu[o] * u[o] - hu[w] * u[w] + hv[o] * v[o] - hv[o - W] * v[o - W]); o++; } for (; o < f; o++) { e[o] -= q * (hu[o] * u[o] - hu[o - 1] * u[o - 1] + hv[o] * v[o] - hv[o - W] * v[o - W]); } }
      this.t += this.dt;
    }
    for (let o = a_(this) * W, f = (this.y1 + 1) * W; o < f; o++) { const x = e[o] < 0 ? -e[o] : e[o]; if (x > max[o]) max[o] = x; }
  }
  cuadro(ref) {                                            // altura con signo y máxima, en dos bytes por celda; escala de raíz para no perder lo chico
    const { e, max, h } = this, n = e.length, o = new Uint8Array(n * 2), R = 1 / ref, S = Math.sqrt; for (let i = 0; i < n; i++) { const x = e[i] * R; o[i * 2] = h[i] ? 128 + (x < 0 ? -127 * S(Math.min(1, -x)) : 127 * S(Math.min(1, x))) + .5 : 128; o[i * 2 + 1] = h[i] ? 255 * S(Math.min(1, max[i] * R)) : 0; } return o;
  }
  celda(lat, lon) { const { W, H, h } = this, x = Math.floor((lon + 180) / 360 * W), y = Math.floor((merc(lat) - .25) * W); let m = -1, d = 1e9; const R = Math.ceil(5 * W / 1024); for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) { const Y = y + j, o = Y * W + (x + i + W) % W; if (Y < 0 || Y >= H || h[o] < 25) continue; const q = i * i + j * j; if (q < d) { d = q; m = o; } } return m; }
}
const a_ = m => m.y0;
if (typeof document === 'undefined' && typeof self !== 'undefined') {
  let m, ref = 1, P = [], um = .02;
  self.onmessage = ({ data: d }) => {
    if (d.ini) { m = new Mar(d.W, d.alturas); ref = d.ref; um = d.umbral; if (d.fallas) m.sacude(d.fallas); if (d.bulto) m.bulto(...d.bulto); P = d.puertos.map(p => ({ c: m.celda(p.lat, p.lon), t: null })); const c = m.cuadro(ref); self.postMessage({ t: 0, c, ll: [] }, [c.buffer]); return; }
    const hasta = d.t, ll = []; while (m.t < hasta) { m.paso(2); P.forEach((p, i) => { if (p.t === null && p.c >= 0 && Math.abs(m.e[p.c]) > um) { p.t = m.t; ll.push([i, m.t]); } }); } const c = m.cuadro(ref); self.postMessage({ t: m.t, c, ll }, [c.buffer]);
  };
}
