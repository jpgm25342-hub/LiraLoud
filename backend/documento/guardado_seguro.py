import atexit
import os
import shutil
import tempfile
import threading
import pymupdf as fitz

from backend.core.estado_global import estado_app
from backend.documento.historial_pdf import limpiar_historial_pdf
from backend.documento.traduccion_pdf.memoria import (
    obtener_snapshot_memoria_pdf,
    restaurar_snapshot_memoria_pdf,
)

_lock_guardado = threading.Lock()
_respaldos_pendientes: dict[str, dict] = {}
_ventana_principal = None
_cierre_confirmado = False


def _clave_doc(pdf_path: str | None) -> str:
    if not pdf_path:
        return ""
    return os.path.normcase(os.path.abspath(str(pdf_path)))


def _resolver_ruta_activa(pdf_path: str | None) -> str:
    if pdf_path:
        return os.path.abspath(str(pdf_path))
    ruta = getattr(estado_app, "ruta_pdf_actual", "") or ""
    if ruta:
        return os.path.abspath(str(ruta))
    doc = getattr(estado_app, "doc", None)
    nombre = getattr(doc, "name", "") if doc else ""
    return os.path.abspath(str(nombre)) if nombre else ""


def _eliminar_dir_seguro(carpeta: str) -> None:
    if carpeta and os.path.isdir(carpeta):
        shutil.rmtree(carpeta, ignore_errors=True)


def _crear_entrada_respaldo(ruta_abs: str, ruta_memoria=None) -> dict:
    temp_dir = tempfile.mkdtemp(prefix="liraloud_safe_")
    baseline_path = os.path.join(temp_dir, "baseline.pdf")
    shutil.copy2(ruta_abs, baseline_path)
    return {
        "ruta": ruta_abs,
        "temp_dir": temp_dir,
        "baseline_path": baseline_path,
        "memoria_snapshot": obtener_snapshot_memoria_pdf(ruta_abs, ruta_memoria=ruta_memoria),
        "cantidad": 0,
        "tipos": [],
    }


def preparar_respaldo_irreversible(pdf_path: str | None, ruta_memoria=None) -> bool:
    """Captura una copia shadow del PDF y su memoria de traducción antes de un cambio irreversible."""
    ruta_abs = _resolver_ruta_activa(pdf_path)
    if not ruta_abs or not os.path.exists(ruta_abs):
        return False
    clave = _clave_doc(ruta_abs)
    with _lock_guardado:
        if clave not in _respaldos_pendientes:
            _respaldos_pendientes[clave] = _crear_entrada_respaldo(ruta_abs, ruta_memoria=ruta_memoria)
        return True


def marcar_cambio_irreversible(pdf_path: str | None, tipo_cambio: str, ruta_memoria=None) -> None:
    """Registra un cambio irreversible pendiente de confirmación para pdf_path."""
    ruta_abs = _resolver_ruta_activa(pdf_path)
    if not ruta_abs or not os.path.exists(ruta_abs):
        return
    clave = _clave_doc(ruta_abs)
    with _lock_guardado:
        if clave not in _respaldos_pendientes:
            _respaldos_pendientes[clave] = _crear_entrada_respaldo(ruta_abs, ruta_memoria=ruta_memoria)
        entrada = _respaldos_pendientes[clave]
        entrada["cantidad"] += 1
        if tipo_cambio and tipo_cambio not in entrada["tipos"]:
            entrada["tipos"].append(tipo_cambio)


def tiene_cambios_sin_guardar_pdf(pdf_path: str | None = None) -> dict:
    """Devuelve el estado de cambios irreversibles pendientes para el PDF activo o indicado."""
    ruta_abs = _resolver_ruta_activa(pdf_path)
    clave = _clave_doc(ruta_abs)
    with _lock_guardado:
        entrada = _respaldos_pendientes.get(clave)
        if not entrada or entrada.get("cantidad", 0) <= 0:
            return {"pendiente": False, "ruta": ruta_abs, "cantidad": 0, "tipos": []}
        return {
            "pendiente": True,
            "ruta": entrada["ruta"],
            "cantidad": entrada["cantidad"],
            "tipos": list(entrada["tipos"]),
        }


def confirmar_guardado_pdf(pdf_path: str | None = None) -> dict:
    """Confirma los cambios actuales eliminando el respaldo shadow."""
    ruta_abs = _resolver_ruta_activa(pdf_path)
    clave = _clave_doc(ruta_abs)
    with _lock_guardado:
        entrada = _respaldos_pendientes.pop(clave, None)
    if entrada:
        _eliminar_dir_seguro(entrada.get("temp_dir", ""))
    return {"success": True}


def _cerrar_doc_si_coincide(clave_objetivo: str) -> None:
    doc = getattr(estado_app, "doc", None)
    if not doc:
        return
    ruta_doc = _clave_doc(getattr(doc, "name", "") or getattr(estado_app, "ruta_pdf_actual", ""))
    if ruta_doc == clave_objetivo:
        try:
            doc.close()
        except Exception:
            pass
        estado_app.doc = None


def _reabrir_doc_si_coincide(ruta_abs: str, clave_objetivo: str) -> None:
    ruta_actual = _clave_doc(getattr(estado_app, "ruta_pdf_actual", ""))
    if ruta_actual == clave_objetivo and os.path.exists(ruta_abs):
        estado_app.doc = fitz.open(ruta_abs)


def _restaurar_archivo_atomico(baseline_path: str, destino_path: str) -> None:
    carpeta = os.path.dirname(os.path.abspath(destino_path)) or "."
    fd, tmp_path = tempfile.mkstemp(prefix=".lira_restore_", suffix=".tmp", dir=carpeta)
    os.close(fd)
    try:
        shutil.copy2(baseline_path, tmp_path)
        shutil.move(tmp_path, destino_path)
    except Exception:
        if os.path.exists(tmp_path):
            try:
                os.remove(tmp_path)
            except OSError:
                pass
        raise


def descartar_cambios_pdf(pdf_path: str | None = None, ruta_memoria=None) -> dict:
    """Restaura el PDF original byte a byte y revierte la memoria de traducción."""
    ruta_abs = _resolver_ruta_activa(pdf_path)
    clave = _clave_doc(ruta_abs)
    with _lock_guardado:
        entrada = _respaldos_pendientes.pop(clave, None)
    if not entrada:
        return {"success": True, "restaurado": False}

    try:
        with estado_app.lock_edicion_pdf:
            _cerrar_doc_si_coincide(clave)
            _restaurar_archivo_atomico(entrada["baseline_path"], ruta_abs)
            restaurar_snapshot_memoria_pdf(
                ruta_abs, entrada.get("memoria_snapshot"), ruta_memoria=ruta_memoria
            )
            limpiar_historial_pdf(ruta_abs)
            _reabrir_doc_si_coincide(ruta_abs, clave)
        return {"success": True, "restaurado": True}
    finally:
        _eliminar_dir_seguro(entrada.get("temp_dir", ""))


def limpiar_respaldo_pdf(pdf_path: str | None = None) -> None:
    """Limpia los directorios temporales de respaldo para pdf_path o para todos los documentos."""
    with _lock_guardado:
        if pdf_path is None:
            entradas = list(_respaldos_pendientes.values())
            _respaldos_pendientes.clear()
        else:
            entrada = _respaldos_pendientes.pop(_clave_doc(pdf_path), None)
            entradas = [entrada] if entrada else []
    for entrada in entradas:
        _eliminar_dir_seguro(entrada.get("temp_dir", ""))


def registrar_ventana_principal(ventana) -> None:
    """Registra la ventana principal de pywebview para coordinar el cierre confirmado."""
    global _ventana_principal, _cierre_confirmado
    _ventana_principal = ventana
    _cierre_confirmado = False


def puede_cerrar_ventana_ahora() -> bool:
    """Indica si el cierre ya fue confirmado explícitamente por el usuario."""
    return _cierre_confirmado


def solicitar_cierre_confirmado() -> bool:
    """Marca el cierre como confirmado y destruye la ventana principal si existe."""
    global _cierre_confirmado
    _cierre_confirmado = True
    if _ventana_principal is not None:
        try:
            _ventana_principal.destroy()
        except Exception:
            pass
    return True


atexit.register(limpiar_respaldo_pdf)
