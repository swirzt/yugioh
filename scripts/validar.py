#!/usr/bin/env python3
"""Valida los mazos contra la colección.

Chequea que:
  - cada mazo tenga 40 cartas en el Main Deck y como mucho 15 en el Extra Deck,
  - ninguna carta pase de 3 copias por mazo,
  - todas las cartas existan en la colección (con los ajustes manuales),
  - entre todos los mazos armados no se usen más copias de las que tenés,
    sin contar las cartas marcadas como préstamo ("b").

Uso: python3 scripts/validar.py
Sale con código 1 si encuentra errores (sirve para CI).
"""
import collections
import json
import pathlib
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent


def load(path):
    with open(ROOT / path, encoding="utf-8") as f:
        return json.load(f)


def main():
    cfg = load("data/config.json")
    mazos = load("data/mazos.json")
    coleccion = load(cfg["actual"])
    ajustes = load(cfg["ajustes"]).get("cartas", {})

    tengo = collections.Counter()
    for fila in coleccion:
        tengo[fila["name"]] += fila["quantity"]
    for nombre, aj in ajustes.items():
        tengo[nombre] += aj.get("delta", 0)

    errores, avisos = [], []
    usadas = collections.Counter()
    prestamos = collections.defaultdict(list)

    for clave, mazo in mazos["mazos"].items():
        main = sum(c["q"] for c in mazo["cards"] if c["part"] == "main")
        extra = sum(c["q"] for c in mazo["cards"] if c["part"] == "extra")
        print(f"{clave}  {mazo['name']:<24} main {main:>2}  extra {extra:>2}  nivel {mazo['lvl']}")
        if main != 40:
            errores.append(f"{mazo['name']}: el Main Deck tiene {main} cartas (debería tener 40)")
        if extra > 15:
            errores.append(f"{mazo['name']}: el Extra Deck tiene {extra} cartas (máximo 15)")
        por_nombre = collections.Counter()
        for c in mazo["cards"]:
            por_nombre[c["n"]] += c["q"]
            if c["n"] not in tengo:
                errores.append(f"{mazo['name']}: {c['n']} no está en la colección")
            if c.get("b"):
                prestamos[c["n"]].append(f"{mazo['name']} (de {mazos['mazos'][c['b']]['name']})")
            elif clave in mazos["armados"]:
                usadas[c["n"]] += c["q"]
        for nombre, q in por_nombre.items():
            if q > 3:
                errores.append(f"{mazo['name']}: {nombre} tiene {q} copias (máximo 3)")

    for nombre, q in sorted(usadas.items()):
        if q > tengo[nombre]:
            errores.append(f"{nombre}: los mazos armados usan {q} y tenés {tengo[nombre]}")

    for nombre, quienes in sorted(prestamos.items()):
        avisos.append(f"{nombre} se comparte: {', '.join(quienes)}. Tenés {tengo[nombre]}.")

    print()
    for a in avisos:
        print("AVISO ", a)
    for e in errores:
        print("ERROR ", e)
    if not errores:
        print("OK: todos los mazos son válidos con tu colección.")
    return 1 if errores else 0


if __name__ == "__main__":
    sys.exit(main())
