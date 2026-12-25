// Juegos de geografía: ubicar lugares en el globo y encontrar países.
import { esc, ico, lee, guarda } from './interfaz.js';
import { marca } from './ficha.js';
import { Trazos } from './lineas.js';
import { distKm, enArco, km, num, lim, angulo, RAD } from './geo.js';

const FACIL = ['Asunción', 'Buenos Aires', 'Río de Janeiro', 'Nueva York', 'París', 'Londres', 'Roma', 'Madrid', 'El Cairo', 'Tokio', 'Sídney', 'Ciudad de México', 'Moscú', 'Los Ángeles', 'Lima', 'Miami', 'Santiago de Chile', 'Pekín', 'Ciudad del Cabo', 'La Habana'];
const MEDIO = ['Machu Picchu', 'Torre Eiffel', 'Pirámides de Guiza', 'Taj Mahal', 'Gran Cañón', 'Salar de Uyuni', 'Estambul', 'Nairobi', 'Bangkok', 'Bogotá', 'Berlín', 'Atenas', 'Lisboa', 'Toronto', 'Dubái', 'Singapur', 'Monte Fuji', 'Cataratas del Iguazú', 'Canal de Panamá', 'Islas Galápagos', 'Seúl', 'Bombay', 'Lagos', 'Yakarta', 'Oslo', 'Reikiavik', 'Montevideo', 'La Paz', 'Quito', 'Marrakech', 'Canal de Suez', 'Honolulu'];
const DIFICIL = ['Ulán Bator', 'Uluru', 'Petra', 'Angkor Wat', 'Isla de Pascua', 'Vladivostok', 'Anchorage', 'Antananarivo', 'Katmandú', 'Tiflis', 'Dakar', 'Perth', 'Wellington', 'Taskent', 'Adís Abeba', 'Windhoek', 'Paramaribo', 'Ushuaia', 'Chernóbil', 'Estructura de Richat', 'Teherán', 'Helsinki', 'Manila', 'Colombo', 'Luanda', 'Ereván', 'Punta Arenas', 'Zanzíbar', 'Tombuctú', 'Samarcanda'];
const saca = (l, n) => [...l].map(x => [Math.random(), x]).sort((a, b) => a[0] - b[0]).slice(0, n).map(x => x[1]);

export function juego(A, G) {
  const { motor, planeta: P, camara: C, mundo: M } = A; let e, tipo, lista = [], i = 0, puntos = 0, linea, el = null, fase = '', intentos = 0, pr = 0, buenas = 0;
  const limpiar = () => { A.rot.fijas = []; A.rot.t = 0; A.marcar(null); if (linea) linea.malla.visible = false; A.pieza.bajar(); };
  const cabeza = (t, x) => { e.querySelector('h2').innerHTML = t; e.querySelector('.txt').innerHTML = x; A.hoja.encuadrar(); }, botones = l => { const c = e.querySelector('.chips'); c.hidden = !l.length; c.innerHTML = ''; for (const [t, f, si] of l) { const b = document.createElement('button'); b.textContent = t; if (si) b.className = 'si'; b.onclick = f; c.append(b); } A.hoja.encuadrar(); };
  const J = {
    titulo: 'Jugar', async entrar({ tipo: t }) {
      tipo = t; if (tipo === 'lugar' && !M.completo) { G.hud('<h2>Preparando el juego…</h2><p>Falta terminar de cargar las ciudades.</p>'); for (let k = 0; k < 80 && !M.completo; k++) { await new Promise(r => setTimeout(r, 250)); if (G.activo !== J) return; } if (!M.completo) throw new Error('sin ciudades'); }
      A.sinNombres = true; A.sinFronteras = false; A.aplicar(); motor.forzarDia = 1; linea = new Trazos(P, { color: [1, .42, .24, 1], ancho: 3, orden: 12 }); linea.u.uSube.value = .001; A.escena.add(linea.malla); this.nuevo();
    },
    nuevo() {
      i = 0; puntos = 0; buenas = 0; limpiar(); if (tipo === 'lugar') { const b = n => M.indice.find(o => o.es !== 'pais' && o.n === n), T = (l, n) => saca(l, l.length).map(b).filter(Boolean).slice(0, n); lista = [...T(FACIL, 2), ...T(MEDIO, 2), ...T(DIFICIL, 1)]; }
      else { const g = M.paises.filter(p => p.c && p.a > 60000 && p.p > 1e6 && p.i !== 'ATA'); const gr = g.filter(p => p.p > 3e7 || p.a > 9e5), ch = g.filter(p => !gr.includes(p)); lista = [...saca(gr, 6), ...saca(ch, 4)]; }
      e = G.hud('<h2></h2><p class="txt"></p><div class="chips" hidden></div>'); this.ronda(true);
    },
    ronda(ini) {
      limpiar(); el = null; fase = 'busca'; intentos = 0; const o = lista[i]; if (!o) return this.fin();
      if (tipo === 'lugar') { cabeza(esc(o.n), `Lugar ${i + 1} de ${lista.length}. Girá el globo y tocá donde creas que queda.`); botones([]); } else { cabeza(`<span style="display:flex;gap:12px;align-items:center">${marca(o.c)}${esc(o.n)}</span>`, `País ${i + 1} de ${lista.length}. ¿Dónde está? Tocalo en el globo.`); botones([['No sé', () => this.revelar(false)]]); }
      if (ini || C.ran < 1.6) C.volar({ lat: ini ? 5 : C.lat * .5, lon: C.lon, ran: C.entero });
    },
    tap(l) {
      if (!l || (fase !== 'busca' && fase !== 'confirma')) return;
      if (tipo === 'lugar') { el = l; fase = 'confirma'; A.marcar(l); botones([['Confirmar', () => this.revelar(), true]]); return; }
      const c = M.paisEn(l.lat, l.lon, Math.min(1.5, C.ran * .5)), o = lista[i]; if (!c) return; if (c.p === o) { this.revelar(true); return; } intentos++; A.pieza.levantar(c.p, c.q); setTimeout(() => { if (fase === 'busca' && A.pieza.pais === c.p) A.pieza.bajar(); }, 900); if (intentos >= 3) this.revelar(false); else cabeza(e.querySelector('h2').innerHTML, `Ese es ${esc(c.p.n)}. ${intentos === 1 ? 'Te quedan 2 intentos.' : 'Te queda 1 intento. Pista: está en ' + esc(o.t) + '.'}`);
    },
    revelar(bien) {
      const o = lista[i]; fase = 'muestra'; const ult = i === lista.length - 1, sig = [ult ? 'Ver resultado' : 'Siguiente', () => { i++; this.ronda(); }, true];
      if (tipo === 'lugar') {
        const d = distKm(el.lat, el.lon, o.lat, o.lon), pt = Math.round(1000 * Math.exp(-Math.max(0, d - 60) / 1900)); puntos += pt; const n = Math.max(20, Math.ceil(d / 90)), a = new Float32Array((n + 1) * 2); for (let k = 0; k <= n; k++) { const q = enArco(el.lat, el.lon, o.lat, o.lon, k / n); a[k * 2] = q.lon; a[k * 2 + 1] = q.lat; } linea.poner([a], { normal: true }); pr = 0;
        A.rot.fijas = [{ id: 'jj', n: o.n, lat: o.lat, lon: o.lon, est: 'sitio' }]; A.rot.t = 0; const m = enArco(el.lat, el.lon, o.lat, o.lon, .5), v = Math.tan(C.cam.fov * RAD / 2) * Math.min(1, C.cam.aspect); C.volar({ lat: m.lat, lon: m.lon, ran: lim(Math.sin(Math.min(1.4, d / 6371 / 2)) * 1.6 / v, .35, C.entero) });
        cabeza(d < 100 ? '¡En el blanco!' : d < 500 ? '¡Muy cerca!' : `A ${km(d)}`, `${esc(o.n)}: ${d < 500 ? 'le erraste por ' + km(d) + '. ' : ''}<b style="color:var(--acento)">+${pt} puntos</b>. Llevás ${num(puntos)}.`); botones([sig]);
      } else {
        const pt = bien ? [100, 60, 30][intentos] ?? 30 : 0; puntos += pt; if (bien) buenas++; A.pieza.levantar(o); const R = A.pieza.radio, v = Math.tan(C.cam.fov * RAD / 2) * Math.min(1, C.cam.aspect); C.volar({ lat: A.pieza.c0.lat, lon: A.pieza.c0.lon, ran: lim(R * 2 / v, .4, C.entero) }); cabeza(`<span style="display:flex;gap:12px;align-items:center">${marca(o.c)}${bien ? '¡Bien!' : esc(o.n)}</span>`, bien ? `${esc(o.n)}, ${esc(o.t)}. <b style="color:var(--acento)">+${pt} puntos</b>.` : `Está acá, en ${esc(o.t)}. ${o.k ? 'Su capital es ' + esc(o.k) + '.' : ''}`); botones([sig]);
      }
    },
    fin() {
      fase = 'fin'; const max = tipo === 'lugar' ? lista.length * 1000 : lista.length * 100, k = 'mejor.' + tipo, ant = lee(k, 0), rec = puntos > ant; if (rec) guarda(k, puntos); const f = puntos / max; limpiar();
      cabeza(`<span class="grande">${num(puntos)}</span> de ${num(max)} puntos`, `${tipo === 'pais' ? `Encontraste ${buenas} de ${lista.length} países. ` : ''}${f > .85 ? 'Sos un atlas con patas.' : f > .6 ? 'Muy buena puntería.' : f > .35 ? 'Bien. Con otra vuelta lo mejorás.' : 'El mundo es grande. ¿Revancha?'} ${rec ? (ant ? 'Es tu nuevo récord.' : '') : 'Tu récord es ' + num(ant) + '.'}`); botones([['Jugar otra vez', () => this.nuevo(), true], ['Salir', () => G.salir()]]); C.volar({ lat: 0, lon: C.lon, ran: C.entero });
    },
    paso(dt, t) { if (!linea) return; pr = Math.min(1.02, pr + dt / .9); linea.u.uProg.value = pr >= 1 ? 2 : pr; linea.alDia(motor.w, motor.h, motor.pxAct, t); linea.u.uAncho.value = 3 * motor.pxAct; },
    salir() { limpiar(); if (linea) { A.escena.remove(linea.malla); linea.geo.dispose(); linea.malla.material.dispose(); } }
  };
  return J;
}
