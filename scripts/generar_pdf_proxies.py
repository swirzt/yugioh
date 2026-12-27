#!/usr/bin/env python3
"""Genera PDFs listos para imprenta de los mazos de Viaje por las Eras.

Características:
  - Python 3 puro (sin dependencias externas): embebe los 431 JPEG originales
    de YGOPRODeck a 350 DPI sin recomprimir (/DCTDecode), deduplicando imágenes
    repetidas entre mazos.
  - En las 8 cartas donde la errata moderna afecta el juego en Goat/GX/Edison
    (Sinister Serpent, Ring of Destruction, Sangan, Future Fusion, Disk Commander,
    Brain Control, Brionac y Goyo Guardian), reemplaza solo el interior del
    recuadro de efecto con texto vectorial nítido y el texto oficial pre-errata
    en inglés, manteniendo el arte, borde, título y stats HD de YGOPRODeck.
  - Por defecto arma hojas A3+ de 320 x 470 mm con grilla 5x5 = 25 cartas
    pegadas a tamaño oficial Yu-Gi-Oh! (59 x 86 mm -> bloque 295 x 430 mm,
    márgenes de 12,5 mm laterales y 20 mm arriba/abajo).
  - Incluye marcas de corte vectoriales en los márgenes (12 cortes rectos de
    guillotina por hoja, sin pisar ninguna carta) y pie de página indicando
    número de hoja y mazos incluidos.

Ejemplos de uso:
  python3 scripts/generar_pdf_proxies.py                  # Todas las eras (43 hojas, 320x470)
  python3 scripts/generar_pdf_proxies.py --era E1         # Solo Etapa 1 · Goat (6 hojas)
  python3 scripts/generar_pdf_proxies.py --por-etapa      # 7 PDFs separados (uno por etapa)
  python3 scripts/generar_pdf_proxies.py --mazo E1A       # Solo un mazo puntual
  python3 scripts/generar_pdf_proxies.py --a4             # Formato A4 (210x297, 3x3)
"""
import argparse
import concurrent.futures
import json
import math
import pathlib
import struct
import time
import urllib.request
import zlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
CACHE_DIR = ROOT / ".cache" / "proxies_en"
OUT_DIR = ROOT / "pdfs"
HEADERS = {"User-Agent": "Mozilla/5.0 (CarpetaDeDuelos/1.0)"}

MM_TO_PT = 72.0 / 25.4
CARD_W_MM = 59.0
CARD_H_MM = 86.0

# Parches vectoriales pre-errata exactos sobre las 8 cartas HD de YGOPRODeck
# cuya errata posterior cambia el funcionamiento en Goat (2005), GX (2007) o Edison (2010).
PRE_ERRATA_PATCHES = {
    "Sinister Serpent": {
        "kind": "effect",
        "bg": (0.942, 0.875, 0.832),
        "fsize": 6.0,
        "lead": 7.0,
        "lines": [
            "During your Standby Phase, if this card is in your",
            "Graveyard: You can return it to your hand.",
        ],
    },
    "Ring of Destruction": {
        "kind": "trap",
        "bg": (0.933, 0.855, 0.898),
        "fsize": 6.0,
        "lead": 7.0,
        "lines": [
            "Target 1 face-up monster on the field; destroy that",
            "target, and if you do, inflict damage to both players",
            "equal to that target's ATK.",
        ],
    },
    "Sangan": {
        "kind": "effect",
        "bg": (0.942, 0.875, 0.832),
        "fsize": 6.0,
        "lead": 7.0,
        "lines": [
            "When this card is sent from the field to the",
            "Graveyard: Add 1 monster with 1500 or less ATK",
            "from your Deck to your hand.",
        ],
    },
    "Future Fusion": {
        "kind": "spell",
        "bg": (0.862, 0.922, 0.906),
        "fsize": 4.65,
        "lead": 5.05,
        "lines": [
            "Reveal 1 Fusion Monster in your Extra Deck and send, from",
            "your Main Deck to the Graveyard, the Fusion Material Monsters",
            "that are listed on that Fusion Monster Card. During your 2nd",
            "Standby Phase after this card's activation, Special Summon 1",
            "of that Fusion Monster from your Extra Deck and target it with",
            "this card. (This Special Summon is treated as a Fusion Summon.)",
            "When this card leaves the field, destroy that target. When that",
            "target is destroyed, destroy this card.",
        ],
    },
    "Destiny HERO - Disk Commander": {
        "kind": "effect",
        "bg": (0.942, 0.875, 0.832),
        "fsize": 6.0,
        "lead": 7.0,
        "lines": [
            "When this card is Special Summoned from the",
            "Graveyard: Draw 2 cards.",
        ],
    },
    "Brain Control": {
        "kind": "spell",
        "bg": (0.862, 0.922, 0.906),
        "fsize": 6.0,
        "lead": 7.0,
        "lines": [
            "Pay 800 Life Points, then target 1 face-up monster",
            "your opponent controls; take control of that target",
            "until the End Phase.",
        ],
    },
    "Brionac, Dragon of the Ice Barrier": {
        "kind": "synchro",
        "bg": (0.935, 0.935, 0.943),
        "fsize": 5.6,
        "lead": 6.4,
        "lines": [
            "1 Tuner + 1 or more non-Tuner monsters",
            "You can discard any number of cards to the Graveyard",
            "to target the same number of cards on the field; return",
            "those targets to the hand.",
        ],
    },
    "Goyo Guardian": {
        "kind": "synchro",
        "bg": (0.935, 0.935, 0.943),
        "fsize": 5.15,
        "lead": 5.65,
        "lines": [
            "1 Tuner + 1 or more non-Tuner monsters",
            "When this card destroys an opponent's monster by battle",
            "and sends it to the Graveyard: You can Special Summon",
            "that monster to your side of the field in Defense Position.",
        ],
    },
}


def parse_jpeg_info(data: bytes):
    """Extrae (width, height, components) desde los marcadores SOF de un JPEG."""
    if len(data) < 4 or data[0:2] != b"\xff\xd8":
        raise ValueError("No es un JPEG válido")
    i = 2
    n = len(data)
    while i + 4 <= n:
        if data[i] != 0xFF:
            i += 1
            continue
        while i < n and data[i] == 0xFF:
            i += 1
        if i >= n:
            break
        marker = data[i]
        i += 1
        if marker in (0xD8, 0xD9, 0x01) or (0xD0 <= marker <= 0xD7):
            continue
        if i + 2 > n:
            break
        length = struct.unpack(">H", data[i : i + 2])[0]
        if marker in (0xC0, 0xC1, 0xC2, 0xC3, 0xC5, 0xC6, 0xC7, 0xC9, 0xCA, 0xCB, 0xCD, 0xCE, 0xCF):
            if i + 8 > n:
                break
            _prec, h, w, comps = struct.unpack(">BHHB", data[i + 2 : i + 8])
            return w, h, comps
        i += length
    raise ValueError("No se encontró marcador SOF en el JPEG")


def ensure_card_image(card_name: str, info: dict) -> pathlib.Path:
    """Devuelve la ruta local del JPEG HD de YGOPRODeck (lo descarga si no está en caché)."""
    cid = str(info["id"])
    dest = CACHE_DIR / f"{cid}.jpg"
    if dest.exists() and dest.stat().st_size > 4000:
        return dest

    url = f"https://images.ygoprodeck.com/images/cards/{cid}.jpg"
    last_err = None
    for attempt in range(4):
        try:
            req = urllib.request.Request(url, headers=HEADERS)
            with urllib.request.urlopen(req, timeout=25) as r:
                data = r.read()
            if len(data) < 4000 or data[:2] != b"\xff\xd8":
                raise ValueError(f"Imagen inválida ({len(data)} bytes)")
            dest.write_bytes(data)
            return dest
        except Exception as e:
            last_err = e
            time.sleep(0.6 * (attempt + 1))
    raise RuntimeError(f"No se pudo descargar {card_name} ({url}): {last_err}")


def pdf_escape_ascii(text: str) -> str:
    """Normaliza texto para fuentes Type1 estándar (WinAnsiEncoding)."""
    raw = text.encode("cp1252", errors="replace").decode("latin1")
    return raw.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")


def patch_overlay_cmds(card_name: str, x: float, y: float, cw: float, ch: float):
    """Genera los comandos PDF vectoriales del recuadro pre-errata si la carta lo requiere."""
    cfg = PRE_ERRATA_PATCHES.get(card_name)
    if not cfg:
        return []

    br, bg, bb = cfg["bg"]
    bx = x + cw * 0.068
    bw = cw * 0.864
    if cfg["kind"] in ("effect", "synchro"):
        by = y + ch * 0.095
        bh = ch * 0.123
    else:
        by = y + ch * 0.064
        bh = ch * 0.181

    fsize = cfg["fsize"]
    lead = cfg["lead"]
    tx = bx + 1.5
    ty = by + bh - fsize - 1.2

    out = [
        f"q {br:.3f} {bg:.3f} {bb:.3f} rg {bx:.4f} {by:.4f} {bw:.4f} {bh:.4f} re f Q",
        "q 0 g",
    ]
    for idx, line in enumerate(cfg["lines"]):
        ly = ty - idx * lead
        out.append(f"BT /F2 {fsize:.2f} Tf {tx:.4f} {ly:.4f} Td ({pdf_escape_ascii(line)}) Tj ET")
    out.append("Q")
    return out


class SimplePdfBuilder:
    """Escritor mínimo de PDF 1.4 con XObjects de imagen deduplicados y vectores exactos."""

    def __init__(self):
        self.objects = []

    def add_obj(self, content: bytes) -> int:
        self.objects.append(content)
        return len(self.objects)

    def add_stream_obj(self, header_dict: str, stream_bytes: bytes) -> int:
        body = (
            f"<< {header_dict} /Length {len(stream_bytes)} >>\nstream\n".encode("latin1")
            + stream_bytes
            + b"\nendstream"
        )
        return self.add_obj(body)

    def build(self, catalog_id: int) -> bytes:
        out = bytearray(b"%PDF-1.4\n%\xe2\xe3\xcf\xd3\n")
        offsets = [0]
        for idx, obj in enumerate(self.objects, start=1):
            offsets.append(len(out))
            out.extend(f"{idx} 0 obj\n".encode("latin1"))
            out.extend(obj)
            out.extend(b"\nendobj\n")

        xref_pos = len(out)
        out.extend(f"xref\n0 {len(self.objects) + 1}\n".encode("latin1"))
        out.extend(b"0000000000 65535 f \n")
        for off in offsets[1:]:
            out.extend(f"{off:010d} 00000 n \n".encode("latin1"))

        out.extend(
            f"trailer\n<< /Size {len(self.objects) + 1} /Root {catalog_id} 0 R >>\n"
            f"startxref\n{xref_pos}\n%%EOF\n".encode("latin1")
        )
        return bytes(out)


def generate_pdf(
    placements,
    img_paths: dict,
    out_path: pathlib.Path,
    page_w_mm: float,
    page_h_mm: float,
    cols: int,
    rows: int,
    gap_mm: float,
    title_label: str,
):
    """Genera un PDF exacto en milímetros con todas las cartas de placements."""
    per_page = cols * rows
    total_pages = math.ceil(len(placements) / per_page)
    page_w_pt = page_w_mm * MM_TO_PT
    page_h_pt = page_h_mm * MM_TO_PT
    card_w_pt = CARD_W_MM * MM_TO_PT
    card_h_pt = CARD_H_MM * MM_TO_PT
    gap_pt = gap_mm * MM_TO_PT

    block_w_pt = cols * card_w_pt + (cols - 1) * gap_pt
    block_h_pt = rows * card_h_pt + (rows - 1) * gap_pt
    margin_x_pt = (page_w_pt - block_w_pt) / 2.0
    margin_y_pt = (page_h_pt - block_h_pt) / 2.0

    if margin_x_pt < 0 or margin_y_pt < 0:
        raise ValueError(
            f"La grilla {cols}x{rows} ({block_w_pt/MM_TO_PT:.1f}x{block_h_pt/MM_TO_PT:.1f} mm) "
            f"no entra en {page_w_mm}x{page_h_mm} mm"
        )

    pdf = SimplePdfBuilder()
    font_sans = pdf.add_obj(b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>")
    font_serif = pdf.add_obj(b"<< /Type /Font /Subtype /Type1 /BaseFont /Times-Roman /Encoding /WinAnsiEncoding >>")

    unique_cards = sorted({p["card"] for p in placements})
    xobj_ids = {}
    xobj_names = {}
    for idx, cname in enumerate(unique_cards, start=1):
        raw = img_paths[cname].read_bytes()
        w, h, comps = parse_jpeg_info(raw)
        cs = "/DeviceRGB" if comps == 3 else ("/DeviceGray" if comps == 1 else "/DeviceCMYK")
        oid = pdf.add_stream_obj(
            f"/Type /XObject /Subtype /Image /Width {w} /Height {h} "
            f"/ColorSpace {cs} /BitsPerComponent 8 /Filter /DCTDecode",
            raw,
        )
        xobj_ids[cname] = oid
        xobj_names[cname] = f"Im{idx}"

    pages_placeholder_idx = len(pdf.objects)
    pages_obj_id = pdf.add_obj(b"")
    page_obj_ids = []

    tick_gap_pt = 2.0 * MM_TO_PT
    tick_len_pt = min(6.0 * MM_TO_PT, max(2.5 * MM_TO_PT, min(margin_x_pt, margin_y_pt) - tick_gap_pt - 1.5 * MM_TO_PT))

    for p_idx in range(total_pages):
        slice_items = placements[p_idx * per_page : (p_idx + 1) * per_page]
        cmds = []
        used_on_page = set()

        for slot, item in enumerate(slice_items):
            r = slot // cols
            c = slot % cols
            x = margin_x_pt + c * (card_w_pt + gap_pt)
            y = margin_y_pt + (rows - 1 - r) * (card_h_pt + gap_pt)
            cname = item["card"]
            used_on_page.add(cname)
            im_name = xobj_names[cname]
            cmds.append(f"q {card_w_pt:.4f} 0 0 {card_h_pt:.4f} {x:.4f} {y:.4f} cm /{im_name} Do Q")
            cmds.extend(patch_overlay_cmds(cname, x, y, card_w_pt, card_h_pt))

        # Marcas de corte vectoriales en los márgenes exteriores
        cmds.append("q 0.35 w 0.35 G")
        x_cuts = set()
        for c in range(cols):
            x0 = margin_x_pt + c * (card_w_pt + gap_pt)
            x_cuts.add(round(x0, 4))
            x_cuts.add(round(x0 + card_w_pt, 4))
        for xc in sorted(x_cuts):
            y_bot_start = margin_y_pt - tick_gap_pt
            y_bot_end = max(2.0, y_bot_start - tick_len_pt)
            cmds.append(f"{xc:.4f} {y_bot_start:.4f} m {xc:.4f} {y_bot_end:.4f} l S")
            y_top_start = margin_y_pt + block_h_pt + tick_gap_pt
            y_top_end = min(page_h_pt - 2.0, y_top_start + tick_len_pt)
            cmds.append(f"{xc:.4f} {y_top_start:.4f} m {xc:.4f} {y_top_end:.4f} l S")

        y_cuts = set()
        for r in range(rows):
            y0 = margin_y_pt + r * (card_h_pt + gap_pt)
            y_cuts.add(round(y0, 4))
            y_cuts.add(round(y0 + card_h_pt, 4))
        for yc in sorted(y_cuts):
            x_l_start = margin_x_pt - tick_gap_pt
            x_l_end = max(2.0, x_l_start - tick_len_pt)
            cmds.append(f"{x_l_start:.4f} {yc:.4f} m {x_l_end:.4f} {yc:.4f} l S")
            x_r_start = margin_x_pt + block_w_pt + tick_gap_pt
            x_r_end = min(page_w_pt - 2.0, x_r_start + tick_len_pt)
            cmds.append(f"{x_r_start:.4f} {yc:.4f} m {x_r_end:.4f} {yc:.4f} l S")
        cmds.append("Q")

        # Pie de página con número de hoja y mazos incluidos
        deck_summary = []
        for item in slice_items:
            tag = f"{item['deck_id']} {item['deck_name']}"
            if deck_summary and deck_summary[-1][0] == tag:
                deck_summary[-1][1] += 1
            else:
                deck_summary.append([tag, 1])
        summary_str = " + ".join(f"{tag} ({cnt})" for tag, cnt in deck_summary)
        footer = (
            f"Hoja {p_idx + 1:02d}/{total_pages:02d}  |  {int(page_w_mm)}x{int(page_h_mm)} mm  |  "
            f"Cartas 59x86 mm  |  {title_label}: {summary_str}"
        )
        footer_y = max(4.0 * MM_TO_PT, (margin_y_pt - tick_gap_pt - tick_len_pt) * 0.45)
        cmds.append(
            f"BT /F1 7.5 Tf 0.35 g {margin_x_pt:.4f} {footer_y:.4f} Td ({pdf_escape_ascii(footer)}) Tj ET"
        )

        content_bytes = zlib.compress("\n".join(cmds).encode("latin1"), level=6)
        content_id = pdf.add_stream_obj("/Filter /FlateDecode", content_bytes)

        xobj_dict = " ".join(f"/{xobj_names[c]} {xobj_ids[c]} 0 R" for c in sorted(used_on_page))
        page_dict = (
            f"<< /Type /Page /Parent {pages_obj_id} 0 R "
            f"/MediaBox [0 0 {page_w_pt:.4f} {page_h_pt:.4f}] "
            f"/Resources << /Font << /F1 {font_sans} 0 R /F2 {font_serif} 0 R >> /XObject << {xobj_dict} >> >> "
            f"/Contents {content_id} 0 R >>"
        ).encode("latin1")
        page_obj_ids.append(pdf.add_obj(page_dict))

    kids = " ".join(f"{pid} 0 R" for pid in page_obj_ids)
    pdf.objects[pages_placeholder_idx] = (
        f"<< /Type /Pages /Kids [ {kids} ] /Count {len(page_obj_ids)} >>".encode("latin1")
    )
    catalog_id = pdf.add_obj(f"<< /Type /Catalog /Pages {pages_obj_id} 0 R >>".encode("latin1"))

    out_path.parent.mkdir(parents=True, exist_ok=True)
    pdf_bytes = pdf.build(catalog_id)
    out_path.write_bytes(pdf_bytes)
    mb = len(pdf_bytes) / (1024 * 1024)
    print(f"PDF generado: {out_path} ({total_pages} hojas, {len(placements)} cartas, {mb:.2f} MB)")


def build_placements(mazos_doc, era_filter=None, deck_filter=None):
    placements = []
    for era in mazos_doc["eras"]:
        if era_filter and era["id"] not in era_filter:
            continue
        for dk in era["mazos"]:
            if deck_filter and dk not in deck_filter:
                continue
            d = mazos_doc["mazos"][dk]
            for c in d["cards"]:
                for _ in range(c["q"]):
                    placements.append(
                        {
                            "card": c["n"],
                            "deck_id": dk,
                            "deck_name": d["name"],
                            "era_id": era["id"],
                            "part": c["part"],
                        }
                    )
    return placements


def main():
    ap = argparse.ArgumentParser(description="Generador de PDFs de proxies listos para imprenta.")
    ap.add_argument("--ancho", type=float, default=320.0, help="Ancho de hoja en mm (default: 320)")
    ap.add_argument("--alto", type=float, default=470.0, help="Alto de hoja en mm (default: 470)")
    ap.add_argument("--cols", type=int, default=5, help="Columnas por hoja (default: 5)")
    ap.add_argument("--rows", type=int, default=5, help="Filas por hoja (default: 5)")
    ap.add_argument("--gap", type=float, default=0.0, help="Separación entre cartas en mm (default: 0)")
    ap.add_argument("--a4", action="store_true", help="Atajo para papel A4 (210x297 mm, 3x3, gap 1 mm)")
    ap.add_argument("--era", type=str, help="Filtrar por etapa(s), ej: E1 o E1,E2")
    ap.add_argument("--mazo", type=str, help="Filtrar por mazo(s), ej: E1A o E1A,E1B")
    ap.add_argument("--por-etapa", action="store_true", help="Genera 7 PDFs separados (uno por etapa)")
    ap.add_argument("--salida", type=str, help="Ruta de archivo PDF de salida personalizado")
    args = ap.parse_args()

    if args.a4:
        args.ancho, args.alto, args.cols, args.rows, args.gap = 210.0, 297.0, 3, 3, 1.0

    mazos_doc = json.loads((ROOT / "data/eras/mazos.json").read_text(encoding="utf-8"))
    cartas_map = json.loads((ROOT / "data/eras/cartas.json").read_text(encoding="utf-8"))["cartas"]
    CACHE_DIR.mkdir(parents=True, exist_ok=True)

    era_filter = set(x.strip().upper() for x in args.era.split(",")) if args.era else None
    deck_filter = set(x.strip().upper() for x in args.mazo.split(",")) if args.mazo else None

    if args.por_etapa:
        jobs = []
        for era in mazos_doc["eras"]:
            if era_filter and era["id"] not in era_filter:
                continue
            pl = build_placements(mazos_doc, era_filter={era["id"]})
            slug = era["id"].lower()
            out = OUT_DIR / f"proxies-{slug}-{int(args.ancho)}x{int(args.alto)}.pdf"
            jobs.append((pl, out, era["nombre"]))
    else:
        pl = build_placements(mazos_doc, era_filter=era_filter, deck_filter=deck_filter)
        if not pl:
            raise SystemExit("No se encontraron cartas con ese filtro.")
        if args.salida:
            out = pathlib.Path(args.salida)
        elif deck_filter:
            tag = "-".join(sorted(deck_filter)).lower()
            out = OUT_DIR / f"proxies-{tag}-{int(args.ancho)}x{int(args.alto)}.pdf"
        elif era_filter:
            tag = "-".join(sorted(era_filter)).lower()
            out = OUT_DIR / f"proxies-{tag}-{int(args.ancho)}x{int(args.alto)}.pdf"
        else:
            out = OUT_DIR / f"proxies-todas-las-eras-{int(args.ancho)}x{int(args.alto)}.pdf"
        jobs = [(pl, out, "Viaje por las Eras")]

    needed_cards = sorted({p["card"] for pl, _, _ in jobs for p in pl})
    patched_cnt = sum(1 for n in needed_cards if n in PRE_ERRATA_PATCHES)
    print(f"Asegurando {len(needed_cards)} imágenes HD de YGOPRODeck ({patched_cnt} con texto pre-errata vectorial)...")

    img_paths = {}
    with concurrent.futures.ThreadPoolExecutor(max_workers=8) as ex:
        futs = {ex.submit(ensure_card_image, n, cartas_map[n]): n for n in needed_cards}
        done = 0
        for fut in concurrent.futures.as_completed(futs):
            n = futs[fut]
            img_paths[n] = fut.result()
            done += 1
            if done % 100 == 0 or done == len(needed_cards):
                print(f"  {done}/{len(needed_cards)} listas...")

    for pl, out, label in jobs:
        generate_pdf(
            pl,
            img_paths,
            out,
            args.ancho,
            args.alto,
            args.cols,
            args.rows,
            args.gap,
            label,
        )


if __name__ == "__main__":
    main()
