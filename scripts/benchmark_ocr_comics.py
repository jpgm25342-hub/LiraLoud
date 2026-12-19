"""
Benchmark de motores OCR (ONNX CPU) guiados por globos RT-DETR INT8
para cómics y mangas en Inglés, Español (Latino) y Japonés.

Compara 5 configuraciones:
  1. actual_por_globo_latin     : Flujo actual (RapidOCR por cada globo con det_limit_side_len=1920, latin_v5)
  2. una_pasada_latin_v5        : 1 sola pasada DBNet v4 en la página + rec latin_v5 asignado a globos RT-DETR
  3. una_pasada_en_v5           : 1 sola pasada DBNet v4 + rec en_PP-OCRv5_mobile (7.5 MB)
  4. una_pasada_server_v5_rec   : 1 sola pasada DBNet v4 + rec PP-OCRv5_server (80.6 MB, EN/ES/JP)
  5. una_pasada_server_v5_full  : 1 sola pasada PP-OCRv5_server_det + PP-OCRv5_server_rec

Guarda el reporte en `benchmark_comics_resultados/REPORTE_OCR_COMICS.md`.
"""

import os
import re
import sys
import time
from typing import Any, Dict, List, Optional, Tuple

import cv2
import numpy as np
import pymupdf as fitz
from PIL import Image, ImageDraw, ImageFont
from rapidocr_onnxruntime import RapidOCR

ROOT_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
if ROOT_DIR not in sys.path:
    sys.path.insert(0, ROOT_DIR)

from backend.documento.comic_layout_engine import (
    detectar_globos_comic,
    ordenar_lineas_en_globo,
)

OUT_DIR = os.path.join(ROOT_DIR, "benchmark_comics_resultados")
OCR_MODELS_DIR = os.path.join(OUT_DIR, "modelos_ocr")
REPORTE_PATH = os.path.join(OUT_DIR, "REPORTE_OCR_COMICS.md")


def renderizar_pdf_rgb(pdf_path: str, page_idx: int, dpi: int = 150) -> np.ndarray:
    doc = fitz.open(pdf_path)
    try:
        page = doc[min(page_idx, len(doc) - 1)]
        pix = page.get_pixmap(dpi=dpi, alpha=False)
        img = np.frombuffer(pix.samples, dtype=np.uint8).reshape((pix.height, pix.width, pix.n))
        if pix.n == 4:
            img = cv2.cvtColor(img, cv2.COLOR_RGBA2RGB)
        elif pix.n == 1:
            img = cv2.cvtColor(img, cv2.COLOR_GRAY2RGB)
        return img.copy()
    finally:
        doc.close()


def crear_pagina_sintetica_jp_y_es() -> Tuple[np.ndarray, np.ndarray]:
    """Genera 2 páginas sintéticas limpias con globos de cómic en Español (ALL CAPS + tildes/ñ) y Japonés."""
    # 1. Español cómic (ALL CAPS + ¿¡ñáéíóú)
    img_es = Image.new("RGB", (900, 1200), (235, 235, 240))
    draw = ImageDraw.Draw(img_es)
    try:
        font_es = ImageFont.truetype("C:/Windows/Fonts/comicbd.ttf", 28)
    except Exception:
        font_es = ImageFont.load_default()

    globos_es = [
        ((40, 50, 420, 260), "¡NO PUEDO CREER\nQUE HAYAS VENIDO\nHASTA AQUÍ, NIÑO!"),
        ((460, 70, 860, 290), "¿CREÍSTE QUE ME\nQUEDARÍA QUIETO\nVIENDO CÓMO CAÍA?"),
        ((80, 420, 520, 650), "¡ES HORA DE QUE\nCONOZCAS EL VERDADERO\nPODER DE LA MAGIA!"),
        ((380, 760, 840, 1020), "MAÑANA SERÁ UN DÍA\nDIFÍCIL... PERO NO\nNOS RENDIREMOS JAMÁS."),
    ]
    for (x1, y1, x2, y2), txt in globos_es:
        draw.ellipse((x1, y1, x2, y2), fill=(255, 255, 255), outline=(15, 15, 15), width=4)
        draw.multiline_text((x1 + 45, y1 + 55), txt, fill=(10, 10, 10), font=font_es, align="center", spacing=8)

    # 2. Japonés manga (horizontal + vertical en globos)
    img_jp = Image.new("RGB", (900, 1200), (235, 235, 240))
    draw_jp = ImageDraw.Draw(img_jp)
    font_jp = None
    for fpath in ["C:/Windows/Fonts/meiryob.ttc", "C:/Windows/Fonts/YuGothB.ttc", "C:/Windows/Fonts/msgothic.ttc"]:
        if os.path.exists(fpath):
            font_jp = ImageFont.truetype(fpath, 30)
            break
    if font_jp is None:
        font_jp = ImageFont.load_default()

    # Globos japoneses (2 horizontales y 2 verticales)
    draw_jp.ellipse((460, 50, 860, 260), fill=(255, 255, 255), outline=(15, 15, 15), width=4)
    draw_jp.multiline_text((510, 105), "おい、待てよ！\nどこへ行くんだ？", fill=(10, 10, 10), font=font_jp, spacing=10)

    draw_jp.ellipse((40, 80, 430, 290), fill=(255, 255, 255), outline=(15, 15, 15), width=4)
    draw_jp.multiline_text((90, 135), "絶対に諦めない。\n俺が勝つんだ！", fill=(10, 10, 10), font=font_jp, spacing=10)

    # Vertical japonés (clásico manga)
    draw_jp.ellipse((520, 400, 820, 860), fill=(255, 255, 255), outline=(15, 15, 15), width=4)
    for col_i, col_txt in enumerate(["魔法の", "力が", "目覚める"]):
        cx = 710 - col_i * 55
        for row_i, ch in enumerate(col_txt):
            draw_jp.text((cx, 470 + row_i * 42), ch, fill=(10, 10, 10), font=font_jp)

    draw_jp.ellipse((100, 460, 420, 920), fill=(255, 255, 255), outline=(15, 15, 15), width=4)
    for col_i, col_txt in enumerate(["ここは", "危険だ", "逃げろ"]):
        cx = 300 - col_i * 55
        for row_i, ch in enumerate(col_txt):
            draw_jp.text((cx, 530 + row_i * 42), ch, fill=(10, 10, 10), font=font_jp)

    return np.array(img_es), np.array(img_jp)


def asignar_lineas_a_globos(ocr_res: list, globos: List[Dict[str, Any]]) -> List[str]:
    """Asigna cada línea OCR detectada en 1 sola pasada al globo RT-DETR que la contiene."""
    if not ocr_res or not globos:
        return []
    cubetas: List[list] = [[] for _ in globos]
    for item in ocr_res:
        pts = item[0]
        cx = sum(p[0] for p in pts) / 4.0
        cy = sum(p[1] for p in pts) / 4.0
        mejor_idx = -1
        for idx, g in enumerate(globos):
            if (g["x1"] - 8) <= cx <= (g["x2"] + 8) and (g["y1"] - 8) <= cy <= (g["y2"] + 8):
                mejor_idx = idx
                break
        if mejor_idx >= 0:
            cubetas[mejor_idx].append(item)

    textos_globos = []
    for lineas in cubetas:
        if not lineas:
            continue
        ord_l = ordenar_lineas_en_globo(lineas)
        txt = " ".join(str(it[1]).strip() for it in ord_l if str(it[1]).strip())
        if txt:
            textos_globos.append(txt)
    return textos_globos


def correr_por_globo(engine: RapidOCR, img_bgr: np.ndarray, globos: List[Dict[str, Any]]) -> Tuple[List[str], float]:
    h, w = img_bgr.shape[:2]
    textos = []
    t0 = time.perf_counter()
    for g in globos:
        x1, y1 = max(0, int(g["x1"]) - 4), max(0, int(g["y1"]) - 4)
        x2, y2 = min(w, int(g["x2"]) + 4), min(h, int(g["y2"]) + 4)
        crop = img_bgr[y1:y2, x1:x2]
        if crop.size == 0 or crop.shape[0] < 10 or crop.shape[1] < 10:
            continue
        crop = cv2.copyMakeBorder(crop, 12, 12, 12, 12, cv2.BORDER_CONSTANT, value=(255, 255, 255))
        res, _ = engine(crop)
        if res:
            ord_l = ordenar_lineas_en_globo(res)
            txt = " ".join(str(it[1]).strip() for it in ord_l if str(it[1]).strip())
            if txt:
                textos.append(txt)
    return textos, (time.perf_counter() - t0) * 1000.0


def correr_una_pasada(engine: RapidOCR, img_bgr: np.ndarray, globos: List[Dict[str, Any]]) -> Tuple[List[str], float]:
    t0 = time.perf_counter()
    res, _ = engine(img_bgr)
    ms = (time.perf_counter() - t0) * 1000.0
    textos = asignar_lineas_a_globos(res or [], globos)
    return textos, ms


def _levenshtein(seq_a: list, seq_b: list) -> int:
    n, m = len(seq_a), len(seq_b)
    if n == 0:
        return m
    if m == 0:
        return n
    prev = list(range(m + 1))
    for i in range(1, n + 1):
        curr = [i] + [0] * m
        ai = seq_a[i - 1]
        for j in range(1, m + 1):
            cost = 0 if ai == seq_b[j - 1] else 1
            curr[j] = min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost)
        prev = curr
    return prev[m]


def _norm_words(txt: str) -> List[str]:
    limpio = re.sub(r"([A-Za-zÁÉÍÓÚÜÑáéíóúüñ]{2,})-\s+([A-Za-zÁÉÍÓÚÜÑáéíóúüñ]{2,})", r"\1\2", txt)
    limpio = re.sub(r"[^A-Za-z0-9ÁÉÍÓÚÜÑáéíóúüñ'’]+", " ", limpio.upper()).strip()
    return [w.replace("’", "'") for w in limpio.split() if w]


def _norm_chars(txt: str, es_cjk: bool = False) -> List[str]:
    if es_cjk:
        return [c for c in txt if not c.isspace() and c not in "、。！？!?.,…・"]
    return list(" ".join(_norm_words(txt)))


def calcular_precision(pred_textos: List[str], gt_texto: str, es_cjk: bool = False) -> Tuple[float, float]:
    """Devuelve (word_acc_pct, char_acc_pct) usando distancia de Levenshtein (1 - WER / 1 - CER)."""
    pred_join = " ".join(pred_textos)
    gt_chars = _norm_chars(gt_texto, es_cjk=es_cjk)
    pr_chars = _norm_chars(pred_join, es_cjk=es_cjk)
    cer = _levenshtein(gt_chars, pr_chars) / max(1, len(gt_chars))
    char_acc = max(0.0, (1.0 - cer) * 100.0)

    if es_cjk:
        # En japonés sin espacios, la unidad léxica de referencia es el carácter
        return char_acc, char_acc

    gt_words = _norm_words(gt_texto)
    pr_words = _norm_words(pred_join)
    wer = _levenshtein(gt_words, pr_words) / max(1, len(gt_words))
    word_acc = max(0.0, (1.0 - wer) * 100.0)
    return word_acc, char_acc


def main():
    print("Cargando motores OCR PP-OCRv5...")
    latin_rec = os.path.join(OCR_MODELS_DIR, "latin_rec.onnx")
    latin_dict = os.path.join(OCR_MODELS_DIR, "latin_dict.txt")
    en_rec = os.path.join(OCR_MODELS_DIR, "en_rec.onnx")
    en_dict = os.path.join(OCR_MODELS_DIR, "en_dict.txt")
    cjk_rec = os.path.join(OCR_MODELS_DIR, "cjk_v5_rec.onnx")
    cjk_dict = os.path.join(OCR_MODELS_DIR, "cjk_v5_dict.txt")
    v5_det = os.path.join(OCR_MODELS_DIR, "v5_det.onnx")

    common = {
        "use_cls": False,
        "det_db_thresh": 0.2,
        "det_db_box_thresh": 0.25,
        "text_score": 0.3,
        "intra_op_num_threads": 4,
    }
    eng_actual = RapidOCR(det_limit_side_len=1920, rec_model_path=latin_rec, rec_keys_path=latin_dict, **common)
    eng_latin_1p = RapidOCR(det_limit_side_len=1600, rec_model_path=latin_rec, rec_keys_path=latin_dict, **common)
    eng_en_1p = RapidOCR(det_limit_side_len=1600, rec_model_path=en_rec, rec_keys_path=en_dict, **common)
    eng_srv_rec = RapidOCR(det_limit_side_len=1600, rec_model_path=cjk_rec, rec_keys_path=cjk_dict, **common)
    eng_srv_full = RapidOCR(
        det_limit_side_len=1600,
        det_model_path=v5_det,
        rec_model_path=cjk_rec,
        rec_keys_path=cjk_dict,
        **common,
    )

    img_es_sint, img_jp_sint = crear_pagina_sintetica_jp_y_es()

    casos = [
        {
            "nombre": "Invincible p.3 (Inglés Cómic Color)",
            "img_rgb": renderizar_pdf_rgb(os.path.join(ROOT_DIR, "libros_biblioteca", "archive_20210523_20210523_0901_Invincible_Comic.pdf"), 2, dpi=150),
            "dir": "ltr",
            "es_cjk": False,
            "gt": (
                "I'VE BEEN PRETTY NERVOUS ABOUT THIS. "
                "YOU HAVE NO IDEA HOW GOOD IT FEELS TO FINALLY GET THAT OFF MY CHEST. I'M SO HAPPY YOU'RE TAKING THIS SO WELL. "
                "TELL ME EVERYTHING. YOU HAVE TO TELL ME EVERYTHING. "
                "NO--I WANT TO KNOW HOW EVERYTHING HAPPENED... I WANT TO KNOW ALL ABOUT YOU. I WANT TO KNOW IT ALL. "
                "MY BOYFRIEND IS A SUPERHERO. I CAN'T BELIEVE HOW UNBELIEVABLY COOL THAT IS. I'M STILL IN SHOCK. "
                "THE BEGINNING? IT'S KIND OF LATE ALREADY. ARE YOU SURE YOU WANT ME TO TELL YOU THE WHOLE STORY TONIGHT? "
                "EVERYTHING? YOU'VE SEEN MOST OF IT ON THE NEWS. YOU KNOW ME--THE SUPERHERO STUFF IS ALL TELEVISED. "
                "START FROM THE BEGINNING. "
                "MARK, LISTEN TO ME. MY BOYFRIEND, YOU, JUST REVEALED TO ME HE'S A SUPERHERO. I DON'T THINK THERE'S ANY DANGER OF ME SLEEPING AT ALL TONIGHT. LET ALONE ANY TIME SOON. "
                "TELL ME. RIGHT NOW. THE WHOLE STORY. "
                "OKAY--UNDERSTOOD. WILL DO. JUST LET ME FIGURE OUT WHERE TO START. "
                "MARK. START AT THE BEGINNING. "
                "OKAY--LET ME REPHRASE. I'M TRYING TO FIGURE OUT WHAT THE BEGINNING IS. "
                "CUT ME SOME SLACK OKAY? I'VE NEVER ACTUALLY SAT DOWN AND TOLD THIS STORY BEFORE."
            ),
        },
        {
            "nombre": "Witch Hat Atelier p.4 (Inglés Manga B&N)",
            "img_rgb": renderizar_pdf_rgb(os.path.join(ROOT_DIR, "libros_biblioteca", "archive_witch-hat-atelier-manga_Witch_Hat_Atelier_Manga.pdf"), 3, dpi=150),
            "dir": "rtl",
            "es_cjk": False,
            "gt": (
                "OUTSIDE OF THE ORDER, I AM ONE OF THE WISE, BETTER KNOWN AS THE WISE IN PRINCIPLES. "
                "I DON'T BELIEVE WE'VE EVER HAD THE PLEASURE OF MEETING, HAVE WE, COCO? "
                "YOU'RE ONE OF THE WISE?! "
                "LIKE MASTER BELDARUIT AND ENGENDALE? "
                "ENGENDALE? "
                "FOR UNDISCLOSED REASONS, HE HAS BEEN... REPLACED. "
                "UM, LET ME EXPLAIN... "
                "I'M CURIOUS AS TO WHY YOU'D MENTION HIM NOW?"
            ),
        },
        {
            "nombre": "Prueba Cómic Español (ALL CAPS + ¿¡ñáéíóú)",
            "img_rgb": img_es_sint,
            "dir": "ltr",
            "es_cjk": False,
            "gt": (
                "¡NO PUEDO CREER QUE HAYAS VENIDO HASTA AQUÍ, NIÑO! "
                "¿CREÍSTE QUE ME QUEDARÍA QUIETO VIENDO CÓMO CAÍA? "
                "¡ES HORA DE QUE CONOZCAS EL VERDADERO PODER DE LA MAGIA! "
                "MAÑANA SERÁ UN DÍA DIFÍCIL... PERO NO NOS RENDIREMOS JAMÁS."
            ),
        },
        {
            "nombre": "Prueba Manga Japonés (Horizontal + Vertical)",
            "img_rgb": img_jp_sint,
            "dir": "rtl",
            "es_cjk": True,
            "gt": "おい、待てよ！どこへ行くんだ？絶対に諦めない。俺が勝つんだ！魔法の力が目覚めるここは危険だ逃げろ",
        },
    ]

    configs = [
        ("1. Actual (por globo, latin_v5)", "por_globo", eng_actual, "7.5 MB"),
        ("2. 1-Pasada + latin_PP-OCRv5", "una_pasada", eng_latin_1p, "7.5 MB"),
        ("3. 1-Pasada + en_PP-OCRv5", "una_pasada", eng_en_1p, "7.5 MB"),
        ("4. 1-Pasada + PP-OCRv5_server_rec (EN/ES/JP)", "una_pasada", eng_srv_rec, "80.6 MB"),
        ("5. 1-Pasada + PP-OCRv5_server_det+rec", "una_pasada", eng_srv_full, "164.5 MB"),
    ]

    # Warmup
    dummy = np.full((200, 200, 3), 255, dtype=np.uint8)
    for _, _, eng, _ in configs:
        eng(dummy)

    tiempos_por_cfg: Dict[str, List[float]] = {c[0]: [] for c in configs}
    wacc_lat_en_por_cfg: Dict[str, List[float]] = {c[0]: [] for c in configs}
    cacc_lat_en_por_cfg: Dict[str, List[float]] = {c[0]: [] for c in configs}
    jp_acc_por_cfg: Dict[str, List[float]] = {c[0]: [] for c in configs}

    md_lines = [
        "# Benchmark de OCR en Comics y Manga (Velocidad + Exactitud %)",
        "",
        "Todas las pruebas usan **RT-DETR INT8** para aislar y ordenar globos, y miden velocidad + **% de palabras correctas (`1 - WER`)** y **% de caracteres correctos (`1 - CER`)** contra ground truth.",
        "",
    ]

    detalle_md = []
    for caso in casos:
        img_rgb = caso["img_rgb"]
        img_bgr = cv2.cvtColor(img_rgb, cv2.COLOR_RGB2BGR)
        t_det = time.perf_counter()
        globos = detectar_globos_comic(img_rgb, direccion=caso["dir"])
        det_ms = (time.perf_counter() - t_det) * 1000.0
        print(f"\n=== {caso['nombre']} (RT-DETR: {det_ms:.0f}ms, {len(globos)} globos) ===")

        detalle_md.append(f"## {caso['nombre']}")
        detalle_md.append(f"- RT-DETR INT8: **{det_ms:.0f} ms**, **{len(globos)} globos** (`{caso['dir'].upper()}`)")
        detalle_md.append("")
        detalle_md.append("| Configuracion OCR | Tiempo OCR | Palabras OK (%) | Caracteres OK (%) | Globos | Muestra |")
        detalle_md.append("|---|---:|---:|---:|---:|---|")

        for nombre_cfg, modo, eng, _peso in configs:
            if modo == "por_globo":
                textos, ms = correr_por_globo(eng, img_bgr, globos)
            else:
                textos, ms = correr_una_pasada(eng, img_bgr, globos)
            w_acc, c_acc = calcular_precision(textos, caso["gt"], es_cjk=caso["es_cjk"])
            tiempos_por_cfg[nombre_cfg].append(ms)
            if caso["es_cjk"]:
                jp_acc_por_cfg[nombre_cfg].append(c_acc)
            else:
                wacc_lat_en_por_cfg[nombre_cfg].append(w_acc)
                cacc_lat_en_por_cfg[nombre_cfg].append(c_acc)
            muestra = " / ".join(textos[:2]).replace("|", " ").replace("\n", " ")[:140]
            print(f"  {nombre_cfg:44s} | {ms:6.0f} ms | W:{w_acc:5.1f}% C:{c_acc:5.1f}% | {len(textos):2d}/{len(globos):2d}")
            detalle_md.append(f"| {nombre_cfg} | **{ms:.0f} ms** | **{w_acc:.1f}%** | {c_acc:.1f}% | {len(textos)}/{len(globos)} | {muestra} |")
        detalle_md.append("")

    md_lines += [
        "## Resumen Global: Velocidad + Exactitud (%)",
        "",
        "| Configuracion OCR | Peso | Promedio OCR | Aceleracion | Palabras OK (EN/ES) | Caracteres OK (EN/ES) | Exactitud JP (Horiz+Vert) |",
        "|---|---:|---:|---:|---:|---:|---:|",
    ]
    base_avg = float(np.mean(tiempos_por_cfg[configs[0][0]]))
    for nombre_cfg, _, _, peso in configs:
        avg_ms = float(np.mean(tiempos_por_cfg[nombre_cfg]))
        speedup = base_avg / max(1.0, avg_ms)
        w_avg = float(np.mean(wacc_lat_en_por_cfg[nombre_cfg]))
        c_avg = float(np.mean(cacc_lat_en_por_cfg[nombre_cfg]))
        jp_avg = float(np.mean(jp_acc_por_cfg[nombre_cfg]))
        md_lines.append(
            f"| {nombre_cfg} | {peso} | **{avg_ms:.0f} ms** | **{speedup:.1f}x** | **{w_avg:.1f}%** | {c_avg:.1f}% | {jp_avg:.1f}% |"
        )
    md_lines.append("")
    md_lines.extend(detalle_md)

    with open(REPORTE_PATH, "w", encoding="utf-8") as f:
        f.write("\n".join(md_lines))
    print(f"\nReporte guardado en: {REPORTE_PATH}")


if __name__ == "__main__":
    main()
