# LiraLoud
# Copyright 2026 José Pablo González Macías
# Licensed under the Apache License, Version 2.0

"""Detección conservadora de polígonos diagonales de viñetas mediante OpenCV."""

from typing import List, Optional, Tuple

import cv2
import numpy as np


def ordenar_4_esquinas_tl_tr_br_bl(pts: np.ndarray) -> List[List[float]]:
    """Ordena 4 vértices [[x, y], ...] en orden [TL, TR, BR, BL]."""
    arr = np.asarray(pts, dtype=np.float64).reshape(4, 2)
    s = arr.sum(axis=1)
    d = np.diff(arr, axis=1).reshape(4)
    tl = arr[int(np.argmin(s))]
    br = arr[int(np.argmax(s))]
    tr = arr[int(np.argmin(d))]
    bl = arr[int(np.argmax(d))]
    return [
        [float(tl[0]), float(tl[1])],
        [float(tr[0]), float(tr[1])],
        [float(br[0]), float(br[1])],
        [float(bl[0]), float(bl[1])],
    ]


def _min_intensidad_borde(gray: np.ndarray, sx: float, sy: float, nx: float, ny: float) -> int:
    h, w = gray.shape[:2]
    min_val = 255
    for off in (-2.0, -1.0, 0.0, 1.0, 2.0):
        px, py = int(round(sx + nx * off)), int(round(sy + ny * off))
        if 0 <= px < w and 0 <= py < h:
            min_val = min(min_val, int(gray[py, px]))
    return min_val


def _media_en_offsets(gray: np.ndarray, sx: float, sy: float, nx: float, ny: float, offsets: Tuple[float, ...]) -> Optional[float]:
    h, w = gray.shape[:2]
    vals = []
    for off in offsets:
        px, py = int(round(sx + nx * off)), int(round(sy + ny * off))
        if 0 <= px < w and 0 <= py < h:
            vals.append(int(gray[py, px]))
    return (sum(vals) / len(vals)) if vals else None


def _tiene_canaleta_blanca(gray: np.ndarray, sx: float, sy: float, nx: float, ny: float) -> bool:
    media = _media_en_offsets(gray, sx, sy, nx, ny, (3.0, 4.5, 6.0))
    return media is not None and media >= 210.0


def _tiene_canaleta_negra(gray: np.ndarray, sx: float, sy: float, nx: float, ny: float) -> bool:
    ext = _media_en_offsets(gray, sx, sy, nx, ny, (2.0, 3.5, 5.0))
    interior = _media_en_offsets(gray, sx, sy, nx, ny, (-2.0, -3.5, -5.0))
    return ext is not None and interior is not None and ext <= 55.0 and interior >= 115.0


def _normal_exterior(p1: List[float], p2: List[float], centro: Tuple[float, float], largo: float) -> Tuple[float, float]:
    dx, dy = p2[0] - p1[0], p2[1] - p1[1]
    nx, ny = -dy / largo, dx / largo
    mx, my = (p1[0] + p2[0]) * 0.5, (p1[1] + p2[1]) * 0.5
    if (nx * (mx - centro[0]) + ny * (my - centro[1])) < 0.0:
        return -nx, -ny
    return nx, ny


def _validar_arista_diagonal_real(
    gray: np.ndarray,
    p1: List[float],
    p2: List[float],
    centro: Tuple[float, float],
    gutter_oscuro: bool = False,
) -> bool:
    """Valida que una arista inclinada tenga soporte real de borde y canaleta exterior (blanca o negra)."""
    dx, dy = p2[0] - p1[0], p2[1] - p1[1]
    largo = float(np.hypot(dx, dy))
    if largo < 16.0:
        return False
    nx, ny = _normal_exterior(p1, p2, centro, largo)
    num_muestras = 24
    oscuro = 0
    gutter = 0
    ambos = 0
    for i in range(num_muestras):
        t = 0.08 + 0.84 * (i / float(num_muestras - 1))
        sx, sy = p1[0] + dx * t, p1[1] + dy * t
        if gutter_oscuro:
            es_gutter = _tiene_canaleta_negra(gray, sx, sy, nx, ny)
            gutter += int(es_gutter)
        else:
            es_oscuro = _min_intensidad_borde(gray, sx, sy, nx, ny) < 130
            es_gutter = _tiene_canaleta_blanca(gray, sx, sy, nx, ny)
            oscuro += int(es_oscuro)
            gutter += int(es_gutter)
            ambos += int(es_oscuro and es_gutter)
    denom = float(num_muestras)
    if gutter_oscuro:
        return (gutter / denom) >= 0.70
    return (ambos / denom) >= 0.62 or ((oscuro / denom) >= 0.78 and (gutter / denom) >= 0.55)


def _extraer_esquinas_candidatas(
    gray: np.ndarray,
    area_bbox: float,
    invertir: bool = True,
) -> Optional[List[List[float]]]:
    flag = cv2.THRESH_BINARY_INV if invertir else cv2.THRESH_BINARY
    _, thresh = cv2.threshold(gray, 0, 255, flag + cv2.THRESH_OTSU)
    contours, _ = cv2.findContours(thresh, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    if not contours:
        return None
    mejor = max(contours, key=cv2.contourArea)
    if cv2.contourArea(mejor) < 0.52 * area_bbox:
        return None
    hull = cv2.convexHull(mejor)
    peri = cv2.arcLength(hull, True)
    if peri <= 0:
        return None
    for eps_factor in (0.02, 0.03, 0.04):
        cand = cv2.approxPolyDP(hull, eps_factor * peri, True)
        if len(cand) == 4:
            esquinas = ordenar_4_esquinas_tl_tr_br_bl(cand)
            if float(cv2.contourArea(np.array(esquinas, dtype=np.float32))) >= 0.55 * area_bbox:
                return esquinas
            return None
    return None


def _tiene_esquina_desplazada(globales: List[List[float]], umbral_px: float) -> bool:
    xs = [p[0] for p in globales]
    ys = [p[1] for p in globales]
    rect = [[min(xs), min(ys)], [max(xs), min(ys)], [max(xs), max(ys)], [min(xs), max(ys)]]
    return any(
        abs(globales[i][0] - rect[i][0]) > umbral_px or abs(globales[i][1] - rect[i][1]) > umbral_px
        for i in range(4)
    )


def _validar_aristas_inclinadas(
    gray: np.ndarray,
    esquinas: List[List[float]],
    gutter_oscuro: bool = False,
) -> bool:
    centro = (sum(p[0] for p in esquinas) * 0.25, sum(p[1] for p in esquinas) * 0.25)
    inclinadas = 0
    for idx in range(4):
        p1, p2 = esquinas[idx], esquinas[(idx + 1) % 4]
        adx, ady = abs(p2[0] - p1[0]), abs(p2[1] - p1[1])
        largo = float(np.hypot(adx, ady))
        if largo >= 16.0 and (min(adx, ady) / largo) >= 0.07:
            inclinadas += 1
            if not _validar_arista_diagonal_real(gray, p1, p2, centro, gutter_oscuro=gutter_oscuro):
                return False
    return inclinadas > 0


def _extraer_roi_vinieta(
    img_rgb: np.ndarray,
    bbox_px: List[float],
) -> Optional[Tuple[np.ndarray, int, int, float, float]]:
    if img_rgb is None or img_rgb.size == 0 or not bbox_px or len(bbox_px) != 4:
        return None
    h_img, w_img = img_rgb.shape[:2]
    x1, y1, x2, y2 = [float(v) for v in bbox_px]
    bw, bh = x2 - x1, y2 - y1
    if min(h_img, w_img) < 20 or min(bw, bh) < 20.0:
        return None
    pad = 6
    rx1, ry1 = max(0, int(round(x1)) - pad), max(0, int(round(y1)) - pad)
    rx2, ry2 = min(w_img, int(round(x2)) + pad), min(h_img, int(round(y2)) + pad)
    roi = img_rgb[ry1:ry2, rx1:rx2]
    if roi.size == 0:
        return None
    return roi, rx1, ry1, bw, bh


def _probar_poligono_polaridad(
    gray: np.ndarray,
    rx1: int,
    ry1: int,
    bw: float,
    bh: float,
    gutter_oscuro: bool,
) -> Optional[List[List[float]]]:
    esquinas = _extraer_esquinas_candidatas(gray, bw * bh, invertir=not gutter_oscuro)
    if esquinas is None:
        return None
    globales = [[rx1 + p[0], ry1 + p[1]] for p in esquinas]
    if not _tiene_esquina_desplazada(globales, max(4.0, 0.025 * min(bw, bh))):
        return None
    if not _validar_aristas_inclinadas(gray, esquinas, gutter_oscuro=gutter_oscuro):
        return None
    return globales


def ajustar_poligono_diagonal_vinieta(
    img_rgb: np.ndarray,
    bbox_px: List[float],
) -> Optional[List[List[float]]]:
    """
    Detecta de forma conservadora si una viñeta tiene corte diagonal real usando OpenCV
    (soporta tanto páginas con canaleta blanca como flashbacks con canaleta negra).
    Retorna [[x,y], ...] normalizado [0..1] en orden [TL, TR, BR, BL] o None si es rectangular/sin borde.
    """
    extraido = _extraer_roi_vinieta(img_rgb, bbox_px)
    if extraido is None:
        return None
    roi, rx1, ry1, bw, bh = extraido
    gray = cv2.cvtColor(roi, cv2.COLOR_RGB2GRAY)

    globales = _probar_poligono_polaridad(gray, rx1, ry1, bw, bh, gutter_oscuro=False)
    if globales is None:
        globales = _probar_poligono_polaridad(gray, rx1, ry1, bw, bh, gutter_oscuro=True)
    if globales is None:
        return None

    h_img, w_img = img_rgb.shape[:2]
    w_f, h_f = float(w_img), float(h_img)
    return [
        [round(max(0.0, min(1.0, p[0] / w_f)), 5), round(max(0.0, min(1.0, p[1] / h_f)), 5)]
        for p in globales
    ]
