"""Which zone the scripts work on: --zona <id> (xochicalco when it is left out).

Every zone has three modules: <id>_terreno.py (ground), <id>_obra.py (architecture) and <id>_datos.py (cleared area,
paths, single trees, cameras and the settings that change from one zone to another).
"""
import importlib
import sys


def cargar(nombre=None):
    a = sys.argv
    nombre = nombre or (a[a.index('--zona') + 1] if '--zona' in a else 'xochicalco')
    return (nombre, *(importlib.import_module(f'{nombre}_{m}') for m in ('terreno', 'datos')))


def obra(nombre):
    return importlib.import_module(f'{nombre}_obra')
