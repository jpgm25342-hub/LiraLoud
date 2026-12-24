"""
Benchmark comparativo 3-en-1 (hasta 20 páginas por obra, 105 páginas reales)
de modelos neuronales ONNX de detección de VIÑETAS + TEXTO en cómics y manga:

  1. YOLO26n Panel Detector (9.6 MB, 1024x1024, NMS-free)
  2. Manga109 YOLOv11s      (36.1 MB, 640x640)
  3. RF-DETR Medium Panel   (115.0 MB, 576x576, Transformer NMS-free)

Genera en `benchmark_comics_resultados/benchmark_paneles_modelos_20p/`:
  - <obra>/p<NNN>.jpg -> Comparativa 1x3 lado a lado con Viñetas (Azul P1..Pn) + Globos ordenados (Verde #1..#k)
  - REPORTE_PANELES_3MODELOS_20P.md -> Tabla de velocidad y métricas por obra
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
    ordenar_globos_comic,
    ordenar_globos_por_vinietas,
)

MODELS_DIR = os.path.join(ROOT_DIR, "benchmark_comics_resultados", "modelos_paneles")
OUT_DIR = os.path.join(ROOT_DIR, "benchmark_comics_resultados", "benchmark_paneles_modelos_20p")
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


def infer_yolo26n(sess: ort.InferenceSession, img_rgb: np.ndarray, conf: float = 0.30):
    """YOLO26n end2end [1,300,6]: x1,y1,x2,y2,score,cls (0=frame, 1=text)."""
    h, w = img_rgb.shape[:2]
    padded, r, lx, ty = letterbox_square(img_rgb, 1024)
    blob = np.expand_dims(np.transpose(padded, (2, 0, 1)), 0).astype(np.float32) / 255.0
    t0 = time.perf_counter()
    out = sess.run(None, {"images": blob})[0][0]
    ms = (time.perf_counter() - t0) * 1000.0

    panels, texts = [], []
    for row in out:
        sc = float(row[4])
        if sc < conf:
            continue
        x1 = float(np.clip((row[0] - lx) / r, 0, w))
        y1 = float(np.clip((row[1] - ty) / r, 0, h))
        x2 = float(np.clip((row[2] - lx) / r, 0, w))
        y2 = float(np.clip((row[3] - ty) / r, 0, h))
        if (x2 - x1) < 8 or (y2 - y1) < 8:
            continue
        item = {"x1": x1, "y1": y1, "x2": x2, "y2": y2, "score": sc}
        cls_id = int(row[5])
        if cls_id == 0:
            panels.append(item)
        elif cls_id == 1:
            texts.append(item)
    return panels, texts, ms


def infer_manga109_yv11s(sess: ort.InferenceSession, img_rgb: np.ndarray, conf: float = 0.30):
    """YOLOv11s [1,8,N]: cx,cy,bw,bh, cls0..3 (2=frame, 3=text)."""
    h, w = img_rgb.shape[:2]
    padded, r, lx, ty = letterbox_square(img_rgb, 640)
    blob = np.expand_dims(np.transpose(padded, (2, 0, 1)), 0).astype(np.float32) / 255.0
    t0 = time.perf_counter()
    out = sess.run(None, {"images": blob})[0][0].T  # [N, 8]
    ms = (time.perf_counter() - t0) * 1000.0

    cls_scores = out[:, 4:]
    cls_ids = np.argmax(cls_scores, axis=1)
    scores = np.max(cls_scores, axis=1)
    mask = (scores >= conf) & ((cls_ids == 2) | (cls_ids == 3))
    out, cls_ids, scores = out[mask], cls_ids[mask], scores[mask]

    panels, texts = [], []
    if len(out) > 0:
        cx, cy, bw, bh = out[:, 0], out[:, 1], out[:, 2], out[:, 3]
        x1 = np.clip((cx - bw * 0.5 - lx) / r, 0, w)
        y1 = np.clip((cy - bh * 0.5 - ty) / r, 0, h)
        x2 = np.clip((cx + bw * 0.5 - lx) / r, 0, w)
        y2 = np.clip((cy + bh * 0.5 - ty) / r, 0, h)
        boxes = np.stack([x1, y1, x2, y2], axis=1).astype(np.float32)

        for target_cls, dest in [(2, panels), (3, texts)]:
            idxs = np.where(cls_ids == target_cls)[0]
            if len(idxs) == 0:
                continue
            keep = _nms_boxes(boxes[idxs], scores[idxs], iou_thresh=0.45)
            for k in keep:
                gi = idxs[k]
                bx1, by1, bx2, by2 = [float(v) for v in boxes[gi]]
                if (bx2 - bx1) >= 8 and (by2 - by1) >= 8:
                    dest.append({"x1": bx1, "y1": by1, "x2": bx2, "y2": by2, "score": float(scores[gi])})
    return panels, texts, ms


def infer_rfdetr(sess: ort.InferenceSession, img_rgb: np.ndarray, conf: float = 0.35):
    """RF-DETR-Medium [1,3,576,576]: dets=[1,300,4] cxcywh norm, labels=[1,300,5] (1=panel, 2=text)."""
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
    panels, texts = [], []
    for box, cid, sc in zip(dets[0], cls_ids, scores):
        if float(sc) < conf or int(cid) not in (1, 2):
            continue
        cx, cy, bw, bh = [float(v) for v in box]
        x1 = float(np.clip((cx - bw * 0.5) * w, 0, w))
        y1 = float(np.clip((cy - bh * 0.5) * h, 0, h))
        x2 = float(np.clip((cx + bw * 0.5) * w, 0, w))
        y2 = float(np.clip((cy + bh * 0.5) * h, 0, h))
        if (x2 - x1) < 8 or (y2 - y1) < 8:
            continue
        item = {"x1": x1, "y1": y1, "x2": x2, "y2": y2, "score": float(sc)}
        if int(cid) == 1:
            panels.append(item)
        else:
            texts.append(item)
    return panels, texts, ms


def dibujar_panel_modelo(
    img_rgb: np.ndarray,
    panels_ord: List[Dict[str, Any]],
    texts_ord: List[Dict[str, Any]],
    titulo: str,
    subtitulo: str,
) -> np.ndarray:
    canvas = cv2.cvtColor(img_rgb, cv2.COLOR_RGB2BGR)
    for idx, p in enumerate(panels_ord, 1):
        x1, y1, x2, y2 = int(p["x1"]), int(p["y1"]), int(p["x2"]), int(p["y2"])
        cv2.rectangle(canvas, (x1 + 2, y1 + 2), (x2 - 2, y2 - 2), (255, 150, 0), 3)
        cv2.putText(canvas, f"P{idx}", (x1 + 8, min(y2 - 6, y1 + 28)), cv2.FONT_HERSHEY_SIMPLEX, 0.75, (255, 100, 0), 2, cv2.LINE_AA)

    for idx, t in enumerate(texts_ord, 1):
        x1, y1, x2, y2 = int(t["x1"]), int(t["y1"]), int(t["x2"]), int(t["y2"])
        cv2.rectangle(canvas, (x1, y1), (x2, y2), (35, 195, 55), 2)
        tag = f"#{idx}"
        (tw, th), _ = cv2.getTextSize(tag, cv2.FONT_HERSHEY_SIMPLEX, 0.55, 2)
        ty = max(th + 5, y1)
        cv2.rectangle(canvas, (x1, ty - th - 5), (x1 + tw + 6, ty), (35, 195, 55), -1)
        cv2.putText(canvas, tag, (x1 + 3, ty - 3), cv2.FONT_HERSHEY_SIMPLEX, 0.55, (255, 255, 255), 2, cv2.LINE_AA)

    bar = np.full((56, canvas.shape[1], 3), (24, 24, 28), dtype=np.uint8)
    cv2.putText(bar, titulo, (10, 24), cv2.FONT_HERSHEY_SIMPLEX, 0.65, (255, 255, 255), 2, cv2.LINE_AA)
    cv2.putText(bar, subtitulo, (10, 46), cv2.FONT_HERSHEY_SIMPLEX, 0.52, (180, 225, 255), 1, cv2.LINE_AA)
    return np.vstack([bar, canvas])


def main():
    print("Cargando 3 modelos neuronales de viñetas+texto ONNX...")
    s_y26 = crear_sesion(os.path.join(MODELS_DIR, "yolo26n_panel.onnx"))
    s_m109 = crear_sesion(os.path.join(MODELS_DIR, "manga109_yv11s.onnx"))
    s_rf = crear_sesion(os.path.join(MODELS_DIR, "rfdetr_panel.onnx"))

    # Warmup
    dummy = np.zeros((400, 300, 3), dtype=np.uint8)
    infer_yolo26n(s_y26, dummy)
    infer_manga109_yv11s(s_m109, dummy)
    infer_rfdetr(s_rf, dummy)

    modelos = [
        ("yolo26n", "1. YOLO26n Panel (9.6 MB)", s_y26, infer_yolo26n),
        ("manga109", "2. Manga109 YOLOv11s (36.1 MB)", s_m109, infer_manga109_yv11s),
        ("rfdetr", "3. RF-DETR Med (115 MB)", s_rf, infer_rfdetr),
    ]

    stats_global: Dict[str, Dict[str, List[float]]] = {
        k: {"ms": [], "panels": [], "texts": [], "has_panels": []} for k, _, _, _ in modelos
    }
    resumen_obras = []
    total_pags = 0

    for obra in OBRAS:
        if not os.path.isfile(obra["ruta"]):
            continue
        obra_dir = os.path.join(OUT_DIR, obra["id"])
        os.makedirs(obra_dir, exist_ok=True)
        doc = fitz.open(obra["ruta"])
        start = min(obra["start"], max(0, len(doc) - 1))
        end = min(len(doc), start + obra["max_pags"])

        obra_stats = {k: {"ms": [], "panels": [], "texts": [], "has_p": 0} for k, _, _, _ in modelos}
        print(f"\n=== {obra['titulo']} ({end - start} pags: {start + 1}..{end}) ===")

        for p_idx in range(start, end):
            try:
                pix = doc[p_idx].get_pixmap(dpi=110, alpha=False)
                img = np.frombuffer(pix.samples, dtype=np.uint8).reshape((pix.height, pix.width, pix.n))
                if pix.n == 1:
                    img_rgb = cv2.cvtColor(img, cv2.COLOR_GRAY2RGB)
                elif pix.n == 4:
                    img_rgb = cv2.cvtColor(img, cv2.COLOR_RGBA2RGB)
                else:
                    img_rgb = img.copy()
                del pix
                h, w = img_rgb.shape[:2]

                paneles_vis = []
                for key, titulo_m, sess, fn in modelos:
                    panels, texts, ms = fn(sess, img_rgb)
                    panels_ord = ordenar_globos_comic(panels, direccion=obra["dir"], page_h=float(h))
                    texts_ord = ordenar_globos_por_vinietas(
                        texts, panels_ord, direccion=obra["dir"], page_h=float(h), vinietas_preordenadas=True
                    )
                    obra_stats[key]["ms"].append(ms)
                    obra_stats[key]["panels"].append(len(panels_ord))
                    obra_stats[key]["texts"].append(len(texts_ord))
                    if len(panels_ord) >= 2:
                        obra_stats[key]["has_p"] += 1

                    stats_global[key]["ms"].append(ms)
                    stats_global[key]["panels"].append(len(panels_ord))
                    stats_global[key]["texts"].append(len(texts_ord))
                    stats_global[key]["has_panels"].append(1.0 if len(panels_ord) >= 2 else 0.0)

                    sub = f"{ms:.0f}ms | Vinietas: {len(panels_ord)} | Globos: {len(texts_ord)} ({obra['dir'].upper()})"
                    paneles_vis.append(dibujar_panel_modelo(img_rgb, panels_ord, texts_ord, titulo_m, sub))

                strip = np.hstack(paneles_vis)
                if strip.shape[1] > 2400:
                    sc = 2400.0 / float(strip.shape[1])
                    strip = cv2.resize(strip, (2400, int(strip.shape[0] * sc)), interpolation=cv2.INTER_AREA)
                cv2.imwrite(
                    os.path.join(obra_dir, f"p{p_idx + 1:03d}.jpg"),
                    strip,
                    [int(cv2.IMWRITE_JPEG_QUALITY), 85],
                )
                total_pags += 1
            except Exception as e:
                print(f"  [ERR] {obra['id']} p.{p_idx + 1}: {e}")

        doc.close()
        gc.collect()
        n_ok = len(obra_stats["yolo26n"]["ms"])
        if n_ok > 0:
            resumen_obras.append((obra, n_ok, obra_stats))
            print(
                f"  {obra['id']:10s} ({n_ok:2d}p) | "
                f"Y26n: {np.mean(obra_stats['yolo26n']['ms']):4.0f}ms ({np.mean(obra_stats['yolo26n']['panels']):.1f}v, {np.mean(obra_stats['yolo26n']['texts']):.1f}g) | "
                f"M109: {np.mean(obra_stats['manga109']['ms']):4.0f}ms ({np.mean(obra_stats['manga109']['panels']):.1f}v, {np.mean(obra_stats['manga109']['texts']):.1f}g) | "
                f"RF-DETR: {np.mean(obra_stats['rfdetr']['ms']):4.0f}ms ({np.mean(obra_stats['rfdetr']['panels']):.1f}v, {np.mean(obra_stats['rfdetr']['texts']):.1f}g)"
            )

    md = [
        "# Benchmark 3 Modelos Neuronales de Vinietas + Globos (105 paginas reales)",
        "",
        f"Total evaluado: **{total_pags} paginas** en CPU ONNX (4 hilos, 110 DPI). Cada imagen muestra **1x3 lado a lado**:",
        "`1. YOLO26n (9.6 MB)` | `2. Manga109 YOLOv11s (36.1 MB)` | `3. RF-DETR Med (115 MB)`.",
        "Leyenda: **Azul (`P1..Pn`)** = viñetas detectadas | **Verde (`#1..#k`)** = globos ordenados por viñeta.",
        "",
        "## Resumen Global (Promedio sobre 105 paginas)",
        "",
        "| Modelo | Peso | Velocidad (ms/pag) | Vinietas/pag | % Pags con >=2 Vinietas | Globos/pag |",
        "|---|---:|---:|---:|---:|---:|",
    ]
    pesos = {"yolo26n": "9.6 MB", "manga109": "36.1 MB", "rfdetr": "115.0 MB"}
    for key, titulo_m, _, _ in modelos:
        sg = stats_global[key]
        md.append(
            f"| {titulo_m} | {pesos[key]} | **{np.mean(sg['ms']):.0f} ms** | "
            f"{np.mean(sg['panels']):.1f} | **{np.mean(sg['has_panels']) * 100:.0f}%** | {np.mean(sg['texts']):.1f} |"
        )

    md += ["", "## Desglose por Obra", ""]
    for obra, n_ok, ost in resumen_obras:
        md.append(f"### {obra['titulo']} ({n_ok} pags — carpeta `{obra['id']}/`)")
        md.append("| Modelo | Tiempo (ms) | Vinietas/pag | % Pags >=2 Vinietas | Globos/pag |")
        md.append("|---|---:|---:|---:|---:|")
        for key, titulo_m, _, _ in modelos:
            o = ost[key]
            md.append(
                f"| {titulo_m} | **{np.mean(o['ms']):.0f} ms** | {np.mean(o['panels']):.1f} | "
                f"{(o['has_p'] / n_ok) * 100:.0f}% | {np.mean(o['texts']):.1f} |"
            )
        md.append("")

    rep_path = os.path.join(OUT_DIR, "REPORTE_PANELES_3MODELOS_20P.md")
    with open(rep_path, "w", encoding="utf-8") as f:
        f.write("\n".join(md))
    print(f"\nBenchmark 3 modelos completado ({total_pags} pags). Reporte: {rep_path}")


if __name__ == "__main__":
    main()
