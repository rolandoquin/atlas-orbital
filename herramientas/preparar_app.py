#!/usr/bin/env python3
"""Rehace sw.js con la lista de archivos y una versión nueva. Correlo antes de publicar cualquier cambio."""
import hashlib, json
from pathlib import Path

raiz = Path(__file__).resolve().parent.parent
fijos = ['index.html', 'app.webmanifest', *(str(p.relative_to(raiz)) for d in ('app', 'lib', 'f', 'data', 'iconos') for p in sorted((raiz / d).iterdir()) if p.is_file())]
base = [f't/{p.name}' for p in sorted((raiz / 't').iterdir()) if p.name.startswith(('d3_', 'd4_', 'd5_', 'n3_', 'n5_')) or p.name in ('r0.jpg', 'banderas.webp', 'clouds.webp', 'luna.jpg', 'via.jpg', 'minis.webp', 'hielo.jpg', 'placas.webp')]


def huella(rutas):
    h = hashlib.sha256()
    for r in rutas:
        h.update(r.encode() + (raiz / r).read_bytes())
    return h.hexdigest()[:10]


imagenes = [f't/{p.name}' for p in sorted((raiz / 't').iterdir())]
modelo = (raiz / 'herramientas' / 'sw_modelo.js').read_text(encoding='utf-8')
sw = modelo.replace('__VERSION__', huella(fijos)).replace('__IMAGENES__', huella(imagenes)).replace('__FIJOS__', json.dumps(fijos)).replace('__BASE__', json.dumps(base))
(raiz / 'sw.js').write_text(sw, encoding='utf-8')
print(f'sw.js listo: {len(fijos)} archivos del sitio y {len(base)} imágenes de base')
