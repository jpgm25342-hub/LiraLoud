 # LiraLoud

# Copyright 2026 José Pablo González Macías

# Licensed under the Apache License, Version 2.0



"""

=============================================================================

LIRALOUD - MOTOR OCR DE ALTO RENDIMIENTO (RapidOCR + ONNX Runtime)

=============================================================================

Proporciona reconocimiento óptico de caracteres para PDFs escaneados y de pura

imagen, extrayendo texto y generando coordenadas exactas de cada palabra

[x0, y0, x1, y1] para mantener el karaoke visual y la lectura de voz sincronizada.

=============================================================================

"""



import os

import json

import hashlib

import logging

import threading
import statistics

from typing import List, Tuple, Dict, Any, Optional



from backend.core.estado_global import estado_app
from backend.documento.ocr_modelos import (
    IDIOMA_OCR_DEFECTO,
    normalizar_idioma_ocr,
    obtener_rutas_modelo_ocr,
)
from backend.documento.ocr_layout import (
    _ordenar_lineas_dos_columnas,
    _detectar_gutter_dos_columnas,
    _ordenar_lineas_una_columna,
    ordenar_lineas_ocr_lectura,
    _extraer_palabras_desde_char_boxes,
    _peso_char_ocr,
    _extraer_palabras_ponderadas_linea,
    _convertir_lineas_ocr_a_palabras,
)

logger = logging.getLogger("LiraOCREngine")

BASE_PROYECTO = estado_app.base_dir

DIR_OCR_CACHE = os.path.join(BASE_PROYECTO, "lira_db", "ocr_cache")

os.makedirs(DIR_OCR_CACHE, exist_ok=True)

COORD_VERSION = 2



_rapid_ocr_instances: Dict[Tuple[str, str], Any] = {}
_ocr_lock = threading.Lock()


def es_ocr_alta_precision() -> bool:
    """Devuelve True si el modo OCR Alta Precisión está activo en el estado global."""
    return bool(getattr(estado_app, "ocr_alta_precision", False))


def establecer_ocr_alta_precision(activo: bool) -> bool:
    """Actualiza el modo OCR Alta Precisión en el estado global."""
    estado_app.ocr_alta_precision = bool(activo)
    logger.info(
        f"🎯 [OCREngine] Modo OCR actualizado: {'ALTA PRECISIÓN' if estado_app.ocr_alta_precision else 'RÁPIDO'}"
    )
    return estado_app.ocr_alta_precision


def obtener_idioma_ocr() -> str:
    """Devuelve el código de idioma OCR activo en el estado global."""
    return normalizar_idioma_ocr(getattr(estado_app, "ocr_idioma", IDIOMA_OCR_DEFECTO))


def establecer_idioma_ocr(idioma: str) -> str:
    """Actualiza el idioma OCR activo en el estado global."""
    idioma_norm = normalizar_idioma_ocr(idioma)
    estado_app.ocr_idioma = idioma_norm
    logger.info(f"🌐 [OCREngine] Idioma OCR actualizado: {idioma_norm}")
    return idioma_norm


def obtener_dpi_ocr(alta_precision: Optional[bool] = None) -> int:
    """DPI recomendado para renderizar páginas antes de RapidOCR."""
    usar_precision = es_ocr_alta_precision() if alta_precision is None else bool(alta_precision)
    return 220 if usar_precision else 165


def renderizar_pixmap_ocr(pagina, alta_precision: Optional[bool] = None):
    """Helper reutilizable para renderizar una página PyMuPDF al DPI adecuado para OCR."""
    return pagina.get_pixmap(dpi=obtener_dpi_ocr(alta_precision), alpha=False)


def _construir_instancia_rapidocr(
    usar_precision: bool,
    rec_model_path: Optional[str],
    rec_keys_path: Optional[str],
):
    """Instancia RapidOCR ONNX con los parámetros calibrados para el modo solicitado."""
    from rapidocr_onnxruntime import RapidOCR

    kwargs = {
        "use_cls": False,
        "det_limit_side_len": 2400 if usar_precision else 1920,
        "det_db_thresh": 0.2,
        "det_db_box_thresh": 0.25,
        "det_db_unclip_ratio": 1.5,
        "text_score": 0.3,
        "rec_batch_num": 12,
        "intra_op_num_threads": min(8, os.cpu_count() or 4),
    }
    if rec_model_path and rec_keys_path:
        kwargs["rec_model_path"] = rec_model_path
        kwargs["rec_keys_path"] = rec_keys_path

    try:
        return RapidOCR(**kwargs)
    except TypeError:
        return RapidOCR()


def _get_ocr_engine(alta_precision: Optional[bool] = None, idioma: Optional[str] = None):
    """Inicialización bajo demanda (Lazy Loading) de RapidOCR por (modo, idioma)."""
    usar_precision = es_ocr_alta_precision() if alta_precision is None else bool(alta_precision)
    clave_modo = "precision" if usar_precision else "rapido"
    idioma_norm = obtener_idioma_ocr() if idioma is None else normalizar_idioma_ocr(idioma)
    cache_key = (clave_modo, idioma_norm)

    if _rapid_ocr_instances.get(cache_key) is None:
        # Descargar modelo fuera del lock de inferencia si hace falta
        rec_model_path, rec_keys_path = obtener_rutas_modelo_ocr(idioma_norm)

        with _ocr_lock:
            if _rapid_ocr_instances.get(cache_key) is None:
                try:
                    _rapid_ocr_instances[cache_key] = _construir_instancia_rapidocr(
                        usar_precision, rec_model_path, rec_keys_path
                    )

                    # Mantener acotada la RAM si el usuario cambia entre muchos idiomas
                    if len(_rapid_ocr_instances) > 4:
                        for k_vieja in list(_rapid_ocr_instances.keys()):
                            if k_vieja != cache_key:
                                _rapid_ocr_instances.pop(k_vieja, None)
                                break

                    logger.info(
                        f"✅ [OCREngine] RapidOCR ONNX ({clave_modo}, {idioma_norm}) cargado exitosamente."
                    )
                except Exception as e:
                    logger.error(f"❌ [OCREngine] No se pudo cargar RapidOCR ({clave_modo}, {idioma_norm}): {e}")
                    _rapid_ocr_instances[cache_key] = None

    return _rapid_ocr_instances.get(cache_key)


def _preparar_imagen_ocr(img, alta_precision: bool):
    """Reescala la imagen preservando su nitidez original sin sobre-procesarla."""
    import cv2

    orig_h, orig_w = img.shape[:2]
    max_dim = 2600 if alta_precision else 2200

    if max(orig_w, orig_h) > max_dim:
        ratio = max_dim / float(max(orig_w, orig_h))
        opt_w = max(32, int(orig_w * ratio))
        opt_h = max(32, int(orig_h * ratio))
        img_opt = cv2.resize(img, (opt_w, opt_h), interpolation=cv2.INTER_AREA)
    else:
        img_opt = img
        opt_w, opt_h = orig_w, orig_h

    return img_opt, opt_w, opt_h





def _generar_clave_cache(doc_path: str, num_pagina: int) -> str:
    """Genera un nombre de archivo único y estable para la caché de OCR de una página."""
    if not doc_path:
        path_norm = "doc_anonimo"
    else:
        path_norm = os.path.abspath(doc_path).lower().replace("\\", "/")
    raw = f"{path_norm}_{num_pagina}"
    doc_hash = hashlib.md5(raw.encode("utf-8")).hexdigest()[:16]
    return f"ocr_{doc_hash}_p{num_pagina}.json"


def _cache_cumple_modo(
    data: dict, alta_precision: Optional[bool] = None, idioma: Optional[str] = None
) -> bool:
    """Valida que la caché corresponda al idioma OCR vigente y al nivel de precisión."""
    idioma_esperado = obtener_idioma_ocr() if idioma is None else normalizar_idioma_ocr(idioma)
    if data.get("idioma_ocr") != idioma_esperado:
        return False
    usar_precision = es_ocr_alta_precision() if alta_precision is None else bool(alta_precision)
    if not usar_precision:
        return True
    return data.get("modo_ocr") == "precision"


def esta_en_cache_ocr(doc_path: str, num_pagina: int, alta_precision: Optional[bool] = None) -> bool:
    """Comprueba si una página ya cuenta con reconocimiento OCR guardado con coord_version y modo vigente."""
    if not doc_path:
        return False
    cache_file = os.path.join(DIR_OCR_CACHE, _generar_clave_cache(doc_path, num_pagina))
    if not os.path.exists(cache_file):
        return False
    try:
        with open(cache_file, "r", encoding="utf-8") as f:
            data = json.load(f)
        return (
            isinstance(data, dict)
            and data.get("coord_version") == COORD_VERSION
            and isinstance(data.get("palabras"), list)
            and _cache_cumple_modo(data, alta_precision)
        )
    except Exception:
        return False


def obtener_palabras_cache_ocr(
    doc_path: str, num_pagina: int, alta_precision: Optional[bool] = None
) -> Optional[List[Tuple[float, float, float, float, str, int, int, int]]]:
    """Obtiene las palabras guardadas en la caché OCR para una página si tienen coord_version y modo vigente."""
    if not doc_path:
        return None
    cache_file = os.path.join(DIR_OCR_CACHE, _generar_clave_cache(doc_path, num_pagina))
    if not os.path.exists(cache_file):
        return None
    try:
        with open(cache_file, "r", encoding="utf-8") as f:
            cached_data = json.load(f)
        if (
            not isinstance(cached_data, dict)
            or cached_data.get("coord_version") != COORD_VERSION
            or not _cache_cumple_modo(cached_data, alta_precision)
        ):
            return None
        return [tuple(item) for item in cached_data.get("palabras", [])]
    except Exception as e:
        logger.warning(f"⚠️ [OCREngine] Error leyendo caché OCR para página {num_pagina}: {e}")
        return None


def guardar_palabras_cache_ocr(
    doc_path: str,
    num_pagina: int,
    palabras: List[Tuple],
    modo_ocr: Optional[str] = None,
    idioma_ocr: Optional[str] = None,
) -> bool:
    """Guarda una lista de palabras en la caché OCR de una página con coord_version, modo_ocr e idioma_ocr."""
    if not doc_path or not palabras:
        return False
    cache_file = os.path.join(DIR_OCR_CACHE, _generar_clave_cache(doc_path, num_pagina))
    modo_final = modo_ocr or ("precision" if es_ocr_alta_precision() else "rapido")
    idioma_final = obtener_idioma_ocr() if idioma_ocr is None else normalizar_idioma_ocr(idioma_ocr)
    try:
        with open(cache_file, "w", encoding="utf-8") as f:
            json.dump(
                {
                    "coord_version": COORD_VERSION,
                    "modo_ocr": modo_final,
                    "idioma_ocr": idioma_final,
                    "palabras": palabras,
                },
                f,
                ensure_ascii=False,
            )
        return True
    except Exception as e:
        logger.warning(f"⚠️ [OCREngine] Error guardando caché OCR para página {num_pagina}: {e}")
        return False


def _normalizar_rect_tuple(bb) -> Optional[Tuple[float, float, float, float]]:
    if not bb or len(bb) != 4:
        return None
    x0, y0, x1, y1 = float(bb[0]), float(bb[1]), float(bb[2]), float(bb[3])
    return (min(x0, x1), min(y0, y1), max(x0, x1), max(y0, y1))


def _parsear_indice_ocr_line(id_linea: str) -> Optional[int]:
    if isinstance(id_linea, str) and id_linea.startswith("ocr-line-"):
        try:
            return int(id_linea.split("-")[-1])
        except Exception:
            return None
    return None


def _envolver_texto_ocr_por_peso(nuevo_texto: str, ancho_box: float, avg_char_w: float) -> List[List[str]]:
    """Envuelve nuevo_texto respetando saltos explícitos y anchos ponderados por carácter."""
    parrafos_raw = nuevo_texto.replace("\r\n", "\n").replace("\r", "\n").split("\n")
    lineas_palabras: List[List[str]] = []
    peso_espacio = 0.35 * avg_char_w

    for parrafo in parrafos_raw:
        palabras_p = parrafo.strip().split()
        if not palabras_p:
            continue
        cur_words: List[str] = []
        cur_w = 0.0
        for w in palabras_p:
            w_pt = sum(_peso_char_ocr(c) for c in w) * avg_char_w
            extra = (peso_espacio + w_pt) if cur_words else w_pt
            if cur_words and (cur_w + extra) > ancho_box:
                lineas_palabras.append(cur_words)
                cur_words = [w]
                cur_w = w_pt
            else:
                cur_words.append(w)
                cur_w += extra
        if cur_words:
            lineas_palabras.append(cur_words)
    return lineas_palabras


def _estimar_metricas_ocr_removidas(palabras_removidas: list, by0: float, by1: float, n_orig: int) -> Tuple[float, float]:
    """Estima (avg_line_h, avg_char_w) a partir de las líneas OCR previas o de las dimensiones de caja."""
    por_linea: Dict[int, list] = {}
    for p in palabras_removidas:
        l_idx = p[6] if len(p) > 6 else 0
        por_linea.setdefault(l_idx, []).append(p)

    hs = []
    char_ws = []
    for words in por_linea.values():
        if not words:
            continue
        h_k = max(float(w[3]) for w in words) - min(float(w[1]) for w in words)
        w_k = max(float(w[2]) for w in words) - min(float(w[0]) for w in words)
        if h_k >= 4.0:
            hs.append(h_k)
        txt_k = " ".join(str(w[4]) for w in words)
        peso_k = sum(_peso_char_ocr(c) for c in txt_k)
        if peso_k >= 2.0 and w_k >= 6.0:
            char_ws.append(w_k / peso_k)

    if hs:
        avg_line_h = max(8.0, min(28.0, float(statistics.median(hs))))
    else:
        avg_line_h = max(9.0, min(20.0, ((by1 - by0) / max(1, n_orig)) * 0.78))

    if char_ws:
        avg_char_w = max(3.0, min(16.0, float(statistics.median(char_ws))))
    else:
        avg_char_w = avg_line_h * 0.48

    return avg_line_h, avg_char_w


def _generar_palabras_ocr_parrafo(
    nuevo_texto: str,
    bbox_original: list,
    nuevo_bbox: list,
    palabras_removidas: list,
    lineas_originales: Optional[List[Dict[str, Any]]],
) -> List[List[Tuple]]:
    """Distribuye las palabras de un párrafo editado en múltiples bandas verticales dentro de nuevo_bbox."""
    texto_limpio = (nuevo_texto or "").strip()
    if not texto_limpio:
        return []

    rect_n = _normalizar_rect_tuple(nuevo_bbox)
    rect_o = _normalizar_rect_tuple(bbox_original)
    if rect_n and (rect_n[2] - rect_n[0]) >= 10.0 and (rect_n[3] - rect_n[1]) >= 8.0:
        bx0, by0, bx1, by1 = rect_n
    elif rect_o:
        bx0, by0, bx1, by1 = rect_o
    else:
        bx0, by0, bx1, by1 = 50.0, 50.0, 300.0, 120.0

    ancho_box = max(24.0, bx1 - bx0)
    n_orig = max(2, len(lineas_originales or []))
    avg_line_h, avg_char_w = _estimar_metricas_ocr_removidas(palabras_removidas, by0, by1, n_orig)
    lineas_palabras = _envolver_texto_ocr_por_peso(texto_limpio, ancho_box, avg_char_w)
    if not lineas_palabras:
        return []

    n_lines = len(lineas_palabras)
    total_h = max(avg_line_h, by1 - by0)
    band_step = min(avg_line_h * 1.35, total_h / max(1, n_lines))
    band_h = min(avg_line_h, max(6.0, band_step * 0.85)) if n_lines > 1 else min(avg_line_h, total_h)

    grupos_lineas: List[List[Tuple]] = []
    for idx, words_line in enumerate(lineas_palabras):
        ly0 = by0 + idx * band_step
        ly1 = min(by1, ly0 + band_h) if (by1 - ly0) >= 6.0 else (ly0 + band_h)
        linea_txt = " ".join(words_line)
        est_w = sum(_peso_char_ocr(c) for c in linea_txt) * avg_char_w
        lx1 = min(bx1, bx0 + max(min(ancho_box, 12.0), est_w))
        grupo = _extraer_palabras_ponderadas_linea(linea_txt, bx0, lx1, ly0, ly1, 0)
        if grupo:
            grupos_lineas.append(grupo)
    return grupos_lineas


def _generar_palabras_ocr_linea(nuevo_texto: str, bbox_original: list, nuevo_bbox: list, target_idx: int) -> list:
    """Distribuye las palabras de nuevo_texto dentro del bbox de la línea editada para caché OCR."""
    texto_limpio = (nuevo_texto or "").strip()
    if not texto_limpio:
        return []
    partes = texto_limpio.split()
    if not partes:
        return []

    rect_o = _normalizar_rect_tuple(bbox_original)
    rect_n = _normalizar_rect_tuple(nuevo_bbox)
    if rect_o:
        bx0, by0, bx1, by1 = rect_o
    elif rect_n:
        bx0, by0, bx1, by1 = rect_n
    else:
        bx0, by0, bx1, by1 = 50.0, 50.0, 200.0, 70.0

    total_chars = sum(len(w) for w in partes)
    ancho_total = max(10.0, bx1 - bx0)
    curr_x = bx0
    nuevas_palabras = []

    for w_idx, w in enumerate(partes):
        frac = len(w) / max(1, total_chars)
        ancho_w = ancho_total * frac
        w_x0 = curr_x
        w_x1 = min(bx1, curr_x + ancho_w)
        curr_x = w_x1 + (ancho_total * 0.05 / max(1, len(partes)))

        nuevas_palabras.append((
            round(w_x0, 2),
            round(by0, 2),
            round(w_x1, 2),
            round(by1, 2),
            w,
            target_idx,
            target_idx,
            w_idx,
        ))
    return nuevas_palabras


def actualizar_linea_cache_ocr(
    doc_path: str,
    num_pagina: int,
    id_linea: str,
    bbox_original: list,
    nuevo_texto: str,
    nuevo_bbox: list,
    lineas_originales: Optional[List[Dict[str, Any]]] = None,
) -> bool:
    """Actualiza una línea o párrafo en la caché de OCR tras una edición, preservando el orden de lectura."""
    palabras = obtener_palabras_cache_ocr(doc_path, num_pagina)
    if not palabras:
        return False

    target_line_indices = set()
    line_idx = _parsear_indice_ocr_line(id_linea)
    if line_idx is not None:
        target_line_indices.add(line_idx)

    target_rects = []
    if isinstance(lineas_originales, list):
        for ln in lineas_originales:
            if not isinstance(ln, dict):
                continue
            idx_ln = _parsear_indice_ocr_line(ln.get("id", ""))
            if idx_ln is not None:
                target_line_indices.add(idx_ln)
            r_ln = _normalizar_rect_tuple(ln.get("bbox"))
            if r_ln:
                target_rects.append(r_ln)

    norm_bbox_orig = _normalizar_rect_tuple(bbox_original)

    def es_de_linea(p):
        if len(p) > 6 and p[6] in target_line_indices:
            return True
        cx = (p[0] + p[2]) / 2.0
        cy = (p[1] + p[3]) / 2.0
        if target_rects:
            return any((rx0 - 3.5 <= cx <= rx1 + 3.5) and (ry0 - 3.5 <= cy <= ry1 + 3.5) for rx0, ry0, rx1, ry1 in target_rects)
        if norm_bbox_orig:
            bx0, by0, bx1, by1 = norm_bbox_orig
            return (bx0 - 4.0 <= cx <= bx1 + 4.0) and (by0 - 4.0 <= cy <= by1 + 4.0)
        return False

    palabras_removidas = []
    grupos_restantes = []
    grupos_por_clave: Dict[Any, list] = {}
    insert_group_pos = None

    for p in palabras:
        if es_de_linea(p):
            palabras_removidas.append(p)
            if insert_group_pos is None:
                insert_group_pos = len(grupos_restantes)
        else:
            clave = p[6] if len(p) > 6 else (p[5] if len(p) > 5 else 0)
            if clave not in grupos_por_clave:
                grupos_por_clave[clave] = []
                grupos_restantes.append(grupos_por_clave[clave])
            grupos_por_clave[clave].append(p)

    if insert_group_pos is None:
        insert_group_pos = len(grupos_restantes)

    removed_line_nos = {p[6] for p in palabras_removidas if len(p) > 6}
    es_multilinea = (
        len(lineas_originales or []) > 1
        or len(removed_line_nos) > 1
        or ("\n" in (nuevo_texto or ""))
        or str(id_linea or "").startswith(("ocr-para-", "para-"))
    )

    if not (nuevo_texto or "").strip():
        nuevos_grupos = []
    elif es_multilinea:
        nuevos_grupos = _generar_palabras_ocr_parrafo(
            nuevo_texto, bbox_original, nuevo_bbox, palabras_removidas, lineas_originales
        )
    else:
        target_idx = line_idx if line_idx is not None else 0
        una_linea = _generar_palabras_ocr_linea(nuevo_texto, bbox_original, nuevo_bbox, target_idx)
        nuevos_grupos = [una_linea] if una_linea else []

    grupos_combinados = (
        grupos_restantes[:insert_group_pos]
        + nuevos_grupos
        + grupos_restantes[insert_group_pos:]
    )

    todas: List[Tuple] = []
    for g_idx, grupo in enumerate(grupos_combinados):
        for w_idx, w in enumerate(grupo):
            todas.append((w[0], w[1], w[2], w[3], w[4], g_idx, g_idx, w_idx))

    return guardar_palabras_cache_ocr(doc_path, num_pagina, todas)


def _ejecutar_inferencia_ocr_con_lock(
    engine,
    pixmap_bytes: bytes,
    img,
    ancho_px: int,
    alto_px: int,
    doc_path: str,
    num_pagina: int,
    forzar: bool,
    usar_precision: bool,
):
    """Ejecuta inferencia RapidOCR bajo `_ocr_lock` con doble verificación de caché."""
    if img is None:
        entrada = pixmap_bytes
        opt_w, opt_h = ancho_px, alto_px
    else:
        entrada, opt_w, opt_h = _preparar_imagen_ocr(img, usar_precision)

    with _ocr_lock:
        if not forzar and doc_path:
            palabras_cached = obtener_palabras_cache_ocr(doc_path, num_pagina, alta_precision=usar_precision)
            if palabras_cached is not None:
                return None, palabras_cached, opt_w, opt_h
        if img is None:
            ocr_result, _ = engine(entrada)
        else:
            try:
                ocr_result, _ = engine(entrada, return_word_box=True)
            except TypeError:
                ocr_result, _ = engine(entrada)
    return ocr_result, None, opt_w, opt_h


def procesar_ocr_pagina(

    pixmap_bytes: bytes,

    ancho_pdf: float,

    alto_pdf: float,

    ancho_px: int,

    alto_px: int,

    doc_path: str = "",

    num_pagina: int = 0,

    forzar: bool = False,

    alta_precision: Optional[bool] = None

) -> List[Tuple[float, float, float, float, str, int, int, int]]:

    """

    Ejecuta OCR sobre la imagen de una página y devuelve una lista de palabras con formato idéntico a fitz.get_text('words'):

    (x0, y0, x1, y1, palabra, block_no, line_no, word_no)

    en coordenadas de puntos del PDF.

    """
    usar_precision = es_ocr_alta_precision() if alta_precision is None else bool(alta_precision)
    modo_ocr = "precision" if usar_precision else "rapido"
    idioma_ocr = obtener_idioma_ocr()

    # 1. Verificar si ya está en caché con coord_version, idioma y modo vigente
    if not forzar and doc_path:
        palabras_cached = obtener_palabras_cache_ocr(doc_path, num_pagina, alta_precision=usar_precision)
        if palabras_cached is not None:
            logger.info(f"⚡ [OCREngine] Página {num_pagina} recuperada desde caché OCR ({len(palabras_cached)} palabras).")
            return palabras_cached

    engine = _get_ocr_engine(alta_precision=usar_precision, idioma=idioma_ocr)

    if engine is None:
        logger.warning("⚠️ [OCREngine] RapidOCR no está disponible.")
        return []

    logger.info(
        f"🔍 [OCREngine] Ejecutando RapidOCR ({modo_ocr}, {idioma_ocr}) en página {num_pagina} ({ancho_px}x{alto_px}px)..."
    )

    try:
        import numpy as np
        import cv2

        # Decodificar imagen para optimización de resolución
        nparr = np.frombuffer(pixmap_bytes, np.uint8)
        img = cv2.imdecode(nparr, cv2.IMREAD_COLOR)

        ocr_result, palabras_cached, opt_w, opt_h = _ejecutar_inferencia_ocr_con_lock(
            engine, pixmap_bytes, img, ancho_px, alto_px, doc_path, num_pagina, forzar, usar_precision
        )
        if palabras_cached is not None:
            return palabras_cached



        if not ocr_result:

            logger.info(f"ℹ️ [OCREngine] No se detectó texto en la página {num_pagina}.")

            return []



        scale_x = ancho_pdf / max(1.0, float(opt_w))

        scale_y = alto_pdf / max(1.0, float(opt_h))



        ocr_result_ordenado = ordenar_lineas_ocr_lectura(ocr_result, scale_x, scale_y, ancho_pdf, alto_pdf)



        palabras_finales = _convertir_lineas_ocr_a_palabras(ocr_result_ordenado, scale_x, scale_y)

        logger.info(f"✅ [OCREngine] OCR completado en página {num_pagina}: {len(palabras_finales)} palabras detectadas.")

        # Guardar en caché con coord_version, modo_ocr e idioma_ocr vigente
        if doc_path and palabras_finales:
            guardar_palabras_cache_ocr(
                doc_path, num_pagina, palabras_finales, modo_ocr=modo_ocr, idioma_ocr=idioma_ocr
            )



        return palabras_finales



    except Exception as e:

        logger.error(f"❌ [OCREngine] Error durante el procesamiento OCR: {e}")

        return []

