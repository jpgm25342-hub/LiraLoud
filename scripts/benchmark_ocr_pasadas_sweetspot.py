"""
Benchmark de punto dulce (Sweet Spot): 1 pasada vs 2 bandas vs 3 bandas vs 4 cuadrantes vs N globos.

Mide velocidad (ms), % palabras correctas (1 - WER), % caracteres correctos (1 - CER)
y globos recuperados con RT-DETR INT8 + RapidOCR (latin_PP-OCRv5).
"""

import os
import sys
import time
from typing import Any, Dict, List, Tuple

import cv2
import numpy as np
from rapidocr_onnxruntime import RapidOCR

ROOT_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
if ROOT_DIR not in sys.path:
    sys.path.insert(0, ROOT_DIR)

from backend.documento.comic_layout_engine import (
    detectar_globos_comic,
    ordenar_lineas_en_globo,
)
from scripts.benchmark_ocr_comics import (
    OUT_DIR,
    OCR_MODELS_DIR,
    asignar_lineas_a_globos,
    calcular_precision,
    correr_por_globo,
    crear_pagina_sintetica_jp_y_es,
    renderizar_pdf_rgb,
)

REPORTE_PATH = os.path.join(OUT_DIR, "REPORTE_SWEETSPOT_PASADAS.md")


def _dedup_lineas_ocr(lineas: list, iou_thresh: float = 0.45) -> list:
    """Elimina líneas duplicadas en las zonas de solapamiento entre bandas/cuadrantes."""
    if len(lineas) <= 1:
        return lineas
    kept = []
    # Ordenar por confianza descendente para conservar la mejor lectura del solapamiento
    orden = sorted(lineas, key=lambda it: float(it[2]) if len(it) >= 3 else 1.0, reverse=True)
    for it in orden:
        pts = it[0]
        x1, y1 = min(p[0] for p in pts), min(p[1] for p in pts)
        x2, y2 = max(p[0] for p in pts), max(p[1] for p in pts)
        area = max(1.0, (x2 - x1) * (y2 - y1))
        dup = False
        for k in kept:
            kpts = k[0]
            kx1, ky1 = min(p[0] for p in kpts), min(p[1] for p in kpts)
            kx2, ky2 = max(p[0] for p in kpts), max(p[1] for p in kpts)
            ix1, iy1 = max(x1, kx1), max(y1, ky1)
            ix2, iy2 = min(x2, kx2), min(y2, ky2)
            inter = max(0.0, ix2 - ix1) * max(0.0, iy2 - iy1)
            karea = max(1.0, (kx2 - kx1) * (ky2 - ky1))
            if inter / min(area, karea) > iou_thresh:
                dup = True
                break
        if not dup:
            kept.append(it)
    return kept


def correr_por_regiones(
    engine: RapidOCR,
    img_bgr: np.ndarray,
    globos: List[Dict[str, Any]],
    regiones: List[Tuple[int, int, int, int]],
) -> Tuple[List[str], float]:
    """Ejecuta RapidOCR en las regiones dadas (x1,y1,x2,y2), remapea, deduplica y asigna a globos."""
    t0 = time.perf_counter()
    todas_lineas = []
    for (rx1, ry1, rx2, ry2) in regiones:
        crop = img_bgr[ry1:ry2, rx1:rx2]
        if crop.size == 0:
            continue
        res, _ = engine(crop)
        if not res:
            continue
        for it in res:
            pts = [[p[0] + rx1, p[1] + ry1] for p in it[0]]
            todas_lineas.append([pts, it[1], it[2]] if len(it) >= 3 else [pts, it[1]])
    ms = (time.perf_counter() - t0) * 1000.0
    limpias = _dedup_lineas_ocr(todas_lineas)
    textos = asignar_lineas_a_globos(limpias, globos)
    return textos, ms


def generar_regiones(w: int, h: int, modo: str) -> List[Tuple[int, int, int, int]]:
    ov_y = int(h * 0.06)
    ov_x = int(w * 0.06)
    if modo == "1_pasada":
        return [(0, 0, w, h)]
    if modo == "2_bandas":
        mid = h // 2
        return [(0, 0, w, min(h, mid + ov_y)), (0, max(0, mid - ov_y), w, h)]
    if modo == "3_bandas":
        t1, t2 = h // 3, (2 * h) // 3
        return [
            (0, 0, w, min(h, t1 + ov_y)),
            (0, max(0, t1 - ov_y), w, min(h, t2 + ov_y)),
            (0, max(0, t2 - ov_y), w, h),
        ]
    if modo == "4_cuadrantes":
        mx, my = w // 2, h // 2
        return [
            (0, 0, min(w, mx + ov_x), min(h, my + ov_y)),
            (max(0, mx - ov_x), 0, w, min(h, my + ov_y)),
            (0, max(0, my - ov_y), min(w, mx + ov_x), h),
            (max(0, mx - ov_x), max(0, my - ov_y), w, h),
        ]
    return [(0, 0, w, h)]


def main():
    latin_rec = os.path.join(OCR_MODELS_DIR, "latin_rec.onnx")
    latin_dict = os.path.join(OCR_MODELS_DIR, "latin_dict.txt")
    eng = RapidOCR(
        use_cls=False,
        det_limit_side_len=1600,
        det_db_thresh=0.2,
        det_db_box_thresh=0.25,
        text_score=0.3,
        intra_op_num_threads=4,
        rec_model_path=latin_rec,
        rec_keys_path=latin_dict,
    )
    eng(np.full((200, 200, 3), 255, dtype=np.uint8))

    img_es_sint, _ = crear_pagina_sintetica_jp_y_es()
    casos = [
        {
            "nombre": "Invincible p.3 (Cómic Color 640x989)",
            "img_rgb": renderizar_pdf_rgb(
                os.path.join(ROOT_DIR, "libros_biblioteca", "archive_20210523_20210523_0901_Invincible_Comic.pdf"),
                2,
                dpi=150,
            ),
            "dir": "ltr",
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
            "nombre": "Witch Hat Atelier p.4 (Manga B&N 2000x2871)",
            "img_rgb": renderizar_pdf_rgb(
                os.path.join(ROOT_DIR, "libros_biblioteca", "archive_witch-hat-atelier-manga_Witch_Hat_Atelier_Manga.pdf"),
                3,
                dpi=150,
            ),
            "dir": "rtl",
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
            "nombre": "Cómic Español ALL CAPS (900x1200)",
            "img_rgb": img_es_sint,
            "dir": "ltr",
            "gt": (
                "¡NO PUEDO CREER QUE HAYAS VENIDO HASTA AQUÍ, NIÑO! "
                "¿CREÍSTE QUE ME QUEDARÍA QUIETO VIENDO CÓMO CAÍA? "
                "¡ES HORA DE QUE CONOZCAS EL VERDADERO PODER DE LA MAGIA! "
                "MAÑANA SERÁ UN DÍA DIFÍCIL... PERO NO NOS RENDIREMOS JAMÁS."
            ),
        },
    ]

    modos = [
        ("1 pasada (hoja entera)", "1_pasada"),
        ("2 pasadas (2 bandas H)", "2_bandas"),
        ("3 pasadas (3 bandas H)", "3_bandas"),
        ("4 pasadas (cuadrantes 2x2)", "4_cuadrantes"),
        ("N pasadas (globo por globo)", "por_globo"),
    ]

    agg_ms = {m[0]: [] for m in modos}
    agg_w = {m[0]: [] for m in modos}
    agg_c = {m[0]: [] for m in modos}
    det_lines = []

    for caso in casos:
        img_rgb = caso["img_rgb"]
        h, w = img_rgb.shape[:2]
        img_bgr = cv2.cvtColor(img_rgb, cv2.COLOR_RGB2BGR)
        globos = detectar_globos_comic(img_rgb, direccion=caso["dir"])
        print(f"\n=== {caso['nombre']} ({len(globos)} globos) ===")
        det_lines.append(f"## {caso['nombre']} ({len(globos)} globos)")
        det_lines.append("| Estrategia | Tiempo OCR | Palabras OK (%) | Caracteres OK (%) | Globos |")
        det_lines.append("|---|---:|---:|---:|---:|")

        for label, key in modos:
            if key == "por_globo":
                textos, ms = correr_por_globo(eng, img_bgr, globos)
            else:
                regs = generar_regiones(w, h, key)
                textos, ms = correr_por_regiones(eng, img_bgr, globos, regs)
            w_acc, c_acc = calcular_precision(textos, caso["gt"], es_cjk=False)
            agg_ms[label].append(ms)
            agg_w[label].append(w_acc)
            agg_c[label].append(c_acc)
            print(f"  {label:30s} | {ms:6.0f} ms | W:{w_acc:5.1f}% C:{c_acc:5.1f}% | {len(textos):2d}/{len(globos):2d}")
            det_lines.append(f"| {label} | **{ms:.0f} ms** | **{w_acc:.1f}%** | {c_acc:.1f}% | {len(textos)}/{len(globos)} |")
        det_lines.append("")

    md = [
        "# Benchmark Sweet Spot: Numero de Pasadas OCR por Pagina",
        "",
        "Motor fijo: **RT-DETR INT8 + RapidOCR (`latin_PP-OCRv5`, 7.5 MB, CPU 4 hilos)**.",
        "",
        "## Resumen Promedio (Curva Tiempo vs Exactitud)",
        "",
        "| Estrategia | Promedio OCR | Palabras OK (%) | Caracteres OK (%) | Eficiencia (Palabras% / seg) |",
        "|---|---:|---:|---:|---:|",
    ]
    for label, _ in modos:
        m_ms = float(np.mean(agg_ms[label]))
        m_w = float(np.mean(agg_w[label]))
        m_c = float(np.mean(agg_c[label]))
        eff = m_w / max(0.1, m_ms / 1000.0)
        md.append(f"| {label} | **{m_ms:.0f} ms** | **{m_w:.1f}%** | {m_c:.1f}% | {eff:.1f} |")
    md.append("")
    md.extend(det_lines)

    with open(REPORTE_PATH, "w", encoding="utf-8") as f:
        f.write("\n".join(md))
    print(f"\nReporte guardado en: {REPORTE_PATH}")


if __name__ == "__main__":
    main()
