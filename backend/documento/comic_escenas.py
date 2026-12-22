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
    _agrupar_huerfanos_en_vinietas_virtuales,
    _unir_guiones_salto_linea,
    agrupar_palabras_comic_en_oraciones,
    normalizar_direccion_comic,
    ordenar_globos_comic,
    ordenar_globos_por_vinietas,
    ordenar_vinietas_arbol,
)
from backend.documento.comic_deteccion import (
    _ejecutar_ocr_una_pasada_pagina,
    _ocr_recorte_globo,
    asignar_lineas_ocr_a_globos,
    _detectar_globos_crudos_rtdetr,
    detectar_globos_comic,
    detectar_vinietas_rfdetr,
    ordenar_lineas_en_globo,
    procesar_ocr_comic_pagina,
)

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
    fn_crudos = _facade_attr("_detectar_globos_crudos_rtdetr", _detectar_globos_crudos_rtdetr)
    globos_crudos = fn_crudos(img_rgb, solo_globos=solo_globos)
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


def _extraer_globos_con_texto_escenas(
    img_bgr: np.ndarray,
    globos_crudos: List[Dict[str, Any]],
    usar_fallback_recorte: bool,
    num_pagina: int,
) -> List[Dict[str, Any]]:
    """Ejecuta RapidOCR 1-pasada y asigna texto reconstruido a cada globo de escena."""
    if not globos_crudos:
        return []
    engine = _get_ocr_engine(alta_precision=es_ocr_alta_precision(), idioma=obtener_idioma_ocr())
    if engine is None:
        return []
    ocr_fallo = False
    try:
        ocr_pagina = _ejecutar_ocr_una_pasada_pagina(engine, img_bgr)
    except Exception as e:
        logger.warning(f"[COMIC_LAYOUT] Error OCR escenas pág {num_pagina}: {e}")
        ocr_pagina = []
        ocr_fallo = True

    cubetas = asignar_lineas_ocr_a_globos(ocr_pagina, globos_crudos) if ocr_pagina else [[] for _ in globos_crudos]
    globos_con_texto: List[Dict[str, Any]] = []
    for globo, lineas in zip(globos_crudos, cubetas):
        if not lineas and (usar_fallback_recorte or ocr_fallo):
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
    return globos_con_texto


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
        fn_crudos = _facade_attr("_detectar_globos_crudos_rtdetr", _detectar_globos_crudos_rtdetr)
        globos_crudos = fn_crudos(img_rgb, solo_globos=solo_globos)

    globos_con_texto = _extraer_globos_con_texto_escenas(
        img_bgr, globos_crudos, override is not None, num_pagina
    )
    scale_x = float(ancho_pdf) / max(1.0, float(w_img))
    scale_y = float(alto_pdf) / max(1.0, float(h_img))

    if override is not None:
        escenas = _construir_escenas_desde_override(
            vinietas_px=vinietas, globos_con_texto=globos_con_texto,
            ancho_img=float(w_img), alto_img=float(h_img), scale_x=scale_x, scale_y=scale_y,
        )
    else:
        escenas = construir_escenas_vinietas_comic(
            vinietas=vinietas, globos_con_texto=globos_con_texto, direccion=dir_norm,
            ancho_img=float(w_img), alto_img=float(h_img), scale_x=scale_x, scale_y=scale_y,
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


def _normalizar_bbox_clip_vinieta(bbox_norm: List[float], pad: float = 0.008):
    """Valida y acota bbox_norm con padding; retorna ((nx1, ny1, nx2, ny2), error)."""
    if not isinstance(bbox_norm, (list, tuple)) or len(bbox_norm) != 4:
        return None, "bbox_norm inválido"
    try:
        x1, y1, x2, y2 = [float(v) for v in bbox_norm]
    except Exception:
        return None, "Coordenadas bbox_norm inválidas"
    nx1 = max(0.0, min(1.0, x1 - pad))
    ny1 = max(0.0, min(1.0, y1 - pad))
    nx2 = max(nx1, min(1.0, x2 + pad))
    ny2 = max(ny1, min(1.0, y2 + pad))
    if (nx2 - nx1) <= 0.001 or (ny2 - ny1) <= 0.001:
        return None, "Área de viñeta vacía"
    return (nx1, ny1, nx2, ny2), ""


def _codificar_vinieta_data_url(escalada: np.ndarray) -> Tuple[Optional[str], str]:
    """Codifica imagen RGB/RGBA a data URL PNG o JPEG; retorna (data_url, error)."""
    import base64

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
        return None, "Error codificando imagen de viñeta"
    img_b64 = base64.b64encode(buf.tobytes()).decode("utf-8")
    return f"data:{mime};base64,{img_b64}", ""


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
    import time
    import pymupdf as fitz

    rect_norm, err_bbox = _normalizar_bbox_clip_vinieta(bbox_norm)
    if err_bbox or rect_norm is None:
        return {"ok": False, "error": err_bbox}
    nx1, ny1, nx2, ny2 = rect_norm

    tw = max(256, min(VINIETA_ESCALADO_MAX_ANCHO, int(max_ancho or 1600)))
    th = max(256, min(VINIETA_ESCALADO_MAX_ALTO, int(max_alto or 1080)))

    t0 = time.perf_counter()
    pw, ph = float(pagina.rect.width), float(pagina.rect.height)
    clip = fitz.Rect(nx1 * pw, ny1 * ph, nx2 * pw, ny2 * ph)
    scale = min(10.0, max(1.0, min(float(tw) / max(1.0, clip.width), float(th) / max(1.0, clip.height))))
    pix = pagina.get_pixmap(matrix=fitz.Matrix(scale, scale), clip=clip, alpha=False)
    arr_rgb = np.frombuffer(pix.samples, dtype=np.uint8).reshape(pix.height, pix.width, pix.n).copy()

    local_pts: Optional[List[List[float]]] = None
    if isinstance(puntos_norm, (list, tuple)) and len(puntos_norm) >= 3:
        cw, ch = max(1e-6, nx2 - nx1), max(1e-6, ny2 - ny1)
        try:
            local_pts = [
                [max(0.0, min(1.0, (float(p[0]) - nx1) / cw)), max(0.0, min(1.0, (float(p[1]) - ny1) / ch))]
                for p in puntos_norm
            ]
        except Exception:
            local_pts = None

    escalada = escalar_vinieta_imagen_rgb(arr_rgb, max_ancho=tw, max_alto=th, puntos_norm=local_pts)
    data_url, err_enc = _codificar_vinieta_data_url(escalada)
    if err_enc or not data_url:
        return {"ok": False, "error": err_enc}

    eh, ew = escalada.shape[:2]
    return {
        "ok": True,
        "imagen": data_url,
        "ancho": int(ew),
        "alto": int(eh),
        "duracion_ms": round((time.perf_counter() - t0) * 1000.0, 1),
    }

