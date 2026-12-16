# LiraLoud - Preparación de contexto por párrafo e integración con DocLayout-YOLO
import re

from backend.core.estado_global import estado_app
from backend.documento.edicion_pdf.editor import obtener_bloques_texto_pagina
from backend.documento.layout_engine import analizar_layout_pagina

from .geometria import extraer_cortes_x_para_bbox

_RE_LISTA = re.compile(r"^\s*(?:[-*•▪◦‣–—]|\d{1,3}[.)]|[a-zA-Z][.)])\s+")
_RE_SOLO_URL = re.compile(r"^(?:https?://|www\.|mailto:)\S+$", re.IGNORECASE)
_RE_GUION_SUAVE = re.compile(r"[A-Za-zÀ-ÖØ-öø-ÿ]-$")
_RE_INICIO_MINUSCULA = re.compile(r"^[a-zà-öø-ÿ]")


def _unir_lineas_parrafo(lineas):
    """Une las líneas suaves de un mismo párrafo preservando listas y reparando guiones de corte."""
    resultado = []
    for cruda in lineas:
        linea = cruda.strip()
        if not linea:
            continue
        if not resultado:
            resultado.append(linea)
            continue
        if _RE_LISTA.match(linea):
            resultado.append("\n" + linea)
            continue
        prev = resultado[-1]
        if _RE_GUION_SUAVE.search(prev) and _RE_INICIO_MINUSCULA.match(linea):
            resultado[-1] = prev[:-1] + linea
        else:
            resultado[-1] = prev + " " + linea
    return "".join(resultado)


def unir_texto_parrafo_para_traduccion(texto):
    """Reconstruye párrafos completos sin cortar oraciones antes de enviarlos al traductor."""
    if not texto:
        return ""
    normalizado = str(texto).replace("\r\n", "\n").replace("\r", "\n")
    secciones = re.split(r"\n\s*\n", normalizado)
    unidas = []
    for sec in secciones:
        parrafo = _unir_lineas_parrafo(sec.split("\n"))
        if parrafo:
            unidas.append(parrafo)
    return "\n\n".join(unidas)


def _ratio_solape_rect(bbox_a, bbox_b):
    """Calcula la fracción del área de bbox_a cubierta por bbox_b."""
    ax0, ay0, ax1, ay1 = bbox_a
    bx0, by0, bx1, by1 = bbox_b
    ix0, iy0 = max(ax0, bx0), max(ay0, by0)
    ix1, iy1 = min(ax1, bx1), min(ay1, by1)
    if ix1 <= ix0 or iy1 <= iy0:
        return 0.0
    area_a = max(1e-6, (ax1 - ax0) * (ay1 - ay0))
    return ((ix1 - ix0) * (iy1 - iy0)) / area_a


def _solapa_zona_excluida(bbox, zonas_excluidas, umbral=0.35):
    """Retorna True si el bloque cae mayoritariamente dentro de una zona excluida YOLO."""
    if not zonas_excluidas or not bbox or len(bbox) < 4:
        return False
    for zona in zonas_excluidas:
        if len(zona) >= 4 and _ratio_solape_rect(bbox, zona[:4]) >= umbral:
            return True
    return False


def es_bloque_traducible(texto, bbox, zonas_excluidas=None):
    """Filtra números de página, URLs puras, símbolos aislados y zonas excluidas (figuras/fórmulas)."""
    limpio = str(texto or "").strip()
    if not limpio or _RE_SOLO_URL.match(limpio):
        return False
    letras = sum(1 for ch in limpio if ch.isalpha())
    if letras < 2:
        return False
    if _solapa_zona_excluida(bbox, zonas_excluidas):
        return False
    return True


def _indice_columna(bbox, cortes_v):
    """Clasifica el bloque en su índice de columna según los cortes verticales YOLO."""
    if not cortes_v or not bbox or len(bbox) < 4:
        return 0
    cx = (float(bbox[0]) + float(bbox[2])) * 0.5
    col = 0
    for corte in extraer_cortes_x_para_bbox(cortes_v, bbox):
        if cx >= corte:
            col += 1
    return col


def _extraer_pagina_cache(valor, pagina_idx):
    """Obtiene los datos de layout de una página desde una entrada de caché si es válida."""
    if not isinstance(valor, dict):
        return None
    pag_data = valor.get(str(pagina_idx)) or valor.get(pagina_idx)
    if isinstance(pag_data, dict) and "cortesV" in pag_data:
        return pag_data
    return None


def _buscar_layout_en_cache(doc, pagina_idx):
    """Intenta recuperar el layout YOLO ya calculado en memoria para evitar inferencias duplicadas."""
    cache = getattr(estado_app, "cache_layout_global", None)
    ruta = getattr(doc, "name", "") or ""
    if not isinstance(cache, dict) or not ruta:
        return None
    for clave, valor in cache.items():
        if str(ruta) not in str(clave):
            continue
        encontrado = _extraer_pagina_cache(valor, pagina_idx)
        if encontrado is not None:
            return encontrado
    return None


def obtener_layout_pagina_seguro(doc, pagina_idx, layout_fn=None):
    """Obtiene cortes de columna y zonas excluidas con DocLayout-YOLO (con fallback seguro)."""
    fallback = {"exito": False, "cortesV": [], "zonasExcluidas": []}
    if layout_fn is not None:
        try:
            res = layout_fn(doc, pagina_idx)
            if isinstance(res, dict) and "error" not in res:
                return res
        except Exception:
            return fallback
        return fallback

    en_cache = _buscar_layout_en_cache(doc, pagina_idx)
    if en_cache is not None:
        return en_cache

    try:
        res = analizar_layout_pagina(doc, pagina_idx)
        if isinstance(res, dict) and res.get("exito"):
            return res
    except Exception:
        pass
    return fallback


def preparar_bloques_traduccion_pagina(pdf_path, pagina_idx, doc_obj=None, layout_fn=None):
    """Extrae párrafos completos de la página y los ordena respetando el layout YOLO."""
    res_bloques = obtener_bloques_texto_pagina(pdf_path, pagina_idx, doc_obj=doc_obj)
    if not res_bloques.get("success"):
        return [], {"exito": False, "cortesV": [], "zonasExcluidas": []}

    bloques_raw = res_bloques.get("bloques") or []
    layout_info = (
        obtener_layout_pagina_seguro(doc_obj, pagina_idx, layout_fn=layout_fn)
        if doc_obj is not None
        else {"exito": False, "cortesV": [], "zonasExcluidas": []}
    )
    cortes_v = layout_info.get("cortesV") or []
    zonas_excluidas = layout_info.get("zonasExcluidas") or []

    preparados = []
    for bloque in bloques_raw:
        bbox = bloque.get("bbox")
        texto_ctx = unir_texto_parrafo_para_traduccion(bloque.get("texto", ""))
        if not es_bloque_traducible(texto_ctx, bbox, zonas_excluidas):
            continue
        copia = dict(bloque)
        copia["texto_contexto"] = texto_ctx
        copia["columna_idx"] = _indice_columna(bbox, cortes_v)
        preparados.append(copia)

    preparados.sort(key=lambda b: (b["columna_idx"], float(b["bbox"][1]), float(b["bbox"][0])))
    return preparados, layout_info
