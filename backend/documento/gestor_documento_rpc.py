import os
import re
import sys
import gc
import json
import time
import base64
import shutil
import ctypes
import threading
import webview
import pymupdf as fitz

from backend.core.webview_bridge import eel, puente_webview
from backend.core.estado_global import estado_app
from backend.core.logger_config import logger
from backend.documento.docx_engine import convertir_word_a_pdf, preparar_documento_como_pdf
from backend.documento.ocr_engine import (
    procesar_ocr_pagina,
    esta_en_cache_ocr,
    obtener_palabras_cache_ocr,
    es_ocr_alta_precision,
    establecer_ocr_alta_precision,
    establecer_idioma_ocr,
    renderizar_pixmap_ocr,
)
from backend.documento.ocr_modelos import listar_idiomas_ocr, modelo_ocr_descargado
from backend.documento.comic_layout_engine import (
    agrupar_palabras_comic_en_oraciones,
    construir_layout_editable_desde_deteccion,
    detectar_categoria_comic_por_ruta,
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
from backend.documento.layout_engine import analizar_layout_pagina
from backend.core.gestor_archivos import (
    cargar_ajustes_lectura,
    validar_json,
    ARCHIVO_BIBLIOTECA,
)
from backend.documento.procesador_texto import (
    organizar_palabras_con_cortes_y_limites,
    procesar_oraciones_de_palabras,
    aplicar_marcas_comic_a_escenas_vinietas,
    aplicar_reemplazos,
)
from backend.documento.edicion_pdf import (
    asegurar_permiso_escritura,
    agregar_anotacion_freetext as _agregar_freetext,
    agregar_subrayados_lote as _agregar_subrayados_lote,
    eliminar_subrayados_area as _eliminar_subrayados_area,
    eliminar_subrayado_punto as _eliminar_subrayado_punto,
    obtener_todos_subrayados as _obtener_todos_subrayados,
    obtener_todos_subrayados_biblioteca as _obtener_todos_subrayados_biblioteca,
    obtener_bloques_texto_pagina as _obtener_bloques_texto_pagina,
    editar_texto_pdf as _editar_texto_pdf,
)
from backend.documento.gestor_fuentes import (
    listar_fuentes_editor as _listar_fuentes_editor,
    descargar_fuente_editor as _descargar_fuente_editor,
)
from backend.documento.elementos_pdf import (
    obtener_elementos_pagina as _obtener_elementos_pagina,
    mover_imagen as _mover_imagen,
    redimensionar_imagen as _redimensionar_imagen,
    reemplazar_imagen as _reemplazar_imagen,
    rotar_imagen as _rotar_imagen,
    eliminar_imagen as _eliminar_imagen,
    insertar_imagen_pdf as _insertar_imagen_pdf,
    recortar_zona_como_imagen_pdf as _recortar_zona_como_imagen_pdf,
    cambiar_capa_elemento_pdf as _cambiar_capa_elemento_pdf,
    mover_redimensionar_freetext as _mover_redimensionar_freetext,
    eliminar_freetext as _eliminar_freetext,
    crear_figura_pdf as _crear_figura_pdf,
    editar_figura_pdf as _editar_figura_pdf,
)
from backend.documento.historial_pdf import (
    registrar_snapshot,
    descartar_ultimo_snapshot,
    puede_deshacer,
    deshacer_snapshot,
    limpiar_historial_pdf,
)
from backend.documento.guardado_seguro import (
    recuperar_respaldos_pendientes_en_disco,
    restaurar_respaldos_sin_confirmar,
)




@eel.expose
def obtener_archivo_inicial():
    """Devuelve y consume la ruta pasada por línea de comandos al abrir LiraLoud (ej. doble clic en PDF)."""
    ruta = getattr(estado_app, "archivo_inicial", "") or ""
    estado_app.archivo_inicial = ""
    return ruta


# ==========================================
# 2. CARGA Y SELECCIÓN DE DOCUMENTOS (PDF / EPUB / WORD / IMÁGENES)
# ==========================================
def _sincronizar_guardado_seguro_al_cargar(ruta):
    ruta_actual = getattr(estado_app, "ruta_pdf_actual", "") or ""
    if ruta and ruta_actual:
        if os.path.normcase(os.path.abspath(str(ruta))) != os.path.normcase(os.path.abspath(str(ruta_actual))):
            restaurar_respaldos_sin_confirmar()
    if ruta:
        recuperar_respaldos_pendientes_en_disco(ruta_objetivo=ruta)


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
        "modelo_comic_descargado": modelo_comic_descargado(),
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
    layout = construir_layout_editable_desde_deteccion(
        img_rgb, direccion=dir_norm, solo_globos=solo_globos
    )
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

    palabras = procesar_ocr_comic_pagina(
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
    escenas = procesar_escenas_vinietas_comic_pagina(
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

    escenas = procesar_escenas_vinietas_comic_pagina(
        pixmap_bytes=img_bytes,
        ancho_pdf=ancho_pdf,
        alto_pdf=alto_pdf,
        doc_path=doc_path,
        num_pagina=num,
        direccion=dir_norm,
        forzar=bool(forzar),
        solo_globos=solo_globos,
    )
    escenas = aplicar_marcas_comic_a_escenas_vinietas(escenas, pagina_actual=num)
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
        return renderizar_vinieta_escalada_pagina(
            pagina=pagina,
            bbox_norm=list(bbox_norm),
            max_ancho=int(max_ancho or 1600),
            max_alto=int(max_alto or 1080),
            puntos_norm=puntos_norm,
        )


@eel.expose
def cargar_documento(ruta, tipo_documento=None):
    """Carga un PDF (o EPUB, Word o Imagen convertidos) directamente desde una ruta, sin diálogo."""
    _sincronizar_guardado_seguro_al_cargar(ruta)

    with estado_app.lock_edicion_pdf:
        limpiar_historial_pdf()
        if estado_app.doc:
            try:
                estado_app.doc.close()
            except Exception:
                pass
            estado_app.doc = None
            gc.collect()

    estado_app.tipo_documento = str(tipo_documento or "pdf")
    estado_app.cache_estructura_layout = {}
    estado_app.layouts_por_pagina = {}
    estado_app.layout_lookahead_token += 1

    info_comic = detectar_categoria_comic_por_ruta(ruta)
    estado_app.es_documento_comic = bool(info_comic.get("es_comic", False))
    estado_app.categoria_documento_actual = str(info_comic.get("categoria") or "libro")
    estado_app.direccion_comic_sugerida = normalizar_direccion_comic(info_comic.get("direccion"))
    if estado_app.es_documento_comic:
        estado_app.modo_lectura = "comic"
        estado_app.direccion_comic = estado_app.direccion_comic_sugerida

    if ruta and os.path.exists(ruta):
        try:
            asegurar_permiso_escritura(ruta)
            ruta = preparar_documento_como_pdf(ruta)
            asegurar_permiso_escritura(ruta)
            estado_app.doc = fitz.open(ruta)
            estado_app.ruta_pdf_actual = ruta
            if estado_app.tipo_documento != "texto_escrito":
                _cargar_cache_layout_disco(ruta)
            return True
        except Exception as e:
            print(f"🔥 Error cargando documento {ruta}: {e}")
            return False
    return False


def _dialogo_archivo_nativo():
    """Abre el explorador de archivos nativo con latencia ultrabaja (<50ms)."""
    from backend.core.utils import dialogo_abrir_archivo_con_fallback

    filtro = (
        "Todos los compatibles (*.pdf, *.epub, *.docx, *.doc, *.jpg, *.png, *.webp)\0"
        "*.pdf;*.epub;*.fb2;*.cbz;*.docx;*.doc;*.jpg;*.jpeg;*.png;*.webp;*.bmp;*.tif;*.tiff\0"
        "Archivos PDF (*.pdf)\0*.pdf\0"
        "Libros EPUB y eBooks (*.epub, *.fb2, *.cbz)\0*.epub;*.fb2;*.cbz\0"
        "Archivos Word (*.docx, *.doc)\0*.docx;*.doc\0"
        "Imágenes (*.jpg, *.jpeg, *.png, *.webp, *.bmp, *.tiff)\0*.jpg;*.jpeg;*.png;*.webp;*.bmp;*.tif;*.tiff\0"
        "Todos los archivos (*.*)\0*.*\0\0"
    )
    return dialogo_abrir_archivo_con_fallback(
        titulo="Seleccionar Documento o Imagen - LiraLoud",
        filtro_win32=filtro,
        file_types_webview=(
            "Todos los compatibles (*.pdf;*.epub;*.fb2;*.cbz;*.docx;*.doc;*.jpg;*.jpeg;*.png;*.webp;*.bmp;*.tif;*.tiff)",
            "Archivos PDF (*.pdf)",
            "Libros EPUB y eBooks (*.epub;*.fb2;*.cbz)",
            "Archivos Word (*.docx;*.doc)",
            "Imágenes (*.jpg;*.jpeg;*.png;*.webp;*.bmp;*.tif;*.tiff)",
            "Todos los archivos (*.*)",
        ),
        log_prefix="Fallback a pywebview tras aviso en diálogo nativo",
    )


@eel.expose
def seleccionar_archivo():
    ruta = _dialogo_archivo_nativo()

    if ruta and os.path.exists(ruta):
        with estado_app.lock_edicion_pdf:
            limpiar_historial_pdf()
            if estado_app.doc:
                try:
                    estado_app.doc.close()
                except Exception:
                    pass
                estado_app.doc = None
                gc.collect()
        try:
            asegurar_permiso_escritura(ruta)
            ruta_pdf = preparar_documento_como_pdf(ruta)
            recuperar_respaldos_pendientes_en_disco(ruta_objetivo=ruta_pdf)
            asegurar_permiso_escritura(ruta_pdf)
            estado_app.doc = fitz.open(ruta_pdf)
            estado_app.ruta_pdf_actual = ruta_pdf
            return ruta_pdf
        except Exception as e:
            print(f"🔥 Error abriendo documento: {e}")
            return None
    return None


# ==========================================
# 3. RENDERIZADO DE PÁGINAS, LAYOUT Y OCR
# ==========================================
@eel.expose
def obtener_vista_rapida_pagina(num, incluir_palabras=False):
    """Devuelve rápidamente solo la imagen y dimensiones de la página para dibujarla de inmediato en el visor."""
    try:
        with estado_app.lock_edicion_pdf:
            doc = estado_app.doc
            if not doc or num < 0 or num >= len(doc):
                return None
            pagina = doc[num]
            zoom = 1.5
            pix = pagina.get_pixmap(matrix=fitz.Matrix(zoom, zoom), alpha=False)
            ancho_pdf = pagina.rect.width
            alto_pdf = pagina.rect.height
            total_pags = len(doc)
            doc_path = getattr(doc, "name", "doc_actual")
            raw_words = pagina.get_text("words") if incluir_palabras else None

        img_data = base64.b64encode(pix.tobytes("jpg", jpg_quality=80)).decode("utf-8")
        res = {
            "imagen": f"data:image/jpeg;base64,{img_data}",
            "ancho_img": int(ancho_pdf * zoom),
            "alto_img": int(alto_pdf * zoom),
            "ancho_pagina_pdf": ancho_pdf,
            "alto_pagina_pdf": alto_pdf,
            "total_paginas": total_pags,
        }
        if incluir_palabras:
            if not raw_words:
                if esta_en_cache_ocr(doc_path, num):
                    raw_words = obtener_palabras_cache_ocr(doc_path, num) or []
            res["palabras_rapidas"] = [
                [round(float(w[0]), 2), round(float(w[1]), 2), round(float(w[2]), 2), round(float(w[3]), 2), str(w[4])]
                for w in (raw_words or [])
                if len(w) >= 5 and str(w[4]).strip()
            ]
        return res
    except Exception as e:
        print(f"⚠️ Error obteniendo vista rápida de página {num}: {e}")
        return None


@eel.expose
def obtener_pagina_data(
    num,
    lista_cortes_v=None,
    limites_h=None,
    dict_activo=None,
    forzar_ocr=False,
    auto_ocr=None,
    zonas_excluidas=None,
    recorte_pdf=None,
    incluir_imagen=True,
    *args,
    **kwargs,
):
    doc = estado_app.doc
    if not doc:
        return None
    estado_app.pagina_actual_global = num
    try:
        pagina = doc[num]
        zoom = 1.5
        img_data = None
        pix = None
        if incluir_imagen:
            pix = pagina.get_pixmap(matrix=fitz.Matrix(zoom, zoom), alpha=False)
            img_data = base64.b64encode(pix.tobytes("jpg", jpg_quality=80)).decode("utf-8")

        ajustes_json = cargar_ajustes_lectura()

        filtros_ui = {
            "chk-urls": ajustes_json.get("omitirUrls", False),
            "chk-paren": ajustes_json.get("omitirParen", False),
            "chk-corch": ajustes_json.get("omitirCorch", False),
            "chk-llaves": ajustes_json.get("omitirLlaves", False),
            "chk-barras": ajustes_json.get("omitirBarras", False),
            "chk-referencias": ajustes_json.get("omitirSuperindices", ajustes_json.get("omitirReferencias", True)),
            "chk-superindices": ajustes_json.get("omitirSuperindices", ajustes_json.get("omitirReferencias", True)),
            "chk-subindices": ajustes_json.get("omitirSubindices", False),
            "modo_teatro": bool(ajustes_json.get("teatro_activo", False)),
            "obra_actual": str(ajustes_json.get("obra_actual", "General") or "General"),
        }

        es_texto_escrito = getattr(estado_app, "tipo_documento", "pdf") == "texto_escrito"
        if es_texto_escrito:
            lista_cortes_v = None
            limites_h = {}
            zonas_excluidas = []
            forzar_ocr = False
            auto_ocr = False

        tiene_cortes_v, tiene_limites_h, usar_sort = _calcular_banderas_y_guardar_layout_pagina(
            doc, pagina, num, es_texto_escrito, lista_cortes_v, limites_h, zonas_excluidas
        )
        doc_path = getattr(doc, "name", "doc_actual")

        palabras_raw = _obtener_palabras_pagina_con_ocr(
            pagina=pagina,
            num=num,
            doc_path=doc_path,
            zoom=zoom,
            pix=pix,
            ajustes_json=ajustes_json,
            es_texto_escrito=es_texto_escrito,
            usar_sort=usar_sort,
            forzar_ocr=forzar_ocr,
            auto_ocr=auto_ocr,
        )

        palabras_raw, palabras_sin_organizar = _filtrar_y_organizar_palabras_pagina(
            palabras_raw,
            zonas_excluidas,
            recorte_pdf,
            kwargs,
            ajustes_json,
            tiene_cortes_v,
            tiene_limites_h,
            lista_cortes_v,
            limites_h,
            pagina,
        )

        mapa_palabras = [
            {"texto": p[4], "bbox": [int(p[0]), int(p[1]), int(p[2]), int(p[3])]}
            for p in palabras_raw
        ]

        # Guardar estado original (snapshot) en estado_app para hot-swap de segmentación y filtros
        estado_app.snapshot_palabras_raw = palabras_sin_organizar
        estado_app.snapshot_cortes_v = lista_cortes_v
        estado_app.snapshot_limites_h = limites_h
        estado_app.snapshot_zonas_excluidas = zonas_excluidas

        oraciones_finales = _segmentar_y_filtrar_oraciones_pagina(
            doc, num, palabras_raw, dict_activo, filtros_ui
        )
        print(f"📸 Página {num} procesada. Oraciones: {len(oraciones_finales)}")

        res_pagina = {
            "oraciones": oraciones_finales,
            "palabras": mapa_palabras,
            "total_paginas": len(doc),
            "factor_zoom": zoom,
            "ancho_img": int(pagina.rect.width * zoom),
            "alto_img": int(pagina.rect.height * zoom),
            "ancho_pagina_pdf": pagina.rect.width,
            "alto_pagina_pdf": pagina.rect.height,
        }
        if img_data is not None:
            res_pagina["imagen"] = f"data:image/jpeg;base64,{img_data}"
        return res_pagina
    except Exception as e:
        print(f"🔥 Error en obtener_pagina_data: {e}")
        return None


def obtener_solo_texto_pagina_ligera(num, dict_activo, layout_pagina=None, auto_layout=False):
    """Extrae oraciones de una página sin renderizar imágenes ni snapshots visuales."""
    doc = estado_app.doc
    if not doc or num < 0 or num >= len(doc):
        return []
    try:
        pagina = doc[num]
        es_texto_escrito = getattr(estado_app, "tipo_documento", "pdf") == "texto_escrito"
        doc_key = getattr(doc, "name", "") or "doc"

        (
            lista_cortes_v,
            limites_h,
            zonas_excluidas,
            tiene_cortes_v,
            tiene_limites_h,
            usar_sort,
        ) = _resolver_layout_pagina_ligera(
            doc, pagina, num, doc_key, es_texto_escrito, layout_pagina, auto_layout
        )

        palabras_raw = _extraer_y_filtrar_palabras_ligera(
            doc,
            pagina,
            num,
            es_texto_escrito,
            lista_cortes_v,
            limites_h,
            zonas_excluidas,
            tiene_cortes_v,
            tiene_limites_h,
            usar_sort,
        )

        if getattr(estado_app, "modo_lectura", "libro") == "comic":
            oraciones_raw = agrupar_palabras_comic_en_oraciones(palabras_raw)
        else:
            _est_ia = None if es_texto_escrito else estado_app.cache_estructura_layout.get((doc_key, int(num)))
            oraciones_raw = procesar_oraciones_de_palabras(palabras_raw, None, estructura_ia=_est_ia)

        textos_limpios = []
        for oracion in oraciones_raw:
            texto_crudo = " ".join([p["texto"] for p in oracion["palabras"]]).strip()
            pack = aplicar_reemplazos(texto_crudo, dict_activo)
            texto_final = pack[0] if isinstance(pack, tuple) else pack
            if texto_final and isinstance(texto_final, str):
                textos_limpios.append(texto_final)

        return textos_limpios
    except Exception as e:
        print(f"⚠️ Error ligero en pág {num}: {e}")
        return []


@eel.expose
def forzar_ocr_pagina_actual(
    num=None,
    lista_cortes_v=None,
    limites_h=None,
    dict_activo=None,
    zonas_excluidas=None,
    recorte_pdf=None,
    *args,
    **kwargs,
):
    """Fuerza el re-procesamiento con RapidOCR de la página solicitada o activa."""
    if not estado_app.doc:
        return {"exito": False, "error": "No hay ningún documento abierto"}
    target_num = estado_app.pagina_actual_global if num is None else num
    try:
        data = obtener_pagina_data(
            target_num,
            lista_cortes_v,
            limites_h,
            dict_activo,
            forzar_ocr=True,
            zonas_excluidas=zonas_excluidas,
            recorte_pdf=recorte_pdf,
        )
        if data:
            return {"exito": True, "data": data, "pagina": target_num}
        return {"exito": False, "error": "No se pudo procesar la página con OCR"}
    except Exception as e:
        print(f"🔥 Error forzando OCR: {e}")
        return {"exito": False, "error": str(e)}

from backend.documento.gestor_documento_export_rpc import (  # noqa: E402, F401
    _dialogo_guardar_pdf_nativo,
    _construir_subdocumento_pdf,
    _construir_rangos_exportacion_pdf,
    _preparar_plan_exportacion_pdf,
    exportar_pdf_configurado,
)

from backend.documento.gestor_documento_edicion_rpc import (  # noqa: E402, F401
    _asegurar_doc_abierto,
    _ejecutar_full_save_seguro,
    _reabrir_estado_doc,
    agregar_anotacion_freetext,
    agregar_subrayados_lote,
    eliminar_subrayados_area,
    eliminar_subrayado_punto,
    obtener_todos_subrayados,
    obtener_todos_subrayados_biblioteca,
    obtener_bloques_texto_pagina,
    editar_texto_pdf,
    crear_cuadro_texto_pdf,
    _resolver_pdf_path,
    _asegurar_doc_para_ruta,
    _ejecutar_mutacion_elemento,
    obtener_elementos_pagina,
    mover_elemento_pdf,
    redimensionar_elemento_pdf,
    crear_figura_pdf_rpc,
    editar_figura_pdf_rpc,
    rotar_imagen_pdf,
    seleccionar_imagen_reemplazo,
    reemplazar_imagen_pdf,
    insertar_imagen_pdf_rpc,
    recortar_zona_como_imagen_rpc,
    cambiar_capa_elemento_rpc,
    eliminar_elemento_pdf,
    deshacer_edicion_pdf,
    limpiar_historial_edicion_pdf,
    listar_fuentes_editor,
    descargar_fuente_editor,
    obtener_estado_cambios_pdf,
    confirmar_guardado_pdf_rpc,
    descartar_cambios_pdf_rpc,
    cerrar_aplicacion_confirmado,
)

from backend.documento.gestor_documento_layout_rpc import (  # noqa: E402, F401
    _huella_documento,
    _ruta_cache_layout,
    _cargar_cache_layout_disco,
    _guardar_cache_layout_disco,
    invalidar_layout_pagina,
    iniciar_lookahead_layout,
    _resolver_layout_pagina_con_cache,
    autodetectar_layout_pagina,
    _tiene_texto_nativo_en_muestreo,
    detectar_si_documento_es_escaneado,
    establecer_modo_ocr_precision,
    establecer_idioma_ocr_rpc,
    obtener_idiomas_ocr_rpc,
    pre_cache_ocr_pagina,
    obtener_miniatura_pagina,
    ejecutar_batch_ocr,
    cancelar_batch_ocr,
)

from backend.documento.gestor_documento_lectura import (  # noqa: E402, F401
    _clasificar_script_span,
    _extraer_palabras_de_linea,
    _extraer_palabras_con_tipografia,
    _obtener_palabras_pagina_con_ocr,
    _tiene_limites_horizontales_activos,
    _calcular_banderas_y_guardar_layout_pagina,
    _segmentar_y_filtrar_oraciones_pagina,
    _filtrar_y_organizar_palabras_pagina,
    _palabra_en_exclusion,
    _filtrar_palabras_por_exclusiones,
    _filtrar_palabras_por_recorte,
    _obtener_layout_pagina_para_lectura,
    _resolver_layout_pagina_ligera,
    _extraer_y_filtrar_palabras_ligera,
)

from backend.documento.gestor_documento_traduccion_rpc import (  # noqa: E402, F401
    formatear_eta_traduccion,
    traducir_documento_pagina,
    iniciar_traduccion_documento_batch,
    cancelar_traduccion_documento,
    obtener_memoria_traduccion_pdf,
)

from backend.documento.gestor_documento_organizador_rpc import (  # noqa: E402, F401
    seleccionar_pdfs_multiples,
    obtener_info_pdf_organizador,
    obtener_miniaturas_organizador,
    juntar_pdfs_como_copia,
    aplicar_fusion_pdf_actual,
    guardar_orden_paginas_como_copia,
    aplicar_orden_paginas_pdf_actual,
)

from backend.documento.comic_sfx import (  # noqa: E402, F401
    listar_audios_sfx_comic_rpc,
    seleccionar_e_importar_audio_sfx_comic,
    obtener_audio_sfx_comic_rpc,
    eliminar_audio_sfx_comic_rpc,
)
