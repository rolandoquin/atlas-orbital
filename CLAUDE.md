# Guía del proyecto para Claude

Atlas orbital es un globo terráqueo 3D en español rioplatense (voseo). Funciona primero en el celular. Es un sitio estático con módulos ES, sin compilación ni dependencias de npm.

## Correr y probar

```bash
python3 -m http.server 8000                 # y abrir http://localhost:8000
for f in app/*.js; do node --check $f; done # sintaxis
pip install playwright && playwright install chromium
python3 herramientas/probar.py              # abre cada modo, avisa errores y guarda capturas
```

La página está lista cuando `window.atlas && atlas.lista && atlas.mundo.completo`. `atlas` es el objeto de la app, y sirve para depurar desde la consola.

## Cómo está hecho

- `index.html`: la estructura. `app/estilo.css`: el aspecto, claro y oscuro.
- `app/principal.js`: arranque. Crea `atlas` con `motor`, `camara`, `planeta`, `cielo`, `mundo`, `rot` (los nombres), `modos`, `hoja` (el panel) y `ajustes`.
- `app/motor.js`: ciclo de dibujo y calidad automática. `motor.solV` es la dirección del Sol; `motor.tiempo`, `real` y `ritmo` son el reloj simulado.
- `app/calidad.js`: elige con cuántos puntos dibujar. Son dos medidas: `px`, con la cámara en movimiento (busca 60 cuadros por segundo), y `fijo`, con la cámara quieta (busca nitidez). `motor.sinTarjeta` avisa que el navegador dibuja sin tarjeta gráfica.
- `app/planeta.js`: malla por mosaicos y el shader del terreno. Hay dos versiones del sombreado: la liviana, que se usa casi siempre, y la completa (`#ifdef PLENO`), para los modos que cambian el planeta. Lo que agregues para un modo va adentro de `PLENO` y su variable, en la cuenta de `pleno`, en `dibujar`. El sombreado de color usa 15 texturas de un máximo de 16: no agregues otra sin sacar una. Desde el nivel 7 los mosaicos se calculan alrededor de su centro (`uLoc`), porque de cerca la precisión de la tarjeta gráfica no alcanza; las líneas hacen lo mismo alrededor del punto mirado.
- `app/mosaicos.js`, `subidor.js`, `decodificador.js`, `trozos.js`: bajan las imágenes de `t/` y las suben a la tarjeta gráfica de a franjas. En un vuelo se piden primero las del destino (`planeta.apunta`) y no las que pasan de largo (`mosaicos.frena`).
- `app/satelite.js`: fotos y relieve de cerca (niveles 7 a 12). Arma cada mosaico con 16 fotos de Sentinel-2, les ajusta el color, marca el agua en la transparencia y saca las pendientes del relieve. Corre en el trabajador. `CERCA`, en `mosaicos.js`, dice si se usan (`si`), si hay conexión (`baja`) y dónde hay tierra (`tierra`).
- `app/vivo.js`: datos de este momento (clima, temblores, tormentas, Estación Espacial). `motor.nubesDeHoy()` trae las nubes.
- `app/tareas.js`, `pintor.js`, `olas.js`: trabajo pesado en segundo plano. Para sumar uno: una función en `TRABAJO`, en `pintor.js`, y pedirla con `encargar`.
- `app/lineas.js`: `Trazos`, líneas sobre el globo. Las fronteras van por zonas (`ponerZonas`), para dibujar solo las que se ven. `app/etiquetas.js`: nombres. `app/geo.js`: matemática y formatos.
- `app/reproductor.js`: el panel con barra de tiempo que comparten las simulaciones.

La primera línea de cada archivo dice para qué sirve.

### Modos

Cada modo es una función `(atlas, modos) => ({ titulo, entrar(op), paso(dt, t), tap(punto, x, y), salir() })`, registrada en `HACER`, en `app/modos.js`.

| Modo | Archivo |
| --- | --- |
| volar (pilotar un avión) | `modo_volar.js`; el modelo del avión, en `avion.js` |
| vivo (clima, temblores, tormentas y Estación Espacial de ahora) | `modo_vivo.js`, `vivo.js` |
| viento, vuelos, sismos | `modo_datos.js` |
| oceano, interior, tunel, estaciones, orbita | `modo_tierra.js` |
| comparar, medir | `modo_medir.js` |
| datos (el mundo pintado por indicador) | `modo_mundo.js`, `datos_pais.js` |
| famosos, inventos, empresas | `modo_famosos.js`, `modo_inventos.js`, `modo_empresas.js`; tipos, colores y pestañas de la ficha en `gente.js` |
| historia (máquina del tiempo) | `modo_historia.js`, `historia_datos.js` |
| pangea, asteroide | `modo_paleo.js`, `paleo.js` |
| tsunami | `modo_tsunami.js`, `olas.js` |
| hielo | `modo_hielo.js` |
| travesia, krakatoa | `modo_travesia.js`, `travesias.js` |
| conectar, juego | `juego_ruta.js`, `juego.js` |
| prueba (Capas, «Probar la fluidez»: cuenta los cuadros por segundo) | `modo_prueba.js` |

Para agregar uno: escribí el archivo, sumalo a `HACER`, poné su tarjeta en `app/paneles.js` y su miniatura en `t/minis.webp` (cinco columnas y siete filas de 400×250; el orden está en `MINIS`, al final de `app/indice.js`; hay 31 lugares ocupados de 35). Si en ese modo se puede bajar hasta las fotos de cerca, sumalo a `CERCANOS`, en `app/modos.js`.

`modos.salir()` restaura el aspecto del planeta, pero cada modo saca lo que agregó: mallas de la escena, oyentes (`camara.quita`) y trabajadores.

## Reglas

- Nada que tarde más de unos milisegundos en el hilo principal. Los cálculos largos van en un trabajador.
- Rutas siempre relativas: el sitio tiene que andar en cualquier carpeta.
- Textos cortos, con voseo y sin tecnicismos. Lo aproximado se dice en la pantalla o en los créditos.
- Todo dato nuevo lleva su fuente en «Fuentes y créditos» (`app/paneles.js`).
- `localStorage` siempre con `lee` y `guarda`, que no fallan si está bloqueado.

## Servicios de afuera

El sitio publicado se conecta a estos servicios. Ninguno pide clave. Si alguno falla, esa parte no aparece y el resto sigue igual.

| Qué | De dónde | Dónde se usa |
| --- | --- | --- |
| Fotos de cerca | `tiles.maps.eox.at` (Sentinel-2 cloudless 2024) | `satelite.js` |
| Relieve fino | `s3.amazonaws.com/elevation-tiles-prod` (Terrain Tiles) | `satelite.js` |
| Nubes de hoy | `clouds.matteason.co.uk` | `motor.js`, `trozos.js` (modo `nubes`) |
| Clima | `api.open-meteo.com`; de respaldo, `api.met.no` (un lugar por pedido) | `vivo.js`, fichas |
| Temblores | `earthquake.usgs.gov` | `vivo.js` |
| Tormentas, volcanes, témpanos | `eonet.gsfc.nasa.gov` | `vivo.js` |
| Estación Espacial | `api.wheretheiss.at` | `vivo.js` |

Para comprobarlos desde la dirección publicada: `herramientas/servicios.html` (responden o no), `herramientas/envivo.html` (clima, temblores y demás, ya leídos), `herramientas/cerca.html` (cómo queda un mosaico) y `herramientas/colores.html` (corrección de color). Dentro de Claude no hay conexión a otros sitios: `app.enlinea()` da falso y esas partes no se muestran.

## Datos

| Archivo | Contenido |
| --- | --- |
| `data/fichas.json` | Por país: `l` líderes, `d` cifras como `[valor, año, puesto]`, gobierno y demás. `al` es la fecha de los líderes |
| `data/gente.json` | Por país: `g` personajes, `i` inventos, `e` empresas. Sale de `herramientas/gente/*.txt` |
| `data/famosos.json` | Casi 20.000 personas agrupadas por lugar de nacimiento (Pantheon): `[nombre, nació, murió, oficio, fama, frase, tipo]`. En `murió`, 0 quiere decir que vivía en 2020 |
| `data/empresas.json` | Las torres del modo empresas, de mayor a menor según sus ventas en miles de millones de dólares |
| `data/historia.json` | Fronteras históricas de Cliopatria, simplificadas |
| `data/placas.json`, `t/placas.webp` | Placas y sus giros desde hace 750 millones de años |
| `t/hielo.jpg` | 33 cuadros de hielo, de 80.000 años a hoy |
| `data/mundo.json`, `provincias.json`, `lugares.json`, `cities.csv` | Mapa de hoy |
| `t/dN_X_Y.webp` y demás | Mosaicos ya preparados: no hace falta rehacerlos |

Los líderes se cambian en `herramientas/lideres.txt` y se aplican con `herramientas/lideres.py`. Los personajes, inventos y empresas sin cifra se cambian en `herramientas/gente/*.txt` y se aplican con `herramientas/gente.py`. Para compararlos con Wikipedia y Wikidata, abrí `herramientas/comprobar.html` desde la dirección publicada. En `herramientas/datos/` están los programas que armaron los datos. Quedan como referencia: usan rutas de la máquina original y archivos fuente que no vienen acá.

## Publicación

- **GitHub Pages:** sale de la rama `main`, carpeta raíz: <https://rolandoquin.github.io/atlas-orbital/>. Antes de cada commit corré `python3 herramientas/preparar_app.py`. Ese programa rehace `sw.js`; sin eso, los teléfonos con la app instalada siguen con la versión vieja. No edites `sw.js` a mano: se cambia `herramientas/sw_modelo.js`.
- La versión nueva se baja en segundo plano y aparece al cerrar y volver a abrir la app.
- **Como artefacto de Claude:** hasta 512 archivos, 32 MB cada uno, y sin conexión a otros sitios. `window.claude` da las respuestas escritas, la voz y las descargas; si no existe, esas partes se ocultan solas.
- **Antes de cobrar por la app o ponerle publicidad:** las fotos de cerca (EOX) y el clima (Open-Meteo) son gratis solo para uso no comercial.

## Lo que falta probar o es aproximado

- Se probó en Chrome sin tarjeta gráfica y en el visor de artefactos. Falta medirlo en teléfonos reales, sobre todo las fotos de cerca: para eso está Capas, «Probar la fluidez», que da un resultado para copiar.
- Las fotos de cerca son un promedio de 2024, no en vivo. Los colores están ajustados para que combinen con los de la NASA. El agua se detecta por color y altura: en algunas costas puede fallar.
- Fronteras históricas, rutas de viajes y nivel del mar antiguo son aproximados.
- El modelo de tsunamis simplifica el terremoto y llega antes de tiempo a las costas cercanas. No sirve para emergencias.
