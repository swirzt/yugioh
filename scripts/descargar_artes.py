#!/usr/bin/env python3
"""Descarga los dibujos centrales recortados (cards_cropped) de YGOPRODeck
para todas las cartas usadas en los mazos, incluyendo artes alternos,
y actualiza el campo 'artes' en data/cartas.json.

Uso: python3 scripts/descargar_artes.py
Solo descarga las imágenes que todavía no existen en assets/art/.
"""
import concurrent.futures
import json
import pathlib
import time
import urllib.parse
import urllib.request

ROOT = pathlib.Path(__file__).resolve().parent.parent
ART_DIR = ROOT / "assets/art"
CARTAS_PATH = ROOT / "data/cartas.json"
HEADERS = {"User-Agent": "Mozilla/5.0 (CarpetaDeDuelos/1.0)"}

# Arte clásico preferido primero para cartas icónicas (si existe en la lista de YGOPRODeck)
PREFER_FIRST = {
    "Blue-Eyes White Dragon": "89631139",      # LOB clásico
    "Dark Magician": "46986414",               # SDY / LOB clásico
    "Dark Magician Girl": "38033121",          # MFC clásico
    "Red-Eyes Black Dragon": "74677422",       # LOB / SDJ clásico
    "Summoned Skull": "70781052",              # MRD clásico
    "Blue-Eyes Ultimate Dragon": "23995346",   # clásico
    "Dark Paladin": "98502113",                # MFC clásico
    "Kuriboh": "40640057",                     # MRD clásico
    "Monster Reborn": "83764718",              # LOB occidental clásico (con ankh como 2do arte)
    "Polymerization": "24094653",              # LOB clásico
    "Jinzo": "77585513",                       # PSV clásico
    "Buster Blader": "78193831",               # PSV clásico
    "XYZ-Dragon Cannon": "91998119",           # MFC clásico
}


def fetch_card_images(names):
    """Consulta la API de YGOPRODeck por bloques y devuelve {name: [(id, cropped_url), ...]}."""
    result = {}
    for i in range(0, len(names), 40):
        chunk = names[i : i + 40]
        url = "https://db.ygoprodeck.com/api/v7/cardinfo.php?" + urllib.parse.urlencode(
            {"name": "|".join(chunk)}
        )
        req = urllib.request.Request(url, headers=HEADERS)
        with urllib.request.urlopen(req, timeout=25) as r:
            for card in json.loads(r.read().decode("utf-8"))["data"]:
                imgs = []
                seen = set()
                for im in card.get("card_images", []):
                    cid = str(im["id"])
                    if cid in seen:
                        continue
                    seen.add(cid)
                    crop = im.get("image_url_cropped") or f"https://images.ygoprodeck.com/images/cards_cropped/{cid}.jpg"
                    imgs.append((cid, crop))
                result[card["name"]] = imgs
    return result


def download_one(item):
    cid, url = item
    dest = ART_DIR / f"{cid}.jpg"
    if dest.exists() and dest.stat().st_size > 1000:
        return ("skip", cid, dest.stat().st_size)
    last_err = None
    for attempt in range(3):
        try:
            req = urllib.request.Request(url, headers=HEADERS)
            with urllib.request.urlopen(req, timeout=25) as r:
                data = r.read()
            if len(data) < 1000:
                raise ValueError(f"Respuesta demasiado chica ({len(data)} bytes)")
            dest.write_bytes(data)
            return ("ok", cid, len(data))
        except Exception as e:
            last_err = e
            time.sleep(0.8 * (attempt + 1))
    return ("err", cid, str(last_err))


def main():
    ART_DIR.mkdir(parents=True, exist_ok=True)
    doc = json.loads(CARTAS_PATH.read_text(encoding="utf-8"))
    cartas = doc["cartas"]
    names = sorted(cartas.keys())

    print(f"Consultando YGOPRODeck para {len(names)} cartas...")
    images_by_name = fetch_card_images(names)

    to_download = {}
    alt_count = 0
    for name in names:
        imgs = images_by_name.get(name, [])
        if not imgs:
            raise RuntimeError(f"No se encontraron imágenes para {name}")
        ids = [cid for cid, _ in imgs]
        pref = PREFER_FIRST.get(name)
        if pref and pref in ids:
            ids = [pref] + [x for x in ids if x != pref]
        elif cartas[name].get("id") in ids:
            cur = cartas[name]["id"]
            ids = [cur] + [x for x in ids if x != cur]
        cartas[name]["id"] = ids[0]
        cartas[name]["artes"] = ids
        if len(ids) > 1:
            alt_count += 1
        for cid, url in imgs:
            to_download[cid] = url

    print(f"Total de artes a asegurar: {len(to_download)} ({alt_count} cartas con arte alterno).")
    ok = skip = err = 0
    total_bytes = 0
    with concurrent.futures.ThreadPoolExecutor(max_workers=6) as ex:
        for status, cid, info in ex.map(download_one, to_download.items()):
            if status == "ok":
                ok += 1
                total_bytes += info
            elif status == "skip":
                skip += 1
                total_bytes += info
            else:
                err += 1
                print(f"ERROR descargando {cid}: {info}")

    if err:
        raise SystemExit(f"Fallaron {err} descargas.")

    CARTAS_PATH.write_text(
        json.dumps(doc, indent=2, ensure_ascii=False) + "\n",
        encoding="utf-8",
    )
    mb = total_bytes / (1024 * 1024)
    print(f"Listo: {ok} descargadas, {skip} ya existían. Tamaño total en assets/art/: {mb:.2f} MB.")


if __name__ == "__main__":
    main()
