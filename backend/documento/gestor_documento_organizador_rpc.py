import ctypes
import gc
import os
import sys
import pymupdf as fitz
import webview

from backend.core.estado_global import estado_app
from backend.core.logger_config import logger
from backend.core.webview_bridge import eel, puente_webview
from backend.documento.edicion_pdf import asegurar_permiso_escritura
from backend.documento.gestor_documento_export_rpc import _dialogo_guardar_pdf_nativo
from backend.documento.gestor_documento_layout_rpc import _ruta_cache_layout
from backend.documento.guardado_seguro import (
    marcar_cambio_irreversible,
    preparar_respaldo_irreversible,
)
from backend.documento.historial_pdf import limpiar_historial_pdf
from backend.documento.organizador_pdf import (
    _limpiar_archivo_temp,
    asegurar_extension_pdf,
    construir_pdf_reordenado,
    construir_pdf_reordenado_en_temp,
    construir_pdf_unido_en_temp,
    juntar_pdfs_en_archivo,
    limpiar_layouts_paginas_reordenadas,
    obtener_info_pdf_para_unir,
    parsear_buffer_multiselect_win32,
    renderizar_miniatura_pagina,
    validar_orden_indices,
)


def _dialogo_seleccionar_pdfs_win32() -> tuple[bool, list[str]]:
    if sys.platform != "win32":
        return False, []

    class OPENFILENAMEW(ctypes.Structure):
        _fields_ = [
            ("lStructSize", ctypes.c_uint32),
            ("hwndOwner", ctypes.c_void_p),
            ("hInstance", ctypes.c_void_p),
            ("lpstrFilter", ctypes.c_wchar_p),
            ("lpstrCustomFilter", ctypes.c_wchar_p),
            ("nMaxCustFilter", ctypes.c_uint32),
            ("nFilterIndex", ctypes.c_uint32),
            ("lpstrFile", ctypes.c_void_p),
            ("nMaxFile", ctypes.c_uint32),
            ("lpstrFileTitle", ctypes.c_void_p),
            ("nMaxFileTitle", ctypes.c_uint32),
            ("lpstrInitialDir", ctypes.c_wchar_p),
            ("lpstrTitle", ctypes.c_wchar_p),
            ("Flags", ctypes.c_uint32),
            ("nFileOffset", ctypes.c_uint16),
            ("nFileExtension", ctypes.c_uint16),
            ("lpstrDefExt", ctypes.c_wchar_p),
            ("lCustData", ctypes.c_void_p),
            ("lpfnHook", ctypes.c_void_p),
            ("lpTemplateName", ctypes.c_wchar_p),
            ("pvReserved", ctypes.c_void_p),
            ("dwReserved", ctypes.c_uint32),
            ("FlagsEx", ctypes.c_uint32),
        ]

    buffer_size = 65536
    buf = ctypes.create_unicode_buffer(buffer_size)
    ofn = OPENFILENAMEW()
    ofn.lStructSize = ctypes.sizeof(OPENFILENAMEW)
    ofn.lpstrFilter = "Archivos PDF (*.pdf)\x00*.pdf\x00\x00"
    ofn.lpstrFile = ctypes.cast(buf, ctypes.c_void_p)
    ofn.nMaxFile = buffer_size
    ofn.lpstrTitle = "Seleccionar archivos PDF"
    # ALLOWMULTISELECT | EXPLORER | FILEMUSTEXIST | PATHMUSTEXIST | NOCHANGEDIR
    ofn.Flags = 0x00000200 | 0x00080000 | 0x00001000 | 0x00000800 | 0x00000008
    try:
        ofn.hwndOwner = ctypes.windll.user32.GetForegroundWindow()
    except Exception:
        ofn.hwndOwner = None

    if not ctypes.windll.comdlg32.GetOpenFileNameW(ctypes.byref(ofn)):
        return True, []
    raw = ctypes.wstring_at(buf, buffer_size)
    return True, parsear_buffer_multiselect_win32(raw)


def _dialogo_seleccionar_pdfs_pywebview() -> list[str]:
    ventana = getattr(puente_webview, "ventana", None)
    if not ventana:
        return []
    try:
        resultado = ventana.create_file_dialog(
            webview.OPEN_DIALOG,
            allow_multiple=True,
            file_types=("Archivos PDF (*.pdf)",),
        )
        if not resultado:
            return []
        return [str(r) for r in resultado if r]
    except Exception as exc:
        logger.warning(f"Error en diálogo pywebview múltiple: {exc}")
        return []


def _recolectar_infos_pdfs(rutas: list[str]) -> tuple[list[dict], list[str]]:
    archivos = []
    omitidos = []
    for ruta in rutas:
        try:
            archivos.append(obtener_info_pdf_para_unir(ruta))
        except Exception as exc:
            logger.warning(f"PDF omitido en selección múltiple ({ruta}): {exc}")
            omitidos.append(os.path.basename(str(ruta)))
    return archivos, omitidos


@eel.expose
def seleccionar_pdfs_multiples():
    try:
        soportado, rutas = _dialogo_seleccionar_pdfs_win32()
        if not soportado:
            rutas = _dialogo_seleccionar_pdfs_pywebview()
        if not rutas:
            return {"ok": True, "cancelado": True, "archivos": []}

        archivos, omitidos = _recolectar_infos_pdfs(rutas)
        if not archivos and omitidos:
            return {
                "ok": False,
                "cancelado": False,
                "archivos": [],
                "error": f"No se pudo abrir ningún PDF válido ({', '.join(omitidos)}).",
            }
        return {"ok": True, "cancelado": False, "archivos": archivos}
    except Exception as exc:
        logger.error(f"Error en seleccionar_pdfs_multiples: {exc}")
        return {"ok": False, "error": str(exc), "archivos": []}


def _es_ruta_pdf_activa(ruta: str) -> bool:
    ruta_activa = getattr(estado_app, "ruta_pdf_actual", "") or ""
    if not ruta_activa:
        return False
    if not ruta:
        return True
    return os.path.normcase(os.path.abspath(ruta)) == os.path.normcase(
        os.path.abspath(ruta_activa)
    )


@eel.expose
def obtener_info_pdf_organizador(ruta=""):
    try:
        ruta_obj = str(ruta or "").strip() or (getattr(estado_app, "ruta_pdf_actual", "") or "")
        if not ruta_obj:
            return {"ok": False, "error": "No hay ningún PDF abierto o seleccionado."}
        info = obtener_info_pdf_para_unir(ruta_obj)
        return {"ok": True, "archivo": info}
    except Exception as exc:
        return {"ok": False, "error": str(exc)}


def _renderizar_lote_paginas(doc, inicio: int, cantidad: int) -> list[dict]:
    total = len(doc)
    inicio_seguro = max(0, int(inicio))
    fin_seguro = min(total, inicio_seguro + max(1, int(cantidad)))
    paginas = []
    for idx in range(inicio_seguro, fin_seguro):
        mini, ancho, alto = renderizar_miniatura_pagina(doc[idx], ancho_objetivo=180)
        paginas.append(
            {
                "indice": idx,
                "numero": idx + 1,
                "miniatura": mini,
                "ancho": ancho,
                "alto": alto,
            }
        )
    return paginas


def _leer_lote_miniaturas(ruta_limpia: str, inicio: int, cantidad: int):
    if _es_ruta_pdf_activa(ruta_limpia) and estado_app.doc is not None:
        with estado_app.lock_edicion_pdf:
            return (
                estado_app.ruta_pdf_actual,
                len(estado_app.doc),
                _renderizar_lote_paginas(estado_app.doc, inicio, cantidad),
            )
    ruta_real = ruta_limpia or (getattr(estado_app, "ruta_pdf_actual", "") or "")
    if not ruta_real or not os.path.isfile(ruta_real):
        raise FileNotFoundError("Archivo PDF no encontrado.")
    doc = fitz.open(ruta_real)
    try:
        return ruta_real, len(doc), _renderizar_lote_paginas(doc, inicio, cantidad)
    finally:
        doc.close()


@eel.expose
def obtener_miniaturas_organizador(ruta="", inicio=0, cantidad=24):
    try:
        ruta_real, total, paginas = _leer_lote_miniaturas(
            str(ruta or "").strip(), inicio, cantidad
        )
        return {
            "ok": True,
            "ruta": ruta_real,
            "nombre": os.path.basename(ruta_real),
            "total_paginas": total,
            "inicio": max(0, int(inicio)),
            "paginas": paginas,
        }
    except Exception as exc:
        logger.error(f"Error en obtener_miniaturas_organizador: {exc}")
        return {"ok": False, "error": str(exc)}


@eel.expose
def juntar_pdfs_como_copia(rutas_ordenadas):
    try:
        if not isinstance(rutas_ordenadas, list) or len(rutas_ordenadas) < 2:
            return {"ok": False, "error": "Se requieren al menos 2 archivos PDF para juntar."}

        base = os.path.splitext(os.path.basename(str(rutas_ordenadas[0])))[0] or "documento"
        ruta_destino = _dialogo_guardar_pdf_nativo(nombre_sugerido=f"{base}_unido.pdf")
        if not ruta_destino:
            return {"ok": True, "cancelado": True}

        res = juntar_pdfs_en_archivo(rutas_ordenadas, asegurar_extension_pdf(ruta_destino))
        return {
            "ok": True,
            "cancelado": False,
            "ruta": res["ruta"],
            "total_paginas": res["total_paginas"],
            "archivos_unidos": res["archivos_unidos"],
        }
    except Exception as exc:
        logger.error(f"Error en juntar_pdfs_como_copia: {exc}")
        return {"ok": False, "error": str(exc)}


def _eliminar_cache_layout_disco(ruta_actual: str) -> None:
    try:
        ruta_cache = _ruta_cache_layout(ruta_actual)
        if ruta_cache and os.path.exists(ruta_cache):
            os.remove(ruta_cache)
    except OSError:
        pass


def _limpiar_caches_post_reemplazo(
    ruta_actual: str, orden_indices: list[int] | None = None
) -> None:
    estado_app.cache_estructura_layout = {}
    estado_app.layouts_por_pagina = {}
    estado_app.layout_lookahead_token = getattr(estado_app, "layout_lookahead_token", 0) + 1
    limpiar_historial_pdf()
    limpiar_layouts_paginas_reordenadas(ruta_actual, orden_indices=orden_indices)


def _reemplazar_pdf_actual_atomico(ruta_actual: str, tmp_path: str) -> None:
    if estado_app.doc is not None:
        try:
            estado_app.doc.close()
        except Exception:
            pass
        estado_app.doc = None
        gc.collect()

    try:
        asegurar_permiso_escritura(ruta_actual)
        os.replace(tmp_path, ruta_actual)
    except Exception:
        _limpiar_archivo_temp(tmp_path)
        raise
    finally:
        if os.path.exists(ruta_actual):
            estado_app.doc = fitz.open(ruta_actual)


@eel.expose
def aplicar_fusion_pdf_actual(rutas_ordenadas):
    ruta_actual = getattr(estado_app, "ruta_pdf_actual", "") or ""
    if not ruta_actual or estado_app.doc is None:
        return {"ok": False, "error": "No hay ningún PDF abierto actualmente."}

    try:
        with estado_app.lock_edicion_pdf:
            preparar_respaldo_irreversible(ruta_actual)
            directorio = os.path.dirname(os.path.abspath(ruta_actual))
            tmp_path, total_paginas, archivos_unidos = construir_pdf_unido_en_temp(
                rutas_ordenadas, directorio
            )
            _eliminar_cache_layout_disco(ruta_actual)
            _reemplazar_pdf_actual_atomico(ruta_actual, tmp_path)
            _limpiar_caches_post_reemplazo(ruta_actual, orden_indices=None)
            marcar_cambio_irreversible(ruta_actual, "fusion")

        return {
            "ok": True,
            "ruta": ruta_actual,
            "total_paginas": total_paginas,
            "archivos_unidos": archivos_unidos,
        }
    except Exception as exc:
        logger.error(f"Error en aplicar_fusion_pdf_actual: {exc}")
        return {"ok": False, "error": str(exc)}


@eel.expose
def guardar_orden_paginas_como_copia(ruta_origen, orden_indices):
    try:
        origen = str(ruta_origen or "").strip() or (getattr(estado_app, "ruta_pdf_actual", "") or "")
        if not origen or not os.path.isfile(origen):
            return {"ok": False, "error": "Archivo PDF de origen no encontrado."}

        doc = fitz.open(origen)
        try:
            indices_validos = validar_orden_indices(orden_indices, len(doc))
        finally:
            doc.close()

        base = os.path.splitext(os.path.basename(origen))[0] or "documento"
        ruta_destino = _dialogo_guardar_pdf_nativo(nombre_sugerido=f"{base}_organizado.pdf")
        if not ruta_destino:
            return {"ok": True, "cancelado": True}

        total = construir_pdf_reordenado(
            origen, indices_validos, asegurar_extension_pdf(ruta_destino)
        )
        return {
            "ok": True,
            "cancelado": False,
            "ruta": asegurar_extension_pdf(ruta_destino),
            "total_paginas": total,
        }
    except Exception as exc:
        logger.error(f"Error en guardar_orden_paginas_como_copia: {exc}")
        return {"ok": False, "error": str(exc)}


@eel.expose
def aplicar_orden_paginas_pdf_actual(orden_indices):
    ruta_actual = getattr(estado_app, "ruta_pdf_actual", "") or ""
    if not ruta_actual or estado_app.doc is None:
        return {"ok": False, "error": "No hay ningún PDF abierto actualmente."}

    try:
        with estado_app.lock_edicion_pdf:
            indices_validos = validar_orden_indices(orden_indices, len(estado_app.doc))
            preparar_respaldo_irreversible(ruta_actual)
            directorio = os.path.dirname(os.path.abspath(ruta_actual))
            tmp_path, total_paginas = construir_pdf_reordenado_en_temp(
                ruta_actual, indices_validos, directorio
            )
            _eliminar_cache_layout_disco(ruta_actual)
            _reemplazar_pdf_actual_atomico(ruta_actual, tmp_path)
            _limpiar_caches_post_reemplazo(ruta_actual, orden_indices=indices_validos)
            marcar_cambio_irreversible(ruta_actual, "organizar")

        return {
            "ok": True,
            "ruta": ruta_actual,
            "total_paginas": total_paginas,
        }
    except Exception as exc:
        logger.error(f"Error en aplicar_orden_paginas_pdf_actual: {exc}")
        return {"ok": False, "error": str(exc)}
