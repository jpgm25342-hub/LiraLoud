# LiraLoud
# Copyright 2026 José Pablo González Macías
# Licensed under the Apache License, Version 2.0

"""
Motor de traducción visual in-place para Cómics y Manga (Fase 2).

Cuando `estado_app.modo_lectura == "comic"` y el usuario traduce una página o rango:
  1. Detecta bloques de texto y máscara quirúrgica a nivel de píxel (`seg`) con
     `Comic-Text-Detector` (`comic_text_detector.onnx`, ~90.3 MB, descarga bajo demanda).
  2. Extrae el texto con 1 pasada completa de RapidOCR asignada a cada bloque.
  3. Traduce cada globo/cartela preservando el color del texto (negro o blanco sobre fondo oscuro).
  4. Borra únicamente las letras originales con `cv2.inpaint(..., INPAINT_TELEA)` usando `seg`
     e inserta solo el parche limpio sobre el globo (sin tocar el arte del resto de la página).
  5. Re-compone el texto traducido centrado y auto-ajustado con `page.insert_htmlbox` (Unicode).
  6. Invalida la caché OCR cómic de esa página para que TTS/karaoke lean la traducción nueva.
"""

import glob
import html
import os
import re
import threading
import urllib.request
from typing import Any, Callable, Dict, List, Optional, Tuple

import cv2
import fitz
import numpy as np
import onnxruntime as ort

from backend.core.estado_global import estado_app
from backend.core.logger_config import logger
from backend.documento.comic_layout_engine import (
    DIR_LAYOUT_MODELOS,
    _nms_boxes,
    _unir_guiones_salto_linea,
    ordenar_lineas_en_globo,
)
from backend.documento.ocr_engine import DIR_OCR_CACHE, _get_ocr_engine, _ocr_lock

MODELO_CTD_FILENAME = "comic_text_detector.onnx"
MODELO_CTD_URL = (
    "https://huggingface.co/mayocream/comic-text-detector-onnx/resolve/main/comic-text-detector.onnx"
)
MIN_CTD_MODEL_BYTES = 40_000_000  # ~90.3 MB esperado

_session_ctd = None
_ctd_session_lock = threading.Lock()
_ctd_download_lock = threading.Lock()


def ruta_modelo_ctd_local() -> str:
    """Devuelve la ruta preferida de `comic_text_detector.onnx`."""
    candidatos = [
        os.path.join(DIR_LAYOUT_MODELOS, MODELO_CTD_FILENAME),
        os.path.join(estado_app.base_dir, "layout_models", MODELO_CTD_FILENAME),
        os.path.join(getattr(estado_app, "bundle_dir", estado_app.base_dir), "layout_models", MODELO_CTD_FILENAME),
    ]
    for ruta in candidatos:
        if os.path.isfile(ruta) and os.path.getsize(ruta) >= MIN_CTD_MODEL_BYTES:
            return ruta
    return candidatos[0]


def modelo_ctd_descargado() -> bool:
    ruta = ruta_modelo_ctd_local()
    return os.path.isfile(ruta) and os.path.getsize(ruta) >= MIN_CTD_MODEL_BYTES


def _descargar_ctd_atomico(url: str, destino: str, timeout: int = 180) -> bool:
    tmp_path = f"{destino}.tmp"
    try:
        os.makedirs(os.path.dirname(destino), exist_ok=True)
        req = urllib.request.Request(url, headers={"User-Agent": "LiraLoud-ComicTranslate/1.0"})
        with urllib.request.urlopen(req, timeout=timeout) as resp, open(tmp_path, "wb") as out:
            while True:
                bloque = resp.read(65536)
                if not bloque:
                    break
                out.write(bloque)
        if os.path.getsize(tmp_path) < MIN_CTD_MODEL_BYTES:
            raise ValueError("Archivo comic_text_detector.onnx incompleto o corrupto")
        os.replace(tmp_path, destino)
        return True
    except Exception as e:
        logger.warning(f"[COMIC_TRAD] Error descargando Comic-Text-Detector: {e}")
        try:
            if os.path.exists(tmp_path):
                os.remove(tmp_path)
        except Exception:
            pass
        return False


def asegurar_modelo_ctd(descargar_si_falta: bool = True) -> Optional[str]:
    """Retorna la ruta local de `comic_text_detector.onnx`, descargándolo bajo demanda si falta."""
    if modelo_ctd_descargado():
        return ruta_modelo_ctd_local()

    if not descargar_si_falta:
        return None

    if getattr(estado_app, "modo_privacidad_estricta", False):
        logger.info("[COMIC_TRAD] Privacidad estricta activa: se omite descarga de Comic-Text-Detector.")
        return None

    with _ctd_download_lock:
        if modelo_ctd_descargado():
            return ruta_modelo_ctd_local()
        destino = os.path.join(DIR_LAYOUT_MODELOS, MODELO_CTD_FILENAME)
        logger.info("[COMIC_TRAD] Descargando Comic-Text-Detector (90.3 MB) desde HuggingFace...")
        if _descargar_ctd_atomico(MODELO_CTD_URL, destino):
            logger.info(f"[COMIC_TRAD] Comic-Text-Detector listo en {destino}")
            return destino
        return None


def get_ctd_session(descargar_si_falta: bool = True):
    global _session_ctd
    if _session_ctd is not None:
        return _session_ctd

    ruta = asegurar_modelo_ctd(descargar_si_falta=descargar_si_falta)
    if not ruta:
        return None

    with _ctd_session_lock:
        if _session_ctd is None:
            opts = ort.SessionOptions()
            opts.intra_op_num_threads = min(4, os.cpu_count() or 4)
            opts.graph_optimization_level = ort.GraphOptimizationLevel.ORT_ENABLE_ALL
            opts.enable_cpu_mem_arena = False
            opts.enable_mem_pattern = False
            logger.info("[COMIC_TRAD] Cargando sesión ONNX Comic-Text-Detector...")
            _session_ctd = ort.InferenceSession(ruta, opts, providers=["CPUExecutionProvider"])
    return _session_ctd


def _letterbox_ctd(img_rgb: np.ndarray, size: int = 1024) -> Tuple[np.ndarray, float, int, int]:
    """Redimensiona manteniendo aspecto con padding inferior/derecho hasta `size x size`."""
    h, w = img_rgb.shape[:2]
    ratio = min(size / float(h), size / float(w))
    rw = max(1, int(round(w * ratio)))
    rh = max(1, int(round(h * ratio)))
    resized = cv2.resize(img_rgb, (rw, rh), interpolation=cv2.INTER_LINEAR)
    canvas = np.full((size, size, 3), 114, dtype=np.uint8)
    canvas[:rh, :rw] = resized
    return canvas, ratio, rw, rh


def detectar_bloques_y_mascara_ctd(
    img_rgb: np.ndarray,
    conf: float = 0.25,
    descargar_si_falta: bool = True,
) -> Tuple[List[Dict[str, Any]], Optional[np.ndarray]]:
    """
    Ejecuta `Comic-Text-Detector` (blk + seg + det) sobre `img_rgb`.
    Devuelve `(bloques, seg_mask)` donde `seg_mask` es uint8 (0 o 255) del tamaño exacto de `img_rgb`.
    """
    session = get_ctd_session(descargar_si_falta=descargar_si_falta)
    if session is None or img_rgb is None or img_rgb.size == 0:
        return [], None

    h, w = img_rgb.shape[:2]
    padded, ratio, resized_w, resized_h = _letterbox_ctd(img_rgb, size=1024)
    blob = np.expand_dims(np.transpose(padded, (2, 0, 1)), 0).astype(np.float32) / 255.0

    with _ctd_session_lock:
        blk, seg, det = session.run(None, {"images": blob})

    # 1) Decodificar cajas `blk` (YOLOv5: [1, N, 7])
    preds = blk[0]
    preds = preds[preds[:, 4] > conf]
    results: List[Dict[str, Any]] = []
    if len(preds) > 0:
        cls_scores = preds[:, 5:] * preds[:, 4:5]
        cls_ids = np.argmax(cls_scores, axis=1)
        scores = np.max(cls_scores, axis=1)
        valid = scores > conf
        preds, cls_ids, scores = preds[valid], cls_ids[valid], scores[valid]

        if len(preds) > 0:
            cx, cy, bw, bh = preds[:, 0], preds[:, 1], preds[:, 2], preds[:, 3]
            x1 = np.clip((cx - bw * 0.5) / ratio, 0.0, float(w))
            y1 = np.clip((cy - bh * 0.5) / ratio, 0.0, float(h))
            x2 = np.clip((cx + bw * 0.5) / ratio, 0.0, float(w))
            y2 = np.clip((cy + bh * 0.5) / ratio, 0.0, float(h))
            boxes = np.stack([x1, y1, x2, y2], axis=1).astype(np.float32)
            keep = _nms_boxes(boxes, scores.astype(np.float32), iou_thresh=0.40)
            for idx in keep:
                if (boxes[idx, 2] - boxes[idx, 0]) < 8.0 or (boxes[idx, 3] - boxes[idx, 1]) < 8.0:
                    continue
                results.append({
                    "x1": float(boxes[idx, 0]),
                    "y1": float(boxes[idx, 1]),
                    "x2": float(boxes[idx, 2]),
                    "y2": float(boxes[idx, 3]),
                    "score": float(scores[idx]),
                    "label": "blk" if int(cls_ids[idx]) == 0 else "blk2",
                })

    # 2) Máscara de texto a nivel de píxel (`seg`) y mapa de líneas (`det`)
    seg_map = seg[0, 0, :resized_h, :resized_w]
    det_map = det[0, 0, :resized_h, :resized_w]
    seg_mask_small = (seg_map > 0.35).astype(np.uint8) * 255
    det_mask_small = (det_map > 0.35).astype(np.uint8) * 255

    # 3) Recuperar texto fuera de `blk` (cartelas/SFX con `det+seg`)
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
        if area_small < 140 or cw < 12.0 or ch < 12.0:
            continue
        results.append({
            "x1": cx1,
            "y1": cy1,
            "x2": min(float(w), cx1 + cw),
            "y2": min(float(h), cy1 + ch),
            "score": 0.95,
            "label": "det+seg",
        })

    seg_mask = cv2.resize(seg_mask_small, (w, h), interpolation=cv2.INTER_NEAREST)
    return results, seg_mask


def _ejecutar_ocr_pagina_1pasada(img_rgb: np.ndarray) -> List[Tuple[List[List[float]], str, float]]:
    """Ejecuta RapidOCR en 1 pasada completa (o franjas horizontales si es webtoon muy alto)."""
    h, w = img_rgb.shape[:2]
    img_bgr = cv2.cvtColor(img_rgb, cv2.COLOR_RGB2BGR)
    engine = _get_ocr_engine()
    if engine is None:
        return []

    lineas_totales: List[Tuple[List[List[float]], str, float]] = []
    if h > w * 2.5:
        band_h = max(1000, int(w * 1.4))
        overlap = 120
        y = 0
        while y < h:
            y2 = min(h, y + band_h)
            crop = img_bgr[y:y2, :]
            with _ocr_lock:
                res, _ = engine(crop)
            if res:
                for pts, txt, sc in res:
                    shifted = [[float(p[0]), float(p[1]) + y] for p in pts]
                    lineas_totales.append((shifted, str(txt), float(sc)))
            if y2 >= h:
                break
            y = y2 - overlap
    else:
        with _ocr_lock:
            res, _ = engine(img_bgr)
        if res:
            for pts, txt, sc in res:
                lineas_totales.append(([[float(p[0]), float(p[1])] for p in pts], str(txt), float(sc)))
    return lineas_totales


def _muestrear_color_texto_globo(
    img_rgb: np.ndarray, seg_mask: np.ndarray, box: Dict[str, Any]
) -> Tuple[str, bool]:
    """
    Estima si el texto original del globo es oscuro o claro usando `seg_mask`.
    Retorna `(color_css_hex, es_texto_claro)`.
    """
    h, w = img_rgb.shape[:2]
    x1 = max(0, int(box["x1"]))
    y1 = max(0, int(box["y1"]))
    x2 = min(w, int(box["x2"]))
    y2 = min(h, int(box["y2"]))
    if x2 <= x1 or y2 <= y1:
        return "#111111", False

    crop_rgb = img_rgb[y1:y2, x1:x2]
    crop_mask = seg_mask[y1:y2, x1:x2] > 0
    bg_mask = ~crop_mask

    gray = cv2.cvtColor(crop_rgb, cv2.COLOR_RGB2GRAY)
    fg_lum = float(np.median(gray[crop_mask])) if np.any(crop_mask) else 20.0
    bg_lum = float(np.median(gray[bg_mask])) if np.any(bg_mask) else 245.0

    # Si el fondo es oscuro y el texto es más claro -> texto blanco
    if bg_lum < 110.0 and fg_lum > bg_lum + 25.0:
        return "#FFFFFF", True
    return "#111111", False


def extraer_bloques_traducibles_comic(
    img_rgb: np.ndarray,
    boxes: List[Dict[str, Any]],
    seg_mask: np.ndarray,
    ocr_fn: Optional[Callable[[np.ndarray], List[Tuple[List[List[float]], str, float]]]] = None,
) -> List[Dict[str, Any]]:
    """Asigna líneas de RapidOCR (1 pasada) a los bloques de `Comic-Text-Detector`."""
    if not boxes:
        return []
    lineas_pagina = ocr_fn(img_rgb) if ocr_fn is not None else _ejecutar_ocr_pagina_1pasada(img_rgb)
    if not lineas_pagina:
        return []

    cubetas: List[List[Tuple[List[List[float]], str, float]]] = [[] for _ in boxes]
    for pts, txt, sc in lineas_pagina:
        txt_clean = (txt or "").strip()
        if not txt_clean:
            continue
        xs = [p[0] for p in pts]
        ys = [p[1] for p in pts]
        lx1, ly1, lx2, ly2 = min(xs), min(ys), max(xs), max(ys)
        l_area = max(1.0, (lx2 - lx1) * (ly2 - ly1))

        mejor_idx = -1
        mejor_ratio = 0.0
        for idx, b in enumerate(boxes):
            inter = max(0.0, min(lx2, b["x2"] + 6.0) - max(lx1, b["x1"] - 6.0)) * max(
                0.0, min(ly2, b["y2"] + 6.0) - max(ly1, b["y1"] - 6.0)
            )
            ratio = inter / l_area
            if ratio > mejor_ratio:
                mejor_ratio = ratio
                mejor_idx = idx
        if mejor_idx >= 0 and mejor_ratio >= 0.35:
            cubetas[mejor_idx].append((pts, txt_clean, sc))

    bloques_con_texto: List[Dict[str, Any]] = []
    for idx, b in enumerate(boxes):
        lineas = cubetas[idx]
        if not lineas:
            continue
        lineas_ord = ordenar_lineas_en_globo(lineas)
        texto = _unir_guiones_salto_linea(" ".join(t for _, t, _ in lineas_ord))
        # Omitir ruido puro sin letras/dígitos
        if not re.search(r"[A-Za-z0-9\u00C0-\u024F\u3040-\u30FF\u4E00-\u9FFF]", texto):
            continue
        color_css, es_claro = _muestrear_color_texto_globo(img_rgb, seg_mask, b)
        bloques_con_texto.append({
            **b,
            "texto_original": texto,
            "color_css": color_css,
            "es_texto_claro": es_claro,
            "num_lineas": max(1, len(lineas_ord)),
        })
    return bloques_con_texto


def _aplicar_inpainting_bloques(
    img_rgb: np.ndarray,
    seg_mask: np.ndarray,
    bloques_traducidos: List[Dict[str, Any]],
) -> np.ndarray:
    """Borra quirúrgicamente SOLO los píxeles de texto de los bloques traducidos con Telea."""
    h, w = img_rgb.shape[:2]
    mask_inpaint = np.zeros((h, w), dtype=np.uint8)
    for b in bloques_traducidos:
        x1 = max(0, int(b["x1"]) - 4)
        y1 = max(0, int(b["y1"]) - 4)
        x2 = min(w, int(b["x2"]) + 4)
        y2 = min(h, int(b["y2"]) + 4)
        if x2 <= x1 or y2 <= y1:
            continue
        sub = seg_mask[y1:y2, x1:x2]
        if np.any(sub > 0):
            mask_inpaint[y1:y2, x1:x2] = np.maximum(mask_inpaint[y1:y2, x1:x2], sub)
        else:
            # Respaldo puntual si `seg` quedó muy tenue dentro del bloque
            mask_inpaint[y1 + 2 : max(y1 + 3, y2 - 2), x1 + 2 : max(x1 + 3, x2 - 2)] = 255

    kernel = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5))
    mask_inpaint = cv2.dilate(mask_inpaint, kernel, iterations=2)
    img_bgr = cv2.cvtColor(img_rgb, cv2.COLOR_RGB2BGR)
    cleaned_bgr = cv2.inpaint(img_bgr, mask_inpaint, inpaintRadius=5, flags=cv2.INPAINT_TELEA)
    return cv2.cvtColor(cleaned_bgr, cv2.COLOR_BGR2RGB)


def _estimar_tamano_fuente_inicial(rect_pdf: fitz.Rect, texto: str, num_lineas: int) -> float:
    """Estima un tamaño de fuente cómodo de cómic acorde al área del globo y longitud del texto."""
    w = max(12.0, rect_pdf.width)
    h = max(10.0, rect_pdf.height)
    n_chars = max(1, len(texto))
    # Aproximación por área: cada carácter ocupa ~0.58*fs de ancho y ~1.18*fs de alto
    fs_area = ((w * h * 0.78) / (n_chars * 0.68)) ** 0.5
    fs_lineas = (h / max(1.2, float(num_lineas) * 1.25))
    fs = min(fs_area, fs_lineas * 1.15)
    return max(5.5, min(14.5, fs))


def _renderizar_texto_en_globo_pdf(
    page: fitz.Page,
    rect_pdf: fitz.Rect,
    texto_trad: str,
    color_css: str,
    num_lineas: int,
) -> None:
    """Dibuja el texto traducido centrado horizontal y verticalmente dentro del globo."""
    pad_x = min(4.0, rect_pdf.width * 0.04)
    pad_y = min(3.0, rect_pdf.height * 0.04)
    rect_inner = fitz.Rect(
        rect_pdf.x0 + pad_x,
        rect_pdf.y0 + pad_y,
        max(rect_pdf.x0 + pad_x + 8.0, rect_pdf.x1 - pad_x),
        max(rect_pdf.y0 + pad_y + 8.0, rect_pdf.y1 - pad_y),
    )
    fs = _estimar_tamano_fuente_inicial(rect_inner, texto_trad, num_lineas)
    texto_html = html.escape(texto_trad).replace("\n", "<br/>")
    css = (
        f"body {{ margin: 0; padding: 0; font-family: sans-serif; font-weight: 700; "
        f"font-size: {fs:.1f}pt; line-height: 1.12; color: {color_css}; text-align: center; }}"
    )
    markup = (
        f"<div style='width:100%; height:100%; display:table;'>"
        f"<div style='display:table-cell; vertical-align:middle; text-align:center;'>"
        f"{texto_html}</div></div>"
    )
    try:
        page.insert_htmlbox(rect_inner, markup, css=css, scale_low=0.32)
    except Exception as e:
        logger.warning(f"[COMIC_TRAD] Fallback insert_textbox por error htmlbox: {e}")
        color_rgb = (1.0, 1.0, 1.0) if color_css.upper() == "#FFFFFF" else (0.07, 0.07, 0.07)
        page.insert_textbox(
            rect_inner,
            texto_trad,
            fontsize=max(5.0, fs * 0.85),
            fontname="helv",
            color=color_rgb,
            align=fitz.TEXT_ALIGN_CENTER,
        )


def _invalidar_cache_ocr_comic_pagina(pagina_idx: int) -> None:
    """Elimina entradas en caché OCR cómic para `pagina_idx` tras traducir visualmente la página."""
    try:
        patron = os.path.join(DIR_OCR_CACHE, f"comic_ocr_*_p{pagina_idx}.json")
        for archivo in glob.glob(patron):
            try:
                os.remove(archivo)
            except Exception:
                pass
    except Exception:
        pass


def traducir_pagina_comic_inplace(
    doc: fitz.Document,
    page: fitz.Page,
    pdf_path: str,
    pagina_idx: int,
    origen: str,
    destino: str,
    motor: str,
    traducir_texto_fn: Callable[[str, str, str, str], str],
    ocr_fn: Optional[Callable[[np.ndarray], List[Tuple[List[List[float]], str, float]]]] = None,
) -> Optional[int]:
    """
    Traduce visualmente una página de cómic/manga in-place usando `Comic-Text-Detector`.
    Retorna el número de globos traducidos (`>= 0`), o `None` si `Comic-Text-Detector`
    no está disponible (para permitir fallback limpio al flujo estándar).
    """
    pix = page.get_pixmap(dpi=150, alpha=False)
    img_rgb = np.frombuffer(pix.samples, dtype=np.uint8).reshape(pix.height, pix.width, 3).copy()
    h, w = img_rgb.shape[:2]
    if max(h, w) > 2000:
        sc = 2000.0 / float(max(h, w))
        img_rgb = cv2.resize(img_rgb, (int(w * sc), int(h * sc)), interpolation=cv2.INTER_AREA)
        h, w = img_rgb.shape[:2]

    boxes, seg_mask = detectar_bloques_y_mascara_ctd(img_rgb, descargar_si_falta=True)
    if seg_mask is None:
        return None
    if not boxes:
        return 0

    bloques = extraer_bloques_traducibles_comic(img_rgb, boxes, seg_mask, ocr_fn=ocr_fn)
    if not bloques:
        return 0

    bloques_traducidos: List[Dict[str, Any]] = []
    for b in bloques:
        texto_orig = b["texto_original"]
        texto_trad = (traducir_texto_fn(texto_orig, origen, destino, motor) or "").strip()
        if not texto_trad or texto_trad.lower() == texto_orig.strip().lower():
            continue
        bloques_traducidos.append({**b, "texto_traducido": texto_trad})

    if not bloques_traducidos:
        return 0

    cleaned_rgb = _aplicar_inpainting_bloques(img_rgb, seg_mask, bloques_traducidos)
    scale_x = page.rect.width / float(w)
    scale_y = page.rect.height / float(h)

    for b in bloques_traducidos:
        pad = 3
        px1 = max(0, int(b["x1"]) - pad)
        py1 = max(0, int(b["y1"]) - pad)
        px2 = min(w, int(b["x2"]) + pad)
        py2 = min(h, int(b["y2"]) + pad)
        if px2 <= px1 or py2 <= py1:
            continue

        crop_bgr = cv2.cvtColor(cleaned_rgb[py1:py2, px1:px2], cv2.COLOR_RGB2BGR)
        ok, buf = cv2.imencode(".png", crop_bgr)
        if not ok:
            continue

        rect_patch = fitz.Rect(px1 * scale_x, py1 * scale_y, px2 * scale_x, py2 * scale_y)
        page.insert_image(rect_patch, stream=buf.tobytes(), overlay=True)

        rect_texto = fitz.Rect(
            b["x1"] * scale_x,
            b["y1"] * scale_y,
            b["x2"] * scale_x,
            b["y2"] * scale_y,
        )
        _renderizar_texto_en_globo_pdf(
            page,
            rect_texto,
            b["texto_traducido"],
            b["color_css"],
            b["num_lineas"],
        )

    _invalidar_cache_ocr_comic_pagina(pagina_idx)
    logger.info(
        f"[COMIC_TRAD] Página {pagina_idx + 1} traducida con Comic-Text-Detector: "
        f"{len(bloques_traducidos)} globos."
    )
    return len(bloques_traducidos)
