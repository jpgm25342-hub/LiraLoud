"""
Benchmark de calibración de umbrales del Doble Motor (RF-DETR + YOLO26s-seg)
sobre 12 títulos (11 mangas/cómics + Gravity Falls, 10 páginas c/u = 120 páginas).

Compara en una sola pasada de inferencia 4 configuraciones:
  - ÚNICO: RF-DETR + OpenCV
  - A (Agresivo):     iou_min=0.50, diag_min=0.025 (2.5%)
  - B (Balanceado):   iou_min=0.60, diag_min=0.030 (3.0%)
  - C (Conservador):  iou_min=0.70, diag_min=0.035 (3.5%)

Guarda comparativas 4-en-1 en:
  benchmark_comics_resultados/benchmark_calibracion_hibrido/
"""

import os
import sys
import time
from typing import Any, Dict, List, Optional, Tuple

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
from scripts.benchmark_hibrido_200p import _area_poligono_norm, _iou_cajas
from scripts.benchmark_yolo26s_200p import COMICS_10, renderizar_pag, seleccionar_indices
from scripts.benchmark_yolo26s_20p import detectar_vinietas_yolo26s, dibujar_panel, es_poligono_diagonal
from scripts.benchmark_yolo26s_seg_comics import asegurar_modelo

OUT_DIR = os.path.join(ROOT_DIR, "benchmark_comics_resultados", "benchmark_calibracion_hibrido")

COMICS_12 = [
    *COMICS_10,
    ("11_harten", "libros_biblioteca/md_all_6ad1154bfa_Harten_completo_en_10caps.pdf", "rtl"),
    ("12_gravity_falls", "libros_biblioteca/archive_alex-hirsch-gravity-falls-lost-legends-2018-1368021425-9781368021425-lib.pdf", "ltr"),
]

CONFIGS = [
    ("A_iou50_d25", 0.50, 0.025),
    ("B_iou60_d30", 0.60, 0.030),
    ("C_iou70_d35", 0.70, 0.035),
]


def detectar_yolo_con_poligonos_crudos(
    session: ort.InferenceSession,
    img_rgb: np.ndarray,
    direccion: str,
) -> List[Dict[str, Any]]:
    # Umbral diagonal mínimo 0.005 para filtrar luego por cada config (0.025 / 0.030 / 0.035)
    return detectar_vinietas_yolo26s(session, img_rgb, direccion=direccion, conf=0.25)


def aplicar_fusion_config(
    v_base: List[Dict[str, Any]],
    v_yo: List[Dict[str, Any]],
    pts_cv_por_idx: List[Optional[List[List[float]]]],
    w: int,
    h: int,
    iou_min: float,
    diag_min: float,
) -> Tuple[List[Dict[str, Any]], int]:
    salida: List[Dict[str, Any]] = []
    diags = 0
    for idx, v in enumerate(v_base):
        item = dict(v)
        item.pop("puntos_norm", None)
        area_v = max(1e-6, ((v["x2"] - v["x1"]) / float(w)) * ((v["y2"] - v["y1"]) / float(h)))

        mejor_pts: Optional[List[List[float]]] = None
        mejor_iou = 0.0
        for y in v_yo:
            pts_y = y.get("puntos_norm")
            if not pts_y or len(pts_y) != 4 or not es_poligono_diagonal(pts_y, umbral=diag_min):
                continue
            iou = _iou_cajas(v, y)
            if iou > mejor_iou:
                mejor_iou = iou
                mejor_pts = pts_y

        if mejor_pts is not None and mejor_iou >= iou_min and _area_poligono_norm(mejor_pts) >= 0.55 * area_v:
            item["puntos_norm"] = mejor_pts
            diags += 1
        elif pts_cv_por_idx[idx] is not None:
            item["puntos_norm"] = pts_cv_por_idx[idx]
            diags += 1
        salida.append(item)
    return salida, diags


def main() -> None:
    os.makedirs(OUT_DIR, exist_ok=True)
    opts = ort.SessionOptions()
    opts.intra_op_num_threads = min(4, os.cpu_count() or 4)
    session = ort.InferenceSession(asegurar_modelo(), opts, providers=["CPUExecutionProvider"])

    filas = [
        "# Calibración de Umbrales Doble Motor (12 Títulos × 20 Págs = 240 Págs)",
        "",
        "Configuraciones probadas:",
        "- **ÚNICO:** `RF-DETR + OpenCV`",
        "- **A:** `iou_min=0.50, diag_min=2.5%` (más diagonales)",
        "- **B:** `iou_min=0.60, diag_min=3.0%` (balanceado)",
        "- **C:** `iou_min=0.70, diag_min=3.5%` (conservador, cero cuadrados torcidos)",
        "",
        "| Cómic / Manga | Dir | Viñetas | Diags ÚNICO | Diags A (.50/2.5%) | Diags B (.60/3.0%) | Diags C (.70/3.5%) | Imágenes guardadas |",
        "| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |",
    ]
    tot = {"u": 0, "A_iou50_d25": 0, "B_iou60_d30": 0, "C_iou70_d35": 0, "imgs": 0}

    for slug, pdf_rel, direccion in COMICS_12:
        doc = fitz.open(os.path.join(ROOT_DIR, pdf_rel))
        idxs = seleccionar_indices(len(doc), 20)
        sub_dir = os.path.join(OUT_DIR, slug)
        os.makedirs(sub_dir, exist_ok=True)

        c_v = 0
        c_d = {"u": 0, "A_iou50_d25": 0, "B_iou60_d30": 0, "C_iou70_d35": 0}
        c_imgs = 0

        for pag_idx in idxs:
            img_rgb = renderizar_pag(doc, pag_idx, max_h=900)
            h, w = img_rgb.shape[:2]
            globos = _detectar_globos_crudos_rtdetr(img_rgb, solo_globos=True)
            v_base = detectar_vinietas_rfdetr(img_rgb, direccion=direccion)
            if not v_base:
                v_base = [{"x1": 0.0, "y1": 0.0, "x2": float(w), "y2": float(h), "score": 1.0}]
                v_yo = []
                pts_cv = [None]
            else:
                v_yo = detectar_yolo_con_poligonos_crudos(session, img_rgb, direccion)
                pts_cv = [ajustar_poligono_diagonal_vinieta(img_rgb, [v["x1"], v["y1"], v["x2"], v["y2"]]) for v in v_base]

            v_uno = [({**v, "puntos_norm": pts_cv[i]} if pts_cv[i] is not None else dict(v)) for i, v in enumerate(v_base)]
            d_u = sum(1 for p in pts_cv if p is not None)
            c_v += len(v_base)
            c_d["u"] += d_u
            tot["u"] += d_u

            res_cfgs = {}
            conteos = [d_u]
            for nombre_c, iou_m, diag_m in CONFIGS:
                v_c, d_c = aplicar_fusion_config(v_base, v_yo, pts_cv, w, h, iou_m, diag_m)
                res_cfgs[nombre_c] = (v_c, d_c)
                c_d[nombre_c] += d_c
                tot[nombre_c] += d_c
                conteos.append(d_c)

            # Guardar SIEMPRE la imagen 4-en-1 de todas las páginas (20 por título)
            im_u = dibujar_panel(img_rgb, v_uno, globos, f"UNICO ({d_u}d)")
            im_a = dibujar_panel(img_rgb, res_cfgs["A_iou50_d25"][0], globos, f"A: iou.50 d2.5% ({res_cfgs['A_iou50_d25'][1]}d)")
            im_b = dibujar_panel(img_rgb, res_cfgs["B_iou60_d30"][0], globos, f"B: iou.60 d3.0% ({res_cfgs['B_iou60_d30'][1]}d)")
            im_c = dibujar_panel(img_rgb, res_cfgs["C_iou70_d35"][0], globos, f"C: iou.70 d3.5% ({res_cfgs['C_iou70_d35'][1]}d)")
            grid = np.vstack([np.hstack([im_u, im_a]), np.hstack([im_b, im_c])])
            cv2.imwrite(os.path.join(sub_dir, f"p{pag_idx + 1:03d}_4way.jpg"), grid, [int(cv2.IMWRITE_JPEG_QUALITY), 78])
            c_imgs += 1
            tot["imgs"] += 1

        doc.close()
        filas.append(
            f"| `{slug}` | {direccion.upper()} | {c_v} | {c_d['u']} | {c_d['A_iou50_d25']} | {c_d['B_iou60_d30']} | {c_d['C_iou70_d35']} | {c_imgs} |"
        )
        print(f"[OK] {slug}: ÚNICO={c_d['u']}d | A={c_d['A_iou50_d25']}d | B={c_d['B_iou60_d30']}d | C={c_d['C_iou70_d35']}d ({c_imgs} imgs)")

    filas.extend([
        "",
        f"**TOTALES (240 págs):** ÚNICO=**{tot['u']}d** | A (.50/2.5%)=**{tot['A_iou50_d25']}d** | B (.60/3.0%)=**{tot['B_iou60_d30']}d** | C (.70/3.5%)=**{tot['C_iou70_d35']}d** | Imágenes 4-en-1 guardadas: **{tot['imgs']}**.",
    ])
    rep = os.path.join(OUT_DIR, "REPORTE_CALIBRACION.md")
    with open(rep, "w", encoding="utf-8") as f:
        f.write("\n".join(filas) + "\n")
    print(f"\n[FIN] Reporte -> {rep}")


if __name__ == "__main__":
    main()
