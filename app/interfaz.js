// Piezas de interfaz: hoja inferior, avisos y pequeños ayudantes.
export const $ = s => document.querySelector(s);
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const ico = n => `<svg aria-hidden="true"><use href="#i-${n}"/></svg>`;
export const nodo = html => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
export const ancha = () => innerWidth >= 760;

export class Hoja {
  constructor(camara) {
    this.c = camara; this.el = $('#hoja'); this.cont = $('#hojaC'); this.abierta = null; const tira = $('#tira'); let y0 = 0, d = 0, t0 = 0;
    $('#hojaX').onclick = () => this.cerrar();
    tira.addEventListener('pointerdown', e => { y0 = e.clientY; d = 0; t0 = performance.now(); tira.setPointerCapture(e.pointerId); this.el.classList.add('mano'); });
    tira.addEventListener('pointermove', e => { if (!y0) return; d = Math.max(0, e.clientY - y0); this.el.style.transform = `translateY(${d}px)`; });
    const fin = () => { if (!y0) return; y0 = 0; this.el.classList.remove('mano'); this.el.style.transform = ''; if (d > 90 || (d > 24 && performance.now() - t0 < 260)) this.cerrar(); };
    tira.addEventListener('pointerup', fin); tira.addEventListener('pointercancel', fin);
    new ResizeObserver(() => this.encuadrar()).observe(this.el);
    document.addEventListener('transitionend', e => { if (e.target.id && ['barra', 'lado', 'dock', 'datos', 'hoja', 'modo'].includes(e.target.id)) { clearTimeout(this.tz); this.tz = setTimeout(() => this.zonas(), 60); } });
  }
  abrir(contenido, { clave = '', alCerrar = null, titulo = '' } = {}) { callar();
    if (this.abierta && this.alCerrar) { const f = this.alCerrar; this.alCerrar = null; f(clave); }
    const B = document.body.classList, venia = B.contains('buscando'); B.toggle('buscando', clave === 'buscar'); B.remove('tecla');
    this.cont.replaceChildren(contenido); this.cont.scrollTop = 0; const h = this.cont.querySelector('h2'); if (h) h.id = 'hojaT'; this.alCerrar = alCerrar; const nueva = !this.abierta || venia !== (clave === 'buscar'); this.abierta = clave || 'x';
    this.el.hidden = false; if (nueva) { this.el.classList.add('mano', 'abajo'); this.el.getBoundingClientRect(); this.el.classList.remove('mano'); } this.el.classList.remove('abajo'); document.body.classList.add('conHoja');
    document.querySelectorAll('#dock [data-hoja]').forEach(b => b.setAttribute('aria-expanded', b.dataset.hoja === clave)); clearTimeout(this.t); this.encuadrar(); if (nueva && clave !== 'buscar') this.el.focus({ preventScroll: true }); if (titulo) this.el.setAttribute('aria-label', titulo);
  }
  cerrar() {
    if (!this.abierta) return; this.abierta = null; this.el.classList.add('abajo'); document.body.classList.remove('conHoja'); document.querySelectorAll('#dock [data-hoja]').forEach(b => b.setAttribute('aria-expanded', 'false'));
    this.t = setTimeout(() => { if (!this.abierta) { this.el.hidden = true; this.cont.replaceChildren(); document.body.classList.remove('buscando', 'tecla'); } }, 430); this.encuadrar(); const f = this.alCerrar; this.alCerrar = null; f && f(null);
  }
  encuadrar() {                                            // corre el globo para que quede centrado en el espacio libre
    const m = document.body.classList.contains('conModo') ? $('#modo') : null, c = this.c;
    if (m && innerHeight <= 560 && innerWidth >= 640) { c.desvO = 0; c.desvXO = -(m.offsetWidth + 12) / 2; } // teléfono acostado: el panel va al costado
    else if (ancha()) { c.desvO = m ? m.offsetHeight * .28 : 0; c.desvXO = this.abierta ? -200 : 0; }
    else { c.desvXO = 0; const h = this.abierta === 'buscar' ? 0 : this.abierta ? this.el.offsetHeight : m ? m.offsetHeight : 0; c.desvO = Math.min(h, innerHeight * .62) / 2 - (h ? 14 : 0); }
    if (m) document.body.style.setProperty('--hm', m.offsetHeight + 'px');
    clearTimeout(this.tz); this.tz = setTimeout(() => this.zonas(), 480);
  }
  zonas() {                                               // rincones ocupados por botones: ahí no se escriben nombres
    const z = []; for (const s of ['#barra', '#lado', '#dock', '#datos', '#modo', '#hoja']) { const e = $(s); if (e.hidden || getComputedStyle(e).opacity < .2) continue; const r = e.getBoundingClientRect(); if (r.width && r.top < innerHeight && r.left < innerWidth && r.right > 0) z.push([r.left - 4, r.top - 4, r.right + 4, r.bottom + 4]); }
    this.alZonas && this.alZonas(z);
  }
}

let tA = 0;
export function aviso(txt, ms = 3400, boton = null) {     // boton: { t: texto, f: función }
  const a = $('#aviso'), fuera = () => { a.classList.remove('si', 'conB'); }; a.textContent = txt; a.classList.toggle('conB', !!boton);
  if (boton) { const b = document.createElement('button'); b.textContent = boton.t; b.onclick = () => { fuera(); boton.f(); }; a.append(b); }
  a.classList.add('si'); clearTimeout(tA); tA = setTimeout(fuera, ms);
}
export const callar = () => { clearTimeout(tA); $('#aviso').classList.remove('si', 'conB'); };
export const guarda = (k, v) => { try { localStorage.setItem('atlas.' + k, JSON.stringify(v)); } catch {} };
export const lee = (k, d) => { try { const v = localStorage.getItem('atlas.' + k); return v === null ? d : JSON.parse(v); } catch { return d; } };
