#!/usr/bin/env python3
"""Genera los archivos .ydk de todos los mazos en decks/, listos para importar
en EDOPro, Dueling Nexus, YGO Omega o Duelingbook.

Uso: python3 scripts/exportar_ydk.py
"""
import json
import pathlib
import re
import unicodedata

ROOT = pathlib.Path(__file__).resolve().parent.parent
DECKS_DIR = ROOT / "decks"

# Passcodes base de Konami para cartas donde YGOPRODeck lista otro arte primero
CANONICAL_ID = {
    "Dian Keto the Cure Master": "84257639",
    "La Jinn the Mystical Genie of the Lamp": "97590747",
    "Spellbinding Circle": "18807108",
}


def slugify(name):
    s = unicodedata.normalize("NFD", name).encode("ascii", "ignore").decode("ascii")
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")


def main():
    mazos = json.loads((ROOT / "data/mazos.json").read_text(encoding="utf-8"))
    cartas = json.loads((ROOT / "data/cartas.json").read_text(encoding="utf-8"))["cartas"]
    DECKS_DIR.mkdir(parents=True, exist_ok=True)

    for clave in mazos["armados"]:
        m = mazos["mazos"][clave]
        main_ids, extra_ids = [], []
        for c in m["cards"]:
            cid = CANONICAL_ID.get(c["n"], str(int(cartas[c["n"]]["id"])))
            target = main_ids if c["part"] == "main" else extra_ids
            target.extend([cid] * c["q"])

        lines = [
            f"#created by Carpeta de Duelos - {m['name']}",
            "#main",
            *main_ids,
            "#extra",
            *extra_ids,
            "!side",
            "",
        ]
        out_path = DECKS_DIR / f"{slugify(m['name'])}.ydk"
        out_path.write_text("\n".join(lines), encoding="utf-8")
        print(f"{out_path.name:<28} main={len(main_ids):>2}  extra={len(extra_ids):>2}")


if __name__ == "__main__":
    main()
