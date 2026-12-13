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
    _spec("coqui:es_css10", "coqui", "Coqui VITS — Español CSS10", "es_ES (Español)", "~110 MB", "coqui-es-css10", "csukuangfj/vits-coqui-es-css10", "https://huggingface.co/csukuangfj/vits-coqui-es-css10", "coqui", idiomas=("es",)),
    _spec("coqui:en_ljspeech", "coqui", "Coqui VITS — Inglés LJSpeech", "en_US (Inglés)", "~110 MB", "coqui-en-ljspeech", "csukuangfj/vits-coqui-en-ljspeech", "https://huggingface.co/csukuangfj/vits-coqui-en-ljspeech", "coqui", idiomas=("en",)),
    _spec("coqui:fr_css10", "coqui", "Coqui VITS — Francés CSS10", "fr_FR (Francés)", "~110 MB", "coqui-fr-css10", "csukuangfj/vits-coqui-fr-css10", "https://huggingface.co/csukuangfj/vits-coqui-fr-css10", "coqui", idiomas=("fr",)),
    _spec("coqui:de_css10", "coqui", "Coqui VITS — Alemán CSS10", "de_DE (Alemán)", "~110 MB", "coqui-de-css10", "csukuangfj/vits-coqui-de-css10", "https://huggingface.co/csukuangfj/vits-coqui-de-css10", "coqui", idiomas=("de",)),
    _spec("coqui:pt_cv", "coqui", "Coqui VITS — Portugués CV", "pt_PT (Portugués)", "~110 MB", "coqui-pt-cv", "csukuangfj/vits-coqui-pt-cv", "https://huggingface.co/csukuangfj/vits-coqui-pt-cv", "coqui", idiomas=("pt",)),
    _spec("coqui:nl_css10", "coqui", "Coqui VITS — Neerlandés CSS10", "nl_NL (Neerlandés)", "~110 MB", "coqui-nl-css10", "csukuangfj/vits-coqui-nl-css10", "https://huggingface.co/csukuangfj/vits-coqui-nl-css10", "coqui", idiomas=("nl",)),
    _spec("coqui:pl_mai", "coqui", "Coqui VITS — Polaco MAI", "pl_PL (Polaco)", "~110 MB", "coqui-pl-mai", "csukuangfj/vits-coqui-pl-mai_female", "https://huggingface.co/csukuangfj/vits-coqui-pl-mai_female", "coqui", idiomas=("pl",)),
    _spec("coqui:uk_mai", "coqui", "Coqui VITS — Ucraniano MAI", "uk_UA (Ucraniano)", "~110 MB", "coqui-uk-mai", "csukuangfj/vits-coqui-uk-mai", "https://huggingface.co/csukuangfj/vits-coqui-uk-mai", "coqui", idiomas=("uk",)),
    _spec("coqui:bn_female", "coqui", "Coqui VITS — Bengalí Femenina", "bn_BD (Bengalí)", "~110 MB", "coqui-bn-female", "csukuangfj/vits-coqui-bn-custom_female", "https://huggingface.co/csukuangfj/vits-coqui-bn-custom_female", "coqui", idiomas=("bn",)),
    _spec("coqui:bn_male", "coqui", "Coqui VITS — Bengalí Masculina", "bn_BD (Bengalí)", "~110 MB", "coqui-bn-male", "csukuangfj/vits-coqui-bn-custom_male", "https://huggingface.co/csukuangfj/vits-coqui-bn-custom_male", "coqui", idiomas=("bn",)),
    _spec("coqui:ro_cv", "coqui", "Coqui VITS — Rumano CV", "ro_RO (Rumano)", "~110 MB", "coqui-ro-cv", "csukuangfj/vits-coqui-ro-cv", "https://huggingface.co/csukuangfj/vits-coqui-ro-cv", "coqui", idiomas=("ro",)),
    _spec("coqui:sv_cv", "coqui", "Coqui VITS — Sueco CV", "sv_SE (Sueco)", "~110 MB", "coqui-sv-cv", "csukuangfj/vits-coqui-sv-cv", "https://huggingface.co/csukuangfj/vits-coqui-sv-cv", "coqui", idiomas=("sv",)),
    _spec("mms:spa", "mms", "MMS-TTS — Español", "es_ES (Español)", "~145 MB", "mms-spa", "facebook/mms-tts", "https://huggingface.co/facebook/mms-tts", "mms", idiomas=("es",)),
    _spec("mms:eng", "mms", "MMS-TTS — Inglés", "en_US (Inglés)", "~145 MB", "mms-eng", "facebook/mms-tts", "https://huggingface.co/facebook/mms-tts", "mms", idiomas=("en",)),
    _spec("mms:fra", "mms", "MMS-TTS — Francés", "fr_FR (Francés)", "~145 MB", "mms-fra", "facebook/mms-tts", "https://huggingface.co/facebook/mms-tts", "mms", idiomas=("fr",)),
    _spec("mms:deu", "mms", "MMS-TTS — Alemán", "de_DE (Alemán)", "~145 MB", "mms-deu", "facebook/mms-tts", "https://huggingface.co/facebook/mms-tts", "mms", idiomas=("de",)),
    _spec("mms:por", "mms", "MMS-TTS — Portugués", "pt_PT (Portugués)", "~145 MB", "mms-por", "facebook/mms-tts", "https://huggingface.co/facebook/mms-tts", "mms", idiomas=("pt",)),
    _spec("mms:ita", "mms", "MMS-TTS — Italiano", "it_IT (Italiano)", "~145 MB", "mms-ita", "facebook/mms-tts", "https://huggingface.co/facebook/mms-tts", "mms", idiomas=("it",)),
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


def _download_snapshot(
    repo_id: str,
    local_dir: str,
    token: str = "",
    revision: str | None = None,
    ignore_patterns: list[str] | None = None,
) -> None:
    from huggingface_hub import snapshot_download

    kwargs: dict[str, Any] = {"repo_id": repo_id, "local_dir": local_dir}
    if token:
        kwargs["token"] = token
    if revision:
        kwargs["revision"] = revision
    if ignore_patterns:
        kwargs["ignore_patterns"] = ignore_patterns
    snapshot_download(**kwargs)


def _dispatch_extended_download(spec: dict[str, Any], target_dir: str, token_hf: str) -> None:
    motor = spec["motor"]
    if motor in ("kitten-pico", "kitten-mini"):
        _download_snapshot(spec["repo_id"], target_dir, token=token_hf, ignore_patterns=["*.safetensors", "*.png"])
    elif motor == "supertonic":
        rev = spec.get("revision", "724fb5abbf5502583fb520898d45929e62f02c0b")
        _download_snapshot(spec["repo_id"], target_dir, token=token_hf, revision=rev, ignore_patterns=["*.png"])
    elif motor == "mms":
        iso3 = spec["id"].split(":")[-1]
        _download_snapshot(
            f"facebook/mms-tts-{iso3}",
            target_dir,
            token=token_hf,
            ignore_patterns=["pytorch_model.bin"],
        )
    elif motor == "coqui":
        _download_snapshot(
            spec["repo_id"],
            target_dir,
            token=token_hf,
            ignore_patterns=["*.sh", "*.py"],
        )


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


def _buscar_spec(motor: str, voz_id: str) -> dict[str, Any] | None:
    """Resolve an extended catalog spec strictly by exact voice ID before motor fallback."""
    if voz_id:
        return next((s for s in CATALOGO_EXTENDIDO_SPECS if s["id"] == voz_id), None)
    return next((s for s in CATALOGO_EXTENDIDO_SPECS if s["motor"] == motor), None)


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

    spec = _buscar_spec(motor, voz_id)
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
    spec = _buscar_spec(motor, voz_id)
    if not spec:
        return {"ok": False, "error": f"Motor '{motor}' no reconocido para desinstalación."}

    _remover_ruta_segura(_marker_path(spec, base_dirs))
    base_dir = _get_base_dir(spec["dir_key"], base_dirs)
    _remover_ruta_segura(os.path.join(base_dir, _safe_id(spec["id"])), es_directorio=True)
    return {"ok": True}
