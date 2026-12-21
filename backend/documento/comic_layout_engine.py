# LiraLoud
# Copyright 2026 José Pablo González Macías
# Licensed under the Apache License, Version 2.0

"""
Motor de detección de globos y lectura guiada para Cómics y Manga (RT-DETR INT8 ONNX).

Descarga bajo demanda `detector_int8.onnx` (~41.8 MB) de `ogkalu/comic-text-and-bubble-detector`
en `lira_db/layout_models/rtdetr_comic_int8.onnx` con escritura atómica y respeto estricto
a `estado_app.modo_privacidad_estricta`.
"""

import hashlib
import json
import os
import re
import statistics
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
DIRECCIONES_VALIDAS = ("ltr", "rtl")

_session_comic = None
_session_lock = threading.Lock()
_download_lock = threading.Lock()

_session_paneles = None
_panel_session_lock = threading.Lock()
_panel_download_lock = threading.Lock()


def normalizar_direccion_comic(direccion: Optional[str]) -> str:
    clave = (direccion or "").strip().lower()
    return clave if clave in DIRECCIONES_VALIDAS else "ltr"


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


def _agrupar_en_bandas_verticales(globos: List[Dict[str, Any]]) -> List[List[Dict[str, Any]]]:
    """Agrupa globos en franjas horizontales adaptativas según solapamiento vertical real."""
    orden_y = sorted(globos, key=lambda b: (b["y1"], b["x1"]))
    bandas: List[List[Dict[str, Any]]] = []
    for g in orden_y:
        gh = max(1.0, float(g["y2"]) - float(g["y1"]))
        colocado = False
        for banda in bandas:
            b_y1 = min(float(x["y1"]) for x in banda)
            b_y2 = max(float(x["y2"]) for x in banda)
            b_h = max(1.0, b_y2 - b_y1)
            inter_y = min(float(g["y2"]), b_y2) - max(float(g["y1"]), b_y1)
            # Pertenece a la misma franja si solapa verticalmente >= 25% del globo más bajo
            if inter_y >= 0.25 * min(gh, b_h):
                banda.append(g)
                colocado = True
                break
        if not colocado:
            bandas.append([g])
    return bandas


def _agrupar_pilas_horizontales(banda: List[Dict[str, Any]], dir_norm: str) -> List[Dict[str, Any]]:
    """
    Dentro de una franja, agrupa globos apilados verticalmente en la misma columna/viñeta
    y ordena las columnas de izquierda->derecha (LTR) o derecha->izquierda (RTL).
    """
    pilas: List[List[Dict[str, Any]]] = []
    for g in sorted(banda, key=lambda b: (b["y1"], b["x1"])):
        gw = max(1.0, float(g["x2"]) - float(g["x1"]))
        colocado = False
        for pila in pilas:
            p_x1 = min(float(x["x1"]) for x in pila)
            p_x2 = max(float(x["x2"]) for x in pila)
            p_w = max(1.0, p_x2 - p_x1)
            inter_x = min(float(g["x2"]), p_x2) - max(float(g["x1"]), p_x1)
            if inter_x >= 0.35 * min(gw, p_w):
                pila.append(g)
                colocado = True
                break
        if not colocado:
            pilas.append([g])

    def _cx_pila(pila: List[Dict[str, Any]]) -> float:
        return sum((float(x["x1"]) + float(x["x2"])) * 0.5 for x in pila) / max(1, len(pila))

    pilas.sort(key=lambda p: -_cx_pila(p) if dir_norm == "rtl" else _cx_pila(p))
    salida: List[Dict[str, Any]] = []
    for p in pilas:
        salida.extend(sorted(p, key=lambda b: (b["y1"], -b["x1"] if dir_norm == "rtl" else b["x1"])))
    return salida


def ordenar_globos_comic(
    globos: List[Dict[str, Any]],
    direccion: str = "ltr",
    page_h: float = 1000.0,
    panel_w: Optional[float] = None,
) -> List[Dict[str, Any]]:
    """
    Ordena globos respetando el orden natural de lectura (LTR para cómic, RTL para manga).
    Dentro de una viñeta ancha (`panel_w` informado), si hay columnas de globos separadas por
    un hueco horizontal amplio y sin corte horizontal limpio, lee primero una columna completa
    de arriba a abajo antes de cruzar a la otra.
    """
    if not globos:
        return []
    dir_norm = normalizar_direccion_comic(direccion)

    if panel_w is not None and len(globos) >= 3:
        izq_v, der_v = _buscar_corte_cajas(globos, axis=1, overlap_tol=0.05)
        if izq_v and der_v:
            gap_x = min(float(g["x1"]) for g in der_v) - max(float(g["x2"]) for g in izq_v)
            if gap_x >= max(40.0, float(panel_w) * 0.22):
                w_izq = max(1.0, max(float(g["x2"]) for g in izq_v) - min(float(g["x1"]) for g in izq_v))
                w_der = max(1.0, max(float(g["x2"]) for g in der_v) - min(float(g["x1"]) for g in der_v))
                ord_izq = ordenar_globos_comic(izq_v, direccion=dir_norm, page_h=page_h, panel_w=w_izq)
                ord_der = ordenar_globos_comic(der_v, direccion=dir_norm, page_h=page_h, panel_w=w_der)
                return (ord_der + ord_izq) if dir_norm == "rtl" else (ord_izq + ord_der)

    bandas = _agrupar_en_bandas_verticales(globos)
    resultado: List[Dict[str, Any]] = []
    for banda in bandas:
        resultado.extend(_agrupar_pilas_horizontales(banda, dir_norm))
    return resultado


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


def _buscar_corte_cajas(
    cajas: List[Dict[str, Any]], axis: int, overlap_tol: float = 0.14
) -> Tuple[List[Dict[str, Any]], List[Dict[str, Any]]]:
    """
    Busca una partición limpia de cajas en 2 grupos disjuntos:
      - axis=0: corte horizontal (arriba / abajo)
      - axis=1: corte vertical   (izq / der)
    """
    n = len(cajas)
    if n < 2:
        return [], []

    k1, k2 = ("y1", "y2") if axis == 0 else ("x1", "x2")
    ordered = sorted(cajas, key=lambda p: (float(p[k1]) + float(p[k2])) * 0.5)

    best_split = -1
    best_margin = -1e9
    for idx in range(1, n):
        g1 = ordered[:idx]
        g2 = ordered[idx:]
        max_g1 = max(float(p[k2]) for p in g1)
        min_g2 = min(float(p[k1]) for p in g2)
        gap = min_g2 - max_g1

        cut = (max_g1 + min_g2) * 0.5
        ok = True
        for p in g1:
            size = max(1.0, float(p[k2]) - float(p[k1]))
            if (float(p[k2]) - cut) > size * overlap_tol:
                ok = False
                break
        if ok:
            for p in g2:
                size = max(1.0, float(p[k2]) - float(p[k1]))
                if (cut - float(p[k1])) > size * overlap_tol:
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
    Ordena cajas de viñetas recursivamente en árbol (XY-Cut sobre cajas).
    Prioriza cortes horizontales (filas) y luego verticales (columnas),
    resolviendo layouts asimétricos de manga (RTL) y cómic (LTR).
    """
    if len(panels) <= 1:
        return list(panels)

    dir_norm = normalizar_direccion_comic(direccion)
    arriba, abajo = _buscar_corte_cajas(panels, axis=0)
    if arriba and abajo:
        return ordenar_vinietas_arbol(arriba, dir_norm, page_h) + ordenar_vinietas_arbol(abajo, dir_norm, page_h)

    izq, der = _buscar_corte_cajas(panels, axis=1)
    if izq and der:
        ord_izq = ordenar_vinietas_arbol(izq, dir_norm, page_h)
        ord_der = ordenar_vinietas_arbol(der, dir_norm, page_h)
        return (ord_der + ord_izq) if dir_norm == "rtl" else (ord_izq + ord_der)

    return ordenar_globos_comic(panels, direccion=dir_norm, page_h=page_h)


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


def _agrupar_huerfanos_en_vinietas_virtuales(
    huerfanos: List[Dict[str, Any]],
) -> List[Dict[str, Any]]:
    """Agrupa globos huérfanos cercanos verticalmente en la misma columna como viñetas virtuales."""
    grupos: List[List[Dict[str, Any]]] = []
    for g in sorted(huerfanos, key=lambda b: (float(b["y1"]), float(b["x1"]))):
        gx1, gy1, gx2, gy2 = float(g["x1"]), float(g["y1"]), float(g["x2"]), float(g["y2"])
        gw = max(1.0, gx2 - gx1)
        colocado = False
        for grp in grupos:
            bx1 = min(float(x["x1"]) for x in grp)
            by1 = min(float(x["y1"]) for x in grp)
            bx2 = max(float(x["x2"]) for x in grp)
            by2 = max(float(x["y2"]) for x in grp)
            bw = max(1.0, bx2 - bx1)
            inter_x = min(gx2, bx2) - max(gx1, bx1)
            gap_y = max(0.0, gy1 - by2, by1 - gy2)
            if inter_x >= 0.30 * min(gw, bw) and gap_y <= max(45.0, (by2 - by1) * 0.8):
                grp.append(g)
                colocado = True
                break
        if not colocado:
            grupos.append([g])

    virtuales: List[Dict[str, Any]] = []
    for grp in grupos:
        virtuales.append({
            "x1": min(float(x["x1"]) for x in grp),
            "y1": min(float(x["y1"]) for x in grp),
            "x2": max(float(x["x2"]) for x in grp),
            "y2": max(float(x["y2"]) for x in grp),
            "_globos": grp,
        })
    return virtuales


def ordenar_globos_por_vinietas(
    globos: List[Dict[str, Any]],
    vinietas: List[Dict[str, Any]],
    direccion: str = "ltr",
    page_h: float = 1000.0,
    vinietas_preordenadas: bool = False,
) -> List[Dict[str, Any]]:
    """
    Orden jerárquico Viñeta -> Globos.
    - Asigna cada globo a la viñeta con la que solapa realmente (con margen de 8 px).
    - Los globos huérfanos (sin solape con ninguna viñeta) se agrupan en cajas virtuales
      y se ordenan junto a las viñetas reales en el árbol, evitando pegarlos a una viñeta ajena.
    """
    if not globos:
        return []
    if not vinietas or len(vinietas) < 2:
        return ordenar_globos_comic(globos, direccion=direccion, page_h=page_h)

    dir_norm = normalizar_direccion_comic(direccion)
    nodos_reales: List[Dict[str, Any]] = [
        {"x1": float(v["x1"]), "y1": float(v["y1"]), "x2": float(v["x2"]), "y2": float(v["y2"]), "_globos": []}
        for v in vinietas
    ]
    huerfanos: List[Dict[str, Any]] = []

    for g in globos:
        gx1, gy1, gx2, gy2 = float(g["x1"]), float(g["y1"]), float(g["x2"]), float(g["y2"])
        area_g = max(1.0, (gx2 - gx1) * (gy2 - gy1))
        mejor_idx = -1
        mejor_ratio = 0.0
        for idx, v in enumerate(nodos_reales):
            inter = max(0.0, min(gx2, v["x2"] + 8.0) - max(gx1, v["x1"] - 8.0)) * max(
                0.0, min(gy2, v["y2"] + 8.0) - max(gy1, v["y1"] - 8.0)
            )
            ratio = inter / area_g
            if ratio > mejor_ratio:
                mejor_ratio = ratio
                mejor_idx = idx
        if mejor_idx >= 0 and mejor_ratio >= 0.12:
            nodos_reales[mejor_idx]["_globos"].append(g)
        else:
            huerfanos.append(g)

    if huerfanos:
        nodos_todos = nodos_reales + _agrupar_huerfanos_en_vinietas_virtuales(huerfanos)
        nodos_ord = ordenar_vinietas_arbol(nodos_todos, direccion=dir_norm, page_h=page_h)
    else:
        nodos_ord = (
            nodos_reales
            if vinietas_preordenadas
            else ordenar_vinietas_arbol(nodos_reales, direccion=dir_norm, page_h=page_h)
        )

    salida: List[Dict[str, Any]] = []
    for nodo in nodos_ord:
        grupo = nodo["_globos"]
        if not grupo:
            continue
        v_h = max(40.0, float(nodo["y2"]) - float(nodo["y1"]))
        v_w = max(40.0, float(nodo["x2"]) - float(nodo["x1"]))
        salida.extend(ordenar_globos_comic(grupo, direccion=dir_norm, page_h=v_h, panel_w=v_w))
    return salida


def _detectar_globos_crudos_rtdetr(
    img_rgb: np.ndarray,
    conf_bubble: float = 0.35,
    conf_free: float = 0.55,
    solo_globos: bool = True,
) -> List[Dict[str, Any]]:
    """Detecta globos y texto libre con RT-DETR INT8 y devuelve detecciones deduplicadas."""
    session = get_comic_session(descargar_si_falta=True)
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


def _unir_guiones_salto_linea(texto: str) -> str:
    """Une palabras partidas por guion al final de renglón (ej. 'EVERY- THING' -> 'EVERYTHING')."""
    return re.sub(r"([A-Za-zÁÉÍÓÚÜÑáéíóúüñ]{2,})-\s+([A-Za-zÁÉÍÓÚÜÑáéíóúüñ]{2,})", r"\1\2", texto)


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


def _ejecutar_ocr_una_pasada_pagina(engine, img_bgr: np.ndarray) -> list:
    """
    Ejecuta RapidOCR en 1 sola pasada sobre la página (sweet spot de velocidad y exactitud).
    Solo divide en bandas horizontales si la imagen es un webtoon vertical muy largo (h > 2.5 * w).
    """
    h_img, w_img = img_bgr.shape[:2]
    if h_img <= int(w_img * 2.5):
        with _ocr_lock:
            try:
                ocr_res, _ = engine(img_bgr, return_word_box=True)
            except TypeError:
                ocr_res, _ = engine(img_bgr)
        return ocr_res or []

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


def _override_a_cajas_px(
    override_data: Dict[str, Any], w_img: int, h_img: int
) -> Tuple[List[Dict[str, Any]], List[Dict[str, Any]]]:
    vinietas_px: List[Dict[str, Any]] = []
    for v in override_data.get("vinietas", []):
        bx = v["bbox_norm"]
        item_v: Dict[str, Any] = {
            "id": v["id"],
            "orden": int(v.get("orden", 0)),
            "x1": bx[0] * w_img,
            "y1": bx[1] * h_img,
            "x2": bx[2] * w_img,
            "y2": bx[3] * h_img,
            "score": 1.0,
            "label": "panel",
        }
        if v.get("puntos_norm"):
            item_v["puntos_norm"] = v["puntos_norm"]
        if v.get("audios_sfx"):
            item_v["audios_sfx"] = v["audios_sfx"]
        if v.get("audio_sfx"):
            item_v["audio_sfx"] = v["audio_sfx"]
        if v.get("paso_voz") is not None:
            item_v["paso_voz"] = v["paso_voz"]
        vinietas_px.append(item_v)
    globos_px: List[Dict[str, Any]] = []
    for g in override_data.get("globos", []):
        bx = g["bbox_norm"]
        g_px: Dict[str, Any] = {
            "id": g["id"],
            "vinieta_id": g.get("vinieta_id"),
            "orden": int(g.get("orden", 0)),
            "x1": bx[0] * w_img,
            "y1": bx[1] * h_img,
            "x2": bx[2] * w_img,
            "y2": bx[3] * h_img,
            "score": 1.0,
            "label": g.get("label", "text_bubble"),
        }
        if g.get("paso") is not None:
            g_px["paso"] = int(g["paso"])
        globos_px.append(g_px)
    return vinietas_px, globos_px


def construir_layout_editable_desde_deteccion(
    img_rgb: np.ndarray,
    direccion: str = "ltr",
    solo_globos: bool = True,
) -> Dict[str, Any]:
    """Ejecuta autodetección RF-DETR + RT-DETR y retorna cajas normalizadas [0..1] para el editor."""
    if img_rgb is None or img_rgb.size == 0:
        return {"version": 1, "vinietas": [], "globos": []}
    h_img, w_img = img_rgb.shape[:2]
    dir_norm = normalizar_direccion_comic(direccion)
    vinietas_px = detectar_vinietas_rfdetr(img_rgb, direccion=dir_norm)
    globos_crudos = _detectar_globos_crudos_rtdetr(img_rgb, solo_globos=solo_globos)
    globos_ordenados = (
        ordenar_globos_por_vinietas(
            globos_crudos, vinietas_px, direccion=dir_norm, page_h=float(h_img), vinietas_preordenadas=True
        )
        if globos_crudos
        else []
    )
    w_f, h_f = max(1.0, float(w_img)), max(1.0, float(h_img))
    vinietas_raw = []
    if not vinietas_px:
        # Si la página no tiene viñetas detectadas (0 o solo 1), toda la página es una viñeta
        vinietas_raw.append({
            "id": "v1",
            "orden": 0,
            "bbox_norm": [0.0, 0.0, 1.0, 1.0],
        })
    else:
        vinietas_enriquecidas = enriquecer_vinietas_con_diagonales(img_rgb, vinietas_px)
        for idx, v in enumerate(vinietas_enriquecidas):
            item_v: Dict[str, Any] = {
                "id": f"v{idx + 1}",
                "orden": idx,
                "bbox_norm": [v["x1"] / w_f, v["y1"] / h_f, v["x2"] / w_f, v["y2"] / h_f],
            }
            if v.get("puntos_norm") is not None:
                item_v["puntos_norm"] = v["puntos_norm"]
            vinietas_raw.append(item_v)
    globos_raw = [
        {
            "id": f"g{idx + 1}",
            "orden": idx,
            "label": g.get("label", "text_bubble"),
            "bbox_norm": [g["x1"] / w_f, g["y1"] / h_f, g["x2"] / w_f, g["y2"] / h_f],
        }
        for idx, g in enumerate(globos_ordenados)
    ]
    return normalizar_override_layout(vinietas_raw, globos_raw)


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

    nparr = np.frombuffer(pixmap_bytes, np.uint8)
    img_bgr = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
    if img_bgr is None:
        return []
    img_rgb = cv2.cvtColor(img_bgr, cv2.COLOR_BGR2RGB)
    h_img, w_img = img_rgb.shape[:2]

    override = cargar_override_comic_pagina(doc_path, num_pagina) if doc_path else None
    if override is not None:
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

    try:
        ocr_pagina = _ejecutar_ocr_una_pasada_pagina(engine, img_bgr)
    except Exception as e:
        logger.warning(f"[COMIC_LAYOUT] Error en OCR 1-pasada pág {num_pagina}: {e}")
        ocr_pagina = []

    scale_x = float(ancho_pdf) / max(1.0, float(w_img))
    scale_y = float(alto_pdf) / max(1.0, float(h_img))

    cubetas = asignar_lineas_ocr_a_globos(ocr_pagina, globos) if ocr_pagina else [[] for _ in globos]
    palabras_totales: List[Tuple[float, float, float, float, str, int, int, int]] = []
    block_counter = 0

    for globo, lineas_globo in zip(globos, cubetas):
        if not lineas_globo and override is not None:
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

    if doc_path and palabras_totales:
        guardar_palabras_cache_comic(doc_path, num_pagina, palabras_totales, dir_norm, solo_globos=solo_globos)

    logger.info(
        f"[COMIC_LAYOUT] Página {num_pagina} ({dir_norm.upper()}, 1-pasada): {block_counter} globos con texto, {len(palabras_totales)} palabras."
    )
    return palabras_totales


def agrupar_palabras_comic_en_oraciones(
    palabras_raw: List[Tuple],
) -> List[Dict[str, Any]]:
    """
    Agrupa las palabras extraídas en modo cómic estrictamente por globo (`block_no`),
    preservando el orden exacto de lectura dado por el detector (1 globo = 1 oración/audio).
    """
    if not palabras_raw:
        return []

    grupos_ordenados: List[int] = []
    por_globo: Dict[int, List[Tuple]] = {}
    for p in palabras_raw:
        if len(p) < 5:
            continue
        txt = str(p[4]).strip()
        if not txt:
            continue
        b_idx = int(p[5]) if len(p) > 5 else 0
        if b_idx not in por_globo:
            grupos_ordenados.append(b_idx)
            por_globo[b_idx] = []
        por_globo[b_idx].append(p)

    oraciones: List[Dict[str, Any]] = []
    for b_idx in grupos_ordenados:
        words = por_globo[b_idx]
        textos: List[str] = []
        rects: List[List[int]] = []
        palabras_obj: List[Dict[str, Any]] = []
        for w in words:
            x0, y0, x1, y1 = int(round(float(w[0]))), int(round(float(w[1]))), int(round(float(w[2]))), int(round(float(w[3])))
            txt = str(w[4]).strip()
            textos.append(txt)
            rects.append([x0, y0, x1, y1])
            palabras_obj.append({"texto": txt, "bbox": [x0, y0, x1, y1]})
        frase = _unir_guiones_salto_linea(" ".join(textos).strip())
        if frase:
            oraciones.append({
                "texto": frase,
                "rects": fusionar_rectangulos(rects) if rects else [],
                "palabras": palabras_obj,
            })
    return oraciones


ESPERA_SILENCIO_MIN_MS = 3000
ESPERA_SILENCIO_MAX_MS = 5000
COMIC_ESCENAS_CACHE_TAG = "comic_escenas_v1"


def calcular_espera_silencio_ms(
    bbox_px: List[float],
    ancho_img: float,
    alto_img: float,
) -> int:
    """Calcula espera dinámica en [3000, 5000] ms según el área relativa de una viñeta sin texto."""
    w_img = max(1.0, float(ancho_img))
    h_img = max(1.0, float(alto_img))
    bw = max(0.0, float(bbox_px[2]) - float(bbox_px[0]))
    bh = max(0.0, float(bbox_px[3]) - float(bbox_px[1]))
    area_ratio = (bw * bh) / (w_img * h_img)
    factor = min(1.0, max(0.0, area_ratio * 2.2))
    espera = int(round(ESPERA_SILENCIO_MIN_MS + factor * (ESPERA_SILENCIO_MAX_MS - ESPERA_SILENCIO_MIN_MS)))
    return max(ESPERA_SILENCIO_MIN_MS, min(ESPERA_SILENCIO_MAX_MS, espera))


def _clamp_bbox_norm(x1: float, y1: float, x2: float, y2: float, ancho_img: float, alto_img: float) -> List[float]:
    w = max(1.0, float(ancho_img))
    h = max(1.0, float(alto_img))
    nx1 = max(0.0, min(1.0, x1 / w))
    ny1 = max(0.0, min(1.0, y1 / h))
    nx2 = max(nx1, min(1.0, x2 / w))
    ny2 = max(ny1, min(1.0, y2 / h))
    return [round(nx1, 5), round(ny1, 5), round(nx2, 5), round(ny2, 5)]


def _crear_escena_pagina_completa(
    textos: List[str],
    w_img: float,
    h_img: float,
    scale_x: float,
    scale_y: float,
) -> Dict[str, Any]:
    """Construye una escena de página completa [0..1] compartida por autodetección y overrides vacíos."""
    texto_unido = " ".join(textos).strip()
    tiene_texto = bool(texto_unido)
    return {
        "indice": 0,
        "bbox": [0.0, 0.0, round(w_img * scale_x, 2), round(h_img * scale_y, 2)],
        "bbox_norm": [0.0, 0.0, 1.0, 1.0],
        "textos": textos,
        "texto": texto_unido,
        "tiene_texto": tiene_texto,
        "espera_silencio_ms": 0 if tiene_texto else 4000,
        "es_virtual": False,
    }


def _mejor_nodo_para_globo(globo: Dict[str, Any], nodos: List[Dict[str, Any]]) -> int:
    gx1, gy1, gx2, gy2 = float(globo["x1"]), float(globo["y1"]), float(globo["x2"]), float(globo["y2"])
    area_g = max(1.0, (gx2 - gx1) * (gy2 - gy1))
    mejor_idx, mejor_ratio = -1, 0.0
    for idx, v in enumerate(nodos):
        inter = max(0.0, min(gx2, v["x2"] + 8.0) - max(gx1, v["x1"] - 8.0)) * max(
            0.0, min(gy2, v["y2"] + 8.0) - max(gy1, v["y1"] - 8.0)
        )
        ratio = inter / area_g
        if ratio > mejor_ratio:
            mejor_ratio, mejor_idx = ratio, idx
    return mejor_idx if mejor_ratio >= 0.12 else -1


def _extraer_textos_ordenados(
    globos: List[Dict[str, Any]],
    dir_norm: str,
    v_h: float,
    v_w: float,
) -> List[str]:
    if not globos:
        return []
    ordenados = ordenar_globos_comic(globos, direccion=dir_norm, page_h=v_h, panel_w=v_w)
    textos = [_unir_guiones_salto_linea(str(g.get("texto") or "").strip()) for g in ordenados]
    return [t for t in textos if t]


def _extraer_globos_y_textos_ordenados(
    globos: List[Dict[str, Any]],
    dir_norm: str,
    v_h: float,
    v_w: float,
    scale_x: float,
    scale_y: float,
) -> Tuple[List[str], List[List[float]]]:
    ordenados = ordenar_globos_comic(globos, direccion=dir_norm, page_h=v_h, panel_w=v_w)
    textos: List[str] = []
    bboxes: List[List[float]] = []
    for g in ordenados:
        txt = _unir_guiones_salto_linea(str(g.get("texto") or "").strip())
        if not txt:
            continue
        textos.append(txt)
        bboxes.append([
            round(float(g.get("x1", 0.0)) * scale_x, 2),
            round(float(g.get("y1", 0.0)) * scale_y, 2),
            round(float(g.get("x2", 0.0)) * scale_x, 2),
            round(float(g.get("y2", 0.0)) * scale_y, 2),
        ])
    return textos, bboxes


def _nodo_a_escena_comic(
    idx: int,
    nodo: Dict[str, Any],
    dir_norm: str,
    w_img: float,
    h_img: float,
    scale_x: float,
    scale_y: float,
) -> Dict[str, Any]:
    x1, y1, x2, y2 = float(nodo["x1"]), float(nodo["y1"]), float(nodo["x2"]), float(nodo["y2"])
    textos, globos_bboxes = _extraer_globos_y_textos_ordenados(
        nodo.get("_globos") or [],
        dir_norm,
        max(40.0, y2 - y1),
        max(40.0, x2 - x1),
        scale_x,
        scale_y,
    )
    tiene_texto = bool(textos)
    item: Dict[str, Any] = {
        "indice": idx,
        "bbox": [round(x1 * scale_x, 2), round(y1 * scale_y, 2), round(x2 * scale_x, 2), round(y2 * scale_y, 2)],
        "bbox_norm": _clamp_bbox_norm(x1, y1, x2, y2, w_img, h_img),
        "textos": textos,
        "globos_bboxes": globos_bboxes,
        "texto": " ".join(textos).strip(),
        "tiene_texto": tiene_texto,
        "espera_silencio_ms": 0 if tiene_texto else calcular_espera_silencio_ms([x1, y1, x2, y2], w_img, h_img),
        "es_virtual": bool(nodo.get("_es_virtual", False)),
    }
    if nodo.get("puntos_norm"):
        item["puntos_norm"] = nodo["puntos_norm"]
    return item


def _bbox_norm_de_dict(d: Dict[str, Any], w_img: float, h_img: float) -> List[float]:
    return [float(d["x1"]) / w_img, float(d["y1"]) / h_img, float(d["x2"]) / w_img, float(d["y2"]) / h_img]


def _resolver_huerfanos_por_proximidad_nodos(
    nodos_reales: List[Dict[str, Any]],
    huerfanos: List[Dict[str, Any]],
    w_img: float,
    h_img: float,
) -> List[Dict[str, Any]]:
    """Anexa globos sueltos cercanos a un globo ya asignado (<=3.5%) o a la viñeta más cercana (<=7.5%)."""
    if not nodos_reales or not huerfanos:
        return huerfanos
    restantes: List[Dict[str, Any]] = []
    asignados = [(_bbox_norm_de_dict(g, w_img, h_img), idx) for idx, n in enumerate(nodos_reales) for g in n["_globos"]]
    nodos_norm = [_bbox_norm_de_dict(n, w_img, h_img) for n in nodos_reales]

    for g in huerfanos:
        gb = _bbox_norm_de_dict(g, w_img, h_img)
        idx_vecino = min(
            ((_distancia_cajas_norm(gb, ab), idx) for ab, idx in asignados if _distancia_cajas_norm(gb, ab) <= MAX_DIST_GLOBO_VECINO_NORM),
            default=(99.0, -1),
        )[1]
        if idx_vecino >= 0:
            nodos_reales[idx_vecino]["_globos"].append(g)
            asignados.append((gb, idx_vecino))
            continue
        mejor = min(
            (
                (
                    _distancia_cajas_norm(gb, nb) * (0.85 if min(gb[3], nb[3]) > max(gb[1], nb[1]) else 1.0),
                    idx,
                )
                for idx, nb in enumerate(nodos_norm)
                if _distancia_cajas_norm(gb, nb) <= MAX_DIST_VINIETA_CERCANA_NORM
            ),
            default=(99.0, -1),
        )[1]
        if mejor >= 0:
            nodos_reales[mejor]["_globos"].append(g)
            asignados.append((gb, mejor))
        else:
            restantes.append(g)
    return restantes


def _agrupar_globos_en_nodos(
    vinietas: List[Dict[str, Any]],
    globos_validos: List[Dict[str, Any]],
    w_img: float,
    h_img: float,
) -> List[Dict[str, Any]]:
    nodos_reales = [
        {
            "x1": max(0.0, min(w_img, float(v["x1"]))),
            "y1": max(0.0, min(h_img, float(v["y1"]))),
            "x2": max(0.0, min(w_img, float(v["x2"]))),
            "y2": max(0.0, min(h_img, float(v["y2"]))),
            "puntos_norm": v.get("puntos_norm"),
            "_globos": [],
            "_es_virtual": False,
        }
        for v in vinietas
        if float(v["x2"]) > float(v["x1"]) and float(v["y2"]) > float(v["y1"])
    ]
    huerfanos: List[Dict[str, Any]] = []
    for g in globos_validos:
        idx_nodo = _mejor_nodo_para_globo(g, nodos_reales)
        if idx_nodo >= 0:
            nodos_reales[idx_nodo]["_globos"].append(g)
        else:
            huerfanos.append(g)
    huerfanos = _resolver_huerfanos_por_proximidad_nodos(nodos_reales, huerfanos, w_img, h_img)
    if huerfanos:
        nodos_reales.extend({**v, "_es_virtual": True} for v in _agrupar_huerfanos_en_vinietas_virtuales(huerfanos))
    return nodos_reales


def construir_escenas_vinietas_comic(
    vinietas: List[Dict[str, Any]],
    globos_con_texto: List[Dict[str, Any]],
    direccion: str = "ltr",
    ancho_img: float = 1000.0,
    alto_img: float = 1400.0,
    scale_x: float = 1.0,
    scale_y: float = 1.0,
) -> List[Dict[str, Any]]:
    """
    Construye la secuencia ordenada de escenas (viñetas) de una página cómic/manga/manhwa,
    preservando tanto las viñetas con texto como las silenciosas (3000 a 5000 ms).
    """
    dir_norm = normalizar_direccion_comic(direccion)
    w_img, h_img = max(1.0, float(ancho_img)), max(1.0, float(alto_img))
    globos_validos = [g for g in (globos_con_texto or []) if str(g.get("texto") or "").strip()]

    if not vinietas:
        textos_pag = _extraer_textos_ordenados(globos_validos, dir_norm, h_img, w_img)
        return [_crear_escena_pagina_completa(textos_pag, w_img, h_img, scale_x, scale_y)]

    nodos_todos = _agrupar_globos_en_nodos(vinietas, globos_validos, w_img, h_img)
    nodos_ord = ordenar_vinietas_arbol(nodos_todos, direccion=dir_norm, page_h=h_img)
    return [_nodo_a_escena_comic(idx, nodo, dir_norm, w_img, h_img, scale_x, scale_y) for idx, nodo in enumerate(nodos_ord)]


def _ruta_cache_comic_escenas(doc_path: str, num_pagina: int, direccion: str) -> str:
    try:
        st = os.stat(doc_path)
        path_norm = f"{os.path.abspath(doc_path).lower().replace(chr(92), '/')}_{st.st_size}_{int(st.st_mtime)}"
    except Exception:
        path_norm = os.path.abspath(doc_path).lower().replace("\\", "/")
    dir_norm = normalizar_direccion_comic(direccion)
    doc_hash = hashlib.md5(f"{path_norm}_{dir_norm}_{num_pagina}_escenas".encode("utf-8")).hexdigest()[:16]
    return os.path.join(DIR_OCR_CACHE, f"comic_escenas_{doc_hash}_{dir_norm}_p{num_pagina}.json")


def obtener_escenas_cache_comic(
    doc_path: str,
    num_pagina: int,
    direccion: str = "ltr",
    solo_globos: bool = True,
) -> Optional[List[Dict[str, Any]]]:
    if not doc_path:
        return None
    cache_file = _ruta_cache_comic_escenas(doc_path, num_pagina, direccion)
    if not os.path.isfile(cache_file):
        return None
    try:
        with open(cache_file, "r", encoding="utf-8") as f:
            data = json.load(f)
        if (
            not isinstance(data, dict)
            or data.get("coord_version") != COORD_VERSION
            or data.get("modo_ocr") != COMIC_ESCENAS_CACHE_TAG
            or data.get("idioma_ocr") != obtener_idioma_ocr()
            or data.get("direccion") != normalizar_direccion_comic(direccion)
            or bool(data.get("solo_globos", False)) != bool(solo_globos)
        ):
            return None
        escenas = data.get("escenas")
        if not isinstance(escenas, list):
            return None
        # Si la caché vieja tiene viñetas con múltiples globos sin globos_bboxes, invalidarla para regenerar bboxes exactos
        for esc in escenas:
            if isinstance(esc, dict) and len(esc.get("textos") or []) > 1 and not esc.get("globos_bboxes"):
                return None
        return list(escenas)
    except Exception as e:
        logger.warning(f"[COMIC_LAYOUT] Error leyendo caché escenas pág {num_pagina}: {e}")
        return None


def guardar_escenas_cache_comic(
    doc_path: str,
    num_pagina: int,
    escenas: List[Dict[str, Any]],
    direccion: str = "ltr",
    solo_globos: bool = True,
) -> bool:
    if not doc_path or not escenas:
        return False
    cache_file = _ruta_cache_comic_escenas(doc_path, num_pagina, direccion)
    try:
        os.makedirs(DIR_OCR_CACHE, exist_ok=True)
        with open(cache_file, "w", encoding="utf-8") as f:
            json.dump(
                {
                    "coord_version": COORD_VERSION,
                    "modo_ocr": COMIC_ESCENAS_CACHE_TAG,
                    "direccion": normalizar_direccion_comic(direccion),
                    "idioma_ocr": obtener_idioma_ocr(),
                    "solo_globos": bool(solo_globos),
                    "escenas": escenas,
                },
                f,
                ensure_ascii=False,
            )
        return True
    except Exception as e:
        logger.warning(f"[COMIC_LAYOUT] Error guardando caché escenas pág {num_pagina}: {e}")
        return False


def _vinieta_override_a_escena(
    idx: int,
    v: Dict[str, Any],
    globos_v: List[Dict[str, Any]],
    w_f: float,
    h_f: float,
    scale_x: float,
    scale_y: float,
) -> Dict[str, Any]:
    globos_con_txt = [g for g in globos_v if g.get("texto")]
    textos = [g["texto"] for g in globos_con_txt]
    globos_bboxes = [
        [
            round(float(g.get("x1", v["x1"])) * scale_x, 2),
            round(float(g.get("y1", v["y1"])) * scale_y, 2),
            round(float(g.get("x2", v["x2"])) * scale_x, 2),
            round(float(g.get("y2", v["y2"])) * scale_y, 2),
        ]
        for g in globos_con_txt
    ]
    pasos_textos = [int(g.get("paso") or (i + 1)) for i, g in enumerate(globos_con_txt)]
    texto_unido = " ".join(textos).strip()
    tiene_texto = bool(texto_unido)
    item: Dict[str, Any] = {
        "indice": idx,
        "bbox": [
            round(v["x1"] * scale_x, 2),
            round(v["y1"] * scale_y, 2),
            round(v["x2"] * scale_x, 2),
            round(v["y2"] * scale_y, 2),
        ],
        "bbox_norm": _clamp_bbox_norm(v["x1"], v["y1"], v["x2"], v["y2"], w_f, h_f),
        "textos": textos,
        "globos_bboxes": globos_bboxes,
        "pasos_textos": pasos_textos,
        "texto": texto_unido,
        "tiene_texto": tiene_texto,
        "espera_silencio_ms": 0 if tiene_texto else calcular_espera_silencio_ms(
            [v["x1"], v["y1"], v["x2"], v["y2"]], w_f, h_f
        ),
        "es_virtual": False,
    }
    if v.get("puntos_norm"):
        item["puntos_norm"] = v["puntos_norm"]
    if v.get("audios_sfx"):
        item["audios_sfx"] = v["audios_sfx"]
    if v.get("audio_sfx"):
        item["audio_sfx"] = v["audio_sfx"]
    return item


def _huerfanos_override_a_escena(
    indice: int,
    huerfanos: List[Dict[str, Any]],
    w_f: float,
    h_f: float,
    scale_x: float,
    scale_y: float,
) -> Optional[Dict[str, Any]]:
    textos = [g["texto"] for g in huerfanos if g.get("texto")]
    texto_unido = " ".join(textos).strip()
    if not texto_unido:
        return None
    x1 = min(g["x1"] for g in huerfanos)
    y1 = min(g["y1"] for g in huerfanos)
    x2 = max(g["x2"] for g in huerfanos)
    y2 = max(g["y2"] for g in huerfanos)
    return {
        "indice": indice,
        "bbox": [round(x1 * scale_x, 2), round(y1 * scale_y, 2), round(x2 * scale_x, 2), round(y2 * scale_y, 2)],
        "bbox_norm": _clamp_bbox_norm(x1, y1, x2, y2, w_f, h_f),
        "textos": textos,
        "texto": texto_unido,
        "tiene_texto": True,
        "espera_silencio_ms": 0,
        "es_virtual": True,
    }


def _construir_escenas_desde_override(
    vinietas_px: List[Dict[str, Any]],
    globos_con_texto: List[Dict[str, Any]],
    ancho_img: float,
    alto_img: float,
    scale_x: float,
    scale_y: float,
) -> List[Dict[str, Any]]:
    """Construye escenas respetando exactamente el orden y márgenes definidos manualmente."""
    w_f, h_f = max(1.0, float(ancho_img)), max(1.0, float(alto_img))
    if not vinietas_px:
        textos_todos = [g["texto"] for g in globos_con_texto if g.get("texto")]
        return [_crear_escena_pagina_completa(textos_todos, w_f, h_f, scale_x, scale_y)]

    por_vinieta: Dict[Optional[str], List[Dict[str, Any]]] = {}
    for g in globos_con_texto:
        por_vinieta.setdefault(g.get("vinieta_id"), []).append(g)

    escenas = [
        _vinieta_override_a_escena(idx, v, por_vinieta.get(v["id"], []), w_f, h_f, scale_x, scale_y)
        for idx, v in enumerate(vinietas_px)
    ]
    huerfanos = por_vinieta.get(None, [])
    escena_huerfanos = _huerfanos_override_a_escena(len(escenas), huerfanos, w_f, h_f, scale_x, scale_y) if huerfanos else None
    if escena_huerfanos is not None:
        escenas.append(escena_huerfanos)
    return escenas


def procesar_escenas_vinietas_comic_pagina(
    pixmap_bytes: bytes,
    ancho_pdf: float,
    alto_pdf: float,
    doc_path: str = "",
    num_pagina: int = 0,
    direccion: str = "ltr",
    forzar: bool = False,
    solo_globos: bool = True,
) -> List[Dict[str, Any]]:
    """
    Ejecuta RF-DETR (viñetas), RT-DETR (globos) y RapidOCR 1-pasada sobre la página
    (o aplica override manual si existe) y retorna las escenas en orden de lectura.
    """
    dir_norm = normalizar_direccion_comic(direccion)
    if not forzar and doc_path:
        cached = obtener_escenas_cache_comic(doc_path, num_pagina, dir_norm, solo_globos=solo_globos)
        if cached is not None:
            return cached

    nparr = np.frombuffer(pixmap_bytes, np.uint8)
    img_bgr = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
    if img_bgr is None:
        return []
    img_rgb = cv2.cvtColor(img_bgr, cv2.COLOR_BGR2RGB)
    h_img, w_img = img_rgb.shape[:2]

    override = cargar_override_comic_pagina(doc_path, num_pagina) if doc_path else None
    if override is not None:
        vinietas, globos_crudos = _override_a_cajas_px(override, w_img, h_img)
    else:
        vinietas = enriquecer_vinietas_con_diagonales(
            img_rgb, detectar_vinietas_rfdetr(img_rgb, direccion=dir_norm)
        )
        globos_crudos = _detectar_globos_crudos_rtdetr(img_rgb, solo_globos=solo_globos)

    globos_con_texto: List[Dict[str, Any]] = []
    if globos_crudos:
        engine = _get_ocr_engine(alta_precision=es_ocr_alta_precision(), idioma=obtener_idioma_ocr())
        if engine is not None:
            try:
                ocr_pagina = _ejecutar_ocr_una_pasada_pagina(engine, img_bgr)
            except Exception as e:
                logger.warning(f"[COMIC_LAYOUT] Error OCR escenas pág {num_pagina}: {e}")
                ocr_pagina = []
            cubetas = asignar_lineas_ocr_a_globos(ocr_pagina, globos_crudos) if ocr_pagina else [[] for _ in globos_crudos]
            for globo, lineas in zip(globos_crudos, cubetas):
                if not lineas and override is not None:
                    try:
                        lineas = _ocr_recorte_globo(engine, img_bgr, globo)
                    except Exception as e:
                        logger.warning(f"[COMIC_LAYOUT] Fallback OCR recorte escena falló pág {num_pagina}: {e}")
                if not lineas:
                    continue
                ordenadas = ordenar_lineas_en_globo(lineas)
                partes = [str(it[1]).strip() for it in ordenadas if len(it) >= 2 and str(it[1]).strip()]
                texto = _unir_guiones_salto_linea(" ".join(partes).strip())
                if texto:
                    globos_con_texto.append({**globo, "texto": texto})

    scale_x = float(ancho_pdf) / max(1.0, float(w_img))
    scale_y = float(alto_pdf) / max(1.0, float(h_img))

    if override is not None:
        escenas = _construir_escenas_desde_override(
            vinietas_px=vinietas,
            globos_con_texto=globos_con_texto,
            ancho_img=float(w_img),
            alto_img=float(h_img),
            scale_x=scale_x,
            scale_y=scale_y,
        )
    else:
        escenas = construir_escenas_vinietas_comic(
            vinietas=vinietas,
            globos_con_texto=globos_con_texto,
            direccion=dir_norm,
            ancho_img=float(w_img),
            alto_img=float(h_img),
            scale_x=scale_x,
            scale_y=scale_y,
        )
    if doc_path and escenas:
        guardar_escenas_cache_comic(doc_path, num_pagina, escenas, dir_norm, solo_globos=solo_globos)
    return escenas


VINIETA_ESCALADO_MAX_ANCHO = 1920
VINIETA_ESCALADO_MAX_ALTO = 1200


def escalar_vinieta_imagen_rgb(
    img_rgb: np.ndarray,
    max_ancho: int = 1600,
    max_alto: int = 1080,
    puntos_norm: Optional[List[List[float]]] = None,
) -> np.ndarray:
    """
    Escala una imagen RGB de viñeta a la resolución objetivo de pantalla preservando
    relación de aspecto (Lanczos4 + nitidez sutil al agrandar, INTER_AREA al reducir)
    sin exceder los límites de memoria/rendimiento.
    Si se proporciona `puntos_norm` (>= 3 vértices), aplica máscara poligonal RGBA.
    """
    if img_rgb is None or img_rgb.size == 0:
        return img_rgb
    h, w = img_rgb.shape[:2]
    if h <= 0 or w <= 0:
        return img_rgb

    tw = max(256, min(VINIETA_ESCALADO_MAX_ANCHO, int(max_ancho or 1600)))
    th = max(256, min(VINIETA_ESCALADO_MAX_ALTO, int(max_alto or 1080)))
    factor = min(float(tw) / float(w), float(th) / float(h))
    nuevo_w = max(1, min(tw, int(round(w * factor))))
    nuevo_h = max(1, min(th, int(round(h * factor))))

    if nuevo_w == w and nuevo_h == h:
        salida = img_rgb
    elif factor < 1.0:
        salida = cv2.resize(img_rgb, (nuevo_w, nuevo_h), interpolation=cv2.INTER_AREA)
    else:
        salida = cv2.resize(img_rgb, (nuevo_w, nuevo_h), interpolation=cv2.INTER_LANCZOS4)

    if factor > 1.15:
        blur = cv2.GaussianBlur(salida, (0, 0), 1.0)
        salida = cv2.addWeighted(salida, 1.16, blur, -0.16, 0)

    if isinstance(puntos_norm, (list, tuple)) and len(puntos_norm) >= 3:
        try:
            pts_px = np.array(
                [
                    [
                        max(0, min(nuevo_w - 1, int(round(float(p[0]) * nuevo_w)))),
                        max(0, min(nuevo_h - 1, int(round(float(p[1]) * nuevo_h)))),
                    ]
                    for p in puntos_norm
                ],
                dtype=np.int32,
            )
            mask = np.zeros((nuevo_h, nuevo_w), dtype=np.uint8)
            cv2.fillPoly(mask, [pts_px], 255, lineType=cv2.LINE_AA)
            rgba = cv2.cvtColor(salida, cv2.COLOR_RGB2RGBA)
            rgba[:, :, 3] = mask
            return rgba
        except Exception:
            pass

    return salida


def renderizar_vinieta_escalada_pagina(
    pagina: Any,
    bbox_norm: List[float],
    max_ancho: int = 1600,
    max_alto: int = 1080,
    puntos_norm: Optional[List[List[float]]] = None,
) -> Dict[str, Any]:
    """
    Renderiza un clip nativo PyMuPDF de una sola viñeta directamente a resolución
    de pantalla (en lugar de recortar y hacer zoom borroso sobre una vista previa).
    """
    import base64
    import time
    import pymupdf as fitz

    if not isinstance(bbox_norm, (list, tuple)) or len(bbox_norm) != 4:
        return {"ok": False, "error": "bbox_norm inválido"}
    try:
        x1, y1, x2, y2 = [float(v) for v in bbox_norm]
    except Exception:
        return {"ok": False, "error": "Coordenadas bbox_norm inválidas"}

    pad = 0.008
    nx1 = max(0.0, min(1.0, x1 - pad))
    ny1 = max(0.0, min(1.0, y1 - pad))
    nx2 = max(nx1, min(1.0, x2 + pad))
    ny2 = max(ny1, min(1.0, y2 + pad))
    if (nx2 - nx1) <= 0.001 or (ny2 - ny1) <= 0.001:
        return {"ok": False, "error": "Área de viñeta vacía"}

    tw = max(256, min(VINIETA_ESCALADO_MAX_ANCHO, int(max_ancho or 1600)))
    th = max(256, min(VINIETA_ESCALADO_MAX_ALTO, int(max_alto or 1080)))

    t0 = time.perf_counter()
    pw = float(pagina.rect.width)
    ph = float(pagina.rect.height)
    clip = fitz.Rect(nx1 * pw, ny1 * ph, nx2 * pw, ny2 * ph)
    scale = min(10.0, max(1.0, min(float(tw) / max(1.0, clip.width), float(th) / max(1.0, clip.height))))
    pix = pagina.get_pixmap(matrix=fitz.Matrix(scale, scale), clip=clip, alpha=False)
    arr_rgb = np.frombuffer(pix.samples, dtype=np.uint8).reshape(pix.height, pix.width, pix.n).copy()

    local_pts: Optional[List[List[float]]] = None
    if isinstance(puntos_norm, (list, tuple)) and len(puntos_norm) >= 3:
        cw = max(1e-6, nx2 - nx1)
        ch = max(1e-6, ny2 - ny1)
        try:
            local_pts = [
                [
                    max(0.0, min(1.0, (float(p[0]) - nx1) / cw)),
                    max(0.0, min(1.0, (float(p[1]) - ny1) / ch)),
                ]
                for p in puntos_norm
            ]
        except Exception:
            local_pts = None

    escalada = escalar_vinieta_imagen_rgb(arr_rgb, max_ancho=tw, max_alto=th, puntos_norm=local_pts)
    if escalada.ndim == 3 and escalada.shape[2] == 4:
        ok_enc, buf = cv2.imencode(".png", cv2.cvtColor(escalada, cv2.COLOR_RGBA2BGRA))
        mime = "image/png"
    else:
        ok_enc, buf = cv2.imencode(
            ".jpg",
            cv2.cvtColor(escalada, cv2.COLOR_RGB2BGR),
            [int(cv2.IMWRITE_JPEG_QUALITY), 90],
        )
        mime = "image/jpeg"
    if not ok_enc:
        return {"ok": False, "error": "Error codificando imagen de viñeta"}
    dur_ms = round((time.perf_counter() - t0) * 1000.0, 1)
    img_b64 = base64.b64encode(buf.tobytes()).decode("utf-8")
    eh, ew = escalada.shape[:2]
    return {
        "ok": True,
        "imagen": f"data:{mime};base64,{img_b64}",
        "ancho": int(ew),
        "alto": int(eh),
        "duracion_ms": dur_ms,
    }


def detectar_categoria_comic_por_ruta(ruta: str) -> Dict[str, Any]:
    """
    Determina si un documento es cómic o manga a partir de su extensión, prefijo
    o catálogo de Biblioteca (`catalogo_biblioteca.json`).
    """
    resultado = {"es_comic": False, "categoria": "libro", "direccion": "ltr"}
    if not ruta:
        return resultado

    ruta_str = str(ruta)
    nombre = os.path.basename(ruta_str).lower()
    ext = os.path.splitext(nombre)[1]

    # 1. Buscar coincidencia exacta en catalogo_biblioteca.json["leidos"] (raíz o lira_db)
    ruta_norm = os.path.abspath(ruta_str).lower().replace("\\", "/")
    candidatos_catalogo = [
        os.path.join(estado_app.base_dir, "catalogo_biblioteca.json"),
        os.path.join(estado_app.base_dir, "lira_db", "catalogo_biblioteca.json"),
    ]
    for catalogo_path in candidatos_catalogo:
        if not os.path.isfile(catalogo_path):
            continue
        try:
            with open(catalogo_path, "r", encoding="utf-8") as f:
                cat = json.load(f)
            for libro in (cat.get("leidos") or []):
                if not isinstance(libro, dict):
                    continue
                rl = libro.get("ruta_local") or ""
                if not rl:
                    continue
                rl_norm = os.path.abspath(str(rl)).lower().replace("\\", "/")
                if rl_norm == ruta_norm or os.path.basename(rl_norm) == nombre:
                    categoria = str(libro.get("categoria") or "libro").strip().lower()
                    titulo_low = str(libro.get("titulo") or "").lower()
                    if categoria in ("comic", "manga", "manhwa"):
                        es_manga = (categoria == "manga") or ("manga" in titulo_low) or ("manga" in nombre)
                        return {
                            "es_comic": True,
                            "categoria": "manga" if es_manga else categoria,
                            "direccion": "rtl" if es_manga else "ltr",
                        }
        except Exception:
            pass

    # 2. Heurísticas seguras por extensión / origen MangaDex / nombre explícito
    if nombre.startswith("md_"):
        return {"es_comic": True, "categoria": "manga", "direccion": "rtl"}
    if ext in (".cbz", ".cbr"):
        es_manga = "manga" in nombre
        return {
            "es_comic": True,
            "categoria": "manga" if es_manga else "comic",
            "direccion": "rtl" if es_manga else "ltr",
        }
    return resultado
