"""
Benchmark comparativo 2-en-1 (hasta 20 páginas por obra, 105 páginas reales):
Combina detectores neuronales ONNX SOLO para VIÑETAS con RT-DETR INT8 SOLO para GLOBOS:

  1. Combo A: Manga109 YOLOv11s (36.1 MB, solo clase frame) + RT-DETR INT8 (41.8 MB, globos)
  2. Combo B: RF-DETR Medium   (115.0 MB, solo clase panel) + RT-DETR INT8 (41.8 MB, globos)

Incluye:
  - Filtrado de cajas duplicadas / envolventes de página completa
  - Ordenamiento recursivo en árbol de cajas de viñetas (resuelve layouts asimétricos tipo Berserk)
  - Orden jerárquico Viñeta (P1..Pn) -> Globos internos (#1..#k) en LTR o RTL

Genera en `benchmark_comics_resultados/benchmark_combo_paneles_rtdetr/`:
  - <obra>/p<NNN>.jpg -> Comparativa 1x2 lado a lado (Azul = Viñetas P1..Pn, Verde = Globos RT-DETR #1..#k)
  - REPORTE_COMBO_PANELES_RTDETR.md -> Tabla comparativa de velocidad y estabilidad por obra
"""

import gc
import os
import sys
import time
from typing import Any, Dict, List, Tuple

import cv2
import numpy as np
import onnxruntime as ort
import pymupdf as fitz

ROOT_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
if ROOT_DIR not in sys.path:
    sys.path.insert(0, ROOT_DIR)

from backend.documento.comic_layout_engine import (
    _nms_boxes,
    detectar_globos_comic,
    get_comic_session,
    ordenar_globos_comic,
    ordenar_globos_por_vinietas,
)

MODELS_DIR = os.path.join(ROOT_DIR, "benchmark_comics_resultados", "modelos_paneles")
OUT_DIR = os.path.join(ROOT_DIR, "benchmark_comics_resultados", "benchmark_combo_paneles_rtdetr")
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
        "titulo": "Berserk Vol. 1-41 (Manga B&N RTL)",
        "ruta": os.path.join(ROOT_DIR, "libros_biblioteca", "archive_berserk-volume-41_20231228_Berserk_Volumes_1-41.pdf"),
        "dir": "rtl",
        "start": 5,
        "max_pags": 20,
    },
]


def crear_sesion(path: str) -> ort.InferenceSession:
    opts = ort.SessionOptions()
    opts.intra_op_num_threads = 4
    opts.graph_optimization_level = ort.GraphOptimizationLevel.ORT_ENABLE_ALL
    opts.enable_cpu_mem_arena = False
    return ort.InferenceSession(path, opts, providers=["CPUExecutionProvider"])


def letterbox_square(img: np.ndarray, size: int) -> Tuple[np.ndarray, float, int, int]:
    h, w = img.shape[:2]
    r = min(size / float(h), size / float(w))
    rw, rh = int(round(w * r)), int(round(h * r))
    resized = cv2.resize(img, (rw, rh), interpolation=cv2.INTER_LINEAR)
    pad_w = size - rw
    pad_h = size - rh
    left, right = pad_w // 2, pad_w - pad_w // 2
    top, bottom = pad_h // 2, pad_h - pad_h // 2
    padded = cv2.copyMakeBorder(resized, top, bottom, left, right, cv2.BORDER_CONSTANT, value=(114, 114, 114))
    return padded, r, left, top


def filtrar_paneles_limpios(
    panels: List[Dict[str, Any]], page_w: int, page_h: int
) -> List[Dict[str, Any]]:
    """Elimina duplicados por NMS, cajas minúsculas y marcos envolventes redundantes."""
    if not panels:
        return []
    page_area = float(max(1, page_w * page_h))
    valid = []
    for p in panels:
        pw = p["x2"] - p["x1"]
        ph = p["y2"] - p["y1"]
        if pw < page_w * 0.06 or ph < page_h * 0.05:
            continue
        if (pw * ph) < page_area * 0.008:
            continue
        valid.append(p)
    if not valid:
        return []

    boxes = np.array([[p["x1"], p["y1"], p["x2"], p["y2"]] for p in valid], dtype=np.float32)
    scores = np.array([p["score"] for p in valid], dtype=np.float32)
    keep = _nms_boxes(boxes, scores, iou_thresh=0.50)
    kept = [valid[i] for i in keep]

    # Eliminar caja envolvente gigante (>78% de la página) si contiene >=2 paneles hijos
    if len(kept) >= 3:
        filtrados = []
        for i, p in enumerate(kept):
            area_p = max(1.0, (p["x2"] - p["x1"]) * (p["y2"] - p["y1"]))
            if area_p / page_area > 0.78:
                hijos = 0
                for j, q in enumerate(kept):
                    if i == j:
                        continue
                    area_q = max(1.0, (q["x2"] - q["x1"]) * (q["y2"] - q["y1"]))
                    ix1 = max(p["x1"], q["x1"])
                    iy1 = max(p["y1"], q["y1"])
                    ix2 = min(p["x2"], q["x2"])
                    iy2 = min(p["y2"], q["y2"])
                    inter = max(0.0, ix2 - ix1) * max(0.0, iy2 - iy1)
                    if inter / area_q > 0.80:
                        hijos += 1
                if hijos >= 2:
                    continue
            filtrados.append(p)
        kept = filtrados

    return kept


def _buscar_corte_cajas(
    panels: List[Dict[str, Any]], axis: int, overlap_tol: float = 0.14
) -> Tuple[List[Dict[str, Any]], List[Dict[str, Any]]]:
    """
    Busca una partición limpia de cajas de viñetas en 2 grupos disjuntos:
      - axis=0: corte horizontal (arriba / abajo)
      - axis=1: corte vertical   (izq / der)
    Tolera pequeños solapamientos (hasta `overlap_tol` del tamaño de la caja).
    """
    n = len(panels)
    if n < 2:
        return [], []

    k1, k2 = ("y1", "y2") if axis == 0 else ("x1", "x2")
    ordered = sorted(panels, key=lambda p: (p[k1] + p[k2]) * 0.5)

    best_split = -1
    best_margin = -1e9
    for idx in range(1, n):
        g1 = ordered[:idx]
        g2 = ordered[idx:]
        max_g1 = max(p[k2] for p in g1)
        min_g2 = min(p[k1] for p in g2)
        gap = min_g2 - max_g1

        # Verificar que ninguna caja cruce el punto de corte más allá de la tolerancia
        cut = (max_g1 + min_g2) * 0.5
        ok = True
        for p in g1:
            size = max(1.0, p[k2] - p[k1])
            if (p[k2] - cut) > size * overlap_tol:
                ok = False
                break
        if ok:
            for p in g2:
                size = max(1.0, p[k2] - p[k1])
                if (cut - p[k1]) > size * overlap_tol:
                    ok = False
                    break
        if ok and gap > best_margin:
            best_margin = gap
            best_split = idx

    if best_split > 0:
        return ordered[:best_split], ordered[best_split:]
    return [], []


def ordenar_vinietas_arbol(
    panels: List[Dict[str, Any]], direccion: str = "ltr", page_h: float = 1000.0
) -> List[Dict[str, Any]]:
    """
    Ordena cajas de viñetas neuronales recursivamente en árbol (XY-Cut sobre cajas).
    Prioriza cortes horizontales (filas de viñetas) y luego verticales (columnas),
    resolviendo layouts asimétricos como Berserk (2 apiladas a la derecha + 1 alta a la izquierda).
    """
    if len(panels) <= 1:
        return list(panels)

    arriba, abajo = _buscar_corte_cajas(panels, axis=0)
    if arriba and abajo:
        return ordenar_vinietas_arbol(arriba, direccion, page_h) + ordenar_vinietas_arbol(abajo, direccion, page_h)

    izq, der = _buscar_corte_cajas(panels, axis=1)
    if izq and der:
        ord_izq = ordenar_vinietas_arbol(izq, direccion, page_h)
        ord_der = ordenar_vinietas_arbol(der, direccion, page_h)
        return (ord_der + ord_izq) if direccion == "rtl" else (ord_izq + ord_der)

    # Fallback para paneles escalonados sin corte recto
    return ordenar_globos_comic(panels, direccion=direccion, page_h=page_h)


def infer_manga109_panels(sess: ort.InferenceSession, img_rgb: np.ndarray, conf: float = 0.30):
    """Solo clase 2 = frame (viñeta) de Manga109 YOLOv11s."""
    h, w = img_rgb.shape[:2]
    padded, r, lx, ty = letterbox_square(img_rgb, 640)
    blob = np.expand_dims(np.transpose(padded, (2, 0, 1)), 0).astype(np.float32) / 255.0
    t0 = time.perf_counter()
    out = sess.run(None, {"images": blob})[0][0].T
    ms = (time.perf_counter() - t0) * 1000.0

    cls_scores = out[:, 4:]
    cls_ids = np.argmax(cls_scores, axis=1)
    scores = np.max(cls_scores, axis=1)
    mask = (scores >= conf) & (cls_ids == 2)
    out, scores = out[mask], scores[mask]

    panels = []
    if len(out) > 0:
        cx, cy, bw, bh = out[:, 0], out[:, 1], out[:, 2], out[:, 3]
        x1 = np.clip((cx - bw * 0.5 - lx) / r, 0, w)
        y1 = np.clip((cy - bh * 0.5 - ty) / r, 0, h)
        x2 = np.clip((cx + bw * 0.5 - lx) / r, 0, w)
        y2 = np.clip((cy + bh * 0.5 - ty) / r, 0, h)
        for bx1, by1, bx2, by2, sc in zip(x1, y1, x2, y2, scores):
            panels.append({"x1": float(bx1), "y1": float(by1), "x2": float(bx2), "y2": float(by2), "score": float(sc)})
    return filtrar_paneles_limpios(panels, w, h), ms


def infer_rfdetr_panels(sess: ort.InferenceSession, img_rgb: np.ndarray, conf: float = 0.40):
    """Solo clase 1 = panel (viñeta) de RF-DETR Medium (conf=0.40 para evitar cajas fantasma)."""
    h, w = img_rgb.shape[:2]
    res = cv2.resize(img_rgb, (576, 576), interpolation=cv2.INTER_LINEAR).astype(np.float32) / 255.0
    res = (res - np.array([0.485, 0.456, 0.406], dtype=np.float32)) / np.array([0.229, 0.224, 0.225], dtype=np.float32)
    blob = np.expand_dims(np.transpose(res, (2, 0, 1)), 0)
    t0 = time.perf_counter()
    dets, lbls = sess.run(None, {"input": blob})
    ms = (time.perf_counter() - t0) * 1000.0

    probs = 1.0 / (1.0 + np.exp(-np.clip(lbls[0], -30.0, 30.0)))
    cls_ids = np.argmax(probs, axis=1)
    scores = np.max(probs, axis=1)
    panels = []
    for box, cid, sc in zip(dets[0], cls_ids, scores):
        if float(sc) < conf or int(cid) != 1:
            continue
        cx, cy, bw, bh = [float(v) for v in box]
        x1 = float(np.clip((cx - bw * 0.5) * w, 0, w))
        y1 = float(np.clip((cy - bh * 0.5) * h, 0, h))
        x2 = float(np.clip((cx + bw * 0.5) * w, 0, w))
        y2 = float(np.clip((cy + bh * 0.5) * h, 0, h))
        panels.append({"x1": x1, "y1": y1, "x2": x2, "y2": y2, "score": float(sc)})
    return filtrar_paneles_limpios(panels, w, h), ms


def dibujar_combo(
    img_rgb: np.ndarray,
    panels_ord: List[Dict[str, Any]],
    globos_ord: List[Dict[str, Any]],
    titulo: str,
    subtitulo: str,
) -> np.ndarray:
    canvas = cv2.cvtColor(img_rgb, cv2.COLOR_RGB2BGR)

    # Viñetas en azul
    for idx, p in enumerate(panels_ord, 1):
        x1, y1, x2, y2 = int(p["x1"]), int(p["y1"]), int(p["x2"]), int(p["y2"])
        cv2.rectangle(canvas, (x1 + 2, y1 + 2), (x2 - 2, y2 - 2), (255, 140, 0), 3)
        tag = f"P{idx}"
        (tw, th), _ = cv2.getTextSize(tag, cv2.FONT_HERSHEY_SIMPLEX, 0.72, 2)
        cv2.rectangle(canvas, (x1 + 4, y1 + 4), (x1 + tw + 12, y1 + th + 12), (255, 140, 0), -1)
        cv2.putText(canvas, tag, (x1 + 8, y1 + th + 8), cv2.FONT_HERSHEY_SIMPLEX, 0.72, (255, 255, 255), 2, cv2.LINE_AA)

    # Globos RT-DETR en verde con orden final de lectura
    for idx, g in enumerate(globos_ord, 1):
        x1, y1, x2, y2 = int(g["x1"]), int(g["y1"]), int(g["x2"]), int(g["y2"])
        cv2.rectangle(canvas, (x1, y1), (x2, y2), (30, 195, 55), 2)
        tag = f"#{idx}"
        (tw, th), _ = cv2.getTextSize(tag, cv2.FONT_HERSHEY_SIMPLEX, 0.56, 2)
        ty = max(th + 5, y1)
        cv2.rectangle(canvas, (x1, ty - th - 5), (x1 + tw + 6, ty), (30, 195, 55), -1)
        cv2.putText(canvas, tag, (x1 + 3, ty - 3), cv2.FONT_HERSHEY_SIMPLEX, 0.56, (255, 255, 255), 2, cv2.LINE_AA)

    bar = np.full((58, canvas.shape[1], 3), (24, 24, 28), dtype=np.uint8)
    cv2.putText(bar, titulo, (10, 24), cv2.FONT_HERSHEY_SIMPLEX, 0.66, (255, 255, 255), 2, cv2.LINE_AA)
    cv2.putText(bar, subtitulo, (10, 48), cv2.FONT_HERSHEY_SIMPLEX, 0.52, (180, 230, 255), 1, cv2.LINE_AA)
    return np.vstack([bar, canvas])


def main():
    print("Cargando modelos ONNX: RT-DETR INT8 (globos) + Manga109 YOLOv11s (viñetas) + RF-DETR Med (viñetas)...")
    sess_rtdetr = get_comic_session(descargar_si_falta=False)
    if sess_rtdetr is None:
        raise RuntimeError("No se encontró rtdetr_comic_int8.onnx en lira_db/layout_models/")
    s_m109 = crear_sesion(os.path.join(MODELS_DIR, "manga109_yv11s.onnx"))
    s_rf = crear_sesion(os.path.join(MODELS_DIR, "rfdetr_panel.onnx"))

    # Warmup
    dummy = np.zeros((400, 300, 3), dtype=np.uint8)
    detectar_globos_comic(dummy)
    infer_manga109_panels(s_m109, dummy)
    infer_rfdetr_panels(s_rf, dummy)

    stats = {
        "m109": {"ms": [], "pags_multi": 0, "pags": 0, "paneles": [], "globos": []},
        "rfdetr": {"ms": [], "pags_multi": 0, "pags": 0, "paneles": [], "globos": []},
        "rtdetr_ms": [],
    }
    reporte_obras = []
    t_global = time.perf_counter()

    for obra in OBRAS:
        if not os.path.isfile(obra["ruta"]):
            print(f"[SKIP] No existe: {obra['ruta']}")
            continue

        obra_dir = os.path.join(OUT_DIR, obra["id"])
        os.makedirs(obra_dir, exist_ok=True)
        doc = fitz.open(obra["ruta"])
        total_doc = len(doc)
        start = obra["start"]
        end = min(total_doc, start + obra["max_pags"])
        n_pags = end - start
        print(f"\n=== {obra['titulo']} ({n_pags} págs, dir={obra['dir'].upper()}) ===")

        obra_stats = {
            "m109": {"ms": [], "multi": 0, "paneles": []},
            "rfdetr": {"ms": [], "multi": 0, "paneles": []},
            "rtdetr_ms": [],
            "globos": [],
        }

        for p_idx in range(start, end):
            page = doc[p_idx]
            pix = page.get_pixmap(dpi=130, alpha=False)
            img_rgb = np.frombuffer(pix.samples, dtype=np.uint8).reshape(pix.height, pix.width, 3).copy()
            h, w = img_rgb.shape[:2]
            if max(h, w) > 1200:
                sc = 1200.0 / max(h, w)
                img_rgb = cv2.resize(img_rgb, (int(w * sc), int(h * sc)), interpolation=cv2.INTER_AREA)
                h, w = img_rgb.shape[:2]

            # 1) Globos reales con RT-DETR INT8 (una sola vez para ambos combos)
            t0 = time.perf_counter()
            globos_raw = detectar_globos_comic(img_rgb)
            ms_rt = (time.perf_counter() - t0) * 1000.0
            stats["rtdetr_ms"].append(ms_rt)
            obra_stats["rtdetr_ms"].append(ms_rt)
            obra_stats["globos"].append(len(globos_raw))

            # 2) Combo A: Manga109 YOLOv11s panels + RT-DETR bubbles
            p_m109, ms_m109 = infer_manga109_panels(s_m109, img_rgb)
            p_m109_ord = ordenar_vinietas_arbol(p_m109, direccion=obra["dir"], page_h=float(h))
            g_m109_ord = ordenar_globos_por_vinietas(
                globos_raw, p_m109_ord, direccion=obra["dir"], page_h=float(h), vinietas_preordenadas=True
            )

            # 3) Combo B: RF-DETR Med panels + RT-DETR bubbles
            p_rf, ms_rf = infer_rfdetr_panels(s_rf, img_rgb)
            p_rf_ord = ordenar_vinietas_arbol(p_rf, direccion=obra["dir"], page_h=float(h))
            g_rf_ord = ordenar_globos_por_vinietas(
                globos_raw, p_rf_ord, direccion=obra["dir"], page_h=float(h), vinietas_preordenadas=True
            )

            for key, p_list, ms_val in [("m109", p_m109_ord, ms_m109), ("rfdetr", p_rf_ord, ms_rf)]:
                stats[key]["ms"].append(ms_val)
                stats[key]["pags"] += 1
                stats[key]["paneles"].append(len(p_list))
                stats[key]["globos"].append(len(globos_raw))
                if len(p_list) >= 2:
                    stats[key]["pags_multi"] += 1
                    obra_stats[key]["multi"] += 1
                obra_stats[key]["ms"].append(ms_val)
                obra_stats[key]["paneles"].append(len(p_list))

            img_a = dibujar_combo(
                img_rgb,
                p_m109_ord,
                g_m109_ord,
                f"A. Manga109 YV11s (36 MB) + RT-DETR INT8 | {obra['dir'].upper()}",
                f"Paneles: {len(p_m109_ord)} ({ms_m109:.0f} ms) | Globos RT-DETR: {len(g_m109_ord)} ({ms_rt:.0f} ms)",
            )
            img_b = dibujar_combo(
                img_rgb,
                p_rf_ord,
                g_rf_ord,
                f"B. RF-DETR Med (115 MB) + RT-DETR INT8 | {obra['dir'].upper()}",
                f"Paneles: {len(p_rf_ord)} ({ms_rf:.0f} ms) | Globos RT-DETR: {len(g_rf_ord)} ({ms_rt:.0f} ms)",
            )

            sep = np.full((img_a.shape[0], 10, 3), (40, 40, 45), dtype=np.uint8)
            comp = np.hstack([img_a, sep, img_b])
            out_path = os.path.join(obra_dir, f"p{p_idx + 1:03d}.jpg")
            cv2.imwrite(out_path, comp, [int(cv2.IMWRITE_JPEG_QUALITY), 86])

        doc.close()
        gc.collect()

        reporte_obras.append((obra["titulo"], n_pags, obra_stats))
        print(
            f"  Globos RT-DETR/pág: {np.mean(obra_stats['globos']):.1f} ({np.mean(obra_stats['rtdetr_ms']):.0f} ms) | "
            f"Combo A (M109): {obra_stats['m109']['multi']}/{n_pags} págs >=2p ({np.mean(obra_stats['m109']['ms']):.0f} ms) | "
            f"Combo B (RF-DETR): {obra_stats['rfdetr']['multi']}/{n_pags} págs >=2p ({np.mean(obra_stats['rfdetr']['ms']):.0f} ms)"
        )

    elapsed = time.perf_counter() - t_global
    md = [
        "# Benchmark Combo Real: Viñetas (Opción 2 vs Opción 3) + Globos RT-DETR INT8",
        "",
        f"- **Páginas evaluadas:** {stats['m109']['pags']} páginas reales (6 obras)",
        f"- **Tiempo total:** {elapsed:.1f} s",
        f"- **RT-DETR INT8 (globos, compartido):** {np.mean(stats['rtdetr_ms']):.0f} ms/pág promedio",
        "",
        "## Resumen Global",
        "",
        "| Combo | Peso Paneles | Latencia Paneles | Latencia Total (Panel+RT-DETR) | Págs con >=2 Viñetas | Viñetas/pág |",
        "|---|---:|---:|---:|---:|---:|",
        f"| **A. Manga109 YOLOv11s + RT-DETR INT8** | 36.1 MB | **{np.mean(stats['m109']['ms']):.0f} ms** | **{np.mean(stats['m109']['ms']) + np.mean(stats['rtdetr_ms']):.0f} ms** | {stats['m109']['pags_multi']}/{stats['m109']['pags']} ({100*stats['m109']['pags_multi']/max(1,stats['m109']['pags']):.0f}%) | {np.mean(stats['m109']['paneles']):.1f} |",
        f"| **B. RF-DETR Medium + RT-DETR INT8** | 115.0 MB | {np.mean(stats['rfdetr']['ms']):.0f} ms | {np.mean(stats['rfdetr']['ms']) + np.mean(stats['rtdetr_ms']):.0f} ms | **{stats['rfdetr']['pags_multi']}/{stats['rfdetr']['pags']} ({100*stats['rfdetr']['pags_multi']/max(1,stats['rfdetr']['pags']):.0f}%)** | {np.mean(stats['rfdetr']['paneles']):.1f} |",
        "",
        "## Desglose por Obra",
        "",
        "| Obra | Págs | Globos RT-DETR/pág | Combo A (>=2p / prom) | Combo B (>=2p / prom) |",
        "|---|---:|---:|---:|---:|",
    ]
    for titulo, n_pags, os_st in reporte_obras:
        md.append(
            f"| {titulo} | {n_pags} | {np.mean(os_st['globos']):.1f} | "
            f"{os_st['m109']['multi']}/{n_pags} ({np.mean(os_st['m109']['paneles']):.1f}p, {np.mean(os_st['m109']['ms']):.0f}ms) | "
            f"{os_st['rfdetr']['multi']}/{n_pags} ({np.mean(os_st['rfdetr']['paneles']):.1f}p, {np.mean(os_st['rfdetr']['ms']):.0f}ms) |"
        )

    rep_path = os.path.join(OUT_DIR, "REPORTE_COMBO_PANELES_RTDETR.md")
    with open(rep_path, "w", encoding="utf-8") as f:
        f.write("\n".join(md) + "\n")
    print(f"\nReporte guardado en: {rep_path}")


if __name__ == "__main__":
    main()
