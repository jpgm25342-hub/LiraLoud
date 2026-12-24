"""
Comparativa directa: Doble Motor Config B (IoU >= 0.60, diag >= 3.0%)
  IZQUIERDA: SIN clamp de esquinas
  DERECHA:   CON clamp suave de las 4 esquinas al bbox de RF-DETR (margen 0.8% y [0..1])
"""

import os
import sys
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
from scripts.benchmark_yolo26s_200p import renderizar_pag, seleccionar_indices
from scripts.benchmark_yolo26s_20p import detectar_vinietas_yolo26s, dibujar_panel, es_poligono_diagonal
from scripts.benchmark_yolo26s_seg_comics import asegurar_modelo

OUT_DIR = os.path.join(ROOT_DIR, "benchmark_comics_resultados", "benchmark_clamp_esquinas")

TITULOS_CLAMP = [
    ("02_sakamoto_days", "libros_biblioteca/md_f2f1023c1119_Sakamoto_Days_cap_232.pdf", "rtl"),
    ("06_eminence_shadow", "libros_biblioteca/md_c23867af-2f2_Kage_no_Jitsuryokusha_ni_Naritakute__cap_1.pdf", "rtl"),
    ("11_harten", "libros_biblioteca/md_all_6ad1154bfa_Harten_completo_en_10caps.pdf", "rtl"),
    ("12_gravity_falls", "libros_biblioteca/archive_alex-hirsch-gravity-falls-lost-legends-2018-1368021425-9781368021425-lib.pdf", "ltr"),
]


def clampear_poligono_a_bbox(
    pts_norm: List[List[float]],
    bbox_norm: List[float],
    margen: float = 0.008,
) -> List[List[float]]:
    bx1 = max(0.0, bbox_norm[0] - margen)
    by1 = max(0.0, bbox_norm[1] - margen)
    bx2 = min(1.0, bbox_norm[2] + margen)
    by2 = min(1.0, bbox_norm[3] + margen)
    return [
        [max(bx1, min(bx2, float(p[0]))), max(by1, min(by2, float(p[1])))]
        for p in pts_norm
    ]


def aplicar_b(
    v_base: List[Dict[str, Any]],
    v_yo: List[Dict[str, Any]],
    img_rgb: np.ndarray,
    con_clamp: bool,
) -> Tuple[List[Dict[str, Any]], int]:
    h, w = img_rgb.shape[:2]
    salida: List[Dict[str, Any]] = []
    diags = 0
    for v in v_base:
        item = dict(v)
        item.pop("puntos_norm", None)
        bn = [v["x1"] / float(w), v["y1"] / float(h), v["x2"] / float(w), v["y2"] / float(h)]
        area_v = max(1e-6, (bn[2] - bn[0]) * (bn[3] - bn[1]))

        mejor_pts: Optional[List[List[float]]] = None
        mejor_iou = 0.0
        for y in v_yo:
            pts_y = y.get("puntos_norm")
            if not pts_y or len(pts_y) != 4 or not es_poligono_diagonal(pts_y, umbral=0.030):
                continue
            iou = _iou_cajas(v, y)
            if iou > mejor_iou:
                mejor_iou = iou
                mejor_pts = pts_y

        if mejor_pts is not None and mejor_iou >= 0.60 and _area_poligono_norm(mejor_pts) >= 0.55 * area_v:
            pts_final = clampear_poligono_a_bbox(mejor_pts, bn) if con_clamp else mejor_pts
            if es_poligono_diagonal(pts_final, umbral=0.025):
                item["puntos_norm"] = pts_final
                diags += 1
        else:
            pts_cv = ajustar_poligono_diagonal_vinieta(img_rgb, [v["x1"], v["y1"], v["x2"], v["y2"]])
            if pts_cv is not None:
                item["puntos_norm"] = pts_cv
                diags += 1
        salida.append(item)
    return salida, diags


def main() -> None:
    os.makedirs(OUT_DIR, exist_ok=True)
    opts = ort.SessionOptions()
    opts.intra_op_num_threads = min(4, os.cpu_count() or 4)
    session = ort.InferenceSession(asegurar_modelo(), opts, providers=["CPUExecutionProvider"])

    guardadas = 0
    for slug, pdf_rel, direccion in TITULOS_CLAMP:
        sub = os.path.join(OUT_DIR, slug)
        os.makedirs(sub, exist_ok=True)
        doc = fitz.open(os.path.join(ROOT_DIR, pdf_rel))
        for pag_idx in seleccionar_indices(len(doc), 20):
            img_rgb = renderizar_pag(doc, pag_idx, max_h=1050)
            v_base = detectar_vinietas_rfdetr(img_rgb, direccion=direccion)
            if not v_base:
                continue
            v_yo = detectar_vinietas_yolo26s(session, img_rgb, direccion=direccion, conf=0.25)
            v_sin, d_sin = aplicar_b(v_base, v_yo, img_rgb, con_clamp=False)
            v_con, d_con = aplicar_b(v_base, v_yo, img_rgb, con_clamp=True)
            if d_sin == 0 and d_con == 0:
                continue
            globos = _detectar_globos_crudos_rtdetr(img_rgb, solo_globos=True)
            im_a = dibujar_panel(img_rgb, v_sin, globos, f"B SIN CLAMP ({d_sin}d)")
            im_b = dibujar_panel(img_rgb, v_con, globos, f"B CON CLAMP ({d_con}d)")
            cv2.imwrite(os.path.join(sub, f"p{pag_idx + 1:03d}_clamp.jpg"), np.hstack([im_a, im_b]), [int(cv2.IMWRITE_JPEG_QUALITY), 84])
            guardadas += 1
            print(f"  [OK] {slug}/p{pag_idx + 1:03d}_clamp.jpg (sin={d_sin}d, con={d_con}d)")
        doc.close()
    print(f"\n[FIN] {guardadas} comparativas guardadas en {OUT_DIR}")


if __name__ == "__main__":
    main()
