// Vigila cada cuánto sale un cuadro y decide con cuánta nitidez dibujar para que el movimiento sea parejo.
const N = 48, IDEAL = 16.7;

export class Calidad {
  constructor() { this.H = new Float32Array(N); this.o = new Float32Array(N); }
  // px: puntos por píxel; medido: lo que se aprendió en la visita anterior
  empezar({ px, min, max, ahorro = 0, medido = null }) {
    Object.assign(this, { min, max, techo: max, px, ahorro, limite: 0, mitad: false, sondeo: null, subio: -1e9, antes: 0, paz: 0, pronto: false, n: -40, i: 0 });
    if (medido) { this.px = Math.min(max, Math.max(min * .79, medido.px || px)); this.ahorro = medido.ahorro || ahorro; this.limite = medido.limite || 0; this.mitad = !!medido.mitad; }
  }
  get aprendido() { return { px: +this.px.toFixed(3), ahorro: this.ahorro, limite: +this.limite.toFixed(1), mitad: this.mitad }; }
  // real: milisegundos desde el cuadro anterior. Devuelve true cuando hay que aplicar un cambio
  mide(real, ahora, { quieto = false, cargando = false } = {}) {
    if (this.cargaba && !cargando) { this.sondeo = null; this.n = -6; } this.cargaba = cargando; // lo medido durante la carga no cuenta
    this.H[this.i = (this.i + 1) % N] = real; if (++this.n < N || this.n % 12) return false;
    const o = this.o; o.set(this.H); o.sort(); const med = o[N >> 1], rapido = o[5], pasan = t => { let c = 0; for (const v of o) if (v > t) c++; return c / N; };
    if (!this.mitad && rapido < 9.8) { const s = pasan(12.5); if (s > .15 && s < .85) { this.mitad = true; this.n = -12; return true; } } // pantallas de 120 Hz: 60 parejos se ven mejor que 120 a los saltos
    if (this.limite && rapido < this.limite * .8) this.limite = 0;
    const T = Math.max(IDEAL, this.limite), tarde = pasan(T * 1.45), grave = med > T * 1.32;
    if (this.antes && ahora - this.subio < 9000 && (grave || tarde > .08)) { this.techo = this.px = this.antes; this.antes = 0; this.n = -20; return true; } // la última subida no se pudo sostener
    if (grave || (tarde > .16 && ahora > this.paz)) {
      if (cargando && !grave) { this.n = 24; return false; }
      const s = this.sondeo ||= { px: this.px, ahorro: this.ahorro, med, tarde, pasos: 0 };
      if (!grave && s.pasos++ > 1 && tarde > s.tarde * .7) { this.px = s.px; this.ahorro = s.ahorro; this.sondeo = null; this.paz = ahora + 6e4; this.n = -20; return true; } // bajar la nitidez no ayudó: los cuadros tarde vienen de otro lado
      const piso = cargando ? Math.max(this.min, Math.min(1, this.max)) : this.min;
      if (this.px > piso * 1.01) { const k = grave ? Math.min(.86, Math.max(.6, Math.sqrt(T * 1.1 / med))) : .88; this.px = Math.max(piso, this.px * k); if (cargando) this.pronto = true; }
      else if (cargando) { this.n = 0; return false; }
      else if (!this.ahorro) this.ahorro = 1;
      else if (med > 30 && this.px > this.min * .8) this.px = this.min * .79;                                         // equipo muy justo: un último escalón
      else if (grave && med > s.med * .9) { this.limite = med; this.px = s.px; this.ahorro = s.ahorro; this.sondeo = null; } // al mínimo tampoco mejoró: el tope es de la pantalla (ahorro de batería) y no del dibujo
      else { this.n = 0; return false; }
      this.n = -20; return true;
    }
    this.sondeo = null; if (this.px >= this.techo * .98) this.pronto = false;
    if (!this.limite && quieto && tarde < .04 && this.px < this.techo * .98 && this.n > (this.pronto ? 110 : 420)) { this.antes = this.px; this.px = Math.min(this.techo, this.px * 1.15); this.subio = ahora; this.n = -20; return true; }
    return false;
  }
}
