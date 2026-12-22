# LiraLoud
# Copyright 2026 José Pablo González Macías
# Licensed under the Apache License, Version 2.0

import hashlib
import json
import os
import re
import statistics
import sys
import threading
import urllib.request
from typing import Any, Dict, List, Optional, Tuple

import cv2
import numpy as np
import onnxruntime as ort

from backend.core.estado_global import estado_app
from backend.core.logger_config import logger
from backend.documento.ocr_engine import (
    COORD_VERSION,
    DIR_OCR_CACHE,
    _get_ocr_engine,
    _ocr_lock,
    es_ocr_alta_precision,
    obtener_idioma_ocr,
)
from backend.documento.ocr_layout import _convertir_lineas_ocr_a_palabras
from backend.documento.procesador_texto import fusionar_rectangulos
from backend.documento.comic_diagonales import (
    ajustar_poligono_diagonal_vinieta,
    ordenar_4_esquinas_tl_tr_br_bl as _ordenar_4_esquinas_tl_tr_br_bl,
)
from backend.documento.comic_yolo_diagonales import enriquecer_vinietas_con_diagonales
from backend.documento.comic_overrides import (
    MAX_DIST_GLOBO_VECINO_NORM,
    MAX_DIST_VINIETA_CERCANA_NORM,
    _distancia_cajas_norm,
    cargar_override_comic_pagina,
    normalizar_override_layout,
)


def _facade_attr(name: str, default: Any) -> Any:
    mod = sys.modules.get("backend.documento.comic_layout_engine")
    if mod is not None and hasattr(mod, name):
        return getattr(mod, name)
    return default

from backend.documento.comic_ordenamiento import (
    DIRECCIONES_VALIDAS,
    normalizar_direccion_comic,
    ordenar_globos_comic,
    ordenar_globos_por_vinietas,
    _unir_guiones_salto_linea,
    ordenar_vinietas_arbol,
)

DIR_LAYOUT_MODELOS = os.path.join(estado_app.base_dir, "lira_db", "layout_models")


MODELO_COMIC_FILENAME = "rtdetr_comic_int8.onnx"


MODELO_COMIC_URL = (
    "https://huggingface.co/ogkalu/comic-text-and-bubble-detector/resolve/main/detector_int8.onnx"
)


MIN_MODEL_BYTES = 10_000_000  # ~41.8 MB esperado


MODELO_PANELES_FILENAME = "rfdetr_panel.onnx"


MODELO_PANELES_URL = (
    "https://huggingface.co/forkger/manga-panel-rfdetr/resolve/main/manga-panel-rfdetr-med-576.onnx"
)


MIN_PANEL_MODEL_BYTES = 50_000_000  # ~115 MB esperado


COMIC_OCR_CACHE_TAG = "comic_rtdetr_rfdetr_v6"


RTDETR_LABELS = {0: "bubble", 1: "text_bubble", 2: "text_free"}


_session_comic = None


_session_lock = threading.Lock()


_download_lock = threading.Lock()


_session_paneles = None


_panel_session_lock = threading.Lock()


_panel_download_lock = threading.Lock()


def ruta_modelo_comic_local() -> str:
    """Devuelve la ruta preferida del modelo RT-DETR INT8 (lira_db, base_dir o bundle_dir)."""
    candidatos = [
        os.path.join(DIR_LAYOUT_MODELOS, MODELO_COMIC_FILENAME),
        os.path.join(estado_app.base_dir, "layout_models", MODELO_COMIC_FILENAME),
        os.path.join(getattr(estado_app, "bundle_dir", estado_app.base_dir), "layout_models", MODELO_COMIC_FILENAME),
    ]
    for ruta in candidatos:
        if os.path.isfile(ruta) and os.path.getsize(ruta) >= MIN_MODEL_BYTES:
            return ruta
    return candidatos[0]


def modelo_comic_descargado() -> bool:
    ruta = ruta_modelo_comic_local()
    return os.path.isfile(ruta) and os.path.getsize(ruta) >= MIN_MODEL_BYTES


def _descargar_archivo_atomico(
    url: str, destino: str, min_bytes: int = MIN_MODEL_BYTES, timeout: int = 120
) -> bool:
    tmp_path = f"{destino}.tmp"
    try:
        os.makedirs(os.path.dirname(destino), exist_ok=True)
        req = urllib.request.Request(url, headers={"User-Agent": "LiraLoud-ComicLayout/1.0"})
        with urllib.request.urlopen(req, timeout=timeout) as resp, open(tmp_path, "wb") as out:
            while True:
                bloque = resp.read(65536)
                if not bloque:
                    break
                out.write(bloque)
        if os.path.getsize(tmp_path) < min_bytes:
            raise ValueError("Archivo descargado incompleto o corrupto")
        os.replace(tmp_path, destino)
        return True
    except Exception as e:
        logger.warning(f"[COMIC_LAYOUT] Error descargando modelo ONNX ({os.path.basename(destino)}): {e}")
        try:
            if os.path.exists(tmp_path):
                os.remove(tmp_path)
        except Exception:
            pass
        return False


def asegurar_modelo_comic(descargar_si_falta: bool = True) -> Optional[str]:
    """Retorna la ruta local del modelo RT-DETR INT8, descargándolo bajo demanda si hace falta."""
    if modelo_comic_descargado():
        return ruta_modelo_comic_local()

    if not descargar_si_falta:
        return None

    if getattr(estado_app, "modo_privacidad_estricta", False):
        logger.info("[COMIC_LAYOUT] Privacidad estricta activa: se omite descarga de RT-DETR INT8.")
        return None

    with _download_lock:
        if modelo_comic_descargado():
            return ruta_modelo_comic_local()
        destino = os.path.join(DIR_LAYOUT_MODELOS, MODELO_COMIC_FILENAME)
        logger.info("[COMIC_LAYOUT] Descargando modelo RT-DETR INT8 (41.8 MB) desde HuggingFace...")
        if _descargar_archivo_atomico(MODELO_COMIC_URL, destino):
            logger.info(f"[COMIC_LAYOUT] Modelo RT-DETR INT8 listo en {destino}")
            return destino
        return None


def get_comic_session(descargar_si_falta: bool = True):
    global _session_comic
    if _session_comic is not None:
        return _session_comic

    ruta = asegurar_modelo_comic(descargar_si_falta=descargar_si_falta)
    if not ruta:
        return None

    with _session_lock:
        if _session_comic is None:
            opts = ort.SessionOptions()
            opts.intra_op_num_threads = min(4, os.cpu_count() or 4)
            opts.graph_optimization_level = ort.GraphOptimizationLevel.ORT_ENABLE_ALL
            opts.enable_cpu_mem_arena = False
            logger.info("[COMIC_LAYOUT] Cargando sesión ONNX RT-DETR INT8...")
            _session_comic = ort.InferenceSession(ruta, opts, providers=["CPUExecutionProvider"])
    return _session_comic


def ruta_modelo_paneles_local() -> str:
    """Devuelve la ruta preferida del modelo RF-DETR Medium de viñetas."""
    candidatos = [
        os.path.join(DIR_LAYOUT_MODELOS, MODELO_PANELES_FILENAME),
        os.path.join(estado_app.base_dir, "layout_models", MODELO_PANELES_FILENAME),
        os.path.join(getattr(estado_app, "bundle_dir", estado_app.base_dir), "layout_models", MODELO_PANELES_FILENAME),
    ]
    for ruta in candidatos:
        if os.path.isfile(ruta) and os.path.getsize(ruta) >= MIN_PANEL_MODEL_BYTES:
            return ruta
    return candidatos[0]


def modelo_paneles_descargado() -> bool:
    ruta = ruta_modelo_paneles_local()
    return os.path.isfile(ruta) and os.path.getsize(ruta) >= MIN_PANEL_MODEL_BYTES


def asegurar_modelo_paneles(descargar_si_falta: bool = True) -> Optional[str]:
    """Retorna la ruta local de RF-DETR Medium (viñetas), descargándolo bajo demanda si hace falta."""
    if modelo_paneles_descargado():
        return ruta_modelo_paneles_local()

    if not descargar_si_falta:
        return None

    if getattr(estado_app, "modo_privacidad_estricta", False):
        logger.info("[COMIC_LAYOUT] Privacidad estricta activa: se omite descarga de RF-DETR Paneles.")
        return None

    with _panel_download_lock:
        if modelo_paneles_descargado():
            return ruta_modelo_paneles_local()
        destino = os.path.join(DIR_LAYOUT_MODELOS, MODELO_PANELES_FILENAME)
        logger.info("[COMIC_LAYOUT] Descargando modelo RF-DETR Medium Paneles (115 MB) desde HuggingFace...")
        if _descargar_archivo_atomico(MODELO_PANELES_URL, destino, min_bytes=MIN_PANEL_MODEL_BYTES, timeout=180):
            logger.info(f"[COMIC_LAYOUT] Modelo RF-DETR Paneles listo en {destino}")
            return destino
        return None


def get_panel_session(descargar_si_falta: bool = True):
    global _session_paneles
    if _session_paneles is not None:
        return _session_paneles

    ruta = asegurar_modelo_paneles(descargar_si_falta=descargar_si_falta)
    if not ruta:
        return None

    with _panel_session_lock:
        if _session_paneles is None:
            opts = ort.SessionOptions()
            opts.intra_op_num_threads = min(4, os.cpu_count() or 4)
            opts.graph_optimization_level = ort.GraphOptimizationLevel.ORT_ENABLE_ALL
            opts.enable_cpu_mem_arena = False
            opts.enable_mem_pattern = False
            logger.info("[COMIC_LAYOUT] Cargando sesión ONNX RF-DETR Medium Paneles...")
            _session_paneles = ort.InferenceSession(ruta, opts, providers=["CPUExecutionProvider"])
    return _session_paneles


def _nms_boxes(boxes: np.ndarray, scores: np.ndarray, iou_thresh: float = 0.45) -> List[int]:
    if len(boxes) == 0:
        return []
    x1, y1, x2, y2 = boxes[:, 0], boxes[:, 1], boxes[:, 2], boxes[:, 3]
    areas = np.maximum(0.0, x2 - x1) * np.maximum(0.0, y2 - y1)
    order = scores.argsort()[::-1]
    keep: List[int] = []
    while order.size > 0:
        i = int(order[0])
        keep.append(i)
        if order.size == 1:
            break
        xx1 = np.maximum(x1[i], x1[order[1:]])
        yy1 = np.maximum(y1[i], y1[order[1:]])
        xx2 = np.minimum(x2[i], x2[order[1:]])
        yy2 = np.minimum(y2[i], y2[order[1:]])
        inter = np.maximum(0.0, xx2 - xx1) * np.maximum(0.0, yy2 - yy1)
        iou = inter / (areas[i] + areas[order[1:]] - inter + 1e-6)
        order = order[np.where(iou <= iou_thresh)[0] + 1]
    return keep


def _area_interseccion_dict(a: Dict[str, Any], b: Dict[str, Any]) -> float:
    ix1, iy1 = max(a["x1"], b["x1"]), max(a["y1"], b["y1"])
    ix2, iy2 = min(a["x2"], b["x2"]), min(a["y2"], b["y2"])
    return max(0.0, ix2 - ix1) * max(0.0, iy2 - iy1)


def _filtrar_subcajas_contenidas(
    cajas: List[Dict[str, Any]],
    containment_thresh: float,
) -> List[Dict[str, Any]]:
    ordenadas = sorted(cajas, key=lambda r: float(r.get("score", 0.0)), reverse=True)
    filtradas: List[Dict[str, Any]] = []
    for cand in ordenadas:
        c_area = max(1.0, (cand["x2"] - cand["x1"]) * (cand["y2"] - cand["y1"]))
        if not any((_area_interseccion_dict(cand, k) / c_area) >= containment_thresh for k in filtradas):
            filtradas.append(cand)
    return filtradas


def _bubble_cubierta_por_texto(b: Dict[str, Any], text_boxes: List[Dict[str, Any]]) -> bool:
    b_area = max(1.0, (b["x2"] - b["x1"]) * (b["y2"] - b["y1"]))
    for t in text_boxes:
        inter = _area_interseccion_dict(b, t)
        t_area = max(1.0, (t["x2"] - t["x1"]) * (t["y2"] - t["y1"]))
        if (inter / t_area) > 0.45 or (inter / b_area) > 0.35:
            return True
    return False


def deduplicar_detecciones_rtdetr(
    raw_items: List[Dict[str, Any]],
    iou_text: float = 0.45,
    containment_thresh: float = 0.80,
) -> List[Dict[str, Any]]:
    """
    Prioriza `text_bubble` y `text_free`, elimina cajas duplicadas por NMS y alta contención
    (>= 80% dentro de otra caja de mayor score), y descarta cajas `bubble` redundantes.
    """
    text_boxes = [r for r in raw_items if r.get("label") != "bubble"]
    bubble_boxes = [r for r in raw_items if r.get("label") == "bubble"]

    if text_boxes:
        arr_b = np.array([[r["x1"], r["y1"], r["x2"], r["y2"]] for r in text_boxes], dtype=np.float32)
        arr_s = np.array([r["score"] for r in text_boxes], dtype=np.float32)
        keep = _nms_boxes(arr_b, arr_s, iou_thresh=iou_text)
        text_boxes = _filtrar_subcajas_contenidas([text_boxes[i] for i in keep], containment_thresh)

    return text_boxes + [b for b in bubble_boxes if not _bubble_cubierta_por_texto(b, text_boxes)]


def filtrar_paneles_limpios(
    panels: List[Dict[str, Any]], page_w: int, page_h: int
) -> List[Dict[str, Any]]:
    """Elimina duplicados por NMS, cajas minúsculas y marcos envolventes redundantes."""
    if not panels:
        return []
    page_area = float(max(1, page_w * page_h))
    valid = []
    for p in panels:
        pw = float(p["x2"]) - float(p["x1"])
        ph = float(p["y2"]) - float(p["y1"])
        if pw < page_w * 0.06 or ph < page_h * 0.05:
            continue
        if (pw * ph) < page_area * 0.008:
            continue
        valid.append(p)
    if not valid:
        return []

    boxes = np.array([[p["x1"], p["y1"], p["x2"], p["y2"]] for p in valid], dtype=np.float32)
    scores = np.array([float(p.get("score", 1.0)) for p in valid], dtype=np.float32)
    keep = _nms_boxes(boxes, scores, iou_thresh=0.50)
    kept = [valid[i] for i in keep]

    # Eliminar caja envolvente gigante (>78% de la página) si contiene >=2 paneles hijos
    if len(kept) >= 3:
        filtrados = []
        for i, p in enumerate(kept):
            area_p = max(1.0, (float(p["x2"]) - float(p["x1"])) * (float(p["y2"]) - float(p["y1"])))
            if area_p / page_area > 0.78:
                hijos = 0
                for j, q in enumerate(kept):
                    if i == j:
                        continue
                    area_q = max(1.0, (float(q["x2"]) - float(q["x1"])) * (float(q["y2"]) - float(q["y1"])))
                    ix1 = max(float(p["x1"]), float(q["x1"]))
                    iy1 = max(float(p["y1"]), float(q["y1"]))
                    ix2 = min(float(p["x2"]), float(q["x2"]))
                    iy2 = min(float(p["y2"]), float(q["y2"]))
                    inter = max(0.0, ix2 - ix1) * max(0.0, iy2 - iy1)
                    if inter / area_q > 0.80:
                        hijos += 1
                if hijos >= 2:
                    continue
            filtrados.append(p)
        kept = filtrados

    return kept


def detectar_vinietas_rfdetr(
    img_rgb: np.ndarray,
    direccion: str = "ltr",
    conf: float = 0.40,
    descargar_si_falta: bool = True,
) -> List[Dict[str, Any]]:
    """
    Detecta viñetas con RF-DETR Medium ONNX (solo clase 1 = panel, ignorando su clase text)
    y las devuelve ya ordenadas en árbol según `direccion` (LTR/RTL).
    """
    if img_rgb is None or img_rgb.size == 0:
        return []
    h, w = img_rgb.shape[:2]
    if h < 100 or w < 100:
        return []

    session = get_panel_session(descargar_si_falta=descargar_si_falta)
    if session is None:
        return []

    res = cv2.resize(img_rgb, (576, 576), interpolation=cv2.INTER_LINEAR).astype(np.float32) / 255.0
    res = (res - np.array([0.485, 0.456, 0.406], dtype=np.float32)) / np.array([0.229, 0.224, 0.225], dtype=np.float32)
    blob = np.expand_dims(np.transpose(res, (2, 0, 1)), 0)

    with _panel_session_lock:
        dets, lbls = session.run(None, {"input": blob})

    probs = 1.0 / (1.0 + np.exp(-np.clip(lbls[0], -30.0, 30.0)))
    cls_ids = np.argmax(probs, axis=1)
    scores = np.max(probs, axis=1)

    panels: List[Dict[str, Any]] = []
    for box, cid, sc in zip(dets[0], cls_ids, scores):
        if float(sc) < conf or int(cid) != 1:
            continue
        cx, cy, bw, bh = [float(v) for v in box]
        x1 = float(np.clip((cx - bw * 0.5) * w, 0.0, float(w)))
        y1 = float(np.clip((cy - bh * 0.5) * h, 0.0, float(h)))
        x2 = float(np.clip((cx + bw * 0.5) * w, 0.0, float(w)))
        y2 = float(np.clip((cy + bh * 0.5) * h, 0.0, float(h)))
        panels.append({"x1": x1, "y1": y1, "x2": x2, "y2": y2, "score": float(sc)})

    limpios = filtrar_paneles_limpios(panels, w, h)
    if len(limpios) < 2:
        return []
    return ordenar_vinietas_arbol(limpios, direccion=direccion, page_h=float(h))


def _detectar_globos_crudos_rtdetr(
    img_rgb: np.ndarray,
    conf_bubble: float = 0.35,
    conf_free: float = 0.55,
    solo_globos: bool = True,
) -> List[Dict[str, Any]]:
    """Detecta globos y texto libre con RT-DETR INT8 y devuelve detecciones deduplicadas."""
    session = _facade_attr("get_comic_session", get_comic_session)(descargar_si_falta=True)
    if session is None or img_rgb is None or img_rgb.size == 0:
        return []

    h, w = img_rgb.shape[:2]
    resized = cv2.resize(img_rgb, (640, 640), interpolation=cv2.INTER_LINEAR)
    blob = np.expand_dims(np.transpose(resized, (2, 0, 1)), 0).astype(np.float32) / 255.0
    orig_sizes = np.array([[w, h]], dtype=np.int64)

    with _session_lock:
        labels, boxes, scores = session.run(None, {"images": blob, "orig_target_sizes": orig_sizes})

    raw_items: List[Dict[str, Any]] = []
    for lbl, box, sc in zip(labels[0], boxes[0], scores[0]):
        lbl_name = RTDETR_LABELS.get(int(lbl), str(int(lbl)))
        if solo_globos and lbl_name == "text_free":
            continue
        umbral = conf_free if lbl_name == "text_free" else conf_bubble
        if float(sc) < umbral:
            continue
        x1, y1, x2, y2 = [float(v) for v in box]
        x1, x2 = max(0.0, min(x1, float(w))), max(0.0, min(x2, float(w)))
        y1, y2 = max(0.0, min(y1, float(h))), max(0.0, min(y2, float(h)))
        if (x2 - x1) < 6.0 or (y2 - y1) < 6.0:
            continue
        raw_items.append({
            "x1": x1, "y1": y1, "x2": x2, "y2": y2,
            "score": float(sc),
            "label": lbl_name,
        })

    return deduplicar_detecciones_rtdetr(raw_items)


def detectar_globos_comic(
    img_rgb: np.ndarray,
    direccion: str = "ltr",
    conf_bubble: float = 0.35,
    conf_free: float = 0.55,
    solo_globos: bool = True,
) -> List[Dict[str, Any]]:
    """Detecta y ordena globos de diálogo/texto usando RF-DETR Medium (viñetas) + RT-DETR INT8 (globos)."""
    dedup = _detectar_globos_crudos_rtdetr(
        img_rgb, conf_bubble=conf_bubble, conf_free=conf_free, solo_globos=solo_globos
    )
    if not dedup:
        return []
    h = img_rgb.shape[0]
    vinietas = detectar_vinietas_rfdetr(img_rgb, direccion=direccion)
    return ordenar_globos_por_vinietas(
        dedup, vinietas, direccion=direccion, page_h=float(h), vinietas_preordenadas=True
    )


def invalidar_cache_comic_pagina(doc_path: str, num_pagina: int) -> None:
    """Elimina archivos de caché OCR y escenas para una página en ambas direcciones."""
    if not doc_path:
        return
    from backend.documento.comic_escenas import _ruta_cache_comic_escenas

    for dir_norm in DIRECCIONES_VALIDAS:
        for ruta in (
            _ruta_cache_comic_ocr(doc_path, num_pagina, dir_norm),
            _ruta_cache_comic_escenas(doc_path, num_pagina, dir_norm),
        ):
            try:
                if os.path.isfile(ruta):
                    os.remove(ruta)
            except Exception as e:
                logger.warning(f"[COMIC_LAYOUT] No se pudo invalidar caché {ruta}: {e}")


def _ruta_cache_comic_ocr(doc_path: str, num_pagina: int, direccion: str) -> str:
    try:
        st = os.stat(doc_path)
        path_norm = f"{os.path.abspath(doc_path).lower().replace(chr(92), '/')}_{st.st_size}_{int(st.st_mtime)}"
    except Exception:
        path_norm = os.path.abspath(doc_path).lower().replace("\\", "/")
    dir_norm = normalizar_direccion_comic(direccion)
    doc_hash = hashlib.md5(f"{path_norm}_{dir_norm}_{num_pagina}".encode("utf-8")).hexdigest()[:16]
    return os.path.join(DIR_OCR_CACHE, f"comic_ocr_{doc_hash}_{dir_norm}_p{num_pagina}.json")


def obtener_palabras_cache_comic(
    doc_path: str,
    num_pagina: int,
    direccion: str = "ltr",
    solo_globos: bool = True,
) -> Optional[List[Tuple[float, float, float, float, str, int, int, int]]]:
    if not doc_path:
        return None
    cache_file = _ruta_cache_comic_ocr(doc_path, num_pagina, direccion)
    if not os.path.isfile(cache_file):
        return None
    try:
        with open(cache_file, "r", encoding="utf-8") as f:
            data = json.load(f)
        if (
            not isinstance(data, dict)
            or data.get("coord_version") != COORD_VERSION
            or data.get("modo_ocr") != COMIC_OCR_CACHE_TAG
            or data.get("idioma_ocr") != obtener_idioma_ocr()
            or data.get("direccion") != normalizar_direccion_comic(direccion)
            or bool(data.get("solo_globos", False)) != bool(solo_globos)
        ):
            return None
        return [tuple(item) for item in data.get("palabras", [])]
    except Exception as e:
        logger.warning(f"[COMIC_LAYOUT] Error leyendo caché OCR cómic pág {num_pagina}: {e}")
        return None


def guardar_palabras_cache_comic(
    doc_path: str,
    num_pagina: int,
    palabras: List[Tuple],
    direccion: str = "ltr",
    solo_globos: bool = True,
) -> bool:
    if not doc_path or not palabras:
        return False
    cache_file = _ruta_cache_comic_ocr(doc_path, num_pagina, direccion)
    try:
        os.makedirs(DIR_OCR_CACHE, exist_ok=True)
        with open(cache_file, "w", encoding="utf-8") as f:
            json.dump(
                {
                    "coord_version": COORD_VERSION,
                    "modo_ocr": COMIC_OCR_CACHE_TAG,
                    "direccion": normalizar_direccion_comic(direccion),
                    "idioma_ocr": obtener_idioma_ocr(),
                    "solo_globos": bool(solo_globos),
                    "palabras": palabras,
                },
                f,
                ensure_ascii=False,
            )
        return True
    except Exception as e:
        logger.warning(f"[COMIC_LAYOUT] Error guardando caché OCR cómic pág {num_pagina}: {e}")
        return False


def _preparar_recorte_globo_para_ocr(
    crop_bgr: np.ndarray,
) -> Tuple[Optional[np.ndarray], float, float, float]:
    """
    Prepara un recorte de globo para RapidOCR evitando explosiones de memoria (OOM)
    en recortes muy angostos/alargados y devolviendo (crop_seguro, scale_inv, pad_x, pad_y).
    """
    if crop_bgr is None or crop_bgr.size == 0:
        return None, 1.0, 0.0, 0.0
    ch, cw = crop_bgr.shape[:2]
    if ch < 10 or cw < 10:
        return None, 1.0, 0.0, 0.0
    aspect = max(cw / float(ch), ch / float(cw))
    if aspect > 18.0:
        return None, 1.0, 0.0, 0.0

    # Escalar hacia abajo si el recorte supera 1280px en algún lado
    scale = 1.0
    max_side = max(ch, cw)
    if max_side > 1280:
        scale = 1280.0 / float(max_side)
        crop_bgr = cv2.resize(
            crop_bgr,
            (max(10, int(round(cw * scale))), max(10, int(round(ch * scale)))),
            interpolation=cv2.INTER_AREA,
        )
        ch, cw = crop_bgr.shape[:2]

    # Asegurar relación de aspecto segura (<= 6:1) agregando margen blanco para que RapidOCR
    # nunca infle un recorte fino a 1920x14688 (OOM)
    pad_base = 12
    pad_y = pad_base
    pad_x = pad_base
    if cw > ch * 6:
        pad_y = max(pad_base, (cw // 6 - ch) // 2 + pad_base)
    elif ch > cw * 6:
        pad_x = max(pad_base, (ch // 6 - cw) // 2 + pad_base)

    padded = cv2.copyMakeBorder(
        crop_bgr, pad_y, pad_y, pad_x, pad_x, cv2.BORDER_CONSTANT, value=(255, 255, 255)
    )
    return padded, (1.0 / scale), float(pad_x), float(pad_y)


def ordenar_lineas_en_globo(ocr_res: list) -> list:
    """Ordena detecciones de RapidOCR dentro de un globo con tolerancia vertical de renglón."""
    if not ocr_res or len(ocr_res) <= 1:
        return list(ocr_res or [])
    alturas = []
    for it in ocr_res:
        ys = [pt[1] for pt in it[0]]
        h_l = max(ys) - min(ys)
        if h_l > 2:
            alturas.append(h_l)
    tol_y = max(6.0, float(statistics.median(alturas)) * 0.6) if alturas else 10.0

    def _clave(it):
        xs = [pt[0] for pt in it[0]]
        ys = [pt[1] for pt in it[0]]
        cy = (min(ys) + max(ys)) * 0.5
        return (int(cy // tol_y), min(xs))

    return sorted(ocr_res, key=_clave)




def remapear_palabras_globo_a_pdf(
    palabras_crop: List[Tuple[float, float, float, float, str, int, int, int]],
    offset_x_px: float,
    offset_y_px: float,
    scale_x: float,
    scale_y: float,
    block_idx: int,
) -> List[Tuple[float, float, float, float, str, int, int, int]]:
    """Remapea palabras extraídas de un recorte de globo a coordenadas PDF preservando `block_no`."""
    remapeadas: List[Tuple[float, float, float, float, str, int, int, int]] = []
    for w_idx, item in enumerate(palabras_crop):
        x0 = (float(item[0]) + offset_x_px) * scale_x
        y0 = (float(item[1]) + offset_y_px) * scale_y
        x1 = (float(item[2]) + offset_x_px) * scale_x
        y1 = (float(item[3]) + offset_y_px) * scale_y
        texto = str(item[4])
        line_no = int(item[6]) if len(item) > 6 else 0
        remapeadas.append((x0, y0, x1, y1, texto, block_idx, line_no, w_idx))
    return remapeadas


def _dedup_lineas_bandas(lineas: list, iou_thresh: float = 0.45) -> list:
    """Elimina detecciones duplicadas en solapamientos de bandas de webtoons largos."""
    if len(lineas) <= 1:
        return lineas
    kept = []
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
            inter = max(0.0, min(x2, kx2) - max(x1, kx1)) * max(0.0, min(y2, ky2) - max(y1, ky1))
            karea = max(1.0, (kx2 - kx1) * (ky2 - ky1))
            if inter / min(area, karea) > iou_thresh:
                dup = True
                break
        if not dup:
            kept.append(it)
    return kept


MAX_LADO_OCR_COMIC = 2400


def _ejecutar_ocr_una_pasada_pagina(engine, img_bgr: np.ndarray) -> list:
    """
    Ejecuta RapidOCR en 1 sola pasada sobre la página (sweet spot de velocidad y exactitud).
    Limita la resolución máxima (MAX_LADO_OCR_COMIC) para evitar OOM / ONNX bad allocation
    en páginas grandes, y divide en bandas horizontales si es un webtoon vertical muy largo.
    """
    h_img, w_img = img_bgr.shape[:2]
    if h_img <= int(w_img * 2.5):
        escala = 1.0
        img_infer = img_bgr
        lado_max = max(h_img, w_img)
        if lado_max > MAX_LADO_OCR_COMIC:
            escala = float(MAX_LADO_OCR_COMIC) / float(lado_max)
            nuevo_w = max(1, int(round(w_img * escala)))
            nuevo_h = max(1, int(round(h_img * escala)))
            img_infer = cv2.resize(img_bgr, (nuevo_w, nuevo_h), interpolation=cv2.INTER_AREA)

        with _ocr_lock:
            try:
                ocr_res, _ = engine(img_infer, return_word_box=True)
            except TypeError:
                ocr_res, _ = engine(img_infer)

        if not ocr_res or escala == 1.0:
            return ocr_res or []

        inv = 1.0 / escala
        reproyectado = []
        for it in ocr_res:
            pts = [[p[0] * inv, p[1] * inv] for p in it[0]]
            nuevo = list(it)
            nuevo[0] = pts
            reproyectado.append(nuevo)
        return reproyectado

    # Webtoon/manhwa vertical largo: bandas horizontales con solapamiento del 6%
    band_h = max(1200, int(w_img * 1.8))
    ov_y = max(60, int(band_h * 0.08))
    todas = []
    y0 = 0
    while y0 < h_img:
        y1 = min(h_img, y0 + band_h)
        crop = img_bgr[y0:y1, 0:w_img]
        with _ocr_lock:
            try:
                res_b, _ = engine(crop, return_word_box=True)
            except TypeError:
                res_b, _ = engine(crop)
        for it in (res_b or []):
            pts = [[p[0], p[1] + y0] for p in it[0]]
            nuevo = list(it)
            nuevo[0] = pts
            todas.append(nuevo)
        if y1 >= h_img:
            break
        y0 = max(y0 + 1, y1 - ov_y)
    return _dedup_lineas_bandas(todas)


def asignar_lineas_ocr_a_globos(ocr_res: list, globos: List[Dict[str, Any]]) -> List[list]:
    """Asigna cada línea OCR detectada al globo RT-DETR que mejor la contiene, preservando orden."""
    cubetas: List[list] = [[] for _ in globos]
    if not ocr_res or not globos:
        return cubetas

    for item in ocr_res:
        pts = item[0]
        lx1 = min(p[0] for p in pts)
        ly1 = min(p[1] for p in pts)
        lx2 = max(p[0] for p in pts)
        ly2 = max(p[1] for p in pts)
        cx = (lx1 + lx2) * 0.5
        cy = (ly1 + ly2) * 0.5
        l_area = max(1.0, (lx2 - lx1) * (ly2 - ly1))

        mejor_idx = -1
        mejor_ratio = 0.0
        for idx, g in enumerate(globos):
            if (g["x1"] - 8.0) <= cx <= (g["x2"] + 8.0) and (g["y1"] - 8.0) <= cy <= (g["y2"] + 8.0):
                inter = max(0.0, min(lx2, g["x2"]) - max(lx1, g["x1"])) * max(0.0, min(ly2, g["y2"]) - max(ly1, g["y1"]))
                ratio = inter / l_area
                if mejor_idx == -1 or ratio > mejor_ratio:
                    mejor_idx = idx
                    mejor_ratio = ratio
        if mejor_idx >= 0:
            cubetas[mejor_idx].append(item)
    return cubetas


def _ocr_recorte_globo(
    engine: Any, img_bgr: np.ndarray, globo: Dict[str, Any]
) -> List[Any]:
    """Ejecuta RapidOCR sobre un recorte puntual (fallback para globos agregados/editados)."""
    h_img, w_img = img_bgr.shape[:2]
    x1 = max(0, int(round(globo["x1"])))
    y1 = max(0, int(round(globo["y1"])))
    x2 = min(w_img, int(round(globo["x2"])))
    y2 = min(h_img, int(round(globo["y2"])))
    if (x2 - x1) < 10 or (y2 - y1) < 10:
        return []
    crop = img_bgr[y1:y2, x1:x2]
    padded, scale_inv, pad_x, pad_y = _preparar_recorte_globo_para_ocr(crop)
    if padded is None:
        return []
    with _ocr_lock:
        res_ocr, _ = engine(padded)
    if not res_ocr:
        return []
    lineas: List[Any] = []
    for item in res_ocr:
        if not item or len(item) < 2:
            continue
        box = item[0]
        texto = str(item[1]).strip()
        if not texto:
            continue
        score = float(item[2]) if len(item) > 2 else 1.0
        box_abs = [
            [
                x1 + (float(pt[0]) - pad_x) * scale_inv,
                y1 + (float(pt[1]) - pad_y) * scale_inv,
            ]
            for pt in box
        ]
        lineas.append((box_abs, texto, score))
    return lineas


def _decodificar_pixmap_comic(pixmap_bytes: bytes):
    """Decodifica bytes de imagen a (img_bgr, img_rgb, h_img, w_img) o None si falla."""
    nparr = np.frombuffer(pixmap_bytes, np.uint8)
    img_bgr = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
    if img_bgr is None:
        return None
    img_rgb = cv2.cvtColor(img_bgr, cv2.COLOR_BGR2RGB)
    h_img, w_img = img_rgb.shape[:2]
    return img_bgr, img_rgb, h_img, w_img


def _extraer_palabras_globos_ocr(
    engine: Any,
    img_bgr: np.ndarray,
    globos: List[Dict[str, Any]],
    scale_x: float,
    scale_y: float,
    usar_fallback_recorte: bool,
    num_pagina: int,
) -> Tuple[List[Tuple[float, float, float, float, str, int, int, int]], int]:
    """Ejecuta OCR en 1 pasada, asigna líneas a cada globo y construye las tuplas finales."""
    ocr_fallo = False
    try:
        ocr_pagina = _ejecutar_ocr_una_pasada_pagina(engine, img_bgr)
    except Exception as e:
        logger.warning(f"[COMIC_LAYOUT] Error en OCR 1-pasada pág {num_pagina}: {e}")
        ocr_pagina = []
        ocr_fallo = True

    cubetas = asignar_lineas_ocr_a_globos(ocr_pagina, globos) if ocr_pagina else [[] for _ in globos]
    palabras_totales: List[Tuple[float, float, float, float, str, int, int, int]] = []
    block_counter = 0

    for globo, lineas_globo in zip(globos, cubetas):
        if not lineas_globo and (usar_fallback_recorte or ocr_fallo):
            try:
                lineas_globo = _ocr_recorte_globo(engine, img_bgr, globo)
            except Exception as e:
                logger.warning(f"[COMIC_LAYOUT] Fallback OCR recorte falló pág {num_pagina}: {e}")
        if not lineas_globo:
            continue
        ocr_ordenado = ordenar_lineas_en_globo(lineas_globo)
        palabras_globo = _convertir_lineas_ocr_a_palabras(ocr_ordenado, scale_x, scale_y)
        if not palabras_globo:
            continue
        for w_idx, item in enumerate(palabras_globo):
            line_no = int(item[6]) if len(item) > 6 else 0
            palabras_totales.append(
                (float(item[0]), float(item[1]), float(item[2]), float(item[3]), str(item[4]), block_counter, line_no, w_idx)
            )
        block_counter += 1

    return palabras_totales, block_counter


def procesar_ocr_comic_pagina(
    pixmap_bytes: bytes,
    ancho_pdf: float,
    alto_pdf: float,
    ancho_px: int,
    alto_px: int,
    doc_path: str = "",
    num_pagina: int = 0,
    direccion: str = "ltr",
    forzar: bool = False,
    solo_globos: bool = True,
) -> List[Tuple[float, float, float, float, str, int, int, int]]:
    """
    Detecta globos con RT-DETR INT8 (o usa override manual de la página), ejecuta RapidOCR
    en 1 sola pasada y asigna las líneas a cada globo en orden LTR/RTL o manual.
    """
    dir_norm = normalizar_direccion_comic(direccion)
    if not forzar and doc_path:
        cached = obtener_palabras_cache_comic(doc_path, num_pagina, dir_norm, solo_globos=solo_globos)
        if cached is not None:
            logger.info(f"[COMIC_LAYOUT] Página {num_pagina} recuperada desde caché cómic ({len(cached)} palabras).")
            return cached

    dec = _decodificar_pixmap_comic(pixmap_bytes)
    if dec is None:
        return []
    img_bgr, img_rgb, h_img, w_img = dec

    override = cargar_override_comic_pagina(doc_path, num_pagina) if doc_path else None
    if override is not None:
        from backend.documento.comic_escenas import _override_a_cajas_px

        _, globos = _override_a_cajas_px(override, w_img, h_img)
    else:
        globos = detectar_globos_comic(img_rgb, direccion=dir_norm, solo_globos=solo_globos)
    if not globos:
        logger.info(f"[COMIC_LAYOUT] Sin globos detectados en página {num_pagina}.")
        return []

    engine = _get_ocr_engine(alta_precision=es_ocr_alta_precision(), idioma=obtener_idioma_ocr())
    if engine is None:
        logger.warning("[COMIC_LAYOUT] RapidOCR no disponible.")
        return []

    scale_x = float(ancho_pdf) / max(1.0, float(w_img))
    scale_y = float(alto_pdf) / max(1.0, float(h_img))
    palabras_totales, block_counter = _extraer_palabras_globos_ocr(
        engine, img_bgr, globos, scale_x, scale_y, override is not None, num_pagina
    )

    if doc_path and palabras_totales:
        guardar_palabras_cache_comic(doc_path, num_pagina, palabras_totales, dir_norm, solo_globos=solo_globos)

    logger.info(
        f"[COMIC_LAYOUT] Página {num_pagina} ({dir_norm.upper()}, 1-pasada): {block_counter} globos con texto, {len(palabras_totales)} palabras."
    )
    return palabras_totales

