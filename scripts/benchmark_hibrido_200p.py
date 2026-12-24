"""
Benchmark 200 páginas (20 × 10 mangas/manhwas/cómics):
  MOTOR ÚNICO:  RF-DETR Medium + comic_diagonales OpenCV
  DOBLE MOTOR:  RF-DETR (100% recall de viñetas) + YOLO26s-seg (polígonos diagonales por match IoU >= 0.65)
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
from scripts.benchmark_yolo26s_200p import COMICS_10, PAGINAS_POR_COMIC, renderizar_pag, seleccionar_indices
from scripts.benchmark_yolo26s_20p import detectar_vinietas_yolo26s, dibujar_panel
from scripts.benchmark_yolo26s_seg_comics import asegurar_modelo

OUT_DIR = os.path.join(ROOT_DIR, "benchmark_comics_resultados", "benchmark_hibrido_200p")


def _iou_cajas(a: Dict[str, Any], b: Dict[str, Any]) -> float:
    ix1, iy1 = max(a["x1"], b["x1"]), max(a["y1"], b["y1"])
    ix2, iy2 = min(a["x2"], b["x2"]), min(a["y2"], b["y2"])
    inter = max(0.0, ix2 - ix1) * max(0.0, iy2 - iy1)
    if inter <= 0.0:
        return 0.0
    area_a = max(1.0, (a["x2"] - a["x1"]) * (a["y2"] - a["y1"]))
    area_b = max(1.0, (b["x2"] - b["x1"]) * (b["y2"] - b["y1"]))
    return inter / (area_a + area_b - inter + 1e-6)


def _area_poligono_norm(pts: List[List[float]]) -> float:
    arr = np.asarray(pts, dtype=np.float32)
    return float(cv2.contourArea(arr))


def fusionar_poligonos_yolo_en_rfdetr(
    v_rf: List[Dict[str, Any]],
    v_yo: List[Dict[str, Any]],
    img_rgb: np.ndarray,
    iou_min: float = 0.65,
) -> Tuple[List[Dict[str, Any]], int, int]:
    """
    Conserva el 100% de las viñetas de RF-DETR (cero pérdida de recall) y adopta el polígono
    diagonal de YOLO26s-seg cuando hace match IoU >= iou_min y conserva >= 55% del área.
    """
    h, w = img_rgb.shape[:2]
    salida: List[Dict[str, Any]] = []
    diags_yolo = 0
    diags_opencv = 0

    for v in v_rf:
        item = dict(v)
        item.pop("puntos_norm", None)
        area_v_norm = max(1e-6, ((v["x2"] - v["x1"]) / float(w)) * ((v["y2"] - v["y1"]) / float(h)))

        mejor_pts: Optional[List[List[float]]] = None
        mejor_iou = 0.0
        for y in v_yo:
            pts_y = y.get("puntos_norm")
            if not pts_y or len(pts_y) != 4:
                continue
            iou = _iou_cajas(v, y)
            if iou > mejor_iou:
                mejor_iou = iou
                mejor_pts = pts_y

        if mejor_pts is not None and mejor_iou >= iou_min and _area_poligono_norm(mejor_pts) >= 0.55 * area_v_norm:
            item["puntos_norm"] = mejor_pts
            diags_yolo += 1
        else:
            pts_cv = ajustar_poligono_diagonal_vinieta(img_rgb, [v["x1"], v["y1"], v["x2"], v["y2"]])
            if pts_cv is not None:
                item["puntos_norm"] = pts_cv
                diags_opencv += 1

        salida.append(item)
    return salida, diags_yolo, diags_opencv


def main() -> None:
    os.makedirs(OUT_DIR, exist_ok=True)
    ruta_modelo = asegurar_modelo()
    opts = ort.SessionOptions()
    opts.intra_op_num_threads = min(4, os.cpu_count() or 4)
    session = ort.InferenceSession(ruta_modelo, opts, providers=["CPUExecutionProvider"])

    resumen = [
        "# Benchmark 200 Páginas: Motor Único (RF-DETR+OpenCV) vs Doble Motor (RF-DETR + YOLO26s-seg)",
        "",
        "| Cómic / Manga | Dir | Págs | Motor Único (s/pág) | Doble Motor (s/pág) | Viñetas (iguales) | Diags Único | Diags Doble (YOLO + CV) |",
        "| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |",
    ]
    paginas_mejoradas: List[str] = []
    tot_t_uno, tot_t_dos = [], []
    tot_d_uno, tot_d_dos_yo, tot_d_dos_cv = 0, 0, 0
    total_hechas = 0

    for slug, pdf_rel, direccion in COMICS_10:
        sub_dir = os.path.join(OUT_DIR, slug)
        os.makedirs(sub_dir, exist_ok=True)
        doc = fitz.open(os.path.join(ROOT_DIR, pdf_rel))
        indices = seleccionar_indices(len(doc), PAGINAS_POR_COMIC)

        c_t_uno, c_t_dos = [], []
        c_v, c_d_uno, c_d_yo, c_d_cv = 0, 0, 0, 0

        for pag_idx in indices:
            img_rgb = renderizar_pag(doc, pag_idx)
            h, w = img_rgb.shape[:2]
            globos = _detectar_globos_crudos_rtdetr(img_rgb, solo_globos=True)

            # Motor único: RF-DETR + OpenCV
            t0 = time.perf_counter()
            v_base = detectar_vinietas_rfdetr(img_rgb, direccion=direccion)
            if not v_base:
                v_uno = [{"x1": 0.0, "y1": 0.0, "x2": float(w), "y2": float(h), "score": 1.0}]
                dt_rf_only = time.perf_counter() - t0
                dt_uno = dt_rf_only
                v_dos = list(v_uno)
                dt_dos = dt_rf_only
                dy, dc = 0, 0
            else:
                dt_rf_only = time.perf_counter() - t0
                v_uno = []
                for v in v_base:
                    item = dict(v)
                    pts = ajustar_poligono_diagonal_vinieta(img_rgb, [v["x1"], v["y1"], v["x2"], v["y2"]])
                    if pts is not None:
                        item["puntos_norm"] = pts
                    v_uno.append(item)
                dt_uno = time.perf_counter() - t0

                # Doble motor: RF-DETR (ya corrido) + YOLO26s-seg polígonos por match
                t_yo = time.perf_counter()
                v_yo = detectar_vinietas_yolo26s(session, img_rgb, direccion=direccion, conf=0.25)
                v_dos, dy, dc = fusionar_poligonos_yolo_en_rfdetr(v_base, v_yo, img_rgb, iou_min=0.65)
                dt_dos = dt_rf_only + (time.perf_counter() - t_yo)

            d_uno = sum(1 for v in v_uno if v.get("puntos_norm"))
            d_dos = dy + dc
            total_hechas += 1
            if total_hechas > 1:
                c_t_uno.append(dt_uno)
                c_t_dos.append(dt_dos)
                tot_t_uno.append(dt_uno)
                tot_t_dos.append(dt_dos)
            c_v += len(v_uno)
            c_d_uno += d_uno
            c_d_yo += dy
            c_d_cv += dc
            tot_d_uno += d_uno
            tot_d_dos_yo += dy
            tot_d_dos_cv += dc

            if dy > 0:
                paginas_mejoradas.append(f"- `{slug}/p{pag_idx + 1:03d}.jpg`: {len(v_uno)}v | Único={d_uno}d vs Doble={d_dos}d ({dy} YOLO + {dc} CV)")

            im_a = dibujar_panel(img_rgb, v_uno, globos, f"MOTOR UNICO RF-DETR ({dt_uno:.2f}s | {len(v_uno)}v, {d_uno}d)")
            im_b = dibujar_panel(img_rgb, v_dos, globos, f"DOBLE MOTOR RF+YOLO26s ({dt_dos:.2f}s | {len(v_dos)}v, {d_dos}d)")
            comp = np.hstack([im_a, im_b])
            cv2.imwrite(os.path.join(sub_dir, f"p{pag_idx + 1:03d}.jpg"), comp, [int(cv2.IMWRITE_JPEG_QUALITY), 80])

        doc.close()
        avg_u = sum(c_t_uno) / max(1, len(c_t_uno))
        avg_d = sum(c_t_dos) / max(1, len(c_t_dos))
        resumen.append(
            f"| `{slug}` | {direccion.upper()} | {len(indices)} | {avg_u:.2f}s | {avg_d:.2f}s | {c_v} | {c_d_uno} | {c_d_yo + c_d_cv} ({c_d_yo} + {c_d_cv}) |"
        )
        print(f"[OK] {slug}: Único={avg_u:.2f}s ({c_d_uno}d) | Doble={avg_d:.2f}s ({c_d_yo + c_d_cv}d: {c_d_yo} YOLO + {c_d_cv} CV) | {c_v}v iguales")

    g_u = sum(tot_t_uno) / max(1, len(tot_t_uno))
    g_d = sum(tot_t_dos) / max(1, len(tot_t_dos))
    resumen.extend([
        "",
        f"## Totales ({total_hechas} páginas, 0 viñetas perdidas)",
        f"- **Motor Único (RF-DETR + OpenCV):** promedio **{g_u:.2f}s/pág**, **{tot_d_uno}** diagonales.",
        f"- **Doble Motor (RF-DETR + YOLO26s-seg):** promedio **{g_d:.2f}s/pág**, **{tot_d_dos_yo + tot_d_dos_cv}** diagonales (**{tot_d_dos_yo}** por YOLO26s-seg + **{tot_d_dos_cv}** por OpenCV).",
        f"- **Páginas enriquecidas con polígonos YOLO26s-seg:** {len(paginas_mejoradas)} / {total_hechas}",
        "",
        "## Páginas con diagonales aportadas por Doble Motor (muestra)",
        *paginas_mejoradas[:45],
    ])
    rep = os.path.join(OUT_DIR, "REPORTE_HIBRIDO_200P.md")
    with open(rep, "w", encoding="utf-8") as f:
        f.write("\n".join(resumen) + "\n")
    print(f"\n[FIN] {total_hechas} páginas listas -> {rep}")


if __name__ == "__main__":
    main()
