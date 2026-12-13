"""O(1) TTS engine registry and declarative voice-to-model resolution."""

from __future__ import annotations

from backend.audio.tts.contracts import TTSEngineAdapter
from backend.audio.tts.model_catalog import (
    MODEL_CATALOG,
    PIPER_ADAPTER_ID,
    resolve_piper_model_id,
)

_VOICE_PREFIX_MAP: tuple[tuple[str, str], ...] = (
    ("pocket:", "pocket-tts"),
    ("kokoro:", "kokoro-82m"),
    ("kitten-pico:", "kitten-tts-2-pico"),
    ("kitten-mini:", "kitten-tts-2-mini"),
    ("mms:", "mms-tts"),
    ("coqui:", "coqui-vits"),
    ("supertonic:", "supertonic-3"),
    ("onecore:", "win-onecore"),
)


class EngineRegistry:
    """Declarative registry mapping model IDs and voice IDs to adapter instances."""

    def __init__(self) -> None:
        self._by_engine: dict[str, TTSEngineAdapter] = {}
        self._by_model: dict[str, TTSEngineAdapter] = {}

    def register(self, adapter: TTSEngineAdapter) -> None:
        self._by_engine[adapter.engine_id] = adapter
        for model_id in adapter.supported_models:
            self._by_model[model_id] = adapter

    def get_adapter(self, engine_id: str) -> TTSEngineAdapter:
        if engine_id not in self._by_engine:
            raise KeyError(f"TTS engine not registered: {engine_id}")
        return self._by_engine[engine_id]

    def get_adapter_for_model(self, model_id: str) -> TTSEngineAdapter:
        canonical = "piper-medium" if model_id == PIPER_ADAPTER_ID else model_id
        if canonical not in self._by_model:
            raise KeyError(f"No adapter registered for model: {model_id}")
        return self._by_model[canonical]

    def has_model(self, model_id: str) -> bool:
        canonical = "piper-medium" if model_id == PIPER_ADAPTER_ID else model_id
        return canonical in self._by_model

    def list_registered_models(self) -> tuple[str, ...]:
        return tuple(self._by_model.keys())

    @staticmethod
    def _is_explicit_catalog_model(model_id: str) -> bool:
        return bool(model_id) and model_id != PIPER_ADAPTER_ID and model_id in MODEL_CATALOG

    @staticmethod
    def _is_piper_voice(voice_lower: str) -> bool:
        return voice_lower.startswith("local-") or voice_lower.endswith(".onnx")

    @staticmethod
    def _match_prefix(voice_lower: str) -> str | None:
        for prefix, model_id in _VOICE_PREFIX_MAP:
            if voice_lower.startswith(prefix):
                return model_id
        return None

    @staticmethod
    def resolve_model_id(voice_id: str, explicit_model_id: str = "") -> str:
        """Resolve a voice_id to its canonical catalog model_id without deep branching."""
        if EngineRegistry._is_explicit_catalog_model(explicit_model_id):
            return explicit_model_id

        v = (voice_id or "").strip()
        v_low = v.lower()
        if EngineRegistry._is_piper_voice(v_low):
            return resolve_piper_model_id(v)

        matched = EngineRegistry._match_prefix(v_low)
        if matched is not None:
            return matched

        return "edge-tts" if ("neural" in v_low and "-" in v) else "piper-medium"

    def unload_all(self) -> None:
        for adapter in self._by_engine.values():
            adapter.unload(None)
