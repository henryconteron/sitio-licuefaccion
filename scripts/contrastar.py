"""Compara una reconstrucción con el binario distribuido, sin alterarlos."""
import argparse
import gzip
import hashlib
import json
from pathlib import Path

p = argparse.ArgumentParser(description=__doc__)
p.add_argument("salida", type=Path)
args = p.parse_args()
base = Path(__file__).resolve().parents[1] / "data"
def leer(ruta):
    info = json.loads((ruta / "capas.json").read_text(encoding="utf-8"))
    raw = gzip.decompress((ruta / "capas.bin.gz").read_bytes())
    if len(raw) != 7 * info["nc"] * info["nr"]:
        raise ValueError("Tamaño incompatible con la malla")
    print(ruta.name, hashlib.sha256(raw).hexdigest())
    return info, raw

meta, a = leer(base)
otra, b = leer(args.salida)
for k in ("lon0", "lat1", "d", "nc", "nr", "pend"):
    if otra[k] != meta[k]:
        raise ValueError(f"Metadato diferente: {k}")
n = meta["nc"] * meta["nr"]
pos = 0
for nombre, ancho in [("region",1), ("pendiente",1), ("rio",1), ("costa",2), ("elevacion",2)]:
    fin = pos + n * ancho
    print(nombre, sum(a[i:i+ancho] != b[i:i+ancho] for i in range(pos, fin, ancho)))
    pos = fin
if a != b:
    raise SystemExit("Las mallas difieren")
