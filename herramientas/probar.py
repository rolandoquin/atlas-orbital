#!/usr/bin/env python3
"""Abre el sitio, recorre cada modo, junta los errores y guarda capturas en herramientas/capturas.

Uso: python3 herramientas/probar.py [modo ...]      Ejemplo: python3 herramientas/probar.py historia tsunami
Necesita: pip install playwright && playwright install chromium
Si ya tenés Chrome: CHROME=/ruta/a/chrome python3 herramientas/probar.py
"""
import functools, http.server, os, sys, threading
from pathlib import Path
from playwright.sync_api import sync_playwright

aqui = Path(__file__).resolve().parent
MODOS = ['volar', 'vivo', 'viento', 'vuelos', 'sismos', 'oceano', 'interior', 'tunel', 'estaciones', 'orbita', 'comparar', 'medir', 'conectar', 'datos', 'famosos', 'inventos', 'empresas', 'historia', 'pangea', 'asteroide', 'tsunami', 'hielo', 'travesia', 'krakatoa', 'prueba']


class Callado(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


servidor = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Callado, directory=str(aqui.parent)))
threading.Thread(target=servidor.serve_forever, daemon=True).start()
capturas = aqui / 'capturas'
capturas.mkdir(exist_ok=True)
errores = []

with sync_playwright() as p:
    nav = p.chromium.launch(executable_path=os.environ.get('CHROME') or None, args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    pag = nav.new_context(viewport={'width': 390, 'height': 844}, has_touch=True, is_mobile=True, locale='es-PY').new_page()
    pag.on('pageerror', lambda e: errores.append(f'{e}'))
    # los servicios de afuera (fotos de cerca, clima, temblores) pueden no responder: eso no es un error del sitio
    pag.on('console', lambda m: errores.append(m.text) if m.type == 'error' and '//127.0.0.1' in (m.location or {}).get('url', '//127.0.0.1') else None)
    pag.goto(f'http://127.0.0.1:{servidor.server_port}/index.html')
    pag.wait_for_function('window.atlas && atlas.lista && atlas.mundo.completo', timeout=300000)
    pag.screenshot(path=str(capturas / '0_inicio.png'), timeout=120000)
    print('Página lista')
    for modo in sys.argv[1:] or MODOS:
        antes = len(errores)
        pag.evaluate('k => void atlas.modos.entrar(k, {})', modo)
        pag.wait_for_function("document.querySelector('#modo') && !/Cargando/.test(document.querySelector('#modo').innerText)", timeout=120000)
        pag.wait_for_timeout(5000)
        titulo = pag.evaluate("document.querySelector('#modo h2')?.innerText || ''").replace('\n', ' ')
        pag.screenshot(path=str(capturas / f'{modo}.png'), timeout=120000)
        pag.evaluate('atlas.modos.salir()')
        pag.wait_for_timeout(900)
        print(f'{"bien " if len(errores) == antes else "ERROR"} {modo}: {titulo}')
    nav.close()

for e in dict.fromkeys(errores):
    print('  ', e[:400])
print('Sin errores' if not errores else f'{len(errores)} errores')
sys.exit(bool(errores))
