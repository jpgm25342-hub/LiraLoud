"""Built-in multilingual TTS engines: Kitten Pico, Kitten Mini, and Supertonic 3."""

from __future__ import annotations

import os
import shutil
from typing import Any

from backend.audio.tts.adapters.base_onnx import is_module_installed
from backend.core.estado_global import estado_app

KITTEN_PICO_VOICES_BY_LANG: dict[str, tuple[str, ...]] = {
    "es": ("Sofia", "Elena", "Pablo", "Mateo"),
    "en": ("Eleanor", "Edith", "Otis", "Frank"),
    "de": ("Anna", "Mia", "Lukas", "Paul"),
    "fr": ("Amelie", "Lea", "Theo", "Baptiste"),
    "it": ("Francesca", "Alessandro", "Giorgio", "Davide"),
    "pt": ("Juliana", "Larissa", "Gustavo", "Caio"),
    "ru": ("Olga", "Tatiana", "Sergei", "Alexei"),
    "hi": ("Priya", "Arjun"),
}

KITTEN_MINI_VOICES_BY_LANG: dict[str, tuple[str, ...]] = {
    "es": ("Lucia", "Carmen", "Javier", "Diego"),
    "en": ("Eleanor", "Martha", "Serena", "Iris", "Otis", "Vincent", "Max"),
    "de": ("Lena", "Greta", "Jonas", "Felix"),
    "fr": ("Camille", "Chloe", "Manon", "Louis", "Antoine"),
    "it": ("Giulia", "Chiara", "Marco", "Luca"),
    "pt": ("Beatriz", "Camila", "Rafael", "Thiago"),
    "ru": ("Anastasia", "Natasha", "Dmitri", "Ivan"),
    "hi": ("Priya", "Ananya", "Arjun", "Vikram"),
    "ja": ("Yuki", "Sakura", "Haruka", "Aoi", "Haruto"),
    "ko": ("Seoyeon", "Minjun", "Jihoon"),
    "da": ("Freja", "Mads", "Rasmus"),
    "fi": ("Aino", "Helmi", "Eero", "Juho"),
    "nl": ("Sanne", "Fenna", "Daan", "Bram"),
    "sv": ("Astrid", "Elsa", "Oskar"),
    "sw": ("Zawadi", "Neema", "Baraka", "Juma"),
    "tr": ("Elif", "Zeynep"),
}

SUPERTONIC_STYLES: tuple[str, ...] = (
    "M1", "M2", "M3", "M4", "M5",
    "F1", "F2", "F3", "F4", "F5",
)

IDIOMAS_SUPERTONIC_3: tuple[str, ...] = (
    "ar", "bg", "cs", "da", "de", "el", "en", "es", "et", "fi", "fr", "hi",
    "hr", "hu", "id", "it", "ja", "ko", "lt", "lv", "nl", "pl", "pt", "ro",
    "ru", "sk", "sl", "sv", "tr", "uk", "vi",
)

_CANONICAL_KITTEN_PICO = "kitten-pico"
_CANONICAL_KITTEN_MINI = "kitten-mini"
_CANONICAL_SUPERTONIC = "supertonic-3"


def _has_valid_kitten_config(path: str) -> bool:
    return os.path.isdir(path) and os.path.isfile(os.path.join(path, "config.json"))


def resolver_dir_local_kitten(model_id: str, kitten_dir: str = "kitten_models") -> str | None:
    """Busca y reutiliza directorios locales de Kitten (canónicos o legacy)."""
    if not os.path.isdir(kitten_dir):
        return None
    canonical_name = _CANONICAL_KITTEN_PICO if "pico" in model_id.lower() else _CANONICAL_KITTEN_MINI
    can_path = os.path.join(kitten_dir, canonical_name)
    if _has_valid_kitten_config(can_path):
        return can_path
    pref = f"{canonical_name}__"
    for item in sorted(os.listdir(kitten_dir)):
        if item.startswith(pref) or item == canonical_name:
            cand = os.path.join(kitten_dir, item)
            if _has_valid_kitten_config(cand):
                return cand
    return None


def resolver_dir_local_supertonic(supertonic_dir: str = "supertonic_models") -> str | None:
    """Busca y reutiliza directorios locales de Supertonic 3 (canónicos o legacy)."""
    if not os.path.isdir(supertonic_dir):
        return None
    can_path = os.path.join(supertonic_dir, _CANONICAL_SUPERTONIC)
    if os.path.isfile(os.path.join(can_path, "onnx", "tts.json")):
        return can_path
    for item in sorted(os.listdir(supertonic_dir)):
        cand = os.path.join(supertonic_dir, item)
        if os.path.isfile(os.path.join(cand, "onnx", "tts.json")):
            return cand
    return None


def _asegurar_kitten(m_clean: str, kdir: str, token_hf: str) -> str:
    local = resolver_dir_local_kitten(m_clean, kitten_dir=kdir)
    if local:
        return local
    canon = _CANONICAL_KITTEN_PICO if "pico" in m_clean else _CANONICAL_KITTEN_MINI
    repo = "KittenML/kitten-tts-2-pico" if "pico" in m_clean else "KittenML/kitten-tts-2-mini"
    target = os.path.join(kdir, canon)
    return _descargar_hf_multilingue(repo, target, ["*.safetensors", "*.png"], token_hf)


def _asegurar_supertonic(sdir: str, token_hf: str) -> str:
    local_st = resolver_dir_local_supertonic(supertonic_dir=sdir)
    if local_st:
        return local_st
    target_st = os.path.join(sdir, _CANONICAL_SUPERTONIC)
    return _descargar_hf_multilingue(
        "Supertone/supertonic-3", target_st, ["*.png"], token_hf,
        revision="724fb5abbf5502583fb520898d45929e62f02c0b",
    )


def asegurar_modelo_multilingue(
    model_id: str,
    base_dirs: dict[str, str] | None = None,
    token_hf: str = "",
) -> str:
    """Garantiza la presencia local del modelo multilingüe; descarga ONNX si falta."""
    bdirs = base_dirs or {}
    kdir = bdirs.get("kitten", "kitten_models")
    sdir = bdirs.get("supertonic", "supertonic_models")
    m_clean = model_id.lower().replace("_", "-")
    if "pico" in m_clean or "mini" in m_clean:
        return _asegurar_kitten(m_clean, kdir, token_hf)
    return _asegurar_supertonic(sdir, token_hf)


def _descargar_hf_multilingue(
    repo_id: str,
    local_dir: str,
    ignore_patterns: list[str],
    token_hf: str = "",
    revision: str | None = None,
) -> str:
    if getattr(estado_app, "modo_privacidad_estricta", False):
        raise PermissionError("Modo 100% Offline activo: descarga automática bloqueada.")
    os.makedirs(local_dir, exist_ok=True)
    from huggingface_hub import snapshot_download

    kwargs: dict[str, Any] = {
        "repo_id": repo_id,
        "local_dir": local_dir,
        "ignore_patterns": ignore_patterns,
    }
    if token_hf:
        kwargs["token"] = token_hf
    if revision:
        kwargs["revision"] = revision
    snapshot_download(**kwargs)
    return local_dir


def _es_motor_disponible(motor: str, base_dirs: dict[str, str] | None) -> bool:
    bdirs = base_dirs or {}
    if motor in ("kitten-pico", "kitten-mini"):
        mid = "pico" if motor == "kitten-pico" else "mini"
        return is_module_installed("kittenml") or (resolver_dir_local_kitten(mid, bdirs.get("kitten", "kitten_models")) is not None)
    if motor == "supertonic":
        return is_module_installed("supertonic") or (resolver_dir_local_supertonic(bdirs.get("supertonic", "supertonic_models")) is not None)
    return False


def _generar_entradas_kitten(pref: str, emoji: str, titulo: str, tabla: dict[str, tuple[str, ...]]) -> list[dict[str, Any]]:
    entradas: list[dict[str, Any]] = []
    for lang, voice_list in tabla.items():
        for vname in voice_list:
            entradas.append({
                "id": f"{pref}:{vname}",
                "nombre": f"{emoji} {titulo} — {vname} ({lang.upper()})",
                "tipo": "local",
                "idiomas": [lang],
            })
    return entradas


def obtener_voces_multilingues_integradas(base_dirs: dict[str, str] | None = None) -> list[dict[str, Any]]:
    """Devuelve las voces multilingües integradas para el selector de voces UI."""
    voces: list[dict[str, Any]] = []
    if _es_motor_disponible("kitten-pico", base_dirs):
        voces.extend(_generar_entradas_kitten("kitten-pico", "🐱", "Kitten Pico", KITTEN_PICO_VOICES_BY_LANG))
    if _es_motor_disponible("kitten-mini", base_dirs):
        voces.extend(_generar_entradas_kitten("kitten-mini", "🐾", "Kitten Mini", KITTEN_MINI_VOICES_BY_LANG))
    if _es_motor_disponible("supertonic", base_dirs):
        for style in SUPERTONIC_STYLES:
            voces.append({
                "id": f"supertonic:{style}",
                "nombre": f"⚡ Supertonic 3 — {style} (Multilingüe)",
                "tipo": "local",
                "idiomas": list(IDIOMAS_SUPERTONIC_3),
            })
    return voces


def _borrar_directorio_si_existe(ruta: str) -> None:
    if os.path.isdir(ruta):
        shutil.rmtree(ruta, ignore_errors=True)
    elif os.path.isfile(ruta):
        try:
            os.remove(ruta)
        except OSError:
            pass


def _coincide_prefijo_borrado(item: str, pref: str) -> bool:
    return item == pref or item.startswith(f"{pref}__") or item == f".ready_{pref}" or item.startswith(f".ready_{pref}__")


def _limpiar_patrones_directorio(directorio: str, prefijos: tuple[str, ...]) -> None:
    if not os.path.isdir(directorio):
        return
    for item in os.listdir(directorio):
        if any(_coincide_prefijo_borrado(item, p) for p in prefijos):
            _borrar_directorio_si_existe(os.path.join(directorio, item))


def desinstalar_motor_multilingue(motor_id: str, base_dirs: dict[str, str] | None = None) -> dict[str, Any]:
    """Elimina directorios canónicos, carpetas legacy y marcadores de un motor multilingüe."""
    bdirs = base_dirs or {}
    kdir = bdirs.get("kitten", "kitten_models")
    sdir = bdirs.get("supertonic", "supertonic_models")
    m = motor_id.lower().replace("_", "-")

    if "pico" in m:
        _limpiar_patrones_directorio(kdir, (_CANONICAL_KITTEN_PICO, "kitten-tts-2-pico"))
        return {"ok": True, "motor": "kitten-pico"}
    if "mini" in m:
        _limpiar_patrones_directorio(kdir, (_CANONICAL_KITTEN_MINI, "kitten-tts-2-mini"))
        return {"ok": True, "motor": "kitten-mini"}
    if "supertonic" in m:
        _limpiar_patrones_directorio(sdir, (_CANONICAL_SUPERTONIC, "supertonic"))
        return {"ok": True, "motor": "supertonic"}
    return {"ok": False, "error": f"Motor multilingüe no reconocido: {motor_id}"}
