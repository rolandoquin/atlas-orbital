#!/usr/bin/env python3
"""Pasa los líderes de lideres.txt a data/fichas.json.

Cada renglón: PAÍS|cargo;nombre;desde;nota|cargo;nombre;desde;nota
La fecha de los datos sale del primer renglón, entre paréntesis: (al 24 de diciembre de 2026).
"""
import json, re, sys
from pathlib import Path

aqui = Path(__file__).resolve().parent
fichas = aqui.parent / 'data' / 'fichas.json'
lineas = (aqui / 'lideres.txt').read_text(encoding='utf-8').splitlines()
datos = json.loads(fichas.read_text(encoding='utf-8'))

fecha = re.search(r'\(al ([^)]+)\)', lineas[0])
if fecha:
    datos['al'] = fecha[1]
cambios, faltan = 0, []
for i, linea in enumerate(lineas, 1):
    linea = linea.strip()
    if not linea or linea.startswith('#'):
        continue
    pais, *cargos = linea.split('|')
    if pais not in datos['f']:
        faltan.append(f'renglón {i}: {pais}')
        continue
    nuevos = [c.split(';') for c in cargos]
    if any(len(c) < 2 or not c[1] for c in nuevos):
        sys.exit(f'Renglón {i} ({pais}): cada cargo necesita al menos «cargo;nombre».')
    if datos['f'][pais].get('l') != nuevos:
        datos['f'][pais]['l'] = nuevos
        cambios += 1
fichas.write_text(json.dumps(datos, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
print(f'Países actualizados: {cambios}. Líderes al {datos["al"]}.')
if faltan:
    print('No están en el mapa:', ', '.join(faltan))
