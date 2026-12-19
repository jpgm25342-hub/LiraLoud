"""
Benchmark comparativo de modelos ONNX para detección de texto/globos en cómics y manga.

Compara sobre páginas reales de `libros_biblioteca/`:
  1. DocLayout-YOLO (baseline actual de LiraLoud)
  2. ogkalu/comic-text-and-bubble-detector (detector-v4-s_int8.onnx, ~10.6 MB)
  3. ogkalu/comic-text-and-bubble-detector (detector_int8.onnx, ~41.8 MB)
  4. mayocream/comic-text-detector-onnx (comic-text-detector.onnx, ~90.3 MB + máscara de píxel para traducción)

Genera en `benchmark_comics_resultados/`:
  - imagenes/*_comparativa.png (cuadrícula 2x2 con detecciones y orden de lectura numerado)
  - imagenes/*_traduccion_preview.png (original + máscara de texto + globos limpios listos para traducción)
  - resultados_raw.json
  - REPORTE_BENCHMARK.md
"""

import ast
import json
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

OUT_DIR = os.path.join(ROOT_DIR, "benchmark_comics_resultados")
IMG_DIR = os.path.join(OUT_DIR, "imagenes")
MODELS_DIR = os.path.join(OUT_DIR, "modelos")
DOCLAYOUT_PATH = os.path.join(ROOT_DIR, "layout_models", "doclayout_yolo_docstructbench_imgsz1024.onnx")

os.makedirs(IMG_DIR, exist_ok=True)

# Páginas reales de prueba (2 páginas interiores con diálogo por obra)
DATASET_PRUEBAS = [
    {
        "id": "invincible_comic",
        "titulo": "Invincible (Cómic Occidental Color)",
        "ruta": os.path.join(ROOT_DIR, "libros_biblioteca", "archive_20210523_20210523_0901_Invincible_Comic.pdf"),
        "paginas": [2, 5],
        "direccion": "ltr",
    },
    {
        "id": "witch_hat_manga",
        "titulo": "Witch Hat Atelier (Manga B&N Detallado)",
        "ruta": os.path.join(ROOT_DIR, "libros_biblioteca", "archive_witch-hat-atelier-manga_Witch_Hat_Atelier_Manga.pdf"),
        "paginas": [3, 6],
        "direccion": "rtl",
    },
    {
        "id": "mieruko_manga",
        "titulo": "Mieruko-chan Cap. 1 (MangaDex)",
        "ruta": os.path.join(ROOT_DIR, "libros_biblioteca", "md_5ac9a412-c6f_Mieruko-chan_cap_1.pdf"),
        "paginas": [3, 7],
        "direccion": "rtl",
    },
]

RTDETR_LABELS = {0: "bubble", 1: "text_bubble", 2: "text_free"}


def crear_sesion_onnx(model_path: str, threads: int = 4) -> ort.InferenceSession:
    opts = ort.SessionOptions()
    opts.intra_op_num_threads = threads
    opts.graph_optimization_level = ort.GraphOptimizationLevel.ORT_ENABLE_ALL
    return ort.InferenceSession(model_path, opts, providers=["CPUExecutionProvider"])


def renderizar_pagina_rgb(pdf_path: str, page_idx: int, dpi: int = 150) -> np.ndarray:
    doc = fitz.open(pdf_path)
    try:
        idx = min(page_idx, len(doc) - 1)
        page = doc[idx]
        pix = page.get_pixmap(dpi=dpi, alpha=False)
        img = np.frombuffer(pix.samples, dtype=np.uint8).reshape((pix.height, pix.width, pix.n))
        if pix.n == 4:
            img = cv2.cvtColor(img, cv2.COLOR_RGBA2RGB)
        elif pix.n == 1:
            img = cv2.cvtColor(img, cv2.COLOR_GRAY2RGB)
        return img.copy()
    finally:
        doc.close()


def letterbox(img: np.ndarray, new_shape: int = 1024, stride: int = 32, fixed_square: bool = False):
    h, w = img.shape[:2]
    r = min(new_shape / h, new_shape / w)
    resized_w, resized_h = int(round(w * r)), int(round(h * r))
    resized = cv2.resize(img, (resized_w, resized_h), interpolation=cv2.INTER_LINEAR)
    if fixed_square:
        pad_w = new_shape - resized_w
        pad_h = new_shape - resized_h
        top, bottom = 0, pad_h
        left, right = 0, pad_w
    else:
        pad_w = (new_shape - resized_w) % stride
        pad_h = (new_shape - resized_h) % stride
        top, bottom = pad_h // 2, pad_h - pad_h // 2
        left, right = pad_w // 2, pad_w - pad_w // 2
    padded = cv2.copyMakeBorder(resized, top, bottom, left, right, cv2.BORDER_CONSTANT, value=(114, 114, 114))
    return padded, r, (left, top), (resized_w, resized_h)


def nms_boxes(boxes: np.ndarray, scores: np.ndarray, iou_thresh: float = 0.45) -> List[int]:
    if len(boxes) == 0:
        return []
    x1, y1, x2, y2 = boxes[:, 0], boxes[:, 1], boxes[:, 2], boxes[:, 3]
    areas = np.maximum(0.0, x2 - x1) * np.maximum(0.0, y2 - y1)
    order = scores.argsort()[::-1]
    keep = []
    while order.size > 0:
        i = int(order[0])
        keep.append(i)
        if order.size == 1:
            break
        xx1 = np.maximum(x1[i], x1[order[1:]])
        yy1 = np.maximum(y1[i], y1[order[1:]])
        xx2 = np.minimum(x2[i], x2[order[1:]])
        yy2 = np.minimum(y2[i], y2[order[1:]])
        w = np.maximum(0.0, xx2 - xx1)
        h = np.maximum(0.0, yy2 - yy1)
        inter = w * h
        iou = inter / (areas[i] + areas[order[1:]] - inter + 1e-6)
        order = order[np.where(iou <= iou_thresh)[0] + 1]
    return keep


def ordenar_globos_lectura(boxes: List[Dict[str, Any]], direccion: str = "ltr", page_h: int = 1000) -> List[Dict[str, Any]]:
    """Ordena globos en bandas verticales aproximadas (LTR para cómic, RTL para manga)."""
    if not boxes:
        return []
    band_h = max(40.0, page_h * 0.14)
    ordered = sorted(
        boxes,
        key=lambda b: (
            int(((b["y1"] + b["y2"]) * 0.5) // band_h),
            -((b["x1"] + b["x2"]) * 0.5) if direccion == "rtl" else ((b["x1"] + b["x2"]) * 0.5),
            b["y1"],
        ),
    )
    return ordered


def infer_doclayout_yolo(session: ort.InferenceSession, names: Dict[int, str], img_rgb: np.ndarray, conf: float = 0.28):
    h, w = img_rgb.shape[:2]
    padded, ratio, (pad_x, pad_y), _ = letterbox(img_rgb, new_shape=1024, stride=32, fixed_square=False)
    blob = np.expand_dims(np.transpose(padded, (2, 0, 1)), 0).astype(np.float32) / 255.0
    t0 = time.perf_counter()
    preds = session.run(None, {"images": blob})[0]
    ms = (time.perf_counter() - t0) * 1000.0
    valid = preds[preds[..., 4] > conf]
    results = []
    for row in valid:
        x1 = float(np.clip((row[0] - pad_x) / ratio, 0, w))
        y1 = float(np.clip((row[1] - pad_y) / ratio, 0, h))
        x2 = float(np.clip((row[2] - pad_x) / ratio, 0, w))
        y2 = float(np.clip((row[3] - pad_y) / ratio, 0, h))
        cls_id = int(row[5])
        results.append({
            "x1": x1, "y1": y1, "x2": x2, "y2": y2,
            "score": float(row[4]),
            "label": names.get(cls_id, str(cls_id)),
        })
    return results, ms


def infer_rtdetr(session: ort.InferenceSession, img_rgb: np.ndarray, conf: float = 0.35):
    h, w = img_rgb.shape[:2]
    resized = cv2.resize(img_rgb, (640, 640), interpolation=cv2.INTER_LINEAR)
    blob = np.expand_dims(np.transpose(resized, (2, 0, 1)), 0).astype(np.float32) / 255.0
    orig_sizes = np.array([[w, h]], dtype=np.int64)
    t0 = time.perf_counter()
    labels, boxes, scores = session.run(None, {"images": blob, "orig_target_sizes": orig_sizes})
    ms = (time.perf_counter() - t0) * 1000.0

    labels = labels[0]
    boxes = boxes[0]
    scores = scores[0]
    text_boxes = []
    bubble_boxes = []
    for lbl, box, sc in zip(labels, boxes, scores):
        if float(sc) < conf:
            continue
        x1, y1, x2, y2 = [float(v) for v in box]
        x1, x2 = max(0.0, min(x1, w)), max(0.0, min(x2, w))
        y1, y2 = max(0.0, min(y1, h)), max(0.0, min(y2, h))
        if (x2 - x1) < 6 or (y2 - y1) < 6:
            continue
        lbl_name = RTDETR_LABELS.get(int(lbl), str(int(lbl)))
        item = {
            "x1": x1, "y1": y1, "x2": x2, "y2": y2,
            "score": float(sc),
            "label": lbl_name,
        }
        if lbl_name == "bubble":
            bubble_boxes.append(item)
        else:
            text_boxes.append(item)

    # Deduplicate text boxes first
    if text_boxes:
        arr_b = np.array([[r["x1"], r["y1"], r["x2"], r["y2"]] for r in text_boxes], dtype=np.float32)
        arr_s = np.array([r["score"] for r in text_boxes], dtype=np.float32)
        keep = nms_boxes(arr_b, arr_s, iou_thresh=0.45)
        text_boxes = [text_boxes[i] for i in keep]

    # Keep a `bubble` box ONLY if it does not already contain a `text_bubble`/`text_free` box
    final_results = list(text_boxes)
    for b in bubble_boxes:
        b_area = max(1.0, (b["x2"] - b["x1"]) * (b["y2"] - b["y1"]))
        covered = False
        for t in text_boxes:
            ix1, iy1 = max(b["x1"], t["x1"]), max(b["y1"], t["y1"])
            ix2, iy2 = min(b["x2"], t["x2"]), min(b["y2"], t["y2"])
            inter = max(0.0, ix2 - ix1) * max(0.0, iy2 - iy1)
            t_area = max(1.0, (t["x2"] - t["x1"]) * (t["y2"] - t["y1"]))
            if (inter / t_area) > 0.45 or (inter / b_area) > 0.35:
                covered = True
                break
        if not covered:
            final_results.append(b)
    return final_results, ms


def infer_comic_text_detector(session: ort.InferenceSession, img_rgb: np.ndarray, conf: float = 0.22):
    h, w = img_rgb.shape[:2]
    padded, ratio, _, (resized_w, resized_h) = letterbox(img_rgb, new_shape=1024, stride=32, fixed_square=True)
    blob = np.expand_dims(np.transpose(padded, (2, 0, 1)), 0).astype(np.float32) / 255.0

    t0 = time.perf_counter()
    blk, seg, det = session.run(None, {"images": blob})
    ms = (time.perf_counter() - t0) * 1000.0

    # 1. Decode YOLOv5 blk output: [1, N, 7] -> cx, cy, bw, bh, obj_conf, cls0, cls1
    preds = blk[0]
    obj_conf = preds[:, 4]
    mask = obj_conf > conf
    preds = preds[mask]

    results = []
    if len(preds) > 0:
        cls_scores = preds[:, 5:] * preds[:, 4:5]
        cls_ids = np.argmax(cls_scores, axis=1)
        scores = np.max(cls_scores, axis=1)
        valid = scores > conf
        preds = preds[valid]
        cls_ids = cls_ids[valid]
        scores = scores[valid]

        if len(preds) > 0:
            cx, cy, bw, bh = preds[:, 0], preds[:, 1], preds[:, 2], preds[:, 3]
            x1 = np.clip((cx - bw / 2.0) / ratio, 0, w)
            y1 = np.clip((cy - bh / 2.0) / ratio, 0, h)
            x2 = np.clip((cx + bw / 2.0) / ratio, 0, w)
            y2 = np.clip((cy + bh / 2.0) / ratio, 0, h)
            boxes = np.stack([x1, y1, x2, y2], axis=1)
            keep = nms_boxes(boxes, scores, iou_thresh=0.40)
            for idx in keep:
                if (boxes[idx, 2] - boxes[idx, 0]) < 8 or (boxes[idx, 3] - boxes[idx, 1]) < 8:
                    continue
                results.append({
                    "x1": float(boxes[idx, 0]),
                    "y1": float(boxes[idx, 1]),
                    "x2": float(boxes[idx, 2]),
                    "y2": float(boxes[idx, 3]),
                    "score": float(scores[idx]),
                    "label": "blk" if int(cls_ids[idx]) == 0 else "blk2",
                })

    # 2. Extract pixel text mask (`seg`) and DBNet line map (`det`) cropped to valid area
    seg_map = seg[0, 0, :resized_h, :resized_w]
    det_map = det[0, 0, :resized_h, :resized_w]
    seg_mask_small = (seg_map > 0.35).astype(np.uint8) * 255
    det_mask_small = (det_map > 0.35).astype(np.uint8) * 255

    # 3. Fuse `det` + `seg` ONLY outside regions already covered by `blk` boxes
    fused_small = cv2.bitwise_or(seg_mask_small, det_mask_small)
    for b in results:
        bx1 = max(0, int(round(b["x1"] * ratio)) - 4)
        by1 = max(0, int(round(b["y1"] * ratio)) - 4)
        bx2 = min(resized_w, int(round(b["x2"] * ratio)) + 4)
        by2 = min(resized_h, int(round(b["y2"] * ratio)) + 4)
        fused_small[by1:by2, bx1:bx2] = 0

    k_close = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (15, 15))
    grouped = cv2.morphologyEx(fused_small, cv2.MORPH_CLOSE, k_close)
    grouped = cv2.dilate(grouped, np.ones((5, 5), np.uint8), iterations=1)
    num_labels, _lbls, stats, _centroids = cv2.connectedComponentsWithStats(grouped, connectivity=8)

    for i in range(1, num_labels):
        cx1 = float(stats[i, cv2.CC_STAT_LEFT]) / ratio
        cy1 = float(stats[i, cv2.CC_STAT_TOP]) / ratio
        cw = float(stats[i, cv2.CC_STAT_WIDTH]) / ratio
        ch = float(stats[i, cv2.CC_STAT_HEIGHT]) / ratio
        area_small = int(stats[i, cv2.CC_STAT_AREA])
        if area_small < 140 or cw < 12 or ch < 12:
            continue
        cx2, cy2 = min(float(w), cx1 + cw), min(float(h), cy1 + ch)
        results.append({
            "x1": cx1, "y1": cy1, "x2": cx2, "y2": cy2,
            "score": 0.99,
            "label": "det+seg",
        })

    seg_mask = cv2.resize(seg_mask_small, (w, h), interpolation=cv2.INTER_NEAREST)
    return results, ms, seg_mask


def ejecutar_ocr_en_cajas(ocr_engine, img_rgb: np.ndarray, boxes: List[Dict[str, Any]]) -> Tuple[List[str], float, int]:
    h, w = img_rgb.shape[:2]
    textos = []
    total_palabras = 0
    t0 = time.perf_counter()
    for b in boxes:
        x1 = max(0, int(b["x1"]) - 4)
        y1 = max(0, int(b["y1"]) - 4)
        x2 = min(w, int(b["x2"]) + 4)
        y2 = min(h, int(b["y2"]) + 4)
        crop = img_rgb[y1:y2, x1:x2]
        if crop.size == 0 or crop.shape[0] < 8 or crop.shape[1] < 8:
            continue
        crop_bgr = cv2.cvtColor(crop, cv2.COLOR_RGB2BGR)
        res, _ = ocr_engine(crop_bgr)
        if res:
            txt = " ".join([item[1].strip() for item in res if item[1].strip()])
            if txt:
                textos.append(txt)
                total_palabras += len(txt.split())
    ms = (time.perf_counter() - t0) * 1000.0
    return textos, ms, total_palabras


def ejecutar_ocr_pagina_completa(ocr_engine, img_rgb: np.ndarray) -> Tuple[List[str], float, int]:
    img_bgr = cv2.cvtColor(img_rgb, cv2.COLOR_RGB2BGR)
    t0 = time.perf_counter()
    res, _ = ocr_engine(img_bgr)
    ms = (time.perf_counter() - t0) * 1000.0
    textos = [item[1].strip() for item in (res or []) if item[1].strip()]
    total_palabras = sum(len(t.split()) for t in textos)
    return textos, ms, total_palabras


def dibujar_detecciones(
    img_rgb: np.ndarray,
    boxes: List[Dict[str, Any]],
    titulo: str,
    subtitulo: str,
    color_bgr: Tuple[int, int, int],
) -> np.ndarray:
    canvas = cv2.cvtColor(img_rgb, cv2.COLOR_RGB2BGR)
    for idx, b in enumerate(boxes, start=1):
        x1, y1, x2, y2 = int(b["x1"]), int(b["y1"]), int(b["x2"]), int(b["y2"])
        cv2.rectangle(canvas, (x1, y1), (x2, y2), color_bgr, 3)
        tag = f"#{idx} {b['label']} {b['score']:.2f}"
        (tw, th), _ = cv2.getTextSize(tag, cv2.FONT_HERSHEY_SIMPLEX, 0.55, 2)
        ty = max(th + 6, y1)
        cv2.rectangle(canvas, (x1, ty - th - 6), (x1 + tw + 8, ty), color_bgr, -1)
        cv2.putText(canvas, tag, (x1 + 4, ty - 4), cv2.FONT_HERSHEY_SIMPLEX, 0.55, (255, 255, 255), 2, cv2.LINE_AA)

    # Header banner
    header_h = 74
    header = np.full((header_h, canvas.shape[1], 3), (24, 24, 28), dtype=np.uint8)
    cv2.putText(header, titulo, (16, 32), cv2.FONT_HERSHEY_SIMPLEX, 0.9, (255, 255, 255), 2, cv2.LINE_AA)
    cv2.putText(header, subtitulo, (16, 60), cv2.FONT_HERSHEY_SIMPLEX, 0.65, (180, 220, 255), 2, cv2.LINE_AA)
    return np.vstack([header, canvas])


def generar_preview_traduccion(img_rgb: np.ndarray, seg_mask: np.ndarray, boxes: List[Dict[str, Any]]) -> np.ndarray:
    """Muestra Original | Máscara de texto (CTD) | Inpainting limpio listo para reescribir traducción."""
    orig_bgr = cv2.cvtColor(img_rgb, cv2.COLOR_RGB2BGR)

    # Overlay rojo semitransparente donde CTD detectó píxeles de texto
    overlay = orig_bgr.copy()
    overlay[seg_mask > 0] = (0, 60, 255)
    mask_vis = cv2.addWeighted(orig_bgr, 0.55, overlay, 0.45, 0)

    # Dilatar máscara 3px y limpiar con OpenCV Telea inpainting (simula borrado previo a traducir)
    kernel = np.ones((5, 5), np.uint8)
    dilated = cv2.dilate(seg_mask, kernel, iterations=1)
    cleaned = cv2.inpaint(orig_bgr, dilated, inpaintRadius=4, flags=cv2.INPAINT_TELEA)

    # Etiquetar cada panel
    panels = []
    for title, im in [
        ("1. Original", orig_bgr),
        ("2. Mascara de texto (Comic-Text-Detector)", mask_vis),
        ("3. Limpieza Inpainting (Listo para traducir)", cleaned),
    ]:
        h_bar = np.full((56, im.shape[1], 3), (24, 24, 28), dtype=np.uint8)
        cv2.putText(h_bar, title, (16, 38), cv2.FONT_HERSHEY_SIMPLEX, 0.85, (255, 255, 255), 2, cv2.LINE_AA)
        panels.append(np.vstack([h_bar, im]))

    # Escalar a ancho razonable para visualización rápida
    target_h = 1100
    resized_panels = []
    for p in panels:
        scale = target_h / p.shape[0]
        resized_panels.append(cv2.resize(p, (int(p.shape[1] * scale), target_h), interpolation=cv2.INTER_AREA))
    return np.hstack(resized_panels)


def main():
    print("Cargando sesiones ONNX y RapidOCR...")
    from rapidocr_onnxruntime import RapidOCR

    ocr_engine = RapidOCR(use_cls=False, intra_op_num_threads=4)

    doc_sess = crear_sesion_onnx(DOCLAYOUT_PATH)
    doc_names = ast.literal_eval(doc_sess.get_modelmeta().custom_metadata_map.get("names", "{}"))

    rtdetr_s_path = os.path.join(MODELS_DIR, "rtdetr_v4_s_int8.onnx")
    rtdetr_m_path = os.path.join(MODELS_DIR, "rtdetr_int8.onnx")
    ctd_path = os.path.join(MODELS_DIR, "comic_text_detector.onnx")

    rtdetr_s_sess = crear_sesion_onnx(rtdetr_s_path)
    rtdetr_m_sess = crear_sesion_onnx(rtdetr_m_path)
    ctd_sess = crear_sesion_onnx(ctd_path)

    # Warmup para tiempos reales en caliente
    dummy = np.zeros((800, 600, 3), dtype=np.uint8)
    infer_doclayout_yolo(doc_sess, doc_names, dummy)
    infer_rtdetr(rtdetr_s_sess, dummy)
    infer_rtdetr(rtdetr_m_sess, dummy)
    infer_comic_text_detector(ctd_sess, dummy)

    registros = []

    for item in DATASET_PRUEBAS:
        if not os.path.exists(item["ruta"]):
            print(f"[SKIP] No existe: {item['ruta']}")
            continue

        for p_num in item["paginas"]:
            print(f"\n>>> Procesando {item['titulo']} - Pagina {p_num + 1} ({item['direccion'].upper()})...")
            img_rgb = renderizar_pagina_rgb(item["ruta"], p_num, dpi=150)
            h, w = img_rgb.shape[:2]

            # 1. Baseline: DocLayout-YOLO + RapidOCR página completa
            doc_boxes, doc_ms = infer_doclayout_yolo(doc_sess, doc_names, img_rgb)
            full_texts, full_ocr_ms, full_words = ejecutar_ocr_pagina_completa(ocr_engine, img_rgb)

            # 2. RT-DETR v4-s INT8 (10.6 MB)
            rts_boxes, rts_ms = infer_rtdetr(rtdetr_s_sess, img_rgb, conf=0.35)
            rts_boxes = ordenar_globos_lectura(rts_boxes, item["direccion"], h)
            rts_texts, rts_ocr_ms, rts_words = ejecutar_ocr_en_cajas(ocr_engine, img_rgb, rts_boxes)

            # 3. RT-DETR INT8 (41.8 MB)
            rtm_boxes, rtm_ms = infer_rtdetr(rtdetr_m_sess, img_rgb, conf=0.35)
            rtm_boxes = ordenar_globos_lectura(rtm_boxes, item["direccion"], h)
            rtm_texts, rtm_ocr_ms, rtm_words = ejecutar_ocr_en_cajas(ocr_engine, img_rgb, rtm_boxes)

            # 4. Comic-Text-Detector (90.3 MB + fusión blk+det+seg)
            ctd_boxes, ctd_ms, seg_mask = infer_comic_text_detector(ctd_sess, img_rgb, conf=0.22)
            ctd_boxes = ordenar_globos_lectura(ctd_boxes, item["direccion"], h)
            ctd_texts, ctd_ocr_ms, ctd_words = ejecutar_ocr_en_cajas(ocr_engine, img_rgb, ctd_boxes)

            # Guardar comparativa 2x2
            p1 = dibujar_detecciones(
                img_rgb, doc_boxes,
                "1. DocLayout-YOLO (Actual)",
                f"Det: {doc_ms:.0f} ms | OCR Full: {full_ocr_ms:.0f} ms | Cajas: {len(doc_boxes)} | Palabras: {full_words}",
                (40, 140, 255),
            )
            p2 = dibujar_detecciones(
                img_rgb, rts_boxes,
                "2. RT-DETR v4-s INT8 (10.6 MB)",
                f"Det: {rts_ms:.0f} ms | OCR Globos: {rts_ocr_ms:.0f} ms | Cajas: {len(rts_boxes)} | Palabras: {rts_words}",
                (40, 200, 60),
            )
            p3 = dibujar_detecciones(
                img_rgb, rtm_boxes,
                "3. RT-DETR INT8 (41.8 MB)",
                f"Det: {rtm_ms:.0f} ms | OCR Globos: {rtm_ocr_ms:.0f} ms | Cajas: {len(rtm_boxes)} | Palabras: {rtm_words}",
                (220, 140, 20),
            )
            p4 = dibujar_detecciones(
                img_rgb, ctd_boxes,
                "4. Comic-Text-Detector (blk+det+seg, 90.3 MB)",
                f"Det: {ctd_ms:.0f} ms | OCR Globos: {ctd_ocr_ms:.0f} ms | Cajas: {len(ctd_boxes)} | Palabras: {ctd_words}",
                (200, 40, 200),
            )

            top_row = np.hstack([p1, p2])
            bot_row = np.hstack([p3, p4])
            grid = np.vstack([top_row, bot_row])
            # Escalar ligeramente si es gigante para abrir rápido
            if grid.shape[1] > 2600:
                sc = 2600.0 / grid.shape[1]
                grid = cv2.resize(grid, (int(grid.shape[1] * sc), int(grid.shape[0] * sc)), interpolation=cv2.INTER_AREA)

            comp_name = f"{item['id']}_p{p_num + 1}_comparativa.png"
            cv2.imwrite(os.path.join(IMG_DIR, comp_name), grid)

            # Guardar preview de traducción/inpainting
            trad_img = generar_preview_traduccion(img_rgb, seg_mask, ctd_boxes)
            trad_name = f"{item['id']}_p{p_num + 1}_traduccion_preview.png"
            cv2.imwrite(os.path.join(IMG_DIR, trad_name), trad_img)

            reg = {
                "obra": item["titulo"],
                "id": item["id"],
                "pagina": p_num + 1,
                "direccion": item["direccion"],
                "resolucion_px": f"{w}x{h}",
                "imagen_comparativa": f"imagenes/{comp_name}",
                "imagen_traduccion": f"imagenes/{trad_name}",
                "modelos": {
                    "doclayout_yolo": {
                        "det_ms": round(doc_ms, 1),
                        "ocr_ms": round(full_ocr_ms, 1),
                        "total_ms": round(doc_ms + full_ocr_ms, 1),
                        "cajas": len(doc_boxes),
                        "palabras": full_words,
                        "muestra_texto": full_texts[:4],
                    },
                    "rtdetr_v4_s_int8": {
                        "det_ms": round(rts_ms, 1),
                        "ocr_ms": round(rts_ocr_ms, 1),
                        "total_ms": round(rts_ms + rts_ocr_ms, 1),
                        "cajas": len(rts_boxes),
                        "palabras": rts_words,
                        "muestra_texto": rts_texts[:4],
                    },
                    "rtdetr_int8": {
                        "det_ms": round(rtm_ms, 1),
                        "ocr_ms": round(rtm_ocr_ms, 1),
                        "total_ms": round(rtm_ms + rtm_ocr_ms, 1),
                        "cajas": len(rtm_boxes),
                        "palabras": rtm_words,
                        "muestra_texto": rtm_texts[:4],
                    },
                    "comic_text_detector": {
                        "det_ms": round(ctd_ms, 1),
                        "ocr_ms": round(ctd_ocr_ms, 1),
                        "total_ms": round(ctd_ms + ctd_ocr_ms, 1),
                        "cajas": len(ctd_boxes),
                        "palabras": ctd_words,
                        "muestra_texto": ctd_texts[:4],
                    },
                },
            }
            registros.append(reg)
            print(
                f"  DocLayout: {doc_ms:.0f}ms ({len(doc_boxes)} cajas) | "
                f"RT-DETR-s: {rts_ms:.0f}ms ({len(rts_boxes)} cajas, OCR {rts_ocr_ms:.0f}ms) | "
                f"RT-DETR-m: {rtm_ms:.0f}ms ({len(rtm_boxes)} cajas, OCR {rtm_ocr_ms:.0f}ms) | "
                f"CTD: {ctd_ms:.0f}ms ({len(ctd_boxes)} cajas, OCR {ctd_ocr_ms:.0f}ms)"
            )

    # Guardar JSON
    with open(os.path.join(OUT_DIR, "resultados_raw.json"), "w", encoding="utf-8") as f:
        json.dump(registros, f, ensure_ascii=False, indent=2)

    # Generar REPORTE_BENCHMARK.md
    generar_reporte_md(registros)
    print(f"\nBenchmark completado. Resultados en: {OUT_DIR}")


def generar_reporte_md(registros: List[Dict[str, Any]]):
    modelos_meta = [
        ("doclayout_yolo", "DocLayout-YOLO (Actual)", "38.0 MB", "No (solo layout libros)"),
        ("rtdetr_v4_s_int8", "RT-DETR v4-s INT8", "10.6 MB", "Solo cajas (necesita borrado por caja)"),
        ("rtdetr_int8", "RT-DETR INT8", "41.8 MB", "Solo cajas (necesita borrado por caja)"),
        ("comic_text_detector", "Comic-Text-Detector", "90.3 MB", "Si (mascara de pixel exacta para inpainting)"),
    ]

    lines = [
        "# Benchmark de Deteccion de Texto en Comics y Manga (CPU ONNX)",
        "",
        f"Paginas evaluadas: **{len(registros)}** (150 DPI, `CPUExecutionProvider`, 4 hilos).",
        "",
        "## 1. Resumen de Velocidad Promedio por Pagina",
        "",
        "| Modelo | Peso | Deteccion (ms) | OCR (ms) | Total (ms) | Cajas/pag | Palabras/pag | Soporte Traduccion/Inpainting |",
        "|---|---:|---:|---:|---:|---:|---:|---|",
    ]

    for key, nombre, peso, trad_cap in modelos_meta:
        det_avg = np.mean([r["modelos"][key]["det_ms"] for r in registros])
        ocr_avg = np.mean([r["modelos"][key]["ocr_ms"] for r in registros])
        tot_avg = np.mean([r["modelos"][key]["total_ms"] for r in registros])
        cajas_avg = np.mean([r["modelos"][key]["cajas"] for r in registros])
        pal_avg = np.mean([r["modelos"][key]["palabras"] for r in registros])
        lines.append(
            f"| {nombre} | {peso} | {det_avg:.0f} ms | {ocr_avg:.0f} ms | **{tot_avg:.0f} ms** | {cajas_avg:.1f} | {pal_avg:.1f} | {trad_cap} |"
        )

    lines += [
        "",
        "## 2. Detalle por Pagina y Evidencia Visual",
        "",
    ]

    for r in registros:
        lines.append(f"### {r['obra']} — Pagina {r['pagina']} ({r['direccion'].upper()}, {r['resolucion_px']})")
        lines.append(f"- Comparativa 2x2: `{r['imagen_comparativa']}`")
        lines.append(f"- Preview traduccion/inpainting: `{r['imagen_traduccion']}`")
        lines.append("")
        lines.append("| Modelo | Det (ms) | OCR (ms) | Total (ms) | Cajas | Palabras | Primeros textos en orden |")
        lines.append("|---|---:|---:|---:|---:|---:|---|")
        for key, nombre, _, _ in modelos_meta:
            m = r["modelos"][key]
            muestra = " / ".join(m["muestra_texto"]).replace("|", " ").replace("\n", " ")[:110]
            lines.append(
                f"| {nombre} | {m['det_ms']:.0f} | {m['ocr_ms']:.0f} | {m['total_ms']:.0f} | {m['cajas']} | {m['palabras']} | {muestra} |"
            )
        lines.append("")

    with open(os.path.join(OUT_DIR, "REPORTE_BENCHMARK.md"), "w", encoding="utf-8") as f:
        f.write("\n".join(lines))


if __name__ == "__main__":
    main()
