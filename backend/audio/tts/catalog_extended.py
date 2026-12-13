"""Extended multi-engine TTS catalog, installation tracking, and downloader helpers."""

from __future__ import annotations

import os
import shutil
from typing import Any, Callable

from backend.core.estado_global import estado_app

DIRECTORIO_KITTEN = "kitten_models"
DIRECTORIO_SUPERTONIC = "supertonic_models"
DIRECTORIO_COQUI = "coqui_models"
DIRECTORIO_MMS = "mms_models"

_DEFAULT_BASE_DIRS = {
    "kitten": DIRECTORIO_KITTEN,
    "supertonic": DIRECTORIO_SUPERTONIC,
    "coqui": DIRECTORIO_COQUI,
    "mms": DIRECTORIO_MMS,
}

def _spec(vid, mot, nom, lang, peso, arch, rep_id, rurl, dkey, idiomas=("es",), **extra):
    d = {
        "id": vid, "motor": mot, "nombre": nom, "idioma": lang,
        "peso": peso, "archivo": arch, "gated": False,
        "repo_id": rep_id, "repo_url": rurl, "dir_key": dkey,
        "idiomas": idiomas,
    }
    d.update(extra)
    return d


CATALOGO_EXTENDIDO_SPECS: list[dict[str, Any]] = [
    _spec("kitten-pico:Paul", "kitten-pico", "Kitten 2 Pico — Paul (Ultra-ligero)", "es_ES / en_US / Multilingüe (8 idiomas)", "~35 MB", "kitten-pico", "KittenML/kitten-tts-2-pico", "https://huggingface.co/KittenML/kitten-tts-2-pico", "kitten", idiomas=("de", "en", "es", "fr", "hi", "it", "pt", "ru")),
    _spec("kitten-mini:Javier", "kitten-mini", "Kitten 2 Mini — Javier (Español)", "es_ES / en_US / Multilingüe (16 idiomas)", "~120 MB", "kitten-mini", "KittenML/kitten-tts-2-mini", "https://huggingface.co/KittenML/kitten-tts-2-mini", "kitten", idiomas=("da", "de", "en", "es", "fi", "fr", "hi", "it", "ja", "ko", "nl", "pt", "ru", "sv", "sw", "tr")),
    _spec("supertonic:M1", "supertonic", "Supertonic 3 — M1", "es_ES / en_US / Multilingüe (31 idiomas)", "~260 MB", "supertonic-3", "Supertone/supertonic-3", "https://huggingface.co/Supertone/supertonic-3", "supertonic", revision="724fb5abbf5502583fb520898d45929e62f02c0b", idiomas=("ar", "bg", "cs", "da", "de", "el", "en", "es", "et", "fi", "fr", "hi", "hr", "hu", "id", "it", "ja", "ko", "lt", "lv", "nl", "pl", "pt", "ro", "ru", "sk", "sl", "sv", "tr", "uk", "vi")),
    _spec("supertonic:F1", "supertonic", "Supertonic 3 — F1", "es_ES / en_US / Multilingüe (31 idiomas)", "~260 MB", "supertonic-3", "Supertone/supertonic-3", "https://huggingface.co/Supertone/supertonic-3", "supertonic", revision="724fb5abbf5502583fb520898d45929e62f02c0b", idiomas=("ar", "bg", "cs", "da", "de", "el", "en", "es", "et", "fi", "fr", "hi", "hr", "hu", "id", "it", "ja", "ko", "lt", "lv", "nl", "pl", "pt", "ro", "ru", "sk", "sl", "sv", "tr", "uk", "vi")),
    _spec("coqui:es_css10", "coqui", "Coqui VITS — Español CSS10", "es_ES (Español)", "~110 MB", "coqui-es-css10", "", "https://github.com/coqui-ai/TTS", "coqui", model_name="tts_models/es/css10/vits", url_modelo="https://github.com/coqui-ai/TTS/releases/download/v0.8.0_models/tts_models--es--css10--vits.zip", idiomas=("es",)),
    _spec("mms:spa", "mms", "MMS-TTS — Español", "es_ES (Español)", "~145 MB", "mms-spa", "facebook/mms-tts", "https://huggingface.co/facebook/mms-tts", "mms", idiomas=("es",)),
    _spec("mms:eng", "mms", "MMS-TTS — Inglés", "en_US (Inglés)", "~145 MB", "mms-eng", "facebook/mms-tts", "https://huggingface.co/facebook/mms-tts", "mms", idiomas=("en",)),
]


def _get_base_dir(dir_key: str, base_dirs: dict[str, str] | None) -> str:
    if base_dirs and dir_key in base_dirs:
        return base_dirs[dir_key]
    return _DEFAULT_BASE_DIRS.get(dir_key, dir_key)


def _safe_id(voz_id: str) -> str:
    return voz_id.replace(":", "__").replace("/", "_")


def _marker_path(spec: dict[str, Any], base_dirs: dict[str, str] | None) -> str:
    target_dir = _get_base_dir(spec["dir_key"], base_dirs)
    return os.path.join(target_dir, f".ready_{_safe_id(spec['id'])}")


def _is_entry_installed(spec: dict[str, Any], base_dirs: dict[str, str] | None) -> bool:
    marker = _marker_path(spec, base_dirs)
    if os.path.exists(marker):
        return True
    target_dir = _get_base_dir(spec["dir_key"], base_dirs)
    safe_folder = os.path.join(target_dir, _safe_id(spec["id"]))
    return os.path.isdir(safe_folder) and bool(os.listdir(safe_folder))


def obtener_catalogo_motores_extendidos(base_dirs: dict[str, str] | None = None) -> list[dict[str, Any]]:
    """Devuelve las entradas del catálogo de los 5 nuevos motores indicando si están instaladas."""
    resultado = []
    for spec in CATALOGO_EXTENDIDO_SPECS:
        item = dict(spec)
        item["idiomas"] = list(spec.get("idiomas", ()))
        item["instalada"] = _is_entry_installed(spec, base_dirs)
        resultado.append(item)
    return resultado


def escanear_voces_extendidas_instaladas(base_dirs: dict[str, str] | None = None) -> list[dict[str, Any]]:
    """Devuelve las voces extendidas instaladas en formato apto para el selector UI."""
    instaladas = []
    for item in obtener_catalogo_motores_extendidos(base_dirs=base_dirs):
        if item.get("instalada"):
            instaladas.append({
                "id": item["id"],
                "nombre": f"💻 {item['nombre']} (Local)",
                "tipo": "local",
                "idiomas": list(item.get("idiomas", ())),
            })
    return instaladas


def _download_snapshot(repo_id: str, local_dir: str, token: str = "", revision: str | None = None) -> None:
    from huggingface_hub import snapshot_download

    kwargs: dict[str, Any] = {"repo_id": repo_id, "local_dir": local_dir}
    if token:
        kwargs["token"] = token
    if revision:
        kwargs["revision"] = revision
    snapshot_download(**kwargs)


def _dispatch_extended_download(spec: dict[str, Any], target_dir: str, token_hf: str) -> None:
    motor = spec["motor"]
    if motor in ("kitten-pico", "kitten-mini"):
        _download_snapshot(spec["repo_id"], target_dir, token=token_hf)
    elif motor == "supertonic":
        rev = spec.get("revision", "724fb5abbf5502583fb520898d45929e62f02c0b")
        _download_snapshot(spec["repo_id"], target_dir, token=token_hf, revision=rev)
    elif motor == "mms":
        iso3 = spec["id"].split(":")[-1]
        _download_snapshot(f"facebook/mms-tts-{iso3}", target_dir, token=token_hf)
    elif motor == "coqui":
        from TTS.api import TTS  # type: ignore

        TTS(model_name=spec.get("model_name", "tts_models/es/css10/vits"), gpu=False)


def _es_descarga_cancelada(exc: Exception, estado: dict[str, Any] | None) -> bool:
    if "cancelada" in str(exc).lower():
        return True
    return bool(estado and estado.get("cancelada"))


def _ejecutar_descarga_y_marcado(
    spec: dict[str, Any],
    voz_id: str,
    base_dirs: dict[str, str] | None,
    token_hf: str,
    callback_progreso: Callable[[str, int], None] | None,
) -> dict[str, Any]:
    base_dir = _get_base_dir(spec["dir_key"], base_dirs)
    os.makedirs(base_dir, exist_ok=True)
    target_dir = os.path.join(base_dir, _safe_id(spec["id"]))

    if callback_progreso:
        callback_progreso(voz_id, 15)
    _dispatch_extended_download(spec, target_dir, token_hf)
    if callback_progreso:
        callback_progreso(voz_id, 90)

    marker = _marker_path(spec, base_dirs)
    with open(marker, "w", encoding="utf-8") as f:
        f.write("ready")

    if callback_progreso:
        callback_progreso(voz_id, 100)
    return {"ok": True, "id": voz_id}


def descargar_motor_extendido(
    motor: str,
    voz_id: str,
    callback_progreso: Callable[[str, int], None] | None = None,
    token_hf: str = "",
    base_dirs: dict[str, str] | None = None,
    estado_descarga: dict[str, Any] | None = None,
) -> dict[str, Any]:
    """Descarga e inicializa el modelo del motor extendido con protección offline estricta."""
    if getattr(estado_app, "modo_privacidad_estricta", False):
        return {"ok": False, "error": "Modo 100% Offline activo: descargas bloqueadas."}

    spec = next((s for s in CATALOGO_EXTENDIDO_SPECS if s["id"] == voz_id or s["motor"] == motor), None)
    if not spec:
        return {"ok": False, "error": f"Motor/Voz extendida '{voz_id}' no encontrada en catálogo."}

    try:
        return _ejecutar_descarga_y_marcado(spec, voz_id, base_dirs, token_hf, callback_progreso)
    except Exception as e:
        if _es_descarga_cancelada(e, estado_descarga):
            return {"ok": False, "cancelada": True, "error": "Descarga cancelada"}
        return {"ok": False, "error": str(e)}


def _remover_ruta_segura(ruta: str, es_directorio: bool = False) -> None:
    if not os.path.exists(ruta):
        return
    try:
        if es_directorio:
            shutil.rmtree(ruta, ignore_errors=True)
        else:
            os.remove(ruta)
    except OSError:
        pass


def eliminar_motor_extendido(
    motor: str,
    voz_id: str,
    base_dirs: dict[str, str] | None = None,
) -> dict[str, Any]:
    """Elimina los archivos y marcas de un motor extendido."""
    spec = next((s for s in CATALOGO_EXTENDIDO_SPECS if s["id"] == voz_id or s["motor"] == motor), None)
    if not spec:
        return {"ok": False, "error": f"Motor '{motor}' no reconocido para desinstalación."}

    _remover_ruta_segura(_marker_path(spec, base_dirs))
    base_dir = _get_base_dir(spec["dir_key"], base_dirs)
    _remover_ruta_segura(os.path.join(base_dir, _safe_id(spec["id"])), es_directorio=True)
    return {"ok": True}
