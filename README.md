# Atlas orbital

Un globo terráqueo 3D que se gira con el dedo o el mouse: fotos de satélite de cerca, montañas en relieve, un avión para pilotar, datos en vivo, personajes y empresas de cada país, juegos y simulaciones de historia.

Es un sitio estático: no hay que instalar ni compilar nada.

## Usarlo como app

Abrí <https://rolandoquin.github.io/atlas-orbital/> en el celular.

- **iPhone:** en Safari, tocá Compartir y después **Agregar a inicio**.
- **Android:** en Chrome, abrí el menú ⋮ y tocá **Instalar app** o **Agregar a pantalla principal**.

Sin internet siguen andando la app y las imágenes generales que ya hayas visto. Las fotos de cerca, las nubes de hoy y los datos en vivo necesitan conexión. Las fotos de cerca gastan bastantes datos: se apagan en **Capas**. El modo **Volar** gasta unos 25 MB por minuto con wifi, y la mitad con datos móviles.

Si en la compu va lento, revisá que el navegador use la tarjeta gráfica: en Chrome o Edge, **Configuración → Sistema → Usar aceleración por gráficos cuando esté disponible**.

## Verlo en tu compu

El sitio necesita un servidor web, aunque sea local. No alcanza con abrir `index.html` con doble clic.

```bash
cd atlas-orbital
python3 -m http.server 8000
```

Después abrí <http://localhost:8000>.

## Seguir con Claude Code

Abrí este repositorio con Claude Code, desde el celular o la compu, y pedile lo que quieras. `CLAUDE.md` ya le explica cómo está hecho todo.

Cada cambio que llega a la rama `main` se publica solo en unos minutos.

Hay una copia dentro de Claude con dos diferencias: ahí están las respuestas escritas por Claude y la lectura en voz alta, pero no las fotos de cerca ni los datos en vivo.

## Actualizar los líderes

1. Editá `herramientas/lideres.txt`.
2. Corré `python3 herramientas/lideres.py`.

## Cambiar personajes, inventos y empresas

1. Editá los textos de `herramientas/gente/`. Hay una línea por persona, invento o empresa.
2. Corré `python3 herramientas/gente.py`.

## Fuentes y licencias

Conservá los créditos si publicás el sitio. Están completos en el panel **Capas**, en «Fuentes y créditos».

| Qué | De dónde sale | Licencia |
| --- | --- | --- |
| Imágenes de día y de noche, nubes | NASA Blue Marble, Black Marble y Visible Earth | Uso libre, citando a la NASA |
| Fotos de cerca | [Sentinel-2 cloudless - https://s2maps.eu](https://s2maps.eu) by EOX IT Services GmbH (Contains modified Copernicus Sentinel data 2024) | CC BY-NC-SA 4.0: solo uso no comercial |
| Relieve fino | Terrain Tiles, de Mapzen ([fuentes](https://github.com/tilezen/joerd/blob/master/docs/attribution.md)) | Citar las fuentes |
| Nubes de hoy | EUMETSAT, por [clouds.matteason.co.uk](https://clouds.matteason.co.uk) | CC0, citando a EUMETSAT |
| Clima | [Open-Meteo](https://open-meteo.com) y, si no responde, [MET Norway](https://api.met.no) | CC BY 4.0; Open-Meteo, solo para uso no comercial |
| Tormentas, volcanes y témpanos | NASA EONET | Uso libre, citando a la NASA |
| Posición de la Estación Espacial | wheretheiss.at | Uso libre |
| Relieve y fondo del mar | GEBCO | Uso libre, citando la fuente |
| Fronteras y nombres | Natural Earth | Dominio público |
| Ciudades | GeoNames | CC BY 4.0 |
| Datos de países | Banco Mundial, The World Factbook, mledoze/countries | CC BY 4.0, dominio público, ODbL |
| Personajes por lugar de nacimiento (`data/famosos.json`) | [Pantheon](https://pantheon.world), de Datawheel y el MIT (Yu y otros, 2016) | CC BY-SA 4.0, también para ese archivo |
| Ventas de empresas | Listas Forbes Global 2000 y Fortune Global 500, 2026 | Solo se usan las cifras; citá la fuente |
| Fronteras históricas | Cliopatria (proyecto Seshat) | CC BY 4.0 |
| Placas antiguas | Merdith y otros, 2021 | CC BY 4.0 |
| Hielo antiguo | Gowan y otros, 2021 (PaleoMIST) | Revisala antes de un uso comercial |
| Vuelos | OpenFlights | ODbL |
| Terremotos, viento | USGS, NOAA | Dominio público |
| Estrellas | Catálogo Hipparcos | Citar la fuente |
| Banderas | flag-icons | MIT |
| Motor 3D | three.js r170 | MIT |
| Letras | Geologica y Spectral | SIL OFL |

Líderes al 24 de diciembre de 2026. Las fronteras históricas, las rutas y las simulaciones son aproximadas. La de tsunamis no sirve para emergencias.
