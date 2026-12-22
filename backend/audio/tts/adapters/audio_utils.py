"""Audio PCM conversion, text sanitization, number expansion, and voice parsing utilities for TTS adapters."""

from __future__ import annotations

import re

import numpy as np

_RE_CTRL_CHARS = re.compile(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]")
_RE_DIGITS = re.compile(r"\b\d{1,3}(?:,\d{3})+\b|\b\d{1,3}(?:\.\d{3})+\b|\b\d+(?:[.,]\d+)?\b")

_DIGIT_FALLBACK = {
    "zh": ("零", "一", "二", "三", "四", "五", "六", "七", "八", "九"),
    "hi": ("शून्य", "एक", "दो", "तीन", "चार", "पाँच", "छह", "सात", "आठ", "नौ"),
    "sw": ("sifuri", "moja", "mbili", "tatu", "nne", "tano", "sita", "saba", "nane", "tisa"),
}


def sanitize_control_chars(text: str) -> str:
    """Strip null bytes and C0 control characters that truncate or crash native TTS engines."""
    if not text:
        return ""
    return _RE_CTRL_CHARS.sub(" ", str(text))


def expand_numbers_to_words(text: str, lang: str = "es") -> str:
    """Convert numeric tokens (e.g. '1, 2, 3') into spoken words for character-level TTS models."""
    if not text or not any(ch.isdigit() for ch in text):
        return text
    lang_iso = (lang or "es").strip().lower()[:2] or "es"
    try:
        from num2words import num2words  # type: ignore
    except Exception:
        num2words = None

    def _replace_match(m: re.Match[str]) -> str:
        raw = m.group(0)
        is_thousands = bool(re.fullmatch(r"\d{1,3}(?:,\d{3})+|\d{1,3}(?:\.\d{3})+", raw))
        normalized = raw.replace(",", "").replace(".", "") if is_thousands else raw.replace(",", ".")
        if num2words is not None:
            try:
                val: int | float = float(normalized) if "." in normalized else int(normalized)
                return str(num2words(val, lang=lang_iso))
            except Exception:
                pass
        tabla = _DIGIT_FALLBACK.get(lang_iso)
        if tabla:
            return " ".join(tabla[int(ch)] if ch.isdigit() else ch for ch in raw)
        if num2words is not None:
            try:
                val = float(normalized) if "." in normalized else int(normalized)
                return str(num2words(val, lang="en"))
            except Exception:
                pass
        return raw

    return _RE_DIGITS.sub(_replace_match, text)


def float_audio_to_pcm16(samples: object) -> bytes:
    """Convert 1D or (1, N) float audio samples in [-1.0, 1.0] to little-endian int16 PCM bytes."""
    arr = np.asarray(samples, dtype=np.float32)
    if arr.ndim > 1:
        arr = np.squeeze(arr)
    clipped = np.clip(arr, -1.0, 1.0)
    int16_arr = (clipped * 32767.0).astype("<i2")
    return int16_arr.tobytes()


def compute_pcm_duration_s(pcm_bytes: bytes, sample_rate: int) -> float:
    """Compute duration in seconds for 16-bit mono PCM bytes."""
    if not pcm_bytes or sample_rate <= 0:
        return 0.0
    return (len(pcm_bytes) / 2.0) / float(sample_rate)


def parse_prefixed_voice(voice_id: str, default_voice: str) -> str:
    """Extract voice name after ':' prefix (e.g. 'kitten-pico:Paul' -> 'Paul')."""
    raw = (voice_id or "").strip()
    if not raw:
        return default_voice
    if ":" in raw:
        prefix, sep, suffix = raw.partition(":")
        suffix = suffix.strip()
        return suffix if suffix else default_voice
    return raw
