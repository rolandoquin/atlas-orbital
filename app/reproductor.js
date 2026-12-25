// Panel con línea de tiempo que comparten las simulaciones: reproducir, pausar, mover la barra y cambiar la velocidad.
import { esc, ico } from './interfaz.js';
import { lim } from './geo.js';

export class Reproductor {
  // dur: segundos que dura entera; puntas: textos de los extremos; chips: [{ n, f, si }]; cambia(x): x de 0 a 1
  constructor(A, G, { dur, puntas, chips = [], cambia, anda = true, titulo = '', velocidad = true }) {
    this.A = A; this.dur = dur; this.cambia = cambia; this.x = 0; this.vel = 1; this.anda = anda && !A.motor.quieto; this.chips = chips;
    const e = this.e = G.hud(`<h2 class="grande">${esc(titulo)}</h2><p class="txt"></p><div class="chips mas2" hidden></div><div class="ctl"><button class="pp"></button><div class="barra"><input type="range" min="0" max="1000" step="any" value="0" aria-label="Momento"><div class="esct">${puntas.map(p => `<span>${esc(p)}</span>`).join('')}</div></div>${velocidad ? '<button class="vel" aria-label="Velocidad">1×</button>' : ''}</div>${chips.length ? `<div class="chips caps">${chips.map(c => `<button>${esc(c.n)}</button>`).join('')}</div>` : ''}`);
    this.q = s => e.querySelector(s); this.r = this.q('input'); this.q('.pp').onclick = () => { if (!this.anda && this.x >= .9999) this.ir(0); this.pausa(this.anda); }; if (velocidad) this.q('.vel').onclick = v => { this.vel = this.vel === 1 ? 2 : this.vel === 2 ? .5 : 1; v.target.textContent = (this.vel === .5 ? '½' : this.vel) + '×'; };
    this.r.oninput = () => { this.pausa(true); this.mano = performance.now(); this.ir(this.r.value / 1000, true); this.alMover?.(); }; if (chips.length) this.q('.caps').onclick = v => { const b = v.target.closest('button'); if (b) { const c = chips[[...b.parentElement.children].indexOf(b)]; c.f(c, b); } }; this.pausa(!this.anda); this.ir(0);
  }
  pausa(si) { this.anda = !si; const b = this.q('.pp'); b.innerHTML = ico(si ? 'play' : 'pausa'); b.setAttribute('aria-label', si ? 'Reproducir' : 'Pausar'); }
  ir(x, mano) { this.x = lim(x, 0, 1); if (!mano) this.r.value = this.x * 1000; this.cambia(this.x, this); }
  paso(dt) { if (!this.anda) return; this.ir(this.x + dt / this.dur * this.vel); if (this.x >= 1) { this.pausa(true); this.alFinal?.(); } }
  titulo(t) { if (t !== this.tt) this.q('h2').textContent = this.tt = t; }
  texto(h) { if (h !== this.tx) { this.q('.txt').innerHTML = this.tx = h; this.A.hoja.encuadrar(); } }
  botones(l) { const c = this.q('.mas2'); c.hidden = !l || !l.length; c.replaceChildren(...(l || []).map(([t, f, si]) => { const b = document.createElement('button'); b.textContent = t; if (si) b.className = 'si'; b.onclick = f; return b; })); this.A.hoja.encuadrar(); }
  marca(i) { this.e.querySelectorAll('.caps button').forEach((b, j) => { b.classList.toggle('si', i === j); if (i === j) { const c = b.parentElement; c.scrollLeft = b.offsetLeft - c.offsetLeft - (c.clientWidth - b.offsetWidth) / 2; } }); } // el elegido siempre a la vista
}
