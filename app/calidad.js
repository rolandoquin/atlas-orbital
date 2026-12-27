// Vigila cada cuánto sale un cuadro y decide con cuántos puntos dibujar: px, con la cámara en movimiento; fijo, con la cámara quieta.
const N = 48, IDEAL = 16.7, NF = 14;

export class Calidad {
  constructor() { this.H = new Float32Array(N); this.o = new Float32Array(N); this.F = new Float32Array(NF); this.oF = new Float32Array(NF); }
  // px: puntos por píxel; maxF: tope con la cámara quieta; medido: lo que se aprendió en la visita anterior
  empezar({ px, min, max, maxF = max, ahorro = 0, medido = null }) {
    Object.assign(this, { min, max, maxF, techo: max, px, ahorro, limite: 0, mitad: false, sondeo: null, subio: -1e9, antes: 0, sube: 0, paz: 0, pronto: false, n: -40, i: 0, nF: -6, malos: 0, calma: false, pesado: false, techoF: maxF });
    if (medido) { this.px = Math.min(max, Math.max(min * .79, medido.px || px)); this.ahorro = medido.ahorro && this.px < min * 1.1 ? 1 : ahorro; this.limite = medido.limite || 0; this.mitad = !!medido.mitad; }
    this.fijo = Math.min(maxF, Math.max(this.px, medido?.fijo || this.px * 1.34));
  }
  get aprendido() { return { px: +this.px.toFixed(3), fijo: +this.fijo.toFixed(3), ahorro: this.ahorro, limite: +this.limite.toFixed(1), mitad: this.mitad }; }
  // La cámara empieza a moverse: es el momento de probar con más puntos, porque el cambio no se nota
  arranca(ahora) { if (this.sube) { this.antes = this.px; this.px = this.sube; this.sube = 0; this.subio = ahora; this.n = -10; } this.nF = -4; this.malos = 0; this.calma = false; if (this.fijo < this.px) this.fijo = this.px; }
  // En movimiento. real: milisegundos desde el cuadro anterior. Devuelve true cuando hay que aplicar un cambio
  mide(real, ahora, cargando = false) {
    if (this.cargaba && !cargando) { this.sondeo = null; this.n = -6; } this.cargaba = cargando; // lo medido durante la carga no cuenta
    this.H[this.i = (this.i + 1) % N] = real; if (++this.n < N || this.n % 12) return false;
    const o = this.o; o.set(this.H); o.sort(); const med = o[N >> 1], rapido = o[5], pasan = t => { let c = 0; for (const v of o) if (v > t) c++; return c / N; };
    if (!this.mitad && rapido < 9.8) { const s = pasan(12.5); if (s > .15 && s < .85) { this.mitad = true; this.n = -12; return true; } } // pantallas de 120 Hz: 60 parejos se ven mejor que 120 a los saltos
    if (this.limite && rapido < this.limite * .8) this.limite = 0;
    const T = Math.max(IDEAL, this.limite), tarde = pasan(T * 1.45), grave = med > T * 1.32;
    if (this.antes && ahora - this.subio < 9000 && (grave || tarde > .08)) { this.techo = this.px = this.antes; this.antes = 0; this.n = -20; return true; } // la última subida no se pudo sostener
    if (grave || (tarde > .16 && ahora > this.paz)) {
      this.sube = 0; if (cargando && !grave) { this.n = 24; return false; }
      const s = this.sondeo ||= { px: this.px, ahorro: this.ahorro, med, tarde, pasos: 0 };
      if (!grave && s.pasos++ > 1 && tarde > s.tarde * .7) { this.px = s.px; this.ahorro = s.ahorro; this.sondeo = null; this.paz = ahora + 6e4; this.n = -20; return true; } // bajar la nitidez no ayudó: los cuadros tarde vienen de otro lado
      const piso = cargando ? Math.max(this.min, Math.min(1, this.max)) : this.min;
      if (this.px > piso * 1.01) { const k = grave ? Math.min(.86, Math.max(.6, Math.sqrt(T * 1.1 / med))) : .88; this.px = Math.max(piso, this.px * k); if (cargando) this.pronto = true; }
      else if (cargando) { this.n = 0; return false; }
      else if (!this.ahorro) this.ahorro = 1;
      else if (this.px > this.min * .8) this.px = this.min * .79;                                                     // equipo muy justo: un último escalón; al quedarse quieto se ve nítido igual
      else if (grave && med > s.med * .9) { this.limite = med; this.px = s.px; this.ahorro = s.ahorro; this.sondeo = null; } // al mínimo tampoco mejoró: el tope es de la pantalla (ahorro de batería) y no del dibujo
      else { this.n = 0; return false; }
      this.n = -20; return true;
    }
    this.sondeo = null; if (this.px >= this.techo * .98) this.pronto = false;
    if (!this.limite && tarde < .04 && this.px < this.techo * .98 && this.n > (this.pronto ? 110 : 420)) { this.sube = Math.min(this.techo, this.px * 1.15); this.n = N; } // sobra tiempo: el próximo movimiento prueba con más puntos
    return false;
  }
  // Con la cámara quieta se prefiere la nitidez. Si cada cuadro cuesta mucho, calma avisa que conviene dibujar menos cuadros por segundo: casi nada se mueve
  mideFijo(real) {
    if (++this.nF < 1) return false; const T = Math.max(72, this.limite * 1.4), lento = real > T * 1.25; this.F[this.nF % NF] = real; this.malos = lento ? this.malos + 1 : 0; if (this.malos < 4 && (this.nF < NF || this.nF % 7)) return false;
    const o = this.oF; o.set(this.F); o.sort(); const med = this.malos >= 4 ? real : o[NF >> 1];
    this.calma = this.pesado = med > 40; if (med > T) { this.malos = 0; if (this.fijo <= this.px * 1.01) { this.nF = -60; if (this.px <= this.min) return false; this.px = this.fijo = Math.max(this.min, this.px * .72); return true; } this.techoF = this.fijo * .9; this.fijo = Math.max(this.px, this.fijo * Math.min(.88, Math.max(.6, Math.sqrt(T * .72 / med)))); this.nF = -6; return true; }
    if (med < T * .82 && this.fijo < this.techoF * (this.techoF < this.maxF ? .88 : .98)) { this.fijo = Math.min(this.techoF, this.fijo * 1.2); this.nF = -6; return true; }
    return false;
  }
}
