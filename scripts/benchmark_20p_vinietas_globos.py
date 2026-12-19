"""
Benchmark de hasta 20 páginas por obra (cómics y mangas reales de `libros_biblioteca/`)
combinando detección de viñetas (XY-Cut Recursivo) + globos de texto (RT-DETR INT8).

Genera en `benchmark_comics_resultados/benchmark_20p_vinietas_globos/`:
  - <obra>/p<NN>.jpg  -> Imagen con doble visión: viñetas XY-Cut (azul P1..Pn) + globos ordenados (verde #1..#k)
  - REPORTE_20P_VINIETAS_GLOBOS.md -> Métricas de velocidad, cobertura de viñetas y conteo de globos
"""

import gc
import os
import sys
import time
from typing import Any, Dict, List

import cv2
import numpy as np
import pymupdf as fitz

ROOT_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
if ROOT_DIR not in sys.path:
    sys.path.insert(0, ROOT_DIR)

from backend.documento.comic_layout_engine import (
    detectar_globos_comic,
    detectar_vinietas_opencv,
)

OUT_DIR = os.path.join(ROOT_DIR, "benchmark_comics_resultados", "benchmark_20p_vinietas_globos")
os.makedirs(OUT_DIR, exist_ok=True)

OBRAS = [
    {
        "id": "invincible",
        "titulo": "Invincible (Cómic Color LTR)",
        "ruta": os.path.join(ROOT_DIR, "libros_biblioteca", "archive_20210523_20210523_0901_Invincible_Comic.pdf"),
        "dir": "ltr",
        "start": 0,
        "max_pags": 20,
    },
    {
        "id": "spiderman",
        "titulo": "The Amazing Spider-Man (Cómic Color LTR)",
        "ruta": os.path.join(ROOT_DIR, "libros_biblioteca", "archive_the-amazing-spider-man-comic-series_The_Amazing_Spider-Man_Comic_Series.pdf"),
        "dir": "ltr",
        "start": 0,
        "max_pags": 20,
    },
    {
        "id": "witch_hat",
        "titulo": "Witch Hat Atelier (Manga B&N RTL)",
        "ruta": os.path.join(ROOT_DIR, "libros_biblioteca", "archive_witch-hat-atelier-manga_Witch_Hat_Atelier_Manga.pdf"),
        "dir": "rtl",
        "start": 0,
        "max_pags": 20,
    },
    {
        "id": "mieruko",
        "titulo": "Mieruko-chan Cap. 1 (MangaDex RTL)",
        "ruta": os.path.join(ROOT_DIR, "libros_biblioteca", "md_5ac9a412-c6f_Mieruko-chan_cap_1.pdf"),
        "dir": "rtl",
        "start": 0,
        "max_pags": 20,
    },
    {
        "id": "blue_lock",
        "titulo": "Blue Lock Cap. 297 (Manga Español RTL)",
        "ruta": os.path.join(ROOT_DIR, "libros_biblioteca", "md_874e0e07-5e9_Blue_Lock_cap_297.pdf"),
        "dir": "rtl",
        "start": 0,
        "max_pags": 20,
    },
    {
        "id": "berserk",
        "titulo": "Berserk Vol. 1-41 (Manga B&N Asimétrico RTL)",
        "ruta": os.path.join(ROOT_DIR, "libros_biblioteca", "archive_berserk-volume-41_20231228_Berserk_Volumes_1-41.pdf"),
        "dir": "rtl",
        "start": 5,
        "max_pags": 20,
    },
]


def dibujar_doble_vision(
    img_rgb: np.ndarray,
    vinietas: List[Dict[str, Any]],
    globos: List[Dict[str, Any]],
    header_txt: str,
) -> np.ndarray:
    canvas = cv2.cvtColor(img_rgb, cv2.COLOR_RGB2BGR)

    # Capa 1: Viñetas XY-Cut (azul/cyan)
    for idx, v in enumerate(vinietas, 1):
        x1, y1, x2, y2 = int(v["x1"]), int(v["y1"]), int(v["x2"]), int(v["y2"])
        cv2.rectangle(canvas, (x1 + 2, y1 + 2), (x2 - 2, y2 - 2), (255, 160, 0), 3)
        cv2.putText(
            canvas, f"P{idx}", (x1 + 8, min(y2 - 6, y1 + 28)),
            cv2.FONT_HERSHEY_SIMPLEX, 0.75, (255, 110, 0), 2, cv2.LINE_AA
        )

    # Capa 2: Globos RT-DETR en orden final (verde)
    for idx, g in enumerate(globos, 1):
        x1, y1, x2, y2 = int(g["x1"]), int(g["y1"]), int(g["x2"]), int(g["y2"])
        cv2.rectangle(canvas, (x1, y1), (x2, y2), (35, 195, 55), 3)
        tag = f"#{idx}"
        (tw, th), _ = cv2.getTextSize(tag, cv2.FONT_HERSHEY_SIMPLEX, 0.6, 2)
        ty = max(th + 6, y1)
        cv2.rectangle(canvas, (x1, ty - th - 6), (x1 + tw + 8, ty), (35, 195, 55), -1)
        cv2.putText(canvas, tag, (x1 + 4, ty - 4), cv2.FONT_HERSHEY_SIMPLEX, 0.6, (255, 255, 255), 2, cv2.LINE_AA)

    # Escalar para vista rápida y liviana en disco
    max_w = 1100
    if canvas.shape[1] > max_w:
        sc = max_w / float(canvas.shape[1])
        canvas = cv2.resize(canvas, (max_w, int(canvas.shape[0] * sc)), interpolation=cv2.INTER_AREA)

    bar = np.full((42, canvas.shape[1], 3), (24, 24, 28), dtype=np.uint8)
    cv2.putText(bar, header_txt, (12, 28), cv2.FONT_HERSHEY_SIMPLEX, 0.62, (255, 255, 255), 2, cv2.LINE_AA)
    return np.vstack([bar, canvas])


def main():
    resumen_obras = []
    total_paginas_global = 0

    for obra in OBRAS:
        if not os.path.isfile(obra["ruta"]):
            print(f"[SKIP] No existe: {obra['ruta']}")
            continue

        obra_dir = os.path.join(OUT_DIR, obra["id"])
        os.makedirs(obra_dir, exist_ok=True)

        doc = fitz.open(obra["ruta"])
        n_total = len(doc)
        start = min(obra["start"], max(0, n_total - 1))
        end = min(n_total, start + obra["max_pags"])

        tiempos_xy = []
        tiempos_rt = []
        c_vinietas = []
        c_globos = []
        pags_con_vinietas = 0

        print(f"\n=== {obra['titulo']} ({end - start} pags: {start + 1}..{end}) ===")
        for p_idx in range(start, end):
            try:
                page = doc[p_idx]
                # Render ligero a 110 DPI (sobrado para XY-Cut y RT-DETR 640x640, bajo uso de RAM)
                pix = page.get_pixmap(dpi=110, alpha=False)
                img = np.frombuffer(pix.samples, dtype=np.uint8).reshape((pix.height, pix.width, pix.n))
                if pix.n == 1:
                    img_rgb = cv2.cvtColor(img, cv2.COLOR_GRAY2RGB)
                elif pix.n == 4:
                    img_rgb = cv2.cvtColor(img, cv2.COLOR_RGBA2RGB)
                else:
                    img_rgb = img.copy()
                del pix

                t0 = time.perf_counter()
                vinietas = detectar_vinietas_opencv(img_rgb, direccion=obra["dir"])
                ms_xy = (time.perf_counter() - t0) * 1000.0

                t1 = time.perf_counter()
                globos = detectar_globos_comic(img_rgb, direccion=obra["dir"])
                ms_total = (time.perf_counter() - t1) * 1000.0
                ms_rt = max(0.0, ms_total - ms_xy)

                tiempos_xy.append(ms_xy)
                tiempos_rt.append(ms_rt)
                c_vinietas.append(len(vinietas))
                c_globos.append(len(globos))
                if len(vinietas) >= 2:
                    pags_con_vinietas += 1

                header = (
                    f"{obra['id']} p.{p_idx + 1} ({obra['dir'].upper()}) | "
                    f"Vinietas: {len(vinietas)} ({ms_xy:.0f}ms) | Globos: {len(globos)} ({ms_rt:.0f}ms)"
                )
                vis = dibujar_doble_vision(img_rgb, vinietas, globos, header)
                cv2.imwrite(
                    os.path.join(obra_dir, f"p{p_idx + 1:03d}.jpg"),
                    vis,
                    [int(cv2.IMWRITE_JPEG_QUALITY), 88],
                )
                total_paginas_global += 1
            except Exception as e:
                print(f"  [ERR] {obra['id']} p.{p_idx + 1}: {e}")

        doc.close()
        gc.collect()

        n_ok = len(tiempos_xy)
        if n_ok > 0:
            row = {
                "id": obra["id"],
                "titulo": obra["titulo"],
                "dir": obra["dir"].upper(),
                "pags": n_ok,
                "xy_ms": float(np.mean(tiempos_xy)),
                "rt_ms": float(np.mean(tiempos_rt)),
                "vinietas_avg": float(np.mean(c_vinietas)),
                "globos_avg": float(np.mean(c_globos)),
                "pct_con_vinietas": (pags_con_vinietas / n_ok) * 100.0,
            }
            resumen_obras.append(row)
            print(
                f"  RESUMEN {obra['id']}: {n_ok} pags | XY-Cut {row['xy_ms']:.1f}ms | "
                f"RT-DETR {row['rt_ms']:.0f}ms | Vinietas/pag {row['vinietas_avg']:.1f} "
                f"({row['pct_con_vinietas']:.0f}% pags) | Globos/pag {row['globos_avg']:.1f}"
            )

    md = [
        "# Benchmark 20 Paginas por Obra: Doble Vision (Vinietas XY-Cut + Globos RT-DETR INT8)",
        "",
        f"Total evaluado: **{total_paginas_global} paginas reales** across **{len(resumen_obras)} obras** (CPU ONNX, 110 DPI).",
        "Leyenda de las imagenes: **Azul (`P1..Pn`)** = viñetas XY-Cut | **Verde (`#1..#k`)** = globos RT-DETR en orden final.",
        "",
        "| Obra | Dir | Pags | XY-Cut (ms) | RT-DETR (ms) | Total Det (ms) | Vinietas/pag | % Pags con Vinietas | Globos/pag | Carpeta |",
        "|---|---|---:|---:|---:|---:|---:|---:|---:|---|",
    ]
    for r in resumen_obras:
        md.append(
            f"| {r['titulo']} | {r['dir']} | {r['pags']} | {r['xy_ms']:.1f} ms | {r['rt_ms']:.0f} ms | "
            f"**{r['xy_ms'] + r['rt_ms']:.0f} ms** | {r['vinietas_avg']:.1f} | {r['pct_con_vinietas']:.0f}% | "
            f"{r['globos_avg']:.1f} | `{r['id']}/` |"
        )

    rep_path = os.path.join(OUT_DIR, "REPORTE_20P_VINIETAS_GLOBOS.md")
    with open(rep_path, "w", encoding="utf-8") as f:
        f.write("\n".join(md))
    print(f"\nBenchmark 20p completado ({total_paginas_global} paginas). Reporte en: {rep_path}")


if __name__ == "__main__":
    main()
