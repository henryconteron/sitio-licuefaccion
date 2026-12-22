"""Recupera o verifica los insumos de la reconstrucción de diciembre de 2026."""
from pathlib import Path
from hashlib import sha256
import argparse
import json
from urllib.request import urlopen

def verificar(base, descargar=False):
    entradas = json.loads(Path(__file__).with_name("fuentes-h2.json").read_text(encoding="utf-8"))["archivos"]
    for dato in entradas:
        ruta = base / dato["ruta"]
        nueva = not ruta.exists()
        if nueva and descargar:
            with urlopen(dato["url"], timeout=90) as respuesta:
                contenido = respuesta.read()
        else:
            contenido = ruta.read_bytes()
        if sha256(contenido).hexdigest() != dato["sha256"]:
            raise ValueError(f"Contenido diferente del manifiesto en {ruta}")
        if nueva:
            ruta.parent.mkdir(parents=True, exist_ok=True)
            with ruta.open("xb") as salida:
                salida.write(contenido)
    print("Insumos verificados", len(entradas))

if __name__ == "__main__":
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("directorio", type=Path)
    p.add_argument("--descargar", action="store_true")
    opciones = p.parse_args()
    verificar(opciones.directorio, opciones.descargar)
