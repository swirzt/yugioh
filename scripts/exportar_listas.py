#!/usr/bin/env python3
"""Genera docs/MAZOS.md con la lista de cada mazo, para leerla directo en GitHub.

Uso: python3 scripts/exportar_listas.py
Volvé a correrlo cada vez que cambies data/mazos.json.
"""
import json
import pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
TIPOS = [
    ("normal", "Monstruos normales"),
    ("effect", "Monstruos de efecto"),
    ("ritual", "Rituales"),
    ("spell", "Magias"),
    ("trap", "Trampas"),
    ("fusion", "Extra Deck (Fusión)"),
]


def main():
    with open(ROOT / "data/mazos.json", encoding="utf-8") as f:
        datos = json.load(f)
    mazos = datos["mazos"]
    out = [
        "# Listas de mazos",
        "",
        "Generado con `scripts/exportar_listas.py` a partir de `data/mazos.json`. No lo edites a mano.",
        "",
    ]
    for clave in datos["armados"]:
        m = mazos[clave]
        main = sum(c["q"] for c in m["cards"] if c["part"] == "main")
        extra = sum(c["q"] for c in m["cards"] if c["part"] == "extra")
        out += [f"## {m['name']}", "", f"*{m['sub']}* · Nivel de poder: **{m['lvl']}** · Main {main} · Extra {extra}", ""]
        for tipo, titulo in TIPOS:
            cartas = [c for c in m["cards"] if c["t"] == tipo]
            if not cartas:
                continue
            total = sum(c["q"] for c in cartas)
            out.append(f"**{titulo} ({total})**")
            out.append("")
            for c in cartas:
                extra_txt = f" — prestada de {mazos[c['b']]['name']}" if c.get("b") else ""
                out.append(f"- {c['q']}× {c['n']}{extra_txt}")
            out.append("")
    (ROOT / "docs/MAZOS.md").write_text("\n".join(out), encoding="utf-8")
    print("docs/MAZOS.md actualizado")


if __name__ == "__main__":
    main()
