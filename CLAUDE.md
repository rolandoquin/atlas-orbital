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
- `app/motor.js`: ciclo de dibujo y calidad automática (`calidad.js`). `motor.solV` es la dirección del Sol; `motor.tiempo`, `real` y `ritmo` son el reloj simulado.
- `app/planeta.js`: malla por mosaicos y el shader del terreno, con todas las capas especiales. Usa 15 texturas de un máximo de 16: no agregues otra sin sacar una.
- `app/mosaicos.js`, `subidor.js`, `decodificador.js`, `trozos.js`: bajan las imágenes de `t/` y las suben a la tarjeta gráfica de a franjas.
- `app/tareas.js`, `pintor.js`, `olas.js`: trabajo pesado en segundo plano.
- `app/lineas.js`: `Trazos`, líneas sobre el globo. `app/etiquetas.js`: nombres. `app/geo.js`: matemática y formatos.
- `app/reproductor.js`: el panel con barra de tiempo que comparten las simulaciones.

La primera línea de cada archivo dice para qué sirve.

### Modos

Cada modo es una función `(atlas, modos) => ({ titulo, entrar(op), paso(dt, t), tap(punto, x, y), salir() })`, registrada en `HACER`, en `app/modos.js`.

| Modo | Archivo |
| --- | --- |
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

Para agregar uno: escribí el archivo, sumalo a `HACER`, poné su tarjeta en `app/paneles.js` y su miniatura en `t/minis.webp` (el orden está en `MINIS`, al final de `app/indice.js`).

`modos.salir()` restaura el aspecto del planeta, pero cada modo saca lo que agregó: mallas de la escena, oyentes (`camara.quita`) y trabajadores.

## Reglas

- Nada que tarde más de unos milisegundos en el hilo principal. Los cálculos largos van en un trabajador.
- Rutas siempre relativas: el sitio tiene que andar en cualquier carpeta.
- Textos cortos, con voseo y sin tecnicismos. Lo aproximado se dice en la pantalla o en los créditos.
- Todo dato nuevo lleva su fuente en «Fuentes y créditos» (`app/paneles.js`).
- `localStorage` siempre con `lee` y `guarda`, que no fallan si está bloqueado.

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

Los líderes se cambian en `herramientas/lideres.txt` y se aplican con `herramientas/lideres.py`. Los personajes, inventos y empresas sin cifra se cambian en `herramientas/gente/*.txt` y se aplican con `herramientas/gente.py`. En `herramientas/datos/` están los programas que armaron los datos. Quedan como referencia: usan rutas de la máquina original y archivos fuente que no vienen acá.

## Publicación

- **GitHub Pages:** sale de la rama `main`, carpeta raíz: <https://rolandoquin.github.io/atlas-orbital/>. Antes de cada commit corré `python3 herramientas/preparar_app.py`. Ese programa rehace `sw.js`; sin eso, los teléfonos con la app instalada siguen con la versión vieja. No edites `sw.js` a mano: se cambia `herramientas/sw_modelo.js`.
- La versión nueva se baja en segundo plano y aparece al cerrar y volver a abrir la app.
- **Como artefacto de Claude:** hasta 512 archivos, 32 MB cada uno, y sin conexión a otros sitios. `window.claude` da las respuestas escritas, la voz y las descargas; si no existe, esas partes se ocultan solas.
- **En un hosting propio:** ahí sí se pueden sumar datos en vivo, como terremotos del USGS, clima o mosaicos de más detalle. Revisá antes las condiciones de cada servicio.

## Lo que falta probar o es aproximado

- Se probó en Chrome sin tarjeta gráfica y en el visor de artefactos. Falta medirlo en teléfonos reales.
- Fronteras históricas, rutas de viajes y nivel del mar antiguo son aproximados.
- El modelo de tsunamis simplifica el terremoto y llega antes de tiempo a las costas cercanas. No sirve para emergencias.
