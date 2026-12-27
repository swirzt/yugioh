#!/usr/bin/env python3
"""Valida los 21 mazos históricos, la enciclopedia y las guías de Viaje por las Eras.

Chequea que:
  - cada una de las 7 eras tenga 3 mazos definidos,
  - cada mazo tenga 40 cartas exactas en el Main Deck y como mucho 15 en el Extra Deck,
  - ninguna carta pase de 3 copias por mazo,
  - todas las cartas existan en data/eras/cartas.json con campos obligatorios en español,
  - todos los mazos tengan guía completa en data/eras/guias.json y ninguna guía referencie cartas inexistentes.

Uso: python3 scripts/validar_eras.py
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
    mazos_doc = load("data/eras/mazos.json")
    cartas_doc = load("data/eras/cartas.json")
    guias_doc = load("data/eras/guias.json")

    eras = mazos_doc["eras"]
    mazos = mazos_doc["mazos"]
    cartas = cartas_doc.get("cartas", {})
    guias = guias_doc.get("guias", {})

    errores = []
    valid_roles = {"apertura", "buscador", "combo", "remocion", "backrow", "defensa", "cementerio", "boost", "cierre"}

    for era in eras:
        if len(era["mazos"]) != 3:
            errores.append(f"Era {era['id']}: debería tener 3 mazos (tiene {len(era['mazos'])})")
        for mk in era["mazos"]:
            if mk not in mazos:
                errores.append(f"Era {era['id']}: falta mazo {mk}")

    usadas = set()
    for k, d in mazos.items():
        main = sum(c["q"] for c in d["cards"] if c["part"] == "main")
        extra = sum(c["q"] for c in d["cards"] if c["part"] == "extra")
        print(f"{k}  {d['name']:<26} main {main:>2}  extra {extra:>2}")
        if main != 40:
            errores.append(f"{k} ({d['name']}): Main tiene {main} cartas (debería tener 40)")
        if extra > 15:
            errores.append(f"{k} ({d['name']}): Extra tiene {extra} cartas (máximo 15)")
        cnt = collections.Counter()
        for c in d["cards"]:
            cnt[c["n"]] += c["q"]
            usadas.add(c["n"])
            if c["n"] not in cartas:
                errores.append(f"{k} ({d['name']}): '{c['n']}' falta en data/eras/cartas.json")
        for n, q in cnt.items():
            if q > 3:
                errores.append(f"{k} ({d['name']}): '{n}' tiene {q} copias (máximo 3)")

    for n in sorted(usadas):
        info = cartas.get(n)
        if not info:
            continue
        for req in ("id", "frame", "tipo", "efecto", "roles"):
            if not info.get(req):
                errores.append(f"Carta '{n}': falta campo '{req}'")
        if info.get("img_local") and not (ROOT / info["img_local"]).exists():
            errores.append(f"Carta '{n}': falta imagen local {info['img_local']}")
        bad_roles = set(info.get("roles", [])) - valid_roles
        if bad_roles:
            errores.append(f"Carta '{n}': roles inválidos {bad_roles}")

    for k, d in mazos.items():
        g = guias.get(k)
        if not g:
            errores.append(f"Mazo {k} ({d['name']}): falta guía en data/eras/guias.json")
            continue
        deck_cards = {c["n"] for c in d["cards"]}
        refs = (
            list(g.get("mano_ideal", {}).get("cartas", []))
            + [n for p in g.get("truco_principal", {}).get("pasos", []) for n in p.get("cartas", [])]
            + [n for cb in g.get("combos", []) for n in cb.get("cartas", [])]
            + list(g.get("tips_cartas", {}).keys())
        )
        for ref in refs:
            if ref not in deck_cards:
                errores.append(f"Guía {k} ({d['name']}): '{ref}' no está en el mazo")
        era_decks = next(e["mazos"] for e in eras if e["id"] == d["era"])
        for rival in era_decks:
            if rival != k and rival not in g.get("matchups", {}):
                errores.append(f"Guía {k} ({d['name']}): falta matchup contra {rival}")

    print(f"\nCartas únicas validadas: {len(usadas)}")
    for e in errores:
        print("ERROR ", e)
    if not errores:
        print("OK: las 7 eras, los 21 mazos, la enciclopedia y las guías son válidos.")
    return 1 if errores else 0


if __name__ == "__main__":
    sys.exit(main())
