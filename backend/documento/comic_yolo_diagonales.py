# LiraLoud
# Copyright 2026 José Pablo González Macías
# Licensed under the Apache License, Version 2.0

"""
Doble Motor de diagonales para viñetas de Cómic/Manga:
  - RF-DETR mantiene el 100% del recall de viñetas (nunca se pierde una viñeta).
  - YOLO26s-seg ONNX (`koharu_yolo26s_seg.onnx`, ~41.6 MB bajo demanda) aporta polígonos
    diagonales nativos cuando hace match IoU >= 0.60 con una viñeta de RF-DETR, aplicando
    clamp suave al bbox de RF-DETR.
  - Fallback automático a `ajustar_poligono_diagonal_vinieta` (OpenCV) si no hay match
    o si el modelo no está disponible (p. ej. privacidad estricta sin descarga previa).
"""

import os
import threading
import urllib.request
from typing import Any, Dict, List, Optional, Tuple

import cv2
import numpy as np
import onnxruntime as ort

from backend.core.estado_global import estado_app
from backend.core.logger_config import logger
from backend.documento.comic_diagonales import (
    ajustar_poligono_diagonal_vinieta,
    ordenar_4_esquinas_tl_tr_br_bl,
)

DIR_LAYOUT_MODELOS = os.path.join(estado_app.base_dir, "lira_db", "layout_models")
MODELO_YOLO_SEG_FILENAME = "koharu_yolo26s_seg.onnx"
MODELO_YOLO_SEG_URL = (
    "https://huggingface.co/ShiniShiho/koharu-yolo26s-onnx/resolve/main/koharu-yolo26s.onnx"
)
MIN_YOLO_SEG_BYTES = 15_000_000  # ~41.6 MB esperado

_session_yolo_seg = None
_yolo_session_lock = threading.Lock()
_yolo_download_lock = threading.Lock()


def ruta_modelo_yolo_seg_local() -> str:
    """Devuelve la ruta preferida del modelo YOLO26s-seg ONNX."""
    candidatos = [
        os.path.join(DIR_LAYOUT_MODELOS, MODELO_YOLO_SEG_FILENAME),
        os.path.join(estado_app.base_dir, "layout_models", MODELO_YOLO_SEG_FILENAME),
        os.path.join(getattr(estado_app, "bundle_dir", estado_app.base_dir), "layout_models", MODELO_YOLO_SEG_FILENAME),
    ]
    for ruta in candidatos:
        if os.path.isfile(ruta) and os.path.getsize(ruta) >= MIN_YOLO_SEG_BYTES:
            return ruta
    return candidatos[0]


def modelo_yolo_seg_descargado() -> bool:
    ruta = ruta_modelo_yolo_seg_local()
    return os.path.isfile(ruta) and os.path.getsize(ruta) >= MIN_YOLO_SEG_BYTES


def _descargar_yolo_seg_atomico(destino: str, timeout: int = 180) -> bool:
    tmp_path = f"{destino}.tmp"
    try:
        os.makedirs(os.path.dirname(destino), exist_ok=True)
        req = urllib.request.Request(MODELO_YOLO_SEG_URL, headers={"User-Agent": "LiraLoud-ComicLayout/1.0"})
        with urllib.request.urlopen(req, timeout=timeout) as resp, open(tmp_path, "wb") as out:
            while True:
                bloque = resp.read(65536)
                if not bloque:
                    break
                out.write(bloque)
        if os.path.getsize(tmp_path) < MIN_YOLO_SEG_BYTES:
            raise ValueError("Archivo YOLO26s-seg incompleto o corrupto")
        os.replace(tmp_path, destino)
        return True
    except Exception as e:
        logger.warning(f"[COMIC_LAYOUT] Error descargando YOLO26s-seg ONNX: {e}")
        if os.path.exists(tmp_path):
            try:
                os.remove(tmp_path)
            except Exception:
                pass
        return False


def asegurar_modelo_yolo_seg(descargar_si_falta: bool = True) -> Optional[str]:
    """Retorna la ruta local de YOLO26s-seg ONNX, descargándolo bajo demanda si corresponde."""
    if modelo_yolo_seg_descargado():
        return ruta_modelo_yolo_seg_local()
    if not descargar_si_falta or getattr(estado_app, "modo_privacidad_estricta", False):
        return None
    with _yolo_download_lock:
        if modelo_yolo_seg_descargado():
            return ruta_modelo_yolo_seg_local()
        destino = os.path.join(DIR_LAYOUT_MODELOS, MODELO_YOLO_SEG_FILENAME)
        logger.info("[COMIC_LAYOUT] Descargando modelo YOLO26s-seg ONNX (41.6 MB) para diagonales...")
        if _descargar_yolo_seg_atomico(destino):
            logger.info(f"[COMIC_LAYOUT] Modelo YOLO26s-seg listo en {destino}")
            return destino
        return None


def get_yolo_seg_session(descargar_si_falta: bool = True):
    global _session_yolo_seg
    if _session_yolo_seg is not None:
        return _session_yolo_seg
    ruta = asegurar_modelo_yolo_seg(descargar_si_falta=descargar_si_falta)
    if not ruta:
        return None
    with _yolo_session_lock:
        if _session_yolo_seg is None:
            opts = ort.SessionOptions()
            opts.intra_op_num_threads = min(4, os.cpu_count() or 4)
            opts.graph_optimization_level = ort.GraphOptimizationLevel.ORT_ENABLE_ALL
            opts.enable_cpu_mem_arena = False
            logger.info("[COMIC_LAYOUT] Cargando sesión ONNX YOLO26s-seg...")
            _session_yolo_seg = ort.InferenceSession(ruta, opts, providers=["CPUExecutionProvider"])
    return _session_yolo_seg


def _letterbox_rgb(img_rgb: np.ndarray, max_side: int = 1024, stride: int = 32) -> Tuple[np.ndarray, float, int, int]:
    h, w = img_rgb.shape[:2]
    scale = min(max_side / float(h), max_side / float(w))
    nw, nh = int(round(w * scale)), int(round(h * scale))
    resized = cv2.resize(img_rgb, (nw, nh), interpolation=cv2.INTER_LINEAR)
    pad_w = (stride - (nw % stride)) % stride
    pad_h = (stride - (nh % stride)) % stride
    left, top = pad_w // 2, pad_h // 2
    padded = cv2.copyMakeBorder(
        resized, top, pad_h - top, left, pad_w - left, cv2.BORDER_CONSTANT, value=(114, 114, 114)
    )
    return padded, scale, left, top


def _mascara_a_poligono_4(mask_bin: np.ndarray) -> List[List[float]]:
    contours, _ = cv2.findContours(mask_bin, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    if not contours:
        return []
    hull = cv2.convexHull(max(contours, key=cv2.contourArea))
    peri = cv2.arcLength(hull, True)
    if peri <= 0:
        return []
    for eps in (0.015, 0.02, 0.03, 0.04, 0.06, 0.08):
        cand = cv2.approxPolyDP(hull, eps * peri, True)
        if len(cand) == 4:
            return ordenar_4_esquinas_tl_tr_br_bl(cand)
    return ordenar_4_esquinas_tl_tr_br_bl(cv2.boxPoints(cv2.minAreaRect(hull)))


def es_poligono_diagonal_norm(pts_norm: List[List[float]], umbral: float = 0.030) -> bool:
    """True si al menos una esquina del cuadrilátero se desvía > umbral respecto a su rectángulo envolvente."""
    if not pts_norm or len(pts_norm) != 4:
        return False
    xs = [p[0] for p in pts_norm]
    ys = [p[1] for p in pts_norm]
    rect = [[min(xs), min(ys)], [max(xs), min(ys)], [max(xs), max(ys)], [min(xs), max(ys)]]
    return any(
        abs(pts_norm[i][0] - rect[i][0]) > umbral or abs(pts_norm[i][1] - rect[i][1]) > umbral
        for i in range(4)
    )


def clampear_poligono_a_bbox_norm(
    pts_norm: List[List[float]],
    bbox_norm: List[float],
    margen: float = 0.008,
) -> List[List[float]]:
    """Restringe suavemente las 4 esquinas al bbox de RF-DETR (+ margen) y al rango [0..1]."""
    bx1 = max(0.0, bbox_norm[0] - margen)
    by1 = max(0.0, bbox_norm[1] - margen)
    bx2 = min(1.0, bbox_norm[2] + margen)
    by2 = min(1.0, bbox_norm[3] + margen)
    return [
        [round(max(bx1, min(bx2, float(p[0]))), 5), round(max(by1, min(by2, float(p[1]))), 5)]
        for p in pts_norm
    ]


def _extraer_poligono_deteccion(
    row: np.ndarray,
    protos_flat: np.ndarray,
    mh: int,
    mw: int,
    inp_w: int,
    inp_h: int,
    pad_x: int,
    pad_y: int,
    scale: float,
    w_orig: int,
    h_orig: int,
) -> Optional[List[List[float]]]:
    x1, y1, x2, y2 = [float(v) for v in row[:4]]
    mask_logits = (row[6:38] @ protos_flat).reshape(mh, mw)
    mask_prob = 1.0 / (1.0 + np.exp(-np.clip(mask_logits, -20.0, 20.0)))
    mask_inp = cv2.resize(mask_prob, (inp_w, inp_h), interpolation=cv2.INTER_LINEAR)
    mask_crop = np.zeros((inp_h, inp_w), dtype=np.uint8)
    ix1, iy1 = max(0, int(x1)), max(0, int(y1))
    ix2, iy2 = min(inp_w, int(x2)), min(inp_h, int(y2))
    mask_crop[iy1:iy2, ix1:ix2] = (mask_inp[iy1:iy2, ix1:ix2] > 0.5).astype(np.uint8) * 255
    unpad = mask_crop[pad_y:pad_y + int(round(h_orig * scale)), pad_x:pad_x + int(round(w_orig * scale))]
    if unpad.size == 0:
        return None
    mask_orig = cv2.resize(unpad, (w_orig, h_orig), interpolation=cv2.INTER_NEAREST)
    poly_px = _mascara_a_poligono_4(mask_orig)
    if len(poly_px) != 4:
        return None
    return [[p[0] / float(w_orig), p[1] / float(h_orig)] for p in poly_px]


def _fila_yolo_a_candidato(
    row: np.ndarray,
    protos_flat: np.ndarray,
    dims: Tuple[int, int, int, int, int, int, float, int, int],
    conf: float,
    diag_min: float,
) -> Optional[Dict[str, Any]]:
    mh, mw, inp_w, inp_h, pad_x, pad_y, scale, w_orig, h_orig = dims
    if float(row[4]) < conf or int(round(float(row[5]))) != 0:
        return None
    ox1 = max(0.0, min(float(w_orig), (float(row[0]) - pad_x) / scale))
    oy1 = max(0.0, min(float(h_orig), (float(row[1]) - pad_y) / scale))
    ox2 = max(0.0, min(float(w_orig), (float(row[2]) - pad_x) / scale))
    oy2 = max(0.0, min(float(h_orig), (float(row[3]) - pad_y) / scale))
    if (ox2 - ox1) < 12.0 or (oy2 - oy1) < 12.0:
        return None
    pts_norm = _extraer_poligono_deteccion(
        row, protos_flat, mh, mw, inp_w, inp_h, pad_x, pad_y, scale, w_orig, h_orig
    )
    if not pts_norm or not es_poligono_diagonal_norm(pts_norm, umbral=diag_min):
        return None
    return {"x1": ox1, "y1": oy1, "x2": ox2, "y2": oy2, "puntos_norm": pts_norm}


def detectar_poligonos_yolo26s(
    img_rgb: np.ndarray,
    conf: float = 0.25,
    diag_min: float = 0.030,
    descargar_si_falta: bool = True,
) -> List[Dict[str, Any]]:
    """Detecta polígonos diagonales candidatos de viñetas (clase 0 = frame) con YOLO26s-seg ONNX."""
    if img_rgb is None or img_rgb.size == 0:
        return []
    session = get_yolo_seg_session(descargar_si_falta=descargar_si_falta)
    if session is None:
        return []

    h_orig, w_orig = img_rgb.shape[:2]
    padded, scale, pad_x, pad_y = _letterbox_rgb(img_rgb, max_side=1024, stride=32)
    inp_h, inp_w = padded.shape[:2]
    blob = np.expand_dims(np.transpose(padded.astype(np.float32) / 255.0, (2, 0, 1)), 0)

    with _yolo_session_lock:
        out0, out1 = session.run(None, {"images": blob})

    dets, protos = out0[0], out1[0]
    mh, mw = protos.shape[1], protos.shape[2]
    protos_flat = protos.reshape(32, -1)
    dims = (mh, mw, inp_w, inp_h, pad_x, pad_y, scale, w_orig, h_orig)

    candidatos = [_fila_yolo_a_candidato(row, protos_flat, dims, conf, diag_min) for row in dets]
    return [c for c in candidatos if c is not None]


def _iou_cajas_px(a: Dict[str, Any], b: Dict[str, Any]) -> float:
    ix1, iy1 = max(a["x1"], b["x1"]), max(a["y1"], b["y1"])
    ix2, iy2 = min(a["x2"], b["x2"]), min(a["y2"], b["y2"])
    inter = max(0.0, ix2 - ix1) * max(0.0, iy2 - iy1)
    if inter <= 0.0:
        return 0.0
    area_a = max(1.0, (a["x2"] - a["x1"]) * (a["y2"] - a["y1"]))
    area_b = max(1.0, (b["x2"] - b["x1"]) * (b["y2"] - b["y1"]))
    return inter / (area_a + area_b - inter + 1e-6)


def _buscar_mejor_poligono_yolo(
    vinieta: Dict[str, Any],
    candidatos_yolo: List[Dict[str, Any]],
    iou_min: float,
    area_v_norm: float,
) -> Optional[List[List[float]]]:
    mejor_pts: Optional[List[List[float]]] = None
    mejor_iou = 0.0
    for cand in candidatos_yolo:
        iou = _iou_cajas_px(vinieta, cand)
        if iou > mejor_iou:
            mejor_iou = iou
            mejor_pts = cand["puntos_norm"]
    if mejor_pts is None or mejor_iou < iou_min:
        return None
    area_poly = float(cv2.contourArea(np.asarray(mejor_pts, dtype=np.float32)))
    return mejor_pts if area_poly >= 0.55 * area_v_norm else None


def enriquecer_vinietas_con_diagonales(
    img_rgb: np.ndarray,
    vinietas_px: List[Dict[str, Any]],
    iou_min: float = 0.60,
    diag_min: float = 0.030,
    margen_clamp: float = 0.008,
) -> List[Dict[str, Any]]:
    """
    Aplica Doble Motor (Config B + clamp) sobre las viñetas de RF-DETR:
    1. Si YOLO26s-seg encuentra un polígono diagonal con IoU >= 0.60, clampea sus 4 esquinas
       al bbox de RF-DETR y lo asigna como `puntos_norm`.
    2. Si no hay match YOLO (o el modelo no está disponible), hace fallback a OpenCV.
    """
    if not vinietas_px or img_rgb is None or img_rgb.size == 0:
        return list(vinietas_px or [])

    h_img, w_img = img_rgb.shape[:2]
    w_f, h_f = max(1.0, float(w_img)), max(1.0, float(h_img))
    candidatos_yolo = detectar_poligonos_yolo26s(img_rgb, conf=0.25, diag_min=diag_min)

    salida: List[Dict[str, Any]] = []
    for v in vinietas_px:
        item = dict(v)
        bn = [v["x1"] / w_f, v["y1"] / h_f, v["x2"] / w_f, v["y2"] / h_f]
        area_v = max(1e-6, (bn[2] - bn[0]) * (bn[3] - bn[1]))
        pts_yolo = _buscar_mejor_poligono_yolo(v, candidatos_yolo, iou_min, area_v)
        if pts_yolo is not None:
            pts_clamp = clampear_poligono_a_bbox_norm(pts_yolo, bn, margen=margen_clamp)
            if es_poligono_diagonal_norm(pts_clamp, umbral=0.025):
                item["puntos_norm"] = pts_clamp
        else:
            pts_cv = ajustar_poligono_diagonal_vinieta(img_rgb, [v["x1"], v["y1"], v["x2"], v["y2"]])
            if pts_cv is not None:
                item["puntos_norm"] = pts_cv
        salida.append(item)
    return salida
