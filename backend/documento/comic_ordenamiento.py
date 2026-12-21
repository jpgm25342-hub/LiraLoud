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


DIRECCIONES_VALIDAS = ("ltr", "rtl")


def normalizar_direccion_comic(direccion: Optional[str]) -> str:
    clave = (direccion or "").strip().lower()
    return clave if clave in DIRECCIONES_VALIDAS else "ltr"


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



def _unir_guiones_salto_linea(texto: str) -> str:
    """Une palabras partidas por guion al final de renglón (ej. 'EVERY- THING' -> 'EVERYTHING')."""
    return re.sub(r"([A-Za-zÁÉÍÓÚÜÑáéíóúüñ]{2,})-\s+([A-Za-zÁÉÍÓÚÜÑáéíóúüñ]{2,})", r"\1\2", texto)
