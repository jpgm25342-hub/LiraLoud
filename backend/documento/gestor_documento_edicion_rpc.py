# LiraLoud - RPC de edición, anotaciones, subrayados, elementos, capas, historial y fuentes PDF
import os
import sys
import gc
import shutil
import ctypes
import webview
import pymupdf as fitz

from backend.core.webview_bridge import eel, puente_webview
from backend.documento.guardado_seguro import (
    confirmar_guardado_pdf,
    descartar_cambios_pdf,
    marcar_cambio_irreversible,
    preparar_respaldo_irreversible,
    solicitar_cierre_confirmado,
    tiene_cambios_sin_guardar_pdf,
)
from backend.core.estado_global import estado_app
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
    buscar_fuentes_editor as _buscar_fuentes_editor,
    sugerir_equivalente_descargable_editor as _sugerir_equivalente_descargable_editor,
    obtener_fuente_local_css as _obtener_fuente_local_css,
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


def _invalidar_layout(pagina_idx):
    from backend.documento import gestor_documento_rpc as _gdr
    return _gdr.invalidar_layout_pagina(pagina_idx)


def _asegurar_doc_abierto(pdf_path):
    """Garantiza que estado_app.doc esté abierto y apunte al pdf_path actual."""
    if (
        (estado_app.doc is None or getattr(estado_app.doc, "is_closed", False))
        and pdf_path
        and os.path.exists(pdf_path)
    ):
        asegurar_permiso_escritura(pdf_path)
        estado_app.doc = fitz.open(pdf_path)
        estado_app.ruta_pdf_actual = pdf_path
    return estado_app.doc

def _ejecutar_full_save_seguro(pdf_path, res_original):
    """Realiza el guardado completo protegido por Lock y autocuración de estado_app.doc."""
    with estado_app.lock_edicion_pdf:
        temp_path = pdf_path + ".tmp"
        try:
            asegurar_permiso_escritura(pdf_path)
            _asegurar_doc_abierto(pdf_path)
            if estado_app.doc is None:
                return {
                    "success": False,
                    "error": "No se pudo abrir el documento PDF en memoria.",
                }

            estado_app.doc.save(temp_path, garbage=1, deflate=True)
            estado_app.doc.close()
            estado_app.doc = None

            asegurar_permiso_escritura(pdf_path)
            shutil.move(temp_path, pdf_path)
            estado_app.doc = fitz.open(pdf_path)
            estado_app.ruta_pdf_actual = pdf_path

            salida = {"success": True}
            if isinstance(res_original, dict) and "id_borrado" in res_original:
                salida["id_borrado"] = res_original.get("id_borrado")
            return salida
        except Exception as e:
            if os.path.exists(temp_path):
                try:
                    os.remove(temp_path)
                except Exception:
                    pass
            try:
                if estado_app.doc is None and pdf_path and os.path.exists(pdf_path):
                    estado_app.doc = fitz.open(pdf_path)
                    estado_app.ruta_pdf_actual = pdf_path
            except Exception:
                pass
            return {"success": False, "error": str(e)}

def _reabrir_estado_doc(target_path=None):
    """Cierra estado_app.doc si está abierto y lo reabre limpiamente desde disco."""
    ruta = _resolver_pdf_path(target_path)
    if estado_app.doc is not None and not getattr(estado_app.doc, "is_closed", False):
        try:
            estado_app.doc.close()
        except Exception:
            pass
    estado_app.doc = None
    gc.collect()
    if ruta and os.path.exists(ruta):
        asegurar_permiso_escritura(ruta)
        estado_app.doc = fitz.open(ruta)
        estado_app.ruta_pdf_actual = ruta
    return estado_app.doc

@eel.expose
def agregar_anotacion_freetext(pdf_path, pagina_idx, bbox, texto, config_fuente):
    with estado_app.lock_edicion_pdf:
        _asegurar_doc_abierto(pdf_path)
        res = _agregar_freetext(
            pdf_path, pagina_idx, bbox, texto, config_fuente, doc_obj=estado_app.doc
        )
        if not res.get("success") and res.get("error") == "NEEDS_FULL_SAVE":
            return _ejecutar_full_save_seguro(pdf_path, res)
        if res.get("success"):
            _reabrir_estado_doc(pdf_path)
        return res

@eel.expose
def agregar_subrayados_lote(
    pdf_path,
    pagina_idx,
    coordenadas_list,
    color_hex,
    id_anotacion=None,
    texto_extraido=None,
):
    with estado_app.lock_edicion_pdf:
        _asegurar_doc_abierto(pdf_path)
        res = _agregar_subrayados_lote(
            pdf_path,
            pagina_idx,
            coordenadas_list,
            color_hex,
            id_anotacion,
            texto_extraido,
            doc_obj=estado_app.doc,
        )
        if not res.get("success") and res.get("error") == "NEEDS_FULL_SAVE":
            return _ejecutar_full_save_seguro(pdf_path, res)
        if res.get("success"):
            _reabrir_estado_doc(pdf_path)
        return res

@eel.expose
def eliminar_subrayados_area(pdf_path, pagina_idx, x0, y0, x1, y1):
    with estado_app.lock_edicion_pdf:
        _asegurar_doc_abierto(pdf_path)
        res = _eliminar_subrayados_area(
            pdf_path, pagina_idx, x0, y0, x1, y1, doc_obj=estado_app.doc
        )
        if not res.get("success") and res.get("error") == "NEEDS_FULL_SAVE":
            return _ejecutar_full_save_seguro(pdf_path, res)
        if res.get("success") and res.get("borrados", 0) > 0:
            _reabrir_estado_doc(pdf_path)
        return res

@eel.expose
def eliminar_subrayado_punto(pdf_path, pagina_idx, x, y):
    with estado_app.lock_edicion_pdf:
        _asegurar_doc_abierto(pdf_path)
        res = _eliminar_subrayado_punto(
            pdf_path, pagina_idx, x, y, doc_obj=estado_app.doc
        )
        if not res.get("success") and res.get("error") == "NEEDS_FULL_SAVE":
            return _ejecutar_full_save_seguro(pdf_path, res)
        if res.get("success") and res.get("id_borrado") is not None:
            _reabrir_estado_doc(pdf_path)
        return res

@eel.expose
def obtener_todos_subrayados(pdf_path):
    with estado_app.lock_edicion_pdf:
        _asegurar_doc_abierto(pdf_path)
        return _obtener_todos_subrayados(pdf_path, doc_obj=estado_app.doc)

@eel.expose
def obtener_todos_subrayados_biblioteca(rutas_pdfs=None):
    return _obtener_todos_subrayados_biblioteca(rutas_pdfs)

@eel.expose
def obtener_bloques_texto_pagina(pdf_path, pagina_idx):
    with estado_app.lock_edicion_pdf:
        _asegurar_doc_abierto(pdf_path)
        return _obtener_bloques_texto_pagina(
            pdf_path, pagina_idx, doc_obj=estado_app.doc
        )

@eel.expose
def editar_texto_pdf(pdf_path, pagina_idx, datos):
    return _ejecutar_mutacion_con_snapshot(
        pdf_path,
        pagina_idx,
        _editar_texto_pdf,
        datos,
        reabrir_siempre=True,
        tipo_irreversible="texto",
    )

@eel.expose
def crear_cuadro_texto_pdf(pdf_path, pagina_idx, bbox):
    """Crea un cuadro de texto libre (FreeText annotation) en la posición indicada."""
    return _ejecutar_mutacion_con_snapshot(
        pdf_path,
        pagina_idx,
        _agregar_freetext,
        bbox,
        " ",
        {
            "fuente": "helv",
            "tamano": 12,
            "color": "#000000",
            "negrita": False,
            "cursiva": False,
        },
        reabrir_siempre=True,
    )

def _resolver_pdf_path(pdf_path):
    ruta = pdf_path if (pdf_path and str(pdf_path).strip()) else (estado_app.ruta_pdf_actual or "")
    if not ruta and estado_app.doc is not None and not getattr(estado_app.doc, "is_closed", False):
        ruta = getattr(estado_app.doc, "name", "") or ""
    return ruta

def _asegurar_doc_para_ruta(target_path):
    if (
        estado_app.doc is not None
        and not getattr(estado_app.doc, "is_closed", False)
        and target_path
        and os.path.exists(target_path)
    ):
        actual = estado_app.ruta_pdf_actual or getattr(estado_app.doc, "name", "") or ""
        if actual and os.path.normcase(os.path.abspath(actual)) != os.path.normcase(
            os.path.abspath(target_path)
        ):
            try:
                estado_app.doc.close()
            except Exception:
                pass
            estado_app.doc = None
            gc.collect()
    return _asegurar_doc_abierto(target_path)

def _ejecutar_mutacion_con_snapshot(
    pdf_path, pagina_idx, fn_mutacion, *args, reabrir_siempre=False, tipo_irreversible=None
):
    target_path = _resolver_pdf_path(pdf_path)
    if not target_path or not os.path.exists(target_path):
        return {"success": False, "error": "No hay ningún documento PDF abierto."}

    with estado_app.lock_edicion_pdf:
        asegurar_permiso_escritura(target_path)
        if estado_app.doc is not None and not getattr(estado_app.doc, "is_closed", False):
            _reabrir_estado_doc(target_path)
        else:
            _asegurar_doc_para_ruta(target_path)

        if tipo_irreversible:
            preparar_respaldo_irreversible(target_path)
        registrar_snapshot(target_path, pagina_idx=pagina_idx)
        try:
            res = fn_mutacion(target_path, pagina_idx, *args, doc_obj=estado_app.doc)
        except Exception as e:
            descartar_ultimo_snapshot(target_path)
            _reabrir_estado_doc(target_path)
            return {"success": False, "error": str(e)}

        if not isinstance(res, dict):
            descartar_ultimo_snapshot(target_path)
            _reabrir_estado_doc(target_path)
            return {"success": False, "error": "Respuesta inválida de mutación."}

        tuvo_full_save = False
        if not res.get("success") and res.get("error") == "NEEDS_FULL_SAVE":
            res_save = _ejecutar_full_save_seguro(target_path, res)
            if res_save.get("success"):
                res.update(res_save)
                res.pop("error", None)
                tuvo_full_save = True
            else:
                res = res_save
        if not res.get("success"):
            descartar_ultimo_snapshot(target_path)
            _reabrir_estado_doc(target_path)
        else:
            if not tuvo_full_save and (
                reabrir_siempre
                or (estado_app.doc is not None and getattr(estado_app.doc, "_lira_incr_saved", False))
            ):
                _reabrir_estado_doc(target_path)
            _invalidar_layout(pagina_idx)
            if tipo_irreversible:
                marcar_cambio_irreversible(target_path, tipo_irreversible)
            res["puede_deshacer"] = puede_deshacer(target_path)
        return res


def _ejecutar_mutacion_elemento(
    pdf_path, pagina_idx, fn_mutacion, *args, tipo_irreversible=None
):
    return _ejecutar_mutacion_con_snapshot(
        pdf_path, pagina_idx, fn_mutacion, *args, tipo_irreversible=tipo_irreversible
    )

@eel.expose
def obtener_elementos_pagina(pdf_path, pagina_idx):
    """Devuelve imágenes y cuadros FreeText de la página indicada (0-based)."""
    target_path = _resolver_pdf_path(pdf_path)
    if not target_path or not os.path.exists(target_path):
        return {"success": False, "error": "Documento no encontrado.", "elementos": [], "puede_deshacer": False}
    with estado_app.lock_edicion_pdf:
        _asegurar_doc_para_ruta(target_path)
        res = _obtener_elementos_pagina(target_path, pagina_idx, doc_obj=estado_app.doc)
        res["puede_deshacer"] = puede_deshacer(target_path)
        return res

@eel.expose
def mover_elemento_pdf(pdf_path, pagina_idx, elemento, nuevo_bbox):
    """Mueve una imagen, cuadro FreeText o figura a `nuevo_bbox`."""
    if not isinstance(elemento, dict):
        return {"success": False, "error": "Elemento inválido."}
    tipo = elemento.get("tipo")
    if tipo == "imagen":
        return _ejecutar_mutacion_elemento(
            pdf_path, pagina_idx, _mover_imagen, elemento, nuevo_bbox, tipo_irreversible="elemento"
        )
    if tipo in ("freetext", "figura"):
        return _ejecutar_mutacion_elemento(
            pdf_path,
            pagina_idx,
            _mover_redimensionar_freetext,
            elemento,
            nuevo_bbox,
            tipo_irreversible=None if tipo == "freetext" else "elemento",
        )
    return {"success": False, "error": f"Tipo de elemento no soportado: {tipo}"}

@eel.expose
def redimensionar_elemento_pdf(pdf_path, pagina_idx, elemento, nuevo_bbox):
    """Redimensiona una imagen, cuadro FreeText o figura a `nuevo_bbox`."""
    if not isinstance(elemento, dict):
        return {"success": False, "error": "Elemento inválido."}
    tipo = elemento.get("tipo")
    if tipo == "imagen":
        return _ejecutar_mutacion_elemento(
            pdf_path,
            pagina_idx,
            _redimensionar_imagen,
            elemento,
            nuevo_bbox,
            tipo_irreversible="elemento",
        )
    if tipo in ("freetext", "figura"):
        return _ejecutar_mutacion_elemento(
            pdf_path,
            pagina_idx,
            _mover_redimensionar_freetext,
            elemento,
            nuevo_bbox,
            tipo_irreversible=None if tipo == "freetext" else "elemento",
        )
    return {"success": False, "error": f"Tipo de elemento no soportado: {tipo}"}

@eel.expose
def crear_figura_pdf_rpc(
    pdf_path,
    pagina_idx,
    x0,
    y0,
    x1,
    y1,
    tipo="rect",
    color_borde="#000000",
    color_relleno=None,
    grosor=2,
    opacidad=1.0,
):
    """Inserta una figura nativa (rectángulo o círculo/óvalo) en la página del PDF."""
    return _ejecutar_mutacion_elemento(
        pdf_path,
        pagina_idx,
        _crear_figura_pdf,
        x0,
        y0,
        x1,
        y1,
        tipo,
        color_borde,
        color_relleno,
        grosor,
        opacidad,
        tipo_irreversible="figura",
    )

@eel.expose
def editar_figura_pdf_rpc(
    pdf_path,
    pagina_idx,
    elemento,
    color_borde=None,
    color_relleno=None,
    grosor=None,
    opacidad=None,
):
    """Actualiza color de borde, relleno (o ninguno), grosor y opacidad de una figura existente."""
    return _ejecutar_mutacion_elemento(
        pdf_path,
        pagina_idx,
        _editar_figura_pdf,
        elemento,
        color_borde,
        color_relleno,
        grosor,
        opacidad,
        tipo_irreversible="figura",
    )

@eel.expose
def rotar_imagen_pdf(pdf_path, pagina_idx, elemento, angulo_grados, absoluto=False):
    """Rota una imagen (múltiplos de 90° o ángulo libre RGBA con transparencia)."""
    if not isinstance(elemento, dict) or elemento.get("tipo") != "imagen":
        return {"success": False, "error": "Solo las imágenes pueden rotarse."}
    return _ejecutar_mutacion_elemento(
        pdf_path,
        pagina_idx,
        _rotar_imagen,
        elemento,
        angulo_grados,
        bool(absoluto),
        tipo_irreversible="elemento",
    )

@eel.expose
def seleccionar_imagen_reemplazo():
    """Abre el diálogo nativo para seleccionar una imagen de reemplazo."""
    from backend.core.utils import dialogo_abrir_archivo_con_fallback

    filtro = (
        "Imágenes (*.png;*.jpg;*.jpeg;*.webp;*.bmp)\0"
        "*.png;*.jpg;*.jpeg;*.webp;*.bmp\0"
        "Todos los archivos (*.*)\0*.*\0\0"
    )
    return dialogo_abrir_archivo_con_fallback(
        titulo="Seleccionar imagen de reemplazo - LiraLoud",
        filtro_win32=filtro,
        file_types_webview=(
            "Imágenes (*.png;*.jpg;*.jpeg;*.webp;*.bmp)",
            "Todos los archivos (*.*)",
        ),
    )

@eel.expose
def reemplazar_imagen_pdf(pdf_path, pagina_idx, elemento, ruta_imagen=None):
    """Sustituye una imagen manteniendo exactamente su bbox actual."""
    if not isinstance(elemento, dict) or elemento.get("tipo") != "imagen":
        return {"success": False, "error": "Solo las imágenes pueden reemplazarse."}
    if ruta_imagen is None:
        ruta_imagen = seleccionar_imagen_reemplazo()
        if not ruta_imagen:
            return {"success": False, "cancelado": True}
    return _ejecutar_mutacion_elemento(
        pdf_path,
        pagina_idx,
        _reemplazar_imagen,
        elemento,
        ruta_imagen,
        tipo_irreversible="elemento",
    )

@eel.expose
def insertar_imagen_pdf_rpc(pdf_path, pagina_idx, ruta_imagen=None, bbox=None):
    """Inserta una imagen nueva en la página actual del PDF (con soporte de deshacer)."""
    if ruta_imagen is None:
        ruta_imagen = seleccionar_imagen_reemplazo()
        if not ruta_imagen:
            return {"success": False, "cancelado": True}
    return _ejecutar_mutacion_elemento(
        pdf_path,
        pagina_idx,
        _insertar_imagen_pdf,
        ruta_imagen,
        bbox,
        tipo_irreversible="elemento",
    )

@eel.expose
def recortar_zona_como_imagen_rpc(pdf_path, pagina_idx, x0, y0, x1, y1, duplicar=False):
    """Recorta una zona del PDF (diagrama/tabla) y la convierte en imagen movible con soporte Undo."""
    return _ejecutar_mutacion_elemento(
        pdf_path,
        pagina_idx,
        _recortar_zona_como_imagen_pdf,
        float(x0),
        float(y0),
        float(x1),
        float(y1),
        bool(duplicar),
        tipo_irreversible="elemento",
    )

@eel.expose
def cambiar_capa_elemento_rpc(pdf_path, pagina_idx, elemento, accion):
    """Cambia la capa (frente, subir, bajar, fondo) de una figura, cuadro de texto o imagen."""
    return _ejecutar_mutacion_elemento(
        pdf_path,
        pagina_idx,
        _cambiar_capa_elemento_pdf,
        elemento,
        accion,
        tipo_irreversible="elemento",
    )

@eel.expose
def eliminar_elemento_pdf(pdf_path, pagina_idx, elemento):
    """Elimina una imagen (instancia única) o cuadro FreeText del PDF."""
    if not isinstance(elemento, dict):
        return {"success": False, "error": "Elemento inválido."}
    tipo = elemento.get("tipo")
    if tipo == "imagen":
        return _ejecutar_mutacion_elemento(
            pdf_path, pagina_idx, _eliminar_imagen, elemento, tipo_irreversible="elemento"
        )
    if tipo in ("freetext", "figura"):
        return _ejecutar_mutacion_elemento(
            pdf_path, pagina_idx, _eliminar_freetext, elemento, tipo_irreversible="elemento"
        )
    return {"success": False, "error": f"Tipo de elemento no soportado: {tipo}"}

@eel.expose
def deshacer_edicion_pdf(pdf_path=None):
    """Restaura el último snapshot temporal del PDF (Ctrl + Z)."""
    target_path = _resolver_pdf_path(pdf_path)
    if not target_path:
        return {"success": False, "error": "No hay ningún documento PDF abierto.", "puede_deshacer": False}
    res = deshacer_snapshot(target_path, cerrar_reabrir_estado=True)
    if res.get("success") and res.get("pagina_idx") is not None:
        _invalidar_layout(res["pagina_idx"])
    return res

@eel.expose
def limpiar_historial_edicion_pdf(pdf_path=None):
    """Limpia los snapshots temporales del historial Undo."""
    limpiar_historial_pdf(pdf_path)
    return {"success": True}

@eel.expose
def listar_fuentes_editor():
    """Lista las fuentes instaladas (local/sistema) y descargables del catálogo para el editor PDF."""
    return _listar_fuentes_editor()

@eel.expose
def descargar_fuente_editor(nombre_familia):
    """Descarga una familia tipográfica oficial a recursos/fuentes/ y refresca la caché de fuentes."""
    with estado_app.lock_edicion_pdf:
        return _descargar_fuente_editor(nombre_familia)

@eel.expose
def buscar_fuentes_editor(consulta, limite=12):
    """Busca fuentes instaladas o en el catálogo/Google Fonts para el selector del editor PDF."""
    return _buscar_fuentes_editor(consulta, limite=limite)

@eel.expose
def sugerir_equivalente_descargable_editor(nombre_familia, flags=0):
    """Sugiere una alternativa métrica / descargable cuando una fuente no está en el sistema."""
    return _sugerir_equivalente_descargable_editor(nombre_familia, flags=flags)

@eel.expose
def obtener_fuente_local_css(nombre_familia):
    """Devuelve data URLs base64 de variantes descargadas en recursos/fuentes/ para @font-face en el popup."""
    return _obtener_fuente_local_css(nombre_familia)


@eel.expose
def obtener_estado_cambios_pdf():
    """Devuelve si el PDF activo tiene cambios irreversibles pendientes de confirmar."""
    return tiene_cambios_sin_guardar_pdf()


@eel.expose
def confirmar_guardado_pdf_rpc():
    """Confirma los cambios irreversibles actuales y descarta el respaldo shadow."""
    return confirmar_guardado_pdf()


@eel.expose
def descartar_cambios_pdf_rpc():
    """Restaura el PDF original byte a byte y revierte la memoria de traducción."""
    return descartar_cambios_pdf()


@eel.expose
def cerrar_aplicacion_confirmado():
    """Autoriza y ejecuta el cierre de la ventana principal tras confirmar el usuario."""
    return solicitar_cierre_confirmado()
