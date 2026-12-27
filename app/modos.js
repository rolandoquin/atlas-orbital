// Administrador de modos: entra, sale, funde el aspecto del planeta y restaura todo al terminar.
import { $, aviso, ico, nodo, callar } from './interfaz.js';
import { cerrarPintor } from './pintor.js';
import { viento, vuelos, sismos } from './modo_datos.js';
import { oceano, interior, tunel, estaciones, orbita } from './modo_tierra.js';
import { comparar, medir } from './modo_medir.js';
import { viaje } from './viajes.js';
import { juego } from './juego.js';
import { conectar } from './juego_ruta.js';
import { datos } from './modo_mundo.js';
import { historia } from './modo_historia.js';
import { pangea, asteroide } from './modo_paleo.js';
import { tsunami } from './modo_tsunami.js';
import { hielo } from './modo_hielo.js';
import { travesia, krakatoa } from './modo_travesia.js';
import { famosos } from './modo_famosos.js';
import { inventos } from './modo_inventos.js';
import { empresas } from './modo_empresas.js';
import { vivo } from './modo_vivo.js';
import { volar } from './modo_volar.js';
import { prueba } from './modo_prueba.js';

const HACER = { viento, vuelos, sismos, oceano, interior, tunel, estaciones, orbita, comparar, medir, viaje, juego, conectar, datos, historia, pangea, asteroide, tsunami, hielo, travesia, krakatoa, famosos, inventos, empresas, vivo, volar, prueba };
export const CERCANOS = new Set(['viaje', 'medir', 'famosos', 'inventos', 'empresas', 'vivo', 'volar', 'prueba']); // modos en los que se puede bajar hasta las fotos de cerca
const NORMAL = { uGris: 0, uBrillo: 1, uSeco: 0, uMar: 0, uEst: 0, uAmb: 0 };

export class Modos {
  constructor(app) { this.a = app; this.activo = null; this.obj = { ...NORMAL }; this.el = $('#modo'); app.motor.capas.push((dt, t) => this.#paso(dt, t));
    for (const n of ['click', 'input']) this.el.addEventListener(n, e => { if (!this.activo) e.stopPropagation(); }, true); // mientras el panel se va, sus botones ya no hacen nada
  }
  estilo(o) { Object.assign(this.obj, o); }
  #paso(dt, t) {
    const u = this.a.planeta.u; let m = false;
    for (const k in this.obj) { const d = this.obj[k] - u[k].value; if (!d) continue; if (Math.abs(d) < (k === 'uMar' ? .5 : .002)) u[k].value = this.obj[k]; else u[k].value += d * (1 - Math.exp(-dt * (this.rapidez || 3.4))); m = true; }
    if (m) this.a.motor.mover = 1; if (this.activo?.paso) this.activo.paso(dt, t);
  }
  hud(html) {                                              // panel inferior del modo
    this.puesto = true; const e = this.el; e.innerHTML = `<button class="cerrar" aria-label="Salir">${ico('x')}</button>` + html; e.querySelector('.cerrar').onclick = () => this.salir(); const nueva = e.hidden; e.hidden = false;
    if (nueva) { e.classList.add('abajo'); e.getBoundingClientRect(); } e.classList.remove('abajo'); clearTimeout(this.t); this.a.hoja.encuadrar(); return e;
  }
  async entrar(id, op = {}) {
    if (this.activo) this.salir(true); clearTimeout(this.tp); const A = this.a; A.hoja.cerrar(); callar(); if (id !== 'comparar') A.pieza.bajar(); A.marcar(null);
    const M = HACER[id](A, this), pase = this.pase = {}; this.activo = M; M.id = id; document.body.classList.add('conModo'); document.body.classList.toggle('sinLado', !!M.sinLado); A.motor.animado = M.animado !== false; A.camara.orbita = 0; A.camara.tocado = performance.now(); this.rapidez = 3.4; A.cercania();
    this.hud(`<h2>${M.titulo || ''}</h2><p>Cargando…</p>`); this.puesto = false; // los toques en el globo cuentan desde que el modo pone su propio panel
    if (A.camara.ran < .3 && !CERCANOS.has(id)) A.camara.volar({ lat: A.camara.lat, lon: A.camara.lon, ran: 1.1, dur: 1.6 }); // desde muy cerca, los demás modos no se entienden: primero se aleja
    try { await M.entrar(op); if (this.pase !== pase) return; } catch (e) { console.error(e); if (this.pase !== pase) return; aviso('No pude abrir este modo. Revisá tu conexión y probá otra vez.'); this.salir(); }
  }
  salir(cambia) {
    const M = this.activo; if (!M) return; this.activo = null; this.pase = null; const A = this.a;
    try { M.salir && M.salir(); } catch (e) { console.error(e); }
    this.obj = { ...NORMAL }; this.rapidez = 3.4; A.motor.animado = false; A.motor.forzarDia = null; A.motor.aire = 1; A.motor.forzarNoche = false; A.sinNombres = A.sinNubes = A.sinFronteras = A.sinProvincias = A.sinLuces = false; A.alfaFr = 1; A.rot.filtro = null; A.rot.valor = null; A.rot.propias = null; A.rot.fijas = []; A.rot.encima = null; A.camara.manda = null; A.camara.arrastre = null; A.camara.activo = true; A.aplicar(); A.cercania(); A.motor.mover = 1; A.camara.orbita = 0;
    if (cambia) return; clearTimeout(this.tp); this.tp = setTimeout(cerrarPintor, 20000); document.body.classList.remove('conModo', 'sinLado'); this.el.classList.add('abajo'); this.t = setTimeout(() => { this.el.hidden = true; this.el.innerHTML = ''; }, 430); A.hoja.encuadrar(); A.camara.tocado = performance.now();
    if (A.camara.ran > A.camara.maxR * .9) A.camara.ranO = A.camara.entero;
  }
}
