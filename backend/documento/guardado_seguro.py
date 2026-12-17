import atexit
import hashlib
import json
import os
import shutil
import tempfile
import threading
import time
import pymupdf as fitz

from backend.core.estado_global import estado_app
from backend.documento.historial_pdf import limpiar_historial_pdf
from backend.documento.traduccion_pdf import memoria as _memoria_trad

RUTA_JOURNAL_GUARDADO_SEGURO = os.path.abspath(
    os.path.join("lira_db", "guardado_seguro_pendientes")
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


def _dir_journal_doc(clave: str) -> str:
    digest = hashlib.sha256(clave.encode("utf-8")).hexdigest()[:24]
    return os.path.join(RUTA_JOURNAL_GUARDADO_SEGURO, digest)


def _escribir_manifest_atomico(carpeta: str, entrada: dict) -> None:
    os.makedirs(carpeta, exist_ok=True)
    payload = {
        "ruta": entrada["ruta"],
        "baseline_path": entrada["baseline_path"],
        "ruta_memoria": entrada.get("ruta_memoria"),
        "memoria_snapshot": entrada.get("memoria_snapshot"),
        "cantidad": int(entrada.get("cantidad", 0)),
        "tipos": list(entrada.get("tipos", [])),
        "updated_at": time.time(),
    }
    manifest_path = os.path.join(carpeta, "manifest.json")
    tmp_path = os.path.join(carpeta, "manifest.json.tmp")
    with open(tmp_path, "w", encoding="utf-8") as fh:
        json.dump(payload, fh, ensure_ascii=False, indent=2)
    os.replace(tmp_path, manifest_path)


def _crear_entrada_respaldo(ruta_abs: str, ruta_memoria=None) -> dict:
    clave = _clave_doc(ruta_abs)
    carpeta = _dir_journal_doc(clave)
    os.makedirs(carpeta, exist_ok=True)
    baseline_path = os.path.join(carpeta, "baseline.pdf")
    shutil.copy2(ruta_abs, baseline_path)
    ruta_mem_efectiva = (
        os.path.abspath(str(ruta_memoria))
        if ruta_memoria is not None
        else os.path.abspath(str(_memoria_trad.RUTA_MEMORIA_TRADUCCION))
    )
    entrada = {
        "ruta": ruta_abs,
        "temp_dir": carpeta,
        "baseline_path": baseline_path,
        "ruta_memoria": ruta_mem_efectiva,
        "memoria_snapshot": _memoria_trad.obtener_snapshot_memoria_pdf(
            ruta_abs, ruta_memoria=ruta_mem_efectiva
        ),
        "cantidad": 0,
        "tipos": [],
    }
    _escribir_manifest_atomico(carpeta, entrada)
    return entrada


def preparar_respaldo_irreversible(pdf_path: str | None, ruta_memoria=None) -> bool:
    """Captura una copia shadow persistente del PDF y su memoria antes de un cambio irreversible."""
    ruta_abs = _resolver_ruta_activa(pdf_path)
    if not ruta_abs or not os.path.exists(ruta_abs):
        return False
    clave = _clave_doc(ruta_abs)
    with _lock_guardado:
        if clave not in _respaldos_pendientes:
            _respaldos_pendientes[clave] = _crear_entrada_respaldo(
                ruta_abs, ruta_memoria=ruta_memoria
            )
        return True


def marcar_cambio_irreversible(pdf_path: str | None, tipo_cambio: str, ruta_memoria=None) -> None:
    """Registra un cambio irreversible pendiente de confirmación para pdf_path y lo persiste."""
    ruta_abs = _resolver_ruta_activa(pdf_path)
    if not ruta_abs or not os.path.exists(ruta_abs):
        return
    clave = _clave_doc(ruta_abs)
    with _lock_guardado:
        if clave not in _respaldos_pendientes:
            _respaldos_pendientes[clave] = _crear_entrada_respaldo(
                ruta_abs, ruta_memoria=ruta_memoria
            )
        entrada = _respaldos_pendientes[clave]
        entrada["cantidad"] += 1
        if tipo_cambio and tipo_cambio not in entrada["tipos"]:
            entrada["tipos"].append(tipo_cambio)
        _escribir_manifest_atomico(entrada["temp_dir"], entrada)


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
    """Confirma los cambios actuales eliminando el respaldo shadow y su journal."""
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
        os.replace(tmp_path, destino_path)
    except Exception:
        if os.path.exists(tmp_path):
            try:
                os.remove(tmp_path)
            except OSError:
                pass
        raise


def _restaurar_entrada_respaldo(entrada: dict, reabrir: bool = True, ruta_memoria=None) -> bool:
    ruta_abs = entrada.get("ruta", "")
    baseline_path = entrada.get("baseline_path", "")
    temp_dir = entrada.get("temp_dir", "")
    if not ruta_abs or not baseline_path or not os.path.exists(baseline_path):
        _eliminar_dir_seguro(temp_dir)
        return False

    clave = _clave_doc(ruta_abs)
    ruta_mem = ruta_memoria if ruta_memoria is not None else entrada.get("ruta_memoria")
    try:
        with estado_app.lock_edicion_pdf:
            _cerrar_doc_si_coincide(clave)
            _restaurar_archivo_atomico(baseline_path, ruta_abs)
            _memoria_trad.restaurar_snapshot_memoria_pdf(
                ruta_abs, entrada.get("memoria_snapshot"), ruta_memoria=ruta_mem
            )
            limpiar_historial_pdf(ruta_abs)
            if reabrir:
                _reabrir_doc_si_coincide(ruta_abs, clave)
        return True
    finally:
        _eliminar_dir_seguro(temp_dir)


def descartar_cambios_pdf(pdf_path: str | None = None, ruta_memoria=None) -> dict:
    """Restaura el PDF original byte a byte y revierte la memoria de traducción."""
    ruta_abs = _resolver_ruta_activa(pdf_path)
    clave = _clave_doc(ruta_abs)
    with _lock_guardado:
        entrada = _respaldos_pendientes.pop(clave, None)
    if not entrada:
        return {"success": True, "restaurado": False}
    restaurado = _restaurar_entrada_respaldo(entrada, reabrir=True, ruta_memoria=ruta_memoria)
    return {"success": True, "restaurado": restaurado}


def restaurar_respaldos_sin_confirmar() -> int:
    """Revierte todos los respaldos en memoria aún sin confirmar (cierre forzado o atexit)."""
    with _lock_guardado:
        entradas = list(_respaldos_pendientes.values())
        _respaldos_pendientes.clear()
    restaurados = 0
    for entrada in entradas:
        if entrada.get("cantidad", 0) > 0:
            if _restaurar_entrada_respaldo(entrada, reabrir=False):
                restaurados += 1
        else:
            _eliminar_dir_seguro(entrada.get("temp_dir", ""))
    return restaurados


def _leer_manifest_seguro(carpeta: str) -> dict | None:
    manifest_path = os.path.join(carpeta, "manifest.json")
    if not os.path.isfile(manifest_path):
        return None
    try:
        with open(manifest_path, "r", encoding="utf-8") as fh:
            data = json.load(fh)
        return data if isinstance(data, dict) else None
    except Exception:
        return None


def _procesar_carpeta_journal(carpeta: str, activos: set[str], clave_filtro: str) -> int:
    data = _leer_manifest_seguro(carpeta)
    if not data:
        _eliminar_dir_seguro(carpeta)
        return 0
    clave = _clave_doc(data.get("ruta"))
    if not clave or clave in activos:
        return 0
    if clave_filtro and clave != clave_filtro:
        return 0
    if int(data.get("cantidad", 0)) <= 0:
        _eliminar_dir_seguro(carpeta)
        return 0
    entrada = {**data, "temp_dir": carpeta}
    return 1 if _restaurar_entrada_respaldo(entrada, reabrir=False) else 0


def recuperar_respaldos_pendientes_en_disco(ruta_objetivo: str | None = None) -> int:
    """Recupera PDFs tras un cierre abrupto o apagón restaurando sus baselines del journal en disco."""
    base_dir = RUTA_JOURNAL_GUARDADO_SEGURO
    if not base_dir or not os.path.isdir(base_dir):
        return 0
    clave_filtro = _clave_doc(ruta_objetivo) if ruta_objetivo else ""
    with _lock_guardado:
        activos = set(_respaldos_pendientes.keys())

    recuperados = 0
    for nombre in os.listdir(base_dir):
        carpeta = os.path.join(base_dir, nombre)
        if os.path.isdir(carpeta):
            recuperados += _procesar_carpeta_journal(carpeta, activos, clave_filtro)
    return recuperados


def limpiar_respaldo_pdf(pdf_path: str | None = None) -> None:
    """Limpia los directorios de respaldo en memoria/disco sin restaurar (solo para pruebas o limpieza)."""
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


atexit.register(restaurar_respaldos_sin_confirmar)
