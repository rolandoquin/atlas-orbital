// Viajes guiados y lugares sorpresa. Cada parada: título, texto, punto, distancia, inclinación, rumbo y si es de noche.
import { ico, esc, aviso } from './interfaz.js';
import { lim, suave } from './geo.js';

const p = (t, lat, lon, ran, inc, rum, x, noche = false) => ({ t, lat, lon, ran, inc, rum, x, noche });
const EVEREST = p('Everest, Himalaya', 27.95, 86.92, .105, 66, 352, 'La montaña más alta: 8.849 metros. Sigue creciendo unos milímetros por año porque la India todavía empuja contra Asia.');
const UYUNI = p('Salar de Uyuni, Bolivia', -20.2, -67.55, .085, 34, 20, 'El salar más grande del mundo, con más de 10.000 km² de sal. Es tan plano que los satélites lo usan para calibrar sus altímetros.');
const ANGEL = p('Salto Ángel, Venezuela', 5.97, -62.53, .10, 58, 160, 'El salto de agua más alto del planeta: 979 metros, casi veinte veces las cataratas del Niágara. Cae desde un tepuy, una meseta de roca de más de 1.500 millones de años.');
const AMAZ = p('Desembocadura del Amazonas', -0.5, -50.3, .24, 40, 250, 'Uno de cada cinco litros de agua dulce que los ríos llevan al mar sale por acá. La isla del medio, Marajó, es casi tan grande como Suiza.');
const HIELO = p('Campo de Hielo Patagónico Sur', -49.4, -73.2, .13, 58, 200, 'La mayor masa de hielo del hemisferio sur fuera de la Antártida. De ella bajan decenas de glaciares, entre ellos el Perito Moreno.');
const NEMO = p('Punto Nemo, océano Pacífico', -48.88, -123.39, 1.5, 0, 0, 'El lugar del mar más alejado de la tierra: 2.688 km hasta la isla más cercana. Muchas veces, los humanos más próximos son los astronautas de la Estación Espacial.');

export const VIAJES = {
  rasante: { n: 'Vuelo rasante', d: 'Montañas y ciudades bien de cerca, en 3D. Gasta unos 100 MB de internet', cerca: true, paradas: [
    p('Aconcagua, Argentina', -32.653, -70.011, .0082, 72, 345, 'La montaña más alta fuera de Asia: 6.961 metros. La cara sur, una pared de hielo y roca de casi 3 kilómetros, es una de las escaladas más difíciles del mundo.'),
    p('Asunción, Paraguay', -25.282, -57.635, .0036, 64, 112, 'Fundada en 1537 junto a una bahía del río Paraguay. De este lado del agua empieza el Chaco: el 60 % del país, donde vive menos del 3 % de la gente.'),
    p('Cataratas del Iguazú', -25.691, -54.441, .0020, 58, 135, 'Unos 275 saltos repartidos en casi 3 kilómetros, entre Argentina y Brasil. El más grande, la Garganta del Diablo, cae unos 80 metros.'),
    p('Río de Janeiro, Brasil', -22.957, -43.172, .0048, 68, 305, 'El Cristo Redentor mira la bahía desde el Corcovado, a unos 700 metros. Abajo están Copacabana, Ipanema y el Pan de Azúcar, un bloque de granito de 396 metros.'),
    p('Machu Picchu, Perú', -13.161, -72.545, .0024, 66, 345, 'Los incas la construyeron en el siglo XV sobre una cresta a 2.430 metros. El río Urubamba rodea la montaña casi por completo.'),
    p('Gran Cañón, Estados Unidos', 36.095, -112.100, .0062, 70, 60, 'El río Colorado lo talló durante millones de años. Tiene 446 km de largo y llega a 1.800 metros de profundidad.'),
    p('Monte Santa Helena, Estados Unidos', 46.198, -122.188, .0046, 66, 180, 'El 18 de mayo de 1980 explotó de costado y perdió 400 metros de altura. Por eso le falta la ladera norte y el cráter parece una herradura.'),
    p('Vesubio y Nápoles, Italia', 40.821, 14.420, .0056, 67, 300, 'En el año 79 enterró Pompeya y Herculano. Hoy viven cientos de miles de personas en la zona de mayor riesgo.'),
    p('Cervino, entre Suiza e Italia', 45.976, 7.658, .0050, 72, 218, 'Una pirámide de 4.478 metros. La primera escalada fue en 1865: de los siete que llegaron a la cumbre, cuatro murieron en la bajada.'),
    p('Kilimanjaro, Tanzania', -3.070, 37.355, .0085, 70, 170, 'El techo de África: 5.895 metros. Es un volcán que se levanta solo en medio de la llanura y perdió más del 80 % de su hielo desde 1912.'),
    p('Everest, Himalaya', 27.985, 86.925, .0082, 72, 355, 'La cumbre más alta del mundo, con 8.849 metros. Edmund Hillary y Tenzing Norgay fueron los primeros en llegar y volver, en 1953.'),
    p('Monte Fuji, Japón', 35.361, 138.731, .0072, 70, 200, 'La montaña más alta de Japón, con 3.776 metros. Es un volcán casi perfecto: su última erupción fue en 1707.')] },
  maravillas: { n: 'Maravillas desde el espacio', d: 'Lo más lindo que se ve desde la órbita', paradas: [
    p('Ojo del Sahara, Mauritania', 21.12, -11.4, .05, 24, 0, 'Anillos de roca de unos 40 km de ancho, conocidos como la estructura de Richat. No los hizo un meteorito: es una cúpula que la erosión fue cortando en capas.'),
    p('Bahamas', 24.2, -77.6, .17, 20, 340, 'El turquesa es agua de pocos metros de profundidad sobre arena blanca. La lengua azul oscura es un cañón submarino de más de mil metros.'),
    p('Delta del Nilo, Egipto', 30.5, 31.1, .17, 42, 0, 'Una flor verde en pleno desierto. Cerca del 95 % de los egipcios vive en esta franja que riega el Nilo, alrededor del 5 % del país.'),
    EVEREST, p('Gran Barrera de Coral, Australia', -20.3, 150.2, .13, 34, 320, 'Más de 2.300 km de arrecifes. Es la estructura más grande construida por seres vivos.'),
    p('Lago Baikal, Rusia', 53.3, 107.9, .26, 40, 35, 'El lago más profundo del mundo (1.642 metros) y uno de los más viejos, con unos 25 millones de años. Guarda cerca de la quinta parte del agua dulce líquida de la superficie.'), UYUNI, HIELO] },
  noche: { n: 'Ciudades de noche', d: 'El planeta encendido', paradas: [
    p('Buenos Aires y Montevideo', -34.7, -57.6, .15, 34, 10, 'Dos capitales frente a frente, separadas por el Río de la Plata. Alrededor, los pueblos de la pampa forman una red de puntitos.', true),
    p('São Paulo y Río de Janeiro', -23.1, -45.0, .17, 38, 15, 'Una autopista de luces une las dos ciudades. En este rincón de Brasil viven más de 30 millones de personas.', true),
    p('De Washington a Boston', 40.4, -75.0, .22, 40, 40, 'Unos 700 km de ciudades casi pegadas, con Nueva York en el medio. Acá viven alrededor de 50 millones de personas.', true),
    p('El Nilo', 28.9, 31.2, .24, 38, 0, 'El río dibujado con focos: una línea finita de luz que se abre en el delta. A los costados, desierto negro.', true),
    p('Moscú, Rusia', 55.75, 37.62, .085, 30, 0, 'Parece una estrella: las avenidas salen del Kremlin como rayos y los anillos de circunvalación las cruzan.', true),
    p('Frontera entre India y Pakistán', 30.6, 73.9, .16, 36, 20, 'La línea naranja es la frontera, alumbrada con miles de reflectores. Es una de las pocas que se distinguen de noche desde el espacio.', true),
    p('Las dos Coreas', 37.9, 127.3, .15, 34, 0, 'El sur brilla y el norte casi desaparece: la frontera parece una costa. El punto de luz aislado es Pionyang.', true),
    p('Tokio, Japón', 35.5, 139.7, .12, 40, 350, 'Una mancha blanca que rodea la bahía. Es una de las áreas urbanas más grandes que existen, con más de 33 millones de personas.', true)] },
  records: { n: 'Récords del planeta', d: 'Lo más alto, lo más hondo, lo más frío', paradas: [
    EVEREST, p('Fosa de las Marianas', 13.2, 145.0, .38, 30, 250, 'El lugar más hondo del mar, a casi 11.000 metros. Si pusieras el Everest adentro, todavía quedarían unos 2 km de agua encima.'),
    ANGEL, p('Desierto de Atacama, Chile', -23.8, -69.3, .13, 54, 10, 'El desierto más seco fuera de los polos. Hay estaciones que pasaron años enteros sin registrar una gota de lluvia.'),
    AMAZ, p('Sahara', 24, 9, .85, 0, 0, 'El desierto cálido más grande: unos 9 millones de km², casi el tamaño de Estados Unidos. Solo una parte es arena; el resto es piedra y montaña.'),
    p('Groenlandia', 72.5, -40, .55, 20, 0, 'La isla más grande del mundo. Si se derritiera todo su hielo, el mar subiría unos 7 metros.'),
    p('Estación Vostok, Antártida', -78.46, 106.84, .7, 0, 0, 'Acá se midió la temperatura más baja en una estación meteorológica: 89,2 °C bajo cero, el 21 de julio de 1983.'), NEMO] },
  sudamerica: { n: 'Sudamérica de punta a punta', d: 'Del Salto Ángel al Cabo de Hornos', paradas: [
    ANGEL, AMAZ, p('Lago Titicaca, Perú y Bolivia', -15.85, -69.35, .12, 50, 320, 'Está a 3.812 metros de altura y es tan grande que navegan barcos desde el siglo XIX.'), UYUNI,
    p('Gran Chaco, Paraguay', -22.5, -60.1, .105, 34, 0, 'El segundo bosque más grande de Sudamérica, después de la Amazonia. Los rectángulos claros son los campos de las colonias menonitas, alrededor de Filadelfia y Loma Plata.'),
    p('Asunción, Paraguay', -25.3, -57.55, .065, 36, 20, 'Fundada en 1537. La llaman “madre de ciudades” porque de acá salieron las expediciones que fundaron muchas otras.'),
    p('Lago de Itaipú, Paraguay y Brasil', -24.95, -54.4, .075, 40, 15, 'Lo formó la represa de Itaipú. Ninguna otra central generó tanta energía en la historia: más de 3.200 millones de megavatios hora desde 1984.'),
    p('Aconcagua, Argentina', -32.62, -70.0, .085, 66, 300, 'Con 6.961 metros es la montaña más alta fuera de Asia.'), HIELO,
    p('Tierra del Fuego y Cabo de Hornos', -54.9, -68.2, .15, 48, 10, 'El fin del continente. Hasta que se abrió el Canal de Panamá, en 1914, los barcos daban esta vuelta para pasar de un océano al otro.')] }
};
const MAS = [
  p('Islandia', 64.9, -18.7, .15, 48, 0, 'La isla se está partiendo: las placas de Norteamérica y Eurasia se separan unos 2 cm por año, justo por el medio.'),
  p('Kamchatka, Rusia', 55.7, 160.3, .15, 60, 30, 'Una península con unos 300 volcanes, cerca de 30 de ellos activos, y casi sin caminos.'),
  p('Mar Rojo y Sinaí', 28.3, 34.0, .19, 42, 340, 'África y Arabia se separan poco más de un centímetro por año. Este mar angosto es un océano que está naciendo.'),
  p('Sundarbans, India y Bangladés', 21.9, 89.3, .11, 30, 0, 'El manglar más grande del mundo, donde el Ganges se deshace en islas. Acá viven tigres que nadan de una a otra.'),
  p('Mar de Aral', 45.1, 59.4, .19, 30, 0, 'Era el cuarto lago más grande del planeta. Perdió cerca del 90 % del agua desde los años 60, cuando desviaron sus ríos para regar algodón.'),
  p('Desierto del Namib', -24.7, 15.1, .13, 50, 340, 'Uno de los desiertos más antiguos. Sus dunas rojas, algunas de más de 300 metros, llegan hasta la orilla del mar.'),
  p('Gran Cañón, Estados Unidos', 36.2, -112.4, .085, 56, 60, 'Un tajo de 446 km de largo y hasta 1.800 metros de profundidad, tallado por el río Colorado.'),
  p('Hawái', 19.7, -155.6, .11, 56, 330, 'Medido desde su base en el fondo del mar, el volcán Mauna Kea supera los 10.000 metros: más que el Everest.'),
  p('Cráter de Chicxulub, México', 21.2, -89.4, .19, 30, 0, 'Acá cayó, hace 66 millones de años, el asteroide que terminó con la era de los dinosaurios. El cráter, de unos 180 km, quedó enterrado.'),
  p('Tristán de Acuña', -37.1, -12.28, .5, 0, 0, 'La isla habitada más aislada del mundo: unas 240 personas, a más de 2.400 km de sus vecinos más cercanos, en Santa Elena.'),
  p('Isla de Pascua', -27.12, -109.36, .5, 0, 0, 'Un punto en medio del Pacífico, a unos 3.500 km del continente, con cerca de mil moáis de piedra.'),
  p('Delta del Okavango, Botsuana', -19.3, 22.9, .11, 34, 330, 'Un río que nunca llega al mar: se abre como un abanico y se evapora en medio del Kalahari.'),
  p('Estrecho de Gibraltar', 35.98, -5.5, .075, 54, 80, 'Apenas 14 km separan Europa de África. Hace unos 6 millones de años el paso se cerró y el Mediterráneo casi se secó.'),
  p('Alpes del Sur, Nueva Zelanda', -43.6, 170.2, .10, 62, 40, 'Una muralla de nieve levantada por el choque de dos placas. Su cumbre, el Aoraki o monte Cook, mide 3.724 metros.'),
  p('Etna, Italia', 37.75, 15.0, .07, 62, 320, 'El volcán más activo de Europa. Los griegos creían que adentro trabajaba Hefesto, el herrero de los dioses.'),
  p('Fiordos de Noruega', 61.1, 6.6, .10, 56, 70, 'El Sognefjord entra 205 km tierra adentro y tiene más de 1.300 metros de profundidad. Lo talló el hielo.'),
  p('Manicouagan, Canadá', 51.38, -68.7, .075, 34, 0, 'El “ojo de Quebec”: un anillo de agua de unos 70 km, la huella de un asteroide que cayó hace 214 millones de años.'),
  p('Pantanal', -17.8, -57.3, .16, 34, 0, 'El humedal tropical más grande del mundo, repartido entre Brasil, Bolivia y Paraguay. En la época de lluvias se inunda casi por completo.'),
  p('Lago Natron y Serengueti, Tanzania', -2.6, 35.8, .11, 56, 200, 'Cada año más de un millón de ñus dan la vuelta a estas llanuras siguiendo la lluvia.')];
const SOLO_CERCA = VIAJES.rasante.paradas; // lugares que solo lucen con las fotos de cerca
export const SORPRESAS = [...new Set([...VIAJES.maravillas.paradas, ...VIAJES.sudamerica.paradas, ...VIAJES.records.paradas, ...VIAJES.noche.paradas, ...MAS])];

let mazo = [];
export function sorpresa(A) {                             // baraja sin repetir hasta agotar los lugares
  if (!mazo.length) { mazo = (A.hayCerca() ? [...SORPRESAS, ...SOLO_CERCA] : SORPRESAS).map(s => [Math.random(), s]).sort((a, b) => a[0] - b[0]).map(s => s[1]); }
  const s = mazo.pop(); A.modos.activo && A.modos.salir(); A.modos.entrar('viaje', { suelto: s });
}

export function viaje(A, G) {
  const { camara: C, motor } = A; let e, V, i = -1, anda = true, espera = 0, total = 1, llego = false, hablando = false, voz = false, suelto = false;
  const M = {
    titulo: 'Viaje', async entrar({ id, suelto: s }) {
      suelto = !!s; V = s ? { n: 'Lugar sorpresa', paradas: [s] } : VIAJES[id]; A.sinFronteras = !s; A.aplicar(); A.rot.filtro = { ciudades: false, sitios: false };
      e = G.hud(suelto ? `<h2></h2><p class="txt"></p><div class="chips"><button class="si" id="vO">Otro lugar</button><button id="vE">Explorar acá</button><button id="vV" hidden>${ico('voz')}Escuchar</button></div>`
        : `<h2></h2><p class="txt"></p><div class="puntos">${V.paradas.map(() => '<i></i>').join('')}</div><div class="ctl"><button class="pp gris" id="vA" aria-label="Anterior">${ico('ant')}</button><button class="pp" id="vP" aria-label="Pausar">${ico('pausa')}</button><button class="pp gris" id="vS" aria-label="Siguiente">${ico('sig')}</button><button class="pp gris" id="vV" aria-label="Escuchar" aria-pressed="false" hidden style="margin-left:auto">${ico('voz')}</button></div>`);
      const q = s => e.querySelector(s); if (A.voz) q('#vV').hidden = false; q('#vV').onclick = () => { voz = !voz; if (!suelto) q('#vV').classList.toggle('gris', !voz); if (voz) this.hablar(); else A.voz?.stop?.(); };
      if (suelto) { q('#vO').onclick = () => sorpresa(A); q('#vE').onclick = () => { const s = V.paradas[0]; G.salir(); A.ficha.mostrar(null, s.lat, s.lon, { texto: '' }); }; }
      else { q('#vA').onclick = () => this.ir(Math.max(0, i - 1)); q('#vS').onclick = () => this.ir(i + 1); q('#vP').onclick = () => { anda = !anda; q('#vP').innerHTML = ico(anda ? 'pausa' : 'play'); q('#vP').setAttribute('aria-label', anda ? 'Pausar' : 'Seguir'); if (anda && i >= V.paradas.length - 1 && espera <= 0) this.ir(0); }; }
      this.ir(0);
    },
    async ir(n) {
      if (n >= V.paradas.length) { anda = false; const b = e.querySelector('#vP'); b.innerHTML = ico('play'); b.setAttribute('aria-label', 'Ver de nuevo'); aviso('Fin del viaje. Podés girar el globo o elegir otro.'); espera = 0; return; }
      i = n; const s = V.paradas[i]; llego = false; e.querySelector('h2').textContent = s.t; e.querySelector('.txt').textContent = s.x; e.querySelectorAll('.puntos i').forEach((d, k) => d.style.setProperty('--p', k < i ? '100%' : '0%')); A.hoja.encuadrar(); total = espera = lim(s.x.split(' ').length * .40 + 3.5, 8, 19);
      motor.forzarNoche = s.noche; motor.forzarDia = s.noche ? null : 1; A.sinNubes = s.noche; A.aplicar(); if (voz) this.hablar(); C.activo = true;
      const ok = await C.volar({ lat: s.lat, lon: s.lon, ran: s.ran * (C.cam.aspect < 1 ? 1.12 : .95), inc: s.inc, rum: s.rum, dur: i || suelto ? undefined : 3.2 }); if (G.activo !== this || V.paradas[i] !== s) return; llego = true; if (ok) C.orbita = s.ran > .6 ? 0 : s.ran < .02 ? 3.2 : 1.7;
    },
    hablar() { if (!A.voz) return; const s = V.paradas[i]; hablando = true; A.voz.speak(s.t + '. ' + s.x, { language: 'es' }).catch(er => { if (er?.code === 'not_granted') { voz = false; const b = e.querySelector('#vV'); if (b) b.hidden = true; } }).finally(() => { hablando = false; }); },
    paso(dt) { if (!e || suelto) return; const P = e.querySelectorAll('.puntos i')[i]; if (!llego || !anda) return; espera -= dt; P && P.style.setProperty('--p', lim((1 - espera / total) * 100, 0, 100) + '%'); if (espera <= 0 && !hablando) { if (C.P.size || performance.now() - C.tocado < 2500) return; this.ir(i + 1); } },
    tap() { }, salir() { try { voz && A.voz?.stop?.(); } catch { } motor.forzarNoche = false; C.orbita = 0; }
  };
  return M;
}
