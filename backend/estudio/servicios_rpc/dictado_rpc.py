"""
Servicio RPC de dictado por voz local bajo demanda (faster-whisper).
Carga el modelo de forma estrictamente perezosa al recibir la primera petición,
protegido por threading.Lock y respetando el Modo 100% Offline estricto.
"""

import base64
import os
import tempfile
import threading

from backend.core.estado_global import estado_app
from backend.core.logger_config import logger
from backend.core.webview_bridge import eel

_LOCK_WHISPER = threading.Lock()
_MODELO_WHISPER = None
_MODELO_NOMBRE = "tiny"

_MIME_A_EXT = {
    "audio/webm": ".webm",
    "audio/ogg": ".ogg",
    "audio/mp4": ".mp4",
    "audio/wav": ".wav",
    "audio/mpeg": ".mp3",
}


def _resolver_extension_audio(mime_type: str) -> str:
    base = (mime_type or "audio/webm").split(";")[0].strip().lower()
    return _MIME_A_EXT.get(base, ".webm")


def _normalizar_idioma_dictado(idioma: str):
    valor = (idioma or "auto").strip().lower()
    if not valor or valor == "auto":
        return None
    return valor.split("-")[0].split("_")[0]


def _decodificar_audio_a_temporal(audio_base64: str, mime_type: str) -> str:
    datos_b64 = audio_base64.split(",", 1)[-1].strip()
    audio_bytes = base64.b64decode(datos_b64)
    ext = _resolver_extension_audio(mime_type)
    with tempfile.NamedTemporaryFile(delete=False, suffix=ext) as tmp:
        tmp.write(audio_bytes)
        return tmp.name


def _cargar_modelo_whisper():
    global _MODELO_WHISPER
    with _LOCK_WHISPER:
        if _MODELO_WHISPER is not None:
            return _MODELO_WHISPER
        from faster_whisper import WhisperModel

        solo_local = bool(getattr(estado_app, "modo_privacidad_estricta", False))
        logger.info(
            "🎙️ [Dictado] Cargando modelo faster-whisper '%s' (int8, local_only=%s)...",
            _MODELO_NOMBRE,
            solo_local,
        )
        _MODELO_WHISPER = WhisperModel(
            _MODELO_NOMBRE,
            device="cpu",
            compute_type="int8",
            local_files_only=solo_local,
        )
        return _MODELO_WHISPER


def _mensaje_error_dictado(exc: Exception) -> str:
    if isinstance(exc, ImportError):
        return (
            "El motor de dictado local (faster-whisper) no está instalado en este entorno. "
            "Instala 'faster-whisper' para activar la transcripción offline."
        )
    detalle = str(exc)
    if "local_files_only" in detalle or "LocalEntryNotFoundError" in type(exc).__name__:
        return (
            "El modelo de dictado local aún no se ha descargado y el Modo 100% Offline "
            "está activo. Desactívalo una vez para descargar el modelo inicial."
        )
    return f"No se pudo transcribir el audio de dictado: {detalle}"


def _eliminar_temporal_seguro(ruta: str) -> None:
    if not ruta:
        return
    try:
        if os.path.exists(ruta):
            os.remove(ruta)
    except OSError:
        pass


def _vad_disponible() -> bool:
    try:
        import faster_whisper
        ruta_vad = os.path.join(os.path.dirname(faster_whisper.__file__), "assets", "silero_vad_v6.onnx")
        return os.path.exists(ruta_vad)
    except Exception:
        return False


@eel.expose
def transcribir_dictado_voz(
    audio_base64: str,
    mime_type: str = "audio/webm",
    idioma: str = "auto",
) -> dict:
    """Transcribe un clip de audio en Base64 usando faster-whisper (carga perezosa)."""
    if not audio_base64 or not str(audio_base64).strip():
        return {"exito": False, "error": "No se recibió audio para transcribir."}

    ruta_tmp = ""
    try:
        ruta_tmp = _decodificar_audio_a_temporal(str(audio_base64), mime_type)
        modelo = _cargar_modelo_whisper()
        lang = _normalizar_idioma_dictado(idioma)
        segmentos, info = modelo.transcribe(ruta_tmp, language=lang, vad_filter=_vad_disponible())
        texto = " ".join(seg.text.strip() for seg in segmentos if seg.text).strip()
        return {
            "exito": True,
            "texto": texto,
            "idioma": getattr(info, "language", lang or "auto"),
        }
    except Exception as exc:
        logger.warning("⚠️ [Dictado] Error al transcribir audio local: %s", exc)
        return {"exito": False, "error": _mensaje_error_dictado(exc)}
    finally:
        _eliminar_temporal_seguro(ruta_tmp)
