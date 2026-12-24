"""
Benchmark masivo de 200 páginas (20 páginas x 10 mangas/manhwas/cómics):
  ACTUAL: RF-DETR Medium (115 MB) + comic_diagonales OpenCV
  NUEVO:  YOLO26s-seg ONNX (41.6 MB, polígonos diagonales nativos, conf=0.25)

Organiza las comparativas lado a lado en carpetas por título:
  benchmark_comics_resultados/benchmark_yolo26s_200p/<titulo>/pXX.jpg
"""

import os
import sys
import time
from typing import Any, Dict, List

import cv2
import numpy as np
import onnxruntime as ort
import pymupdf as fitz

ROOT_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
if ROOT_DIR not in sys.path:
    sys.path.insert(0, ROOT_DIR)

from backend.documento.comic_layout_engine import (
    _detectar_globos_crudos_rtdetr,
    ajustar_poligono_diagonal_vinieta,
    detectar_vinietas_rfdetr,
)
from scripts.benchmark_yolo26s_20p import detectar_vinietas_yolo26s, dibujar_panel
from scripts.benchmark_yolo26s_seg_comics import asegurar_modelo

OUT_DIR = os.path.join(ROOT_DIR, "benchmark_comics_resultados", "benchmark_yolo26s_200p")

COMICS_10 = [
    ("01_shingeki_no_kyojin", "libros_biblioteca/md_a2c40f5d9abe_Shingeki_no_Kyojin_cap_127.pdf", "rtl"),
    ("02_sakamoto_days", "libros_biblioteca/md_f2f1023c1119_Sakamoto_Days_cap_232.pdf", "rtl"),
    ("03_blue_lock", "libros_biblioteca/md_874e0e07-5e9_Blue_Lock_cap_297.pdf", "rtl"),
    ("04_frieren", "libros_biblioteca/md_1f79c4082005_Sousou_no_Frieren_cap_140.pdf", "rtl"),
    ("05_black_clover", "libros_biblioteca/md_d72c3ab387d2_Black_Clover_cap_379.pdf", "rtl"),
    ("06_eminence_shadow", "libros_biblioteca/md_c23867af-2f2_Kage_no_Jitsuryokusha_ni_Naritakute__cap_1.pdf", "rtl"),
    ("07_berserk_v41", "libros_biblioteca/archive_berserk-volume-41_20231228_Berserk_Volumes_1-41.pdf", "rtl"),
    ("08_solo_leveling_manhwa", "libros_biblioteca/md_all_1402b400cd_Na_Honjaman_Level-Up_completo_ka_23caps.pdf", "ltr"),
    ("09_absolute_batman", "libros_biblioteca/archive_absolute-batman-001-2024-webrip-the-last-kryptonian-dcp_Absolute_Batman_.pdf", "ltr"),
    ("10_amazing_spiderman", "libros_biblioteca/archive_the-amazing-spider-man-comic-series_The_Amazing_Spider-Man_Comic_Series.pdf", "ltr"),
]

PAGINAS_POR_COMIC = 20


def seleccionar_indices(total_paginas: int, cantidad: int = 20) -> List[int]:
    if total_paginas <= cantidad:
        return list(range(total_paginas))
    # Evitar portada/créditos (pág 0) cuando sobran páginas, muestreando uniformemente
    inicio = 1 if total_paginas > cantidad + 2 else 0
    fin = total_paginas - 1
    return sorted({int(round(inicio + i * (fin - inicio) / float(max(1, cantidad - 1)))) for i in range(cantidad)})


def renderizar_pag(doc: fitz.Document, idx: int, max_h: int = 1100) -> np.ndarray:
    pag = doc[idx]
    scale = max(1.0, min(2.0, max_h / max(1.0, float(pag.rect.height))))
    pix = pag.get_pixmap(matrix=fitz.Matrix(scale, scale), alpha=False)
    return np.frombuffer(pix.samples, dtype=np.uint8).reshape(pix.height, pix.width, pix.n).copy()


def main() -> None:
    os.makedirs(OUT_DIR, exist_ok=True)
    ruta_modelo = asegurar_modelo()
    opts = ort.SessionOptions()
    opts.intra_op_num_threads = min(4, os.cpu_count() or 4)
    session = ort.InferenceSession(ruta_modelo, opts, providers=["CPUExecutionProvider"])

    resumen_comics = [
        "# Benchmark 200 Páginas (20 × 10 Cómics/Mangas): RF-DETR+OpenCV vs YOLO26s-seg ONNX",
        "",
        "| Cómic / Manga | Dir | Págs | RF-DETR (s/pág) | YOLO26s (s/pág) | Viñetas RF | Viñetas YOLO | Diags RF | Diags YOLO | Divergencias (>=2v) |",
        "| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |",
    ]
    divergencias: List[str] = []
    tot_t_rf: List[float] = []
    tot_t_yo: List[float] = []
    tot_d_rf = 0
    tot_d_yo = 0
    total_hechas = 0

    for slug, pdf_rel, direccion in COMICS_10:
        sub_dir = os.path.join(OUT_DIR, slug)
        os.makedirs(sub_dir, exist_ok=True)
        doc = fitz.open(os.path.join(ROOT_DIR, pdf_rel))
        indices = seleccionar_indices(len(doc), PAGINAS_POR_COMIC)

        c_t_rf, c_t_yo = [], []
        c_v_rf, c_v_yo = 0, 0
        c_d_rf, c_d_yo = 0, 0
        c_div = 0

        for n_i, pag_idx in enumerate(indices, 1):
            img_rgb = renderizar_pag(doc, pag_idx)
            h, w = img_rgb.shape[:2]
            globos = _detectar_globos_crudos_rtdetr(img_rgb, solo_globos=True)

            t0 = time.perf_counter()
            v_rf = detectar_vinietas_rfdetr(img_rgb, direccion=direccion)
            if not v_rf:
                v_rf = [{"x1": 0.0, "y1": 0.0, "x2": float(w), "y2": float(h), "score": 1.0}]
            else:
                for v in v_rf:
                    pts = ajustar_poligono_diagonal_vinieta(img_rgb, [v["x1"], v["y1"], v["x2"], v["y2"]])
                    if pts is not None:
                        v["puntos_norm"] = pts
            dt_rf = time.perf_counter() - t0

            t1 = time.perf_counter()
            v_yo = detectar_vinietas_yolo26s(session, img_rgb, direccion=direccion, conf=0.25)
            dt_yo = time.perf_counter() - t1

            d_rf = sum(1 for v in v_rf if v.get("puntos_norm"))
            d_yo = sum(1 for v in v_yo if v.get("puntos_norm"))
            total_hechas += 1
            if total_hechas > 1:
                c_t_rf.append(dt_rf)
                c_t_yo.append(dt_yo)
                tot_t_rf.append(dt_rf)
                tot_t_yo.append(dt_yo)
            c_v_rf += len(v_rf)
            c_v_yo += len(v_yo)
            c_d_rf += d_rf
            c_d_yo += d_yo
            tot_d_rf += d_rf
            tot_d_yo += d_yo

            if abs(len(v_rf) - len(v_yo)) >= 2:
                c_div += 1
                divergencias.append(f"- `{slug}/p{pag_idx + 1:03d}.jpg`: RF-DETR={len(v_rf)}v ({d_rf}d) vs YOLO26s={len(v_yo)}v ({d_yo}d)")

            im_a = dibujar_panel(img_rgb, v_rf, globos, f"ACTUAL RF-DETR+OpenCV ({dt_rf:.2f}s | {len(v_rf)}v, {d_rf}d)")
            im_b = dibujar_panel(img_rgb, v_yo, globos, f"YOLO26s-seg conf=.25 ({dt_yo:.2f}s | {len(v_yo)}v, {d_yo}d)")
            comp = np.hstack([im_a, im_b])
            cv2.imwrite(os.path.join(sub_dir, f"p{pag_idx + 1:03d}.jpg"), comp, [int(cv2.IMWRITE_JPEG_QUALITY), 80])

        doc.close()
        avg_rf = sum(c_t_rf) / max(1, len(c_t_rf))
        avg_yo = sum(c_t_yo) / max(1, len(c_t_yo))
        resumen_comics.append(
            f"| `{slug}` | {direccion.upper()} | {len(indices)} | {avg_rf:.2f}s | {avg_yo:.2f}s | {c_v_rf} | {c_v_yo} | {c_d_rf} | {c_d_yo} | {c_div} |"
        )
        print(f"[OK] {slug} ({len(indices)}p): RF={avg_rf:.2f}s ({c_v_rf}v, {c_d_rf}d) | YOLO26s={avg_yo:.2f}s ({c_v_yo}v, {c_d_yo}d) | div={c_div}")

    g_rf = sum(tot_t_rf) / max(1, len(tot_t_rf))
    g_yo = sum(tot_t_yo) / max(1, len(tot_t_yo))
    resumen_comics.extend([
        "",
        f"## Totales ({total_hechas} páginas)",
        f"- **RF-DETR + OpenCV:** promedio **{g_rf:.2f}s/pág**, **{tot_d_rf}** viñetas diagonales detectadas.",
        f"- **YOLO26s-seg ONNX (`conf=0.25`):** promedio **{g_yo:.2f}s/pág**, **{tot_d_yo}** viñetas diagonales detectadas.",
        f"- **Páginas con diferencia ≥ 2 viñetas:** {len(divergencias)} / {total_hechas}",
        "",
        "## Páginas con mayor diferencia (para revisar primero)",
        *divergencias[:40],
    ])
    rep = os.path.join(OUT_DIR, "REPORTE_YOLO26S_200P.md")
    with open(rep, "w", encoding="utf-8") as f:
        f.write("\n".join(resumen_comics) + "\n")
    print(f"\n[FIN] {total_hechas} páginas listas -> {rep}")


if __name__ == "__main__":
    main()
