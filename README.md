# Atlas orbital

Un globo terráqueo 3D que se gira con el dedo o el mouse, con imágenes reales de la NASA, datos de cada país, juegos y simulaciones de historia.

Es un sitio estático: no hay que instalar ni compilar nada.

## Usarlo como app

Abrí <https://rolandoquin.github.io/atlas-orbital/> en el celular.

- **iPhone:** en Safari, tocá Compartir y después **Agregar a inicio**.
- **Android:** en Chrome, abrí el menú ⋮ y tocá **Instalar app** o **Agregar a pantalla principal**.

Sin internet siguen andando la app y las zonas que ya hayas mirado de cerca.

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

Fuera de Claude, todo funciona igual salvo dos cosas: no aparecen las respuestas escritas por Claude ni la lectura en voz alta.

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
