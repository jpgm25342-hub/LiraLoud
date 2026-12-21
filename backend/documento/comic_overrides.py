# LiraLoud
# Copyright 2026 José Pablo González Macías
# Licensed under the Apache License, Version 2.0

"""
Persistencia y aplicación de overrides manuales de viñetas y globos para modo Cómic/Manga.

Permite al usuario agregar, redimensionar, mover, reordenar o eliminar viñetas y globos
sobre una página sin alterar la autodetección original, manteniendo coordenadas normalizadas
[0..1] independientes del zoom o DPI.
"""

import hashlib
import json
import os
from typing import Any, Dict, List, Optional, Tuple

from backend.core.logger_config import logger
from backend.documento.comic_sfx import (
    normalizar_lista_audios_sfx,
    normalizar_paso_voz,
)
from backend.documento.ocr_engine import DIR_OCR_CACHE

DIR_COMIC_OVERRIDES = os.path.join(DIR_OCR_CACHE, "comic_overrides")
OVERRIDE_VERSION = 1
MIN_BOX_NORM = 0.006
MAX_DIST_GLOBO_VECINO_NORM = 0.035
MAX_DIST_VINIETA_CERCANA_NORM = 0.075


def _distancia_cajas_norm(a: List[float], b: List[float]) -> float:
    """Distancia euclidiana borde-a-borde entre dos cajas normalizadas [x1, y1, x2, y2]."""
    dx = max(0.0, max(a[0] - b[2], b[0] - a[2]))
    dy = max(0.0, max(a[1] - b[3], b[1] - a[3]))
    return (dx * dx + dy * dy) ** 0.5


def _resolver_por_globo_vecino(
    bbox: List[float],
    asignados: List[Tuple[List[float], str]],
    max_dist: float = MAX_DIST_GLOBO_VECINO_NORM,
) -> Optional[str]:
    mejor_vid: Optional[str] = None
    mejor_dist = max_dist
    for otro_bbox, vid in asignados:
        d = _distancia_cajas_norm(bbox, otro_bbox)
        if d <= mejor_dist:
            mejor_dist = d
            mejor_vid = vid
    return mejor_vid


def _resolver_por_vinieta_cercana(
    bbox: List[float],
    vinietas: List[Dict[str, Any]],
    max_dist: float = MAX_DIST_VINIETA_CERCANA_NORM,
) -> Optional[str]:
    mejor_vid: Optional[str] = None
    mejor_score = max_dist + 1.0
    for v in vinietas:
        vb = v["bbox_norm"]
        d = _distancia_cajas_norm(bbox, vb)
        if d > max_dist:
            continue
        solapa_horizontal = min(bbox[3], vb[3]) > max(bbox[1], vb[1])
        score = d * (0.85 if solapa_horizontal else 1.0)
        if score < mejor_score:
            mejor_score = score
            mejor_vid = v["id"]
    return mejor_vid


def _propagar_huerfanos_por_proximidad(
    candidatos: List[Tuple[int, int, Dict[str, Any]]],
    vinietas: List[Dict[str, Any]],
) -> None:
    """Resuelve globos sueltos en cascada: (1) globo vecino pegado, (2) viñeta más cercana por borde."""
    if not vinietas or not candidatos:
        return
    # Hasta 2 pasadas para cadenas cortas de globos pegados (A -> B -> C)
    for _ in range(2):
        asignados = [(g["bbox_norm"], g["vinieta_id"]) for _, _, g in candidatos if g.get("vinieta_id")]
        if not asignados:
            break
        cambio = False
        for _, _, g in candidatos:
            if g.get("vinieta_id") is None:
                vid = _resolver_por_globo_vecino(g["bbox_norm"], asignados)
                if vid is not None:
                    g["vinieta_id"] = vid
                    cambio = True
        if not cambio:
            break

    for _, _, g in candidatos:
        if g.get("vinieta_id") is None:
            vid = _resolver_por_vinieta_cercana(g["bbox_norm"], vinietas)
            if vid is not None:
                g["vinieta_id"] = vid


def _clamp01(valor: float) -> float:
    return max(0.0, min(1.0, float(valor)))


def normalizar_bbox_norm(bbox: Any) -> Optional[List[float]]:
    """Normaliza una caja [x1, y1, x2, y2] en coordenadas [0..1] válidas."""
    if not isinstance(bbox, (list, tuple)) or len(bbox) != 4:
        return None
    try:
        x1, y1, x2, y2 = (float(bbox[0]), float(bbox[1]), float(bbox[2]), float(bbox[3]))
    except (TypeError, ValueError):
        return None
    x1, x2 = _clamp01(min(x1, x2)), _clamp01(max(x1, x2))
    y1, y2 = _clamp01(min(y1, y2)), _clamp01(max(y1, y2))
    if (x2 - x1) < MIN_BOX_NORM or (y2 - y1) < MIN_BOX_NORM:
        return None
    return [round(x1, 5), round(y1, 5), round(x2, 5), round(y2, 5)]


def normalizar_puntos_norm(puntos: Any) -> Optional[List[List[float]]]:
    """Normaliza un polígono [[x, y], ...] (>= 3 vértices) en coordenadas [0..1] válidas."""
    if not isinstance(puntos, (list, tuple)) or len(puntos) < 3:
        return None
    salida: List[List[float]] = []
    for pt in puntos:
        if not isinstance(pt, (list, tuple)) or len(pt) != 2:
            return None
        try:
            x = round(_clamp01(float(pt[0])), 5)
            y = round(_clamp01(float(pt[1])), 5)
        except (TypeError, ValueError):
            return None
        salida.append([x, y])
    xs = [p[0] for p in salida]
    ys = [p[1] for p in salida]
    if (max(xs) - min(xs)) < MIN_BOX_NORM or (max(ys) - min(ys)) < MIN_BOX_NORM:
        return None
    return salida


def _punto_en_poligono(px: float, py: float, puntos: List[List[float]]) -> bool:
    """Ray-casting puro en Python para verificar si (px, py) cae dentro del polígono."""
    n = len(puntos)
    if n < 3:
        return False
    dentro = False
    j = n - 1
    for i in range(n):
        xi, yi = puntos[i][0], puntos[i][1]
        xj, yj = puntos[j][0], puntos[j][1]
        if ((yi > py) != (yj > py)) and (px < (xj - xi) * (py - yi) / ((yj - yi) + 1e-12) + xi):
            dentro = not dentro
        j = i
    return dentro


def _ratio_interseccion(globo_bbox: List[float], vinieta_bbox: List[float]) -> float:
    ix1 = max(globo_bbox[0], vinieta_bbox[0])
    iy1 = max(globo_bbox[1], vinieta_bbox[1])
    ix2 = min(globo_bbox[2], vinieta_bbox[2])
    iy2 = min(globo_bbox[3], vinieta_bbox[3])
    if ix2 <= ix1 or iy2 <= iy1:
        return 0.0
    area_inter = (ix2 - ix1) * (iy2 - iy1)
    area_globo = max(1e-9, (globo_bbox[2] - globo_bbox[0]) * (globo_bbox[3] - globo_bbox[1]))
    return area_inter / area_globo


def _resolver_vinieta_para_globo(
    globo_bbox: List[float],
    vinietas: List[Dict[str, Any]],
    vinieta_id_preferida: Optional[str] = None,
) -> Optional[str]:
    cx = (globo_bbox[0] + globo_bbox[2]) * 0.5
    cy = (globo_bbox[1] + globo_bbox[3]) * 0.5

    ids_validos = {v["id"]: v for v in vinietas}
    if vinieta_id_preferida and vinieta_id_preferida in ids_validos:
        v_pref = ids_validos[vinieta_id_preferida]
        pts_pref = v_pref.get("puntos_norm")
        if pts_pref:
            if _punto_en_poligono(cx, cy, pts_pref):
                return vinieta_id_preferida
        elif _ratio_interseccion(globo_bbox, v_pref["bbox_norm"]) >= 0.15:
            return vinieta_id_preferida

    mejor_id: Optional[str] = None
    mejor_ratio = 0.0

    for v in vinietas:
        vb = v["bbox_norm"]
        ratio = _ratio_interseccion(globo_bbox, vb)
        pts = v.get("puntos_norm")
        if pts:
            en_poly = _punto_en_poligono(cx, cy, pts)
            score = ratio + (1.0 if en_poly else 0.0)
            if score > mejor_ratio and (en_poly or ratio >= 0.12):
                mejor_ratio = score
                mejor_id = v["id"]
        else:
            centro_dentro = vb[0] <= cx <= vb[2] and vb[1] <= cy <= vb[3]
            score = ratio + (0.25 if centro_dentro else 0.0)
            if score > mejor_ratio and (ratio >= 0.12 or centro_dentro):
                mejor_ratio = score
                mejor_id = v["id"]

    return mejor_id


def normalizar_override_layout(
    vinietas_raw: Any,
    globos_raw: Any,
) -> Dict[str, Any]:
    """Sanitiza, asigna pertenencia y densifica orden 0..N-1 de viñetas y globos."""
    vinietas: List[Dict[str, Any]] = []
    seen_v: set = set()
    if isinstance(vinietas_raw, list):
        items_v = []
        for idx, raw in enumerate(vinietas_raw):
            if not isinstance(raw, dict):
                continue
            puntos = normalizar_puntos_norm(raw.get("puntos_norm"))
            if puntos:
                xs = [p[0] for p in puntos]
                ys = [p[1] for p in puntos]
                bbox = [round(min(xs), 5), round(min(ys), 5), round(max(xs), 5), round(max(ys), 5)]
            else:
                bbox = normalizar_bbox_norm(raw.get("bbox_norm"))
            if not bbox:
                continue
            vid = str(raw.get("id") or f"v{idx + 1}").strip() or f"v{idx + 1}"
            while vid in seen_v:
                vid = f"{vid}_{idx}"
            seen_v.add(vid)
            orden_raw = raw.get("orden", idx)
            try:
                orden_val = int(orden_raw)
            except (TypeError, ValueError):
                orden_val = idx
            item: Dict[str, Any] = {"id": vid, "bbox_norm": bbox}
            if puntos is not None:
                item["puntos_norm"] = puntos
            audios_sfx = normalizar_lista_audios_sfx(raw.get("audios_sfx"), raw.get("audio_sfx"))
            if audios_sfx:
                item["audios_sfx"] = audios_sfx
                item["audio_sfx"] = audios_sfx[0]
            if raw.get("paso_voz") is not None:
                item["paso_voz"] = normalizar_paso_voz(raw.get("paso_voz"))
            items_v.append((orden_val, idx, item))
        items_v.sort(key=lambda t: (t[0], t[1]))
        for nuevo_orden, (_, _, item) in enumerate(items_v):
            item["orden"] = nuevo_orden
            vinietas.append(item)

    candidatos_globo: List[Tuple[int, int, Dict[str, Any]]] = []
    seen_g: set = set()
    if isinstance(globos_raw, list):
        for idx, raw in enumerate(globos_raw):
            if not isinstance(raw, dict):
                continue
            bbox = normalizar_bbox_norm(raw.get("bbox_norm"))
            if not bbox:
                continue
            gid = str(raw.get("id") or f"g{idx + 1}").strip() or f"g{idx + 1}"
            while gid in seen_g:
                gid = f"{gid}_{idx}"
            seen_g.add(gid)
            pref_vid = raw.get("vinieta_id")
            pref_vid_str = str(pref_vid).strip() if pref_vid else None
            vid_resuelto = _resolver_vinieta_para_globo(bbox, vinietas, pref_vid_str)
            orden_raw = raw.get("orden", idx)
            try:
                orden_val = int(orden_raw)
            except (TypeError, ValueError):
                orden_val = idx
            label = str(raw.get("label") or "text_bubble").strip() or "text_bubble"
            g_item: Dict[str, Any] = {
                "id": gid,
                "bbox_norm": bbox,
                "vinieta_id": vid_resuelto,
                "label": label,
            }
            if raw.get("paso") is not None:
                g_item["paso"] = normalizar_paso_voz(raw.get("paso"))
            candidatos_globo.append((orden_val, idx, g_item))

    _propagar_huerfanos_por_proximidad(candidatos_globo, vinietas)
    globos_por_vinieta: Dict[Optional[str], List[Tuple[int, int, Dict[str, Any]]]] = {}
    for orden_val, idx, g_item in candidatos_globo:
        globos_por_vinieta.setdefault(g_item["vinieta_id"], []).append((orden_val, idx, g_item))

    globos: List[Dict[str, Any]] = []
    orden_vinietas = [v["id"] for v in vinietas] + [None]
    for vid in orden_vinietas:
        grupo = globos_por_vinieta.get(vid, [])
        grupo.sort(key=lambda t: (t[0], t[1]))
        for orden_local, (_, _, g_item) in enumerate(grupo):
            g_item["orden"] = orden_local
            globos.append(g_item)

    return {
        "version": OVERRIDE_VERSION,
        "vinietas": vinietas,
        "globos": globos,
    }


def _ruta_override_comic(doc_path: str, num_pagina: int) -> str:
    try:
        st = os.stat(doc_path)
        path_norm = f"{os.path.abspath(doc_path).lower().replace(chr(92), '/')}_{st.st_size}_{int(st.st_mtime)}"
    except Exception:
        path_norm = os.path.abspath(doc_path).lower().replace("\\", "/")
    doc_hash = hashlib.md5(f"{path_norm}_{num_pagina}_override".encode("utf-8")).hexdigest()[:16]
    return os.path.join(DIR_COMIC_OVERRIDES, f"comic_override_{doc_hash}_p{num_pagina}.json")


def cargar_override_comic_pagina(doc_path: str, num_pagina: int) -> Optional[Dict[str, Any]]:
    """Carga un override manual de viñetas/globos para una página si existe."""
    if not doc_path:
        return None
    ruta = _ruta_override_comic(doc_path, int(num_pagina))
    if not os.path.isfile(ruta):
        return None
    try:
        with open(ruta, "r", encoding="utf-8") as f:
            data = json.load(f)
        if not isinstance(data, dict) or data.get("version") != OVERRIDE_VERSION:
            return None
        return normalizar_override_layout(data.get("vinietas", []), data.get("globos", []))
    except Exception as e:
        logger.warning(f"[COMIC_OVERRIDES] Error leyendo override pág {num_pagina}: {e}")
        return None


def guardar_override_comic_pagina(
    doc_path: str,
    num_pagina: int,
    vinietas: Any,
    globos: Any,
) -> Dict[str, Any]:
    """Guarda el override normalizado en disco de forma atómica."""
    normalizado = normalizar_override_layout(vinietas, globos)
    if not doc_path:
        return normalizado
    ruta = _ruta_override_comic(doc_path, int(num_pagina))
    try:
        os.makedirs(DIR_COMIC_OVERRIDES, exist_ok=True)
        tmp = f"{ruta}.tmp"
        with open(tmp, "w", encoding="utf-8") as f:
            json.dump(normalizado, f, ensure_ascii=False, indent=2)
        os.replace(tmp, ruta)
    except Exception as e:
        logger.warning(f"[COMIC_OVERRIDES] Error guardando override pág {num_pagina}: {e}")
    return normalizado


def eliminar_override_comic_pagina(doc_path: str, num_pagina: int) -> bool:
    """Elimina el override manual de una página para restaurar la autodetección."""
    if not doc_path:
        return False
    ruta = _ruta_override_comic(doc_path, int(num_pagina))
    if not os.path.isfile(ruta):
        return False
    try:
        os.remove(ruta)
        return True
    except Exception as e:
        logger.warning(f"[COMIC_OVERRIDES] Error eliminando override pág {num_pagina}: {e}")
        return False
