"""Audio PCM conversion and voice parsing utilities for TTS adapters."""

from __future__ import annotations

import numpy as np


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
