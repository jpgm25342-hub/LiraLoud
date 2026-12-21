# LiraLoud
# Copyright 2026 José Pablo González Macías
# Licensed under the Apache License, Version 2.0

"""
Biblioteca reutilizable de efectos de sonido (SFX) para viñetas de Cómic/Manga.

Copia audios locales (.mp3, .wav, .ogg, .m4a, .flac) a `lira_db/sfx_comics/`
para poder reutilizarlos en cualquier viñeta y reproducirlos como data URLs en el visor.
"""

import base64
import os
import re
import shutil
from typing import Any, Dict, List, Optional

from backend.core.estado_global import estado_app
from backend.core.logger_config import logger
from backend.core.webview_bridge import eel

DIR_COMIC_SFX = os.path.join(estado_app.base_dir, "lira_db", "sfx_comics")
EXTENSIONES_SFX_VALIDAS = {".mp3", ".wav", ".ogg", ".m4a", ".flac"}
MIME_POR_EXT = {
    ".mp3": "audio/mpeg",
    ".wav": "audio/wav",
    ".ogg": "audio/ogg",
    ".m4a": "audio/mp4",
    ".flac": "audio/flac",
}
MAX_BYTES_SFX = 25 * 1024 * 1024  # 25 MB


def _sanitizar_nombre_archivo(nombre: str) -> str:
    base = os.path.basename(str(nombre or "").strip())
    raiz, ext = os.path.splitext(base)
    ext_low = ext.lower()
    if ext_low not in EXTENSIONES_SFX_VALIDAS:
        return ""
    limpio = re.sub(r"[^A-Za-z0-9ÁÉÍÓÚÜÑáéíóúüñ._ -]+", "_", raiz).strip(" ._")
    if not limpio:
        limpio = "efecto"
    return f"{limpio[:80]}{ext_low}"


def _resolver_ruta_segura(archivo: str) -> Optional[str]:
    nombre = os.path.basename(str(archivo or "").strip())
    if not nombre or nombre != str(archivo or "").strip():
        return None
    ext = os.path.splitext(nombre)[1].lower()
    if ext not in EXTENSIONES_SFX_VALIDAS:
        return None
    return os.path.join(DIR_COMIC_SFX, nombre)


def normalizar_audio_sfx_vinieta(raw: Any) -> Optional[Dict[str, Any]]:
    """Sanitiza un efecto SFX de viñeta: {archivo, nombre, volumen, paso}."""
    if not isinstance(raw, dict):
        return None
    archivo = os.path.basename(str(raw.get("archivo") or "").strip())
    ext = os.path.splitext(archivo)[1].lower()
    if not archivo or ext not in EXTENSIONES_SFX_VALIDAS:
        return None
    nombre = str(raw.get("nombre") or os.path.splitext(archivo)[0]).strip() or os.path.splitext(archivo)[0]
    try:
        volumen = float(raw.get("volumen", 0.7))
    except (TypeError, ValueError):
        volumen = 0.7
    try:
        paso = int(raw.get("paso", 1))
    except (TypeError, ValueError):
        paso = 1
    volumen = round(max(0.0, min(1.0, volumen)), 2)
    paso = max(1, min(20, paso))
    return {"archivo": archivo, "nombre": nombre[:80], "volumen": volumen, "paso": paso}


def normalizar_lista_audios_sfx(raw_lista: Any, raw_unico: Any = None) -> List[Dict[str, Any]]:
    """Sanitiza la lista de efectos SFX de una viñeta (retrocompatible con `audio_sfx` singular)."""
    items = raw_lista if isinstance(raw_lista, list) else ([raw_unico] if raw_unico else [])
    salida: List[Dict[str, Any]] = []
    for raw in items:
        norm = normalizar_audio_sfx_vinieta(raw)
        if norm is not None:
            salida.append(norm)
    salida.sort(key=lambda x: x["paso"])
    return salida


def normalizar_paso_voz(raw: Any) -> int:
    try:
        return max(1, min(20, int(raw)))
    except (TypeError, ValueError):
        return 1


def listar_audios_sfx_comic() -> List[Dict[str, Any]]:
    """Lista los archivos de efectos de sonido guardados en `lira_db/sfx_comics/`."""
    if not os.path.isdir(DIR_COMIC_SFX):
        return []
    salida: List[Dict[str, Any]] = []
    for nombre in sorted(os.listdir(DIR_COMIC_SFX), key=str.lower):
        ext = os.path.splitext(nombre)[1].lower()
        if ext not in EXTENSIONES_SFX_VALIDAS:
            continue
        ruta = os.path.join(DIR_COMIC_SFX, nombre)
        if not os.path.isfile(ruta):
            continue
        tam_kb = max(1, int(round(os.path.getsize(ruta) / 1024.0)))
        salida.append({
            "archivo": nombre,
            "nombre": os.path.splitext(nombre)[0],
            "tamano_kb": tam_kb,
        })
    return salida


def _elegir_destino_unico(nombre_limpio: str) -> str:
    raiz, ext = os.path.splitext(nombre_limpio)
    candidato = os.path.join(DIR_COMIC_SFX, nombre_limpio)
    contador = 2
    while os.path.exists(candidato):
        candidato = os.path.join(DIR_COMIC_SFX, f"{raiz}_{contador}{ext}")
        contador += 1
    return candidato


def importar_audio_sfx_comic(ruta_origen: str) -> Dict[str, Any]:
    """Valida y copia un audio local a la biblioteca reutilizable `lira_db/sfx_comics/`."""
    if not ruta_origen or not os.path.isfile(ruta_origen):
        return {"ok": False, "error": "Archivo de audio no encontrado"}
    nombre_limpio = _sanitizar_nombre_archivo(ruta_origen)
    if not nombre_limpio:
        return {"ok": False, "error": "Formato no soportado (usa .mp3, .wav, .ogg, .m4a o .flac)"}
    if os.path.getsize(ruta_origen) > MAX_BYTES_SFX:
        return {"ok": False, "error": "El archivo supera el límite de 25 MB"}

    try:
        os.makedirs(DIR_COMIC_SFX, exist_ok=True)
        destino = _elegir_destino_unico(nombre_limpio)
        tmp = f"{destino}.tmp"
        shutil.copy2(ruta_origen, tmp)
        os.replace(tmp, destino)
        archivo_final = os.path.basename(destino)
        return {
            "ok": True,
            "archivo": archivo_final,
            "nombre": os.path.splitext(archivo_final)[0],
            "audios": listar_audios_sfx_comic(),
        }
    except Exception as e:
        logger.warning(f"[COMIC_SFX] Error importando audio SFX: {e}")
        return {"ok": False, "error": str(e)}


def obtener_audio_sfx_data_url(archivo: str) -> Dict[str, Any]:
    """Lee un audio de la biblioteca SFX y lo devuelve como data URL base64."""
    ruta = _resolver_ruta_segura(archivo)
    if not ruta or not os.path.isfile(ruta):
        return {"ok": False, "error": "Audio SFX no encontrado en la biblioteca"}
    try:
        ext = os.path.splitext(ruta)[1].lower()
        mime = MIME_POR_EXT.get(ext, "audio/mpeg")
        with open(ruta, "rb") as f:
            b64 = base64.b64encode(f.read()).decode("utf-8")
        return {"ok": True, "archivo": os.path.basename(ruta), "data_url": f"data:{mime};base64,{b64}"}
    except Exception as e:
        logger.warning(f"[COMIC_SFX] Error leyendo audio SFX {archivo}: {e}")
        return {"ok": False, "error": str(e)}


def eliminar_audio_sfx_biblioteca(archivo: str) -> Dict[str, Any]:
    """Elimina un audio de la biblioteca reutilizable `lira_db/sfx_comics/`."""
    ruta = _resolver_ruta_segura(archivo)
    if not ruta or not os.path.isfile(ruta):
        return {"ok": False, "error": "Audio SFX no encontrado"}
    try:
        os.remove(ruta)
        return {"ok": True, "audios": listar_audios_sfx_comic()}
    except Exception as e:
        logger.warning(f"[COMIC_SFX] Error eliminando audio SFX {archivo}: {e}")
        return {"ok": False, "error": str(e)}


@eel.expose
def listar_audios_sfx_comic_rpc():
    return {"ok": True, "audios": listar_audios_sfx_comic()}


@eel.expose
def seleccionar_e_importar_audio_sfx_comic():
    from backend.core.utils import dialogo_abrir_archivo_con_fallback

    filtro = (
        "Archivos de audio (*.mp3, *.wav, *.ogg, *.m4a, *.flac)\0"
        "*.mp3;*.wav;*.ogg;*.m4a;*.flac\0"
        "Todos los archivos (*.*)\0*.*\0\0"
    )
    ruta = dialogo_abrir_archivo_con_fallback(
        titulo="Seleccionar efecto de sonido - LiraLoud",
        filtro_win32=filtro,
        file_types_webview=(
            "Archivos de audio (*.mp3;*.wav;*.ogg;*.m4a;*.flac)",
            "Todos los archivos (*.*)",
        ),
        log_prefix="Fallback diálogo audio SFX",
    )
    if not ruta:
        return {"ok": False, "cancelado": True}
    return importar_audio_sfx_comic(ruta)


@eel.expose
def obtener_audio_sfx_comic_rpc(archivo=""):
    return obtener_audio_sfx_data_url(archivo)


@eel.expose
def eliminar_audio_sfx_comic_rpc(archivo=""):
    return eliminar_audio_sfx_biblioteca(archivo)
