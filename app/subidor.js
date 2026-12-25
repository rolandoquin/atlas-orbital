// Copia imágenes a la tarjeta gráfica de a franjas, para no cortar la animación, y reutiliza la memoria de las que ya no se ven.
import * as THREE from '../lib/three.module.min.js';

export class Subidor {
  constructor(r, aniso) { this.r = r; this.gl = r.getContext(); this.ext = this.gl.getExtension('EXT_texture_filter_anisotropic'); this.aniso = aniso; this.libres = new Map(); }
  #atar(t) { const g = this.gl, s = this.r.state; s.bindTexture(g.TEXTURE_2D, t.propia.g, g.TEXTURE0); s.activeTexture(g.TEXTURE0); }
  crear(w, h, ch, { mip = true, repite = false } = {}) {
    const g = this.gl, k = [w, h, ch, +mip, +repite].join('x'), l = this.libres.get(k); if (l?.length) return l.pop();
    const t = new THREE.Texture(), p = this.r.properties.get(t); t.propia = { k, g: g.createTexture(), w, h, ch, mip }; t.image = { width: w, height: h };
    p.__webglTexture = t.propia.g; p.__webglInit = true; p.__version = t.version; t.dispose = () => this.soltar(t); this.#atar(t);
    g.texStorage2D(g.TEXTURE_2D, mip ? Math.floor(Math.log2(Math.max(w, h))) + 1 : 1, ch === 1 ? g.R8 : g.RGBA8, w, h);
    const P = (a, b) => g.texParameteri(g.TEXTURE_2D, a, b); P(g.TEXTURE_MIN_FILTER, mip ? g.LINEAR_MIPMAP_LINEAR : g.LINEAR); P(g.TEXTURE_MAG_FILTER, g.LINEAR); P(g.TEXTURE_WRAP_S, repite ? g.REPEAT : g.CLAMP_TO_EDGE); P(g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE);
    if (this.ext && ch === 4 && mip && this.aniso > 1) g.texParameterf(g.TEXTURE_2D, this.ext.TEXTURE_MAX_ANISOTROPY_EXT, this.aniso);
    return t;
  }
  franja(t, y, datos) {
    const g = this.gl, { w, ch } = t.propia; this.#atar(t); g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL, false); g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); g.pixelStorei(g.UNPACK_COLORSPACE_CONVERSION_WEBGL, g.NONE); g.pixelStorei(g.UNPACK_ALIGNMENT, 1);
    g.texSubImage2D(g.TEXTURE_2D, 0, 0, y, w, datos.length / w / ch, ch === 1 ? g.RED : g.RGBA, g.UNSIGNED_BYTE, datos);
  }
  cerrar(t) { if (t.propia.mip) { this.#atar(t); this.gl.generateMipmap(this.gl.TEXTURE_2D); } return t; }
  entera(p, op) { const t = this.crear(p.w, p.h, p.ch, op); p.filas.forEach((f, i) => this.franja(t, i * p.alto, f)); return this.cerrar(t); }
  soltar(t) {
    const p = t.propia; let l = this.libres.get(p.k); if (!l) this.libres.set(p.k, l = []); if (l.includes(t)) return;
    if (l.length < 6 && p.w <= 1024) l.push(t); else { this.gl.deleteTexture(p.g); this.r.properties.remove(t); }
  }
}
