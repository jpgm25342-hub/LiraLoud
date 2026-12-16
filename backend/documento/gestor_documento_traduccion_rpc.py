import threading
import time

from backend.core.estado_global import estado_app
from backend.core.webview_bridge import eel
from backend.documento.edicion_pdf import _guardar_documento_seguro
from backend.documento.gestor_documento_edicion_rpc import (
    _asegurar_doc_para_ruta,
    _ejecutar_full_save_seguro,
    _ejecutar_mutacion_con_snapshot,
    _invalidar_layout,
    _reabrir_estado_doc,
    _resolver_pdf_path,
)
from backend.documento.historial_pdf import registrar_snapshot
from backend.documento.traduccion_pdf import traducir_pagina_pdf

_evento_cancelar_traduccion_doc = threading.Event()
_lock_batch_traduccion = threading.Lock()
_batch_traduccion_activo = False


def formatear_eta_traduccion(paginas_restantes: int, seg_por_pagina: float) -> str:
    """Formatea el tiempo estimado restante para la traducción batch."""
    if paginas_restantes <= 0:
        return "Finalizando..."
    segundos = max(0.0, float(paginas_restantes) * float(seg_por_pagina))
    if segundos < 60:
        return f"~{int(segundos)}s"
    if segundos < 3600:
        mins = int(segundos // 60)
        segs = int(segundos % 60)
        return f"~{mins}m {segs}s"
    horas = int(segundos // 3600)
    mins = int((segundos % 3600) // 60)
    return f"~{horas}h {mins}m"


def _validar_parametros_traduccion(origen, destino):
    target_path = _resolver_pdf_path("")
    if not target_path:
        return None, {"success": False, "error": "No hay ningún PDF abierto."}
    dest = (destino or "").strip().lower()
    orig = (origen or "auto").strip().lower()
    if not dest or dest == "auto":
        return None, {"success": False, "error": "Idioma de destino inválido."}
    if orig != "auto" and orig == dest:
        return None, {"success": False, "error": "El idioma de origen y destino no pueden ser iguales."}
    return target_path, None


def _resolver_rango_batch(total_paginas, modo, desde, hasta):
    if total_paginas <= 0:
        return None, None, "El documento no tiene páginas."
    if modo == "todas":
        return 1, total_paginas, None
    inicio = max(1, int(desde or 1))
    fin = total_paginas if hasta is None else min(total_paginas, int(hasta))
    if inicio > fin:
        return None, None, "El rango de páginas es inválido."
    return inicio, fin, None


def _emitir_progreso_batch(actual, total, t_inicio, pagina_num):
    pct = round((actual / total) * 100, 1) if total > 0 else 100.0
    elapsed = max(0.01, time.monotonic() - t_inicio)
    seg_por_pag = elapsed / max(1, actual)
    eta = formatear_eta_traduccion(total - actual, seg_por_pag)
    try:
        eel.actualizar_progreso_traduccion_doc(actual, total, pct, eta, pagina_num)()
    except Exception:
        pass


def _emitir_fin_batch(completado, paginas_traducidas, error_msg):
    try:
        eel.finalizar_traduccion_documento(completado, paginas_traducidas, error_msg)()
    except Exception:
        pass


def _guardar_y_refrescar_batch(doc, target_path, paginas_tocadas):
    if not paginas_tocadas:
        return
    res_save = _guardar_documento_seguro(doc, target_path, doc)
    if res_save.get("error") == "NEEDS_FULL_SAVE":
        _ejecutar_full_save_seguro(target_path, {"success": True})
    _reabrir_estado_doc(target_path)
    for pag_idx in paginas_tocadas:
        _invalidar_layout(pag_idx)


def _traducir_paginas_batch(doc, target_path, inicio, fin, origen, destino, motor, t_inicio):
    paginas_tocadas = []
    total = (fin - inicio) + 1
    for idx_rel, pag_num in enumerate(range(inicio, fin + 1), start=1):
        if _evento_cancelar_traduccion_doc.is_set():
            break
        res = traducir_pagina_pdf(
            target_path,
            pag_num - 1,
            origen,
            destino,
            motor,
            doc_obj=doc,
            guardar=False,
        )
        if not res.get("success"):
            return paginas_tocadas, res.get("error") or f"Error traduciendo página {pag_num}"
        paginas_tocadas.append(pag_num - 1)
        _emitir_progreso_batch(idx_rel, total, t_inicio, pag_num)
    return paginas_tocadas, None


def _ejecutar_batch_traduccion(target_path, inicio, fin, origen, destino, motor):
    global _batch_traduccion_activo
    paginas_traducidas = 0
    error_msg = None
    completado = False
    t_inicio = time.monotonic()

    try:
        with estado_app.lock_edicion_pdf:
            doc = _asegurar_doc_para_ruta(target_path)
            if doc is None:
                raise RuntimeError("No se pudo abrir el documento PDF.")
            paginas_tocadas, error_msg = _traducir_paginas_batch(
                doc, target_path, inicio, fin, origen, destino, motor, t_inicio
            )
            paginas_traducidas = len(paginas_tocadas)
            _guardar_y_refrescar_batch(doc, target_path, paginas_tocadas)
        completado = not _evento_cancelar_traduccion_doc.is_set() and error_msg is None
    except Exception as exc:
        error_msg = str(exc)
    finally:
        with _lock_batch_traduccion:
            _batch_traduccion_activo = False
        _emitir_fin_batch(completado, paginas_traducidas, error_msg)


@eel.expose
def traducir_documento_pagina(pagina_num, origen="auto", destino="es", motor="hibrido"):
    """Traduce in-place una única página (1-based) del PDF abierto."""
    target_path, err = _validar_parametros_traduccion(origen, destino)
    if err:
        return err
    try:
        pagina_idx = int(pagina_num) - 1
    except (TypeError, ValueError):
        return {"success": False, "error": "Número de página inválido."}

    res = _ejecutar_mutacion_con_snapshot(
        target_path,
        pagina_idx,
        lambda *_, doc_obj=None: traducir_pagina_pdf(
            target_path,
            pagina_idx,
            origen,
            destino,
            motor,
            doc_obj=doc_obj,
        ),
        reabrir_siempre=True,
    )
    if res.get("success"):
        res["pagina"] = pagina_idx + 1
    return res


@eel.expose
def iniciar_traduccion_documento_batch(
    modo="todas",
    origen="auto",
    destino="es",
    motor="hibrido",
    desde=1,
    hasta=None,
):
    """Inicia la traducción batch (rango o todas las páginas) en segundo plano."""
    global _batch_traduccion_activo
    target_path, err = _validar_parametros_traduccion(origen, destino)
    if err:
        return err
    if modo not in ("rango", "todas"):
        return {"success": False, "error": "Modo de traducción inválido."}

    with _lock_batch_traduccion:
        if _batch_traduccion_activo:
            return {"success": False, "error": "Ya hay una traducción de documento en curso."}
        doc = _asegurar_doc_para_ruta(target_path)
        if doc is None:
            return {"success": False, "error": "No se pudo abrir el documento PDF."}
        inicio, fin, err_rango = _resolver_rango_batch(len(doc), modo, desde, hasta)
        if err_rango:
            return {"success": False, "error": err_rango}
        _evento_cancelar_traduccion_doc.clear()
        registrar_snapshot(target_path, pagina_idx=inicio - 1)
        _batch_traduccion_activo = True

    hilo = threading.Thread(
        target=_ejecutar_batch_traduccion,
        args=(target_path, inicio, fin, origen, destino, motor),
        daemon=True,
    )
    hilo.start()
    return {"success": True, "inicio": inicio, "fin": fin, "total": (fin - inicio) + 1}


@eel.expose
def cancelar_traduccion_documento():
    """Solicita la cancelación de la traducción batch en curso."""
    _evento_cancelar_traduccion_doc.set()
    return True
