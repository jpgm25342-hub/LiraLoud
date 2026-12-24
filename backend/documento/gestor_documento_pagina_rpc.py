import base64
import sys
import pymupdf as fitz

from backend.core.webview_bridge import eel
from backend.core.estado_global import estado_app
from backend.core.gestor_archivos import cargar_ajustes_lectura
from backend.documento.ocr_engine import (
    esta_en_cache_ocr,
    obtener_palabras_cache_ocr,
)
from backend.documento.comic_layout_engine import (
    agrupar_palabras_comic_en_oraciones,
)
from backend.documento.procesador_texto import (
    procesar_oraciones_de_palabras,
    aplicar_reemplazos,
)
from backend.documento.gestor_documento_lectura import (
    _calcular_banderas_y_guardar_layout_pagina,
    _extraer_y_filtrar_palabras_ligera,
    _filtrar_y_organizar_palabras_pagina,
    _obtener_palabras_pagina_con_ocr,
    _resolver_layout_pagina_ligera,
    _segmentar_y_filtrar_oraciones_pagina,
)


def _facade_attr(name, default):
    facade = sys.modules.get("backend.documento.gestor_documento_rpc")
    return getattr(facade, name, default) if facade is not None else default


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

        ajustes_json = _facade_attr("cargar_ajustes_lectura", cargar_ajustes_lectura)()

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
            "teatro_modo_captura": str(ajustes_json.get("teatro_modo_captura") or "dos_puntos"),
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

        palabras_raw = _facade_attr("_obtener_palabras_pagina_con_ocr", _obtener_palabras_pagina_con_ocr)(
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

        palabras_raw, palabras_sin_organizar = _facade_attr(
            "_filtrar_y_organizar_palabras_pagina", _filtrar_y_organizar_palabras_pagina
        )(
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

        oraciones_finales = _facade_attr("_segmentar_y_filtrar_oraciones_pagina", _segmentar_y_filtrar_oraciones_pagina)(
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
        data = _facade_attr("obtener_pagina_data", obtener_pagina_data)(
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
