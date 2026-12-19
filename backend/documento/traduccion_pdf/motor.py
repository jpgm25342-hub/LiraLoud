# LiraLoud - Orquestador de traducción in-place de páginas y rangos de PDF
import html
import os
import fitz

from backend.core.estado_global import estado_app
from backend.documento.edicion_pdf.comun import (
    asegurar_permiso_escritura,
    _guardar_documento_seguro,
)
from backend.documento.edicion_pdf.editor import (
    _limpiar_area_texto_original,
    _normalizar_spans_entrada,
    _preparar_edicion_texto,
)
from backend.documento.edicion_pdf.fuentes import resolver_fuente_completa
from backend.documento.edicion_pdf.geometria_caja import _calcular_caja_disponible
from backend.documento.edicion_pdf.layout_texto import _ajustar_y_renderizar_texto
from backend.ia.traductor import traductor_global

from .contexto import preparar_bloques_traduccion_pagina
from .geometria import (
    calcular_ajuste_texto_adaptado,
    calcular_caja_segura_bloque,
    calcular_tamano_fuente_adaptado,
)


def _extraer_texto_traduccion(respuesta):
    """Extrae el texto limpio desde la respuesta de `traductor_global` (dict) o un string plano."""
    if respuesta is None:
        return ""
    if isinstance(respuesta, dict):
        if respuesta.get("exito") is False:
            return ""
        valor = respuesta.get("texto_traducido") or respuesta.get("traducido") or ""
        return html.unescape(str(valor)).strip() if isinstance(valor, str) else ""
    if isinstance(respuesta, str):
        return html.unescape(respuesta).strip()
    return ""


def _traducir_bloque_texto(texto, origen, destino, motor, traducir_fn=None):
    """Traduce un párrafo completo usando la función inyectada o `traductor_global`."""
    if traducir_fn is not None:
        return _extraer_texto_traduccion(traducir_fn(texto, origen, destino, motor))
    res = traductor_global.traducir(texto, origen=origen, destino=destino, motor=motor)
    return _extraer_texto_traduccion(res)


def _intersectar_cajas_seguras(rect_seguro, rect_disponible, rect_orig):
    """Conserva límites más estrictos de celdas/dibujos sin expandir nunca fuera de `rect_seguro`."""
    if rect_disponible is None:
        return rect_seguro
    x0 = max(rect_seguro.x0, min(rect_orig.x0, rect_disponible.x0))
    y0 = max(rect_seguro.y0, min(rect_orig.y0, rect_disponible.y0))
    x1 = min(rect_seguro.x1, max(rect_orig.x1, rect_disponible.x1))
    y1 = min(rect_seguro.y1, max(rect_orig.y1, rect_disponible.y1))
    if x1 - x0 < 8.0 or y1 - y0 < 6.0:
        return rect_seguro
    return fitz.Rect(x0, y0, x1, y1)


def _construir_datos_edicion(bloque, texto_traducido, rect_seguro):
    """Arma el payload compatible con `_preparar_edicion_texto` preservando toda la tipografía."""
    datos = {
        "id": bloque.get("id", ""),
        "bbox": [rect_seguro.x0, rect_seguro.y0, rect_seguro.x1, rect_seguro.y1],
        "bbox_original": list(bloque["bbox"][:4]),
        "texto": texto_traducido,
        "fuente": bloque.get("fuente_sugerida") or bloque.get("fuente") or "Helvetica",
        "tamano": bloque.get("tamano", 10.0),
        "color": bloque.get("color", 0),
        "flags": bloque.get("flags", 0),
        "negrita": bool(bloque.get("negrita", False)),
        "cursiva": bool(bloque.get("cursiva", False)),
        "subrayado": bool(bloque.get("subrayado", False)),
        "es_parrafo": bool(bloque.get("es_parrafo", False)),
        "alineacion": bloque.get("alineacion", "left"),
        "interlineado": bloque.get("interlineado", 1.18),
        "sangria_primera_linea": bloque.get("sangria_primera_linea", 0.0),
        "sangria_francesa": bloque.get("sangria_francesa", 0.0),
        "caja_redimensionada": True,
        "is_ocr": bool(bloque.get("is_ocr", False)),
    }
    if bloque.get("lineas_originales"):
        datos["lineas_originales"] = bloque["lineas_originales"]
    return datos


def _planificar_bloque_pagina(doc, page, bloque, todos_bloques, layout_info, texto_traducido):
    """Fase A: calcula caja segura, tipografía original y tamaño adaptado antes de redactar."""
    rect_seguro = calcular_caja_segura_bloque(bloque, todos_bloques, page.rect, layout_info)
    datos = _construir_datos_edicion(bloque, texto_traducido, rect_seguro)
    prep = _preparar_edicion_texto(page, datos)

    rect_disp = _calcular_caja_disponible(
        page,
        prep["rect_original"],
        prep["rect_deseado"],
        prep["origen_original"],
        prep["tamano"],
        es_parrafo=prep["es_parrafo"],
        alineacion=prep["alineacion"],
        caja_redimensionada=True,
    )
    rect_final = _intersectar_cajas_seguras(rect_seguro, rect_disp, prep["rect_original"])
    fuente_info = resolver_fuente_completa(
        doc, page, prep["fuente_original"], prep["flags_original"], texto=texto_traducido
    )
    tam_adaptado, inter_adaptado, _ = calcular_ajuste_texto_adaptado(
        texto_traducido,
        fuente_info,
        prep["tamano"],
        rect_final,
        interlineado=prep["interlineado"],
        alineacion=prep["alineacion"],
        sangria_primera_linea=prep["sangria_primera_linea"],
        sangria_francesa=prep["sangria_francesa"],
        longitud_original=len(bloque.get("texto_contexto", "")),
    )
    prep["tamano"] = tam_adaptado
    prep["interlineado"] = inter_adaptado
    if isinstance(prep.get("raw_spans"), list):
        for sp in prep["raw_spans"]:
            sp["tamano"] = tam_adaptado

    return {
        "datos": datos,
        "prep": prep,
        "rect_caja": rect_final,
        "fuente_info": fuente_info,
        "texto_traducido": texto_traducido,
    }


def _actualizar_cache_ocr_bloque(doc_path, pagina_idx, plan):
    """Sincroniza la caché OCR tras traducir el bloque (fallo no crítico)."""
    try:
        from backend.documento.ocr_engine import actualizar_linea_cache_ocr

        rc = plan["rect_caja"]
        bbox_nuevo = [rc.x0, rc.y0, rc.x1, rc.y1]
        actualizar_linea_cache_ocr(
            doc_path,
            pagina_idx,
            plan["datos"].get("id", ""),
            plan["prep"]["bbox_original"],
            plan["texto_traducido"],
            bbox_nuevo,
            lineas_originales=plan["datos"].get("lineas_originales"),
        )
    except Exception:
        pass


def _ejecutar_planes_en_pagina(doc, page, planes, doc_path, pagina_idx):
    """Fase B: borra primero todos los bloques originales y luego inyecta todos los traducidos."""
    for plan in planes:
        _limpiar_area_texto_original(page, plan["datos"], plan["prep"])

    for plan in planes:
        prep = plan["prep"]
        spans_norm = None
        if isinstance(prep.get("raw_spans"), list) and prep["raw_spans"]:
            spans_norm = _normalizar_spans_entrada(
                doc,
                page,
                prep["raw_spans"],
                prep["fuente_original"],
                prep["flags_original"],
                prep["tamano"],
                prep["color"],
            )
        _ajustar_y_renderizar_texto(
            page,
            plan["rect_caja"],
            prep["rect_original"],
            prep["origen_original"],
            plan["texto_traducido"],
            None if spans_norm else plan["fuente_info"],
            prep["tamano"],
            prep["color"],
            spans_config=spans_norm,
            interlineado=prep["interlineado"],
            alineacion=prep["alineacion"],
            sangria_primera_linea=prep["sangria_primera_linea"],
            sangria_francesa=prep["sangria_francesa"],
            fuente_original=prep["fuente_original"],
            doc=doc,
        )
        _actualizar_cache_ocr_bloque(doc_path, pagina_idx, plan)
    return len(planes)


def _traducir_bloques_de_pagina(doc, pdf_path, pagina_idx, origen, destino, motor, traducir_fn, layout_fn):
    """Prepara, traduce y aplica todos los bloques de una página abierta."""
    page = doc[pagina_idx]
    if getattr(estado_app, "modo_lectura", "libro") == "comic":
        from .comic_motor import traducir_pagina_comic_inplace

        traducidos_comic = traducir_pagina_comic_inplace(
            doc,
            page,
            pdf_path,
            pagina_idx,
            origen,
            destino,
            motor,
            traducir_texto_fn=lambda txt, orig, dest, mot: _traducir_bloque_texto(
                txt, orig, dest, mot, traducir_fn=traducir_fn
            ),
        )
        if traducidos_comic is not None:
            return traducidos_comic

    bloques, layout_info = preparar_bloques_traduccion_pagina(
        pdf_path, pagina_idx, doc_obj=doc, layout_fn=layout_fn
    )
    if not bloques:
        return 0

    planes = []
    for bloque in bloques:
        texto_orig = bloque["texto_contexto"]
        texto_trad = _traducir_bloque_texto(texto_orig, origen, destino, motor, traducir_fn=traducir_fn)
        if not texto_trad or texto_trad.strip() == texto_orig.strip():
            continue
        plan = _planificar_bloque_pagina(doc, page, bloque, bloques, layout_info, texto_trad)
        if plan is not None:
            planes.append(plan)

    if not planes:
        return 0
    doc_path = getattr(doc, "name", pdf_path) or pdf_path
    return _ejecutar_planes_en_pagina(doc, page, planes, doc_path, pagina_idx)


def _abrir_doc_si_necesario(pdf_path, doc_obj):
    """Retorna el `fitz.Document` abierto o None si el archivo no existe."""
    if doc_obj is not None:
        return doc_obj
    if not os.path.exists(pdf_path):
        return None
    return fitz.open(pdf_path)


def _cerrar_doc_si_propio(doc, doc_obj):
    """Cierra el documento únicamente si fue abierto localmente por esta función."""
    if doc_obj is None and doc is not None and not getattr(doc, "is_closed", False):
        doc.close()


def _guardar_si_aplica(doc, pdf_path, doc_obj, hay_cambios):
    """Guarda el documento de forma segura solo cuando hubo bloques traducidos."""
    if not hay_cambios:
        return {"success": True}
    return _guardar_documento_seguro(doc, pdf_path, doc_obj)


def traducir_pagina_pdf(
    pdf_path,
    pagina_idx,
    origen="auto",
    destino="es",
    motor="hibrido",
    doc_obj=None,
    traducir_fn=None,
    layout_fn=None,
    guardar=True,
):
    """Traduce in-place todos los párrafos traducibles de una página PDF (0-based)."""
    asegurar_permiso_escritura(pdf_path)
    doc = None
    try:
        doc = _abrir_doc_si_necesario(pdf_path, doc_obj)
        if doc is None:
            return {"success": False, "error": "Documento no encontrado.", "bloques_traducidos": 0}
        if pagina_idx < 0 or pagina_idx >= len(doc):
            return {"success": False, "error": "Página fuera de rango.", "bloques_traducidos": 0}

        traducidos = _traducir_bloques_de_pagina(
            doc, pdf_path, pagina_idx, origen, destino, motor, traducir_fn, layout_fn
        )
        res_save = _guardar_si_aplica(doc, pdf_path, doc_obj, guardar and traducidos > 0)
        if not res_save.get("success"):
            return {**res_save, "bloques_traducidos": traducidos}
        return {"success": True, "pagina": pagina_idx + 1, "bloques_traducidos": traducidos}
    except Exception as err:
        return {"success": False, "error": str(err), "bloques_traducidos": 0}
    finally:
        _cerrar_doc_si_propio(doc, doc_obj)


def _normalizar_limites_rango(desde_pagina, hasta_pagina, total_paginas):
    """Clampea límites 1-based inclusivos al total de páginas del documento."""
    inicio = max(1, min(int(desde_pagina), total_paginas))
    fin = total_paginas if hasta_pagina is None else max(inicio, min(int(hasta_pagina), total_paginas))
    return inicio, fin


def _ejecutar_bucle_rango(doc, pdf_path, inicio, fin, origen, destino, motor, traducir_fn, layout_fn, progreso_cb, cancel_event):
    """Recorre el rango 1-based traduciendo cada página y respetando `cancel_event`."""
    total_rango = fin - inicio + 1
    paginas_ok = 0
    bloques_totales = 0
    cancelado = False

    for offset, pag_num in enumerate(range(inicio, fin + 1), start=1):
        if cancel_event is not None and cancel_event.is_set():
            cancelado = True
            break
        bloques_totales += _traducir_bloques_de_pagina(
            doc, pdf_path, pag_num - 1, origen, destino, motor, traducir_fn, layout_fn
        )
        paginas_ok += 1
        if progreso_cb is not None:
            progreso_cb(offset, total_rango, pag_num)

    return paginas_ok, bloques_totales, cancelado


def traducir_rango_paginas_pdf(
    pdf_path,
    desde_pagina=1,
    hasta_pagina=None,
    origen="auto",
    destino="es",
    motor="hibrido",
    doc_obj=None,
    traducir_fn=None,
    layout_fn=None,
    progreso_cb=None,
    cancel_event=None,
):
    """Traduce in-place un rango de páginas (1-based inclusivo) con progreso y cancelación."""
    asegurar_permiso_escritura(pdf_path)
    doc = None
    try:
        doc = _abrir_doc_si_necesario(pdf_path, doc_obj)
        if doc is None:
            return {"success": False, "error": "Documento no encontrado.", "paginas_traducidas": 0, "cancelado": False}
        if len(doc) == 0:
            return {"success": False, "error": "Documento sin páginas.", "paginas_traducidas": 0, "cancelado": False}

        inicio, fin = _normalizar_limites_rango(desde_pagina, hasta_pagina, len(doc))
        paginas_ok, bloques_totales, cancelado = _ejecutar_bucle_rango(
            doc, pdf_path, inicio, fin, origen, destino, motor, traducir_fn, layout_fn, progreso_cb, cancel_event
        )
        res_save = _guardar_si_aplica(doc, pdf_path, doc_obj, bloques_totales > 0)
        if not res_save.get("success"):
            return {**res_save, "paginas_traducidas": paginas_ok, "cancelado": cancelado}
        return {
            "success": True,
            "paginas_traducidas": paginas_ok,
            "bloques_traducidos": bloques_totales,
            "cancelado": cancelado,
        }
    except Exception as err:
        return {"success": False, "error": str(err), "paginas_traducidas": 0, "cancelado": False}
    finally:
        _cerrar_doc_si_propio(doc, doc_obj)
