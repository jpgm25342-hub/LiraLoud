import base64
import sys
import pymupdf as fitz

from backend.core.webview_bridge import eel
from backend.core.estado_global import estado_app
from backend.documento.comic_layout_engine import (
    construir_layout_editable_desde_deteccion,
    invalidar_cache_comic_pagina,
    modelo_comic_descargado,
    normalizar_direccion_comic,
    procesar_escenas_vinietas_comic_pagina,
    procesar_ocr_comic_pagina,
    renderizar_vinieta_escalada_pagina,
)
from backend.documento.comic_overrides import (
    cargar_override_comic_pagina,
    eliminar_override_comic_pagina,
    guardar_override_comic_pagina,
)
from backend.documento.procesador_texto import (
    aplicar_marcas_comic_a_escenas_vinietas,
)


def _facade_attr(name, default):
    facade = sys.modules.get("backend.documento.gestor_documento_rpc")
    return getattr(facade, name, default) if facade is not None else default


@eel.expose
def establecer_modo_lectura(modo="libro", direccion=None):
    """Actualiza el modo de lectura activo ('libro' | 'sin_lectura' | 'comic') y dirección cómic."""
    modo_norm = str(modo or "libro").strip().lower()
    if modo_norm not in ("libro", "sin_lectura", "comic"):
        modo_norm = "libro"
    estado_app.modo_lectura = modo_norm
    if direccion is not None:
        estado_app.direccion_comic = normalizar_direccion_comic(direccion)
    elif modo_norm == "comic" and estado_app.es_documento_comic:
        estado_app.direccion_comic = normalizar_direccion_comic(estado_app.direccion_comic_sugerida)
    return obtener_estado_modo_lectura()


@eel.expose
def establecer_comic_solo_globos(activo=True):
    """Configura si el modo cómic/manga ignora texto libre de fondo (text_free) y solo lee globos."""
    estado_app.comic_solo_globos = bool(activo)
    return obtener_estado_modo_lectura()


@eel.expose
def obtener_estado_modo_lectura():
    """Devuelve el estado de modo lectura y metadatos cómic/manga del documento abierto."""
    return {
        "modo_lectura": getattr(estado_app, "modo_lectura", "libro"),
        "direccion_comic": normalizar_direccion_comic(getattr(estado_app, "direccion_comic", "ltr")),
        "comic_solo_globos": bool(getattr(estado_app, "comic_solo_globos", True)),
        "es_documento_comic": bool(getattr(estado_app, "es_documento_comic", False)),
        "categoria_documento": str(getattr(estado_app, "categoria_documento_actual", "libro")),
        "direccion_sugerida": normalizar_direccion_comic(getattr(estado_app, "direccion_comic_sugerida", "ltr")),
        "modelo_comic_descargado": _facade_attr("modelo_comic_descargado", modelo_comic_descargado)(),
    }


def _renderizar_pagina_comic_para_editor(num: int):
    """Helper thread-safe para obtener bytes PNG y dimensiones de una página PDF."""
    with estado_app.lock_edicion_pdf:
        doc = estado_app.doc
        if not doc or num < 0 or num >= len(doc):
            return None
        pagina = doc[num]
        ancho_pdf = float(pagina.rect.width)
        alto_pdf = float(pagina.rect.height)
        doc_path = getattr(doc, "name", "") or getattr(estado_app, "ruta_pdf_actual", "")
        pix = pagina.get_pixmap(dpi=150, alpha=False)
        return {
            "pix_bytes": pix.tobytes("png"),
            "ancho_px": pix.width,
            "alto_px": pix.height,
            "ancho_pdf": ancho_pdf,
            "alto_pdf": alto_pdf,
            "doc_path": doc_path,
        }


@eel.expose
def obtener_layout_editable_comic(num_pagina, direccion=None):
    """Devuelve las viñetas y globos editables (override manual o autodetección) de una página."""
    try:
        num = int(num_pagina)
    except Exception:
        return {"ok": False, "error": "Número de página inválido", "vinietas": [], "globos": []}

    info = _renderizar_pagina_comic_para_editor(num)
    if info is None:
        return {"ok": False, "error": "Página fuera de rango o sin documento abierto", "vinietas": [], "globos": []}

    dir_norm = normalizar_direccion_comic(
        direccion if direccion is not None else getattr(estado_app, "direccion_comic", "ltr")
    )
    solo_globos = bool(getattr(estado_app, "comic_solo_globos", True))
    override = cargar_override_comic_pagina(info["doc_path"], num)
    if override is not None:
        return {
            "ok": True,
            "num_pagina": num,
            "direccion": dir_norm,
            "solo_globos": solo_globos,
            "tiene_override": True,
            "vinietas": override["vinietas"],
            "globos": override["globos"],
        }

    import cv2
    import numpy as np

    nparr = np.frombuffer(info["pix_bytes"], np.uint8)
    img_bgr = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
    img_rgb = cv2.cvtColor(img_bgr, cv2.COLOR_BGR2RGB) if img_bgr is not None else None
    layout = _facade_attr(
        "construir_layout_editable_desde_deteccion",
        construir_layout_editable_desde_deteccion,
    )(img_rgb, direccion=dir_norm, solo_globos=solo_globos)
    return {
        "ok": True,
        "num_pagina": num,
        "direccion": dir_norm,
        "solo_globos": solo_globos,
        "tiene_override": False,
        "vinietas": layout["vinietas"],
        "globos": layout["globos"],
    }


@eel.expose
def guardar_layout_editable_comic(num_pagina, vinietas, globos, direccion=None):
    """Persiste el override manual de viñetas/globos y regenera caché OCR y de escenas de la página."""
    try:
        num = int(num_pagina)
    except Exception:
        return {"ok": False, "error": "Número de página inválido"}

    info = _renderizar_pagina_comic_para_editor(num)
    if info is None:
        return {"ok": False, "error": "Página fuera de rango o sin documento abierto"}

    dir_norm = normalizar_direccion_comic(
        direccion if direccion is not None else getattr(estado_app, "direccion_comic", "ltr")
    )
    solo_globos = bool(getattr(estado_app, "comic_solo_globos", True))
    guardado = guardar_override_comic_pagina(info["doc_path"], num, vinietas, globos)
    invalidar_cache_comic_pagina(info["doc_path"], num)

    palabras = _facade_attr("procesar_ocr_comic_pagina", procesar_ocr_comic_pagina)(
        pixmap_bytes=info["pix_bytes"],
        ancho_pdf=info["ancho_pdf"],
        alto_pdf=info["alto_pdf"],
        ancho_px=info["ancho_px"],
        alto_px=info["alto_px"],
        doc_path=info["doc_path"],
        num_pagina=num,
        direccion=dir_norm,
        forzar=True,
        solo_globos=solo_globos,
    )
    escenas = _facade_attr("procesar_escenas_vinietas_comic_pagina", procesar_escenas_vinietas_comic_pagina)(
        pixmap_bytes=info["pix_bytes"],
        ancho_pdf=info["ancho_pdf"],
        alto_pdf=info["alto_pdf"],
        doc_path=info["doc_path"],
        num_pagina=num,
        direccion=dir_norm,
        forzar=True,
        solo_globos=solo_globos,
    )
    return {
        "ok": True,
        "num_pagina": num,
        "direccion": dir_norm,
        "solo_globos": solo_globos,
        "tiene_override": True,
        "vinietas": guardado["vinietas"],
        "globos": guardado["globos"],
        "total_palabras": len(palabras),
        "total_escenas": len(escenas),
    }


@eel.expose
def restaurar_layout_editable_comic(num_pagina, direccion=None):
    """Elimina el override manual de una página, invalida caché y devuelve la autodetección fresca."""
    try:
        num = int(num_pagina)
    except Exception:
        return {"ok": False, "error": "Número de página inválido"}

    info = _renderizar_pagina_comic_para_editor(num)
    if info is None:
        return {"ok": False, "error": "Página fuera de rango o sin documento abierto"}

    eliminar_override_comic_pagina(info["doc_path"], num)
    invalidar_cache_comic_pagina(info["doc_path"], num)
    return obtener_layout_editable_comic(num, direccion=direccion)


@eel.expose
def obtener_escenas_vinietas_pagina(num_pagina, direccion=None, forzar=False):
    """Devuelve imagen de alta resolución y todas las viñetas ordenadas (con y sin texto) para Reproducir secuencia."""
    try:
        num = int(num_pagina)
    except Exception:
        return {"ok": False, "error": "Número de página inválido", "escenas": []}

    with estado_app.lock_edicion_pdf:
        doc = estado_app.doc
        if not doc or num < 0 or num >= len(doc):
            return {"ok": False, "error": "Página fuera de rango o sin documento abierto", "escenas": []}
        pagina = doc[num]
        ancho_pdf = float(pagina.rect.width)
        alto_pdf = float(pagina.rect.height)
        total_pags = len(doc)
        doc_path = getattr(doc, "name", "") or getattr(estado_app, "ruta_pdf_actual", "")
        zoom_vis = 2.0
        pix_vis = pagina.get_pixmap(matrix=fitz.Matrix(zoom_vis, zoom_vis), alpha=False)
        img_bytes = pix_vis.tobytes("jpg", jpg_quality=88)
        ancho_img = pix_vis.width
        alto_img = pix_vis.height

    dir_raw = direccion if direccion is not None else getattr(estado_app, "direccion_comic", "ltr")
    dir_norm = normalizar_direccion_comic(dir_raw)
    solo_globos = bool(getattr(estado_app, "comic_solo_globos", True))

    escenas = _facade_attr("procesar_escenas_vinietas_comic_pagina", procesar_escenas_vinietas_comic_pagina)(
        pixmap_bytes=img_bytes,
        ancho_pdf=ancho_pdf,
        alto_pdf=alto_pdf,
        doc_path=doc_path,
        num_pagina=num,
        direccion=dir_norm,
        forzar=bool(forzar),
        solo_globos=solo_globos,
    )
    escenas = _facade_attr("aplicar_marcas_comic_a_escenas_vinietas", aplicar_marcas_comic_a_escenas_vinietas)(
        escenas, pagina_actual=num
    )
    img_b64 = base64.b64encode(img_bytes).decode("utf-8")
    return {
        "ok": True,
        "num_pagina": num,
        "total_paginas": total_pags,
        "direccion": dir_norm,
        "ancho_pdf": ancho_pdf,
        "alto_pdf": alto_pdf,
        "ancho_img": ancho_img,
        "alto_img": alto_img,
        "imagen": f"data:image/jpeg;base64,{img_b64}",
        "escenas": escenas,
    }


@eel.expose
def obtener_imagen_vinieta_escalada(num_pagina, bbox_norm, max_ancho=1600, max_alto=1080, puntos_norm=None):
    """Renderiza y escala una viñeta puntual directamente desde el PDF a resolución de pantalla."""
    try:
        num = int(num_pagina)
    except Exception:
        return {"ok": False, "error": "Número de página inválido"}

    if not isinstance(bbox_norm, (list, tuple)) or len(bbox_norm) != 4:
        return {"ok": False, "error": "bbox_norm inválido"}

    with estado_app.lock_edicion_pdf:
        doc = estado_app.doc
        if not doc or num < 0 or num >= len(doc):
            return {"ok": False, "error": "Página fuera de rango o sin documento abierto"}
        pagina = doc[num]
        return _facade_attr("renderizar_vinieta_escalada_pagina", renderizar_vinieta_escalada_pagina)(
            pagina=pagina,
            bbox_norm=list(bbox_norm),
            max_ancho=int(max_ancho or 1600),
            max_alto=int(max_alto or 1080),
            puntos_norm=puntos_norm,
        )
