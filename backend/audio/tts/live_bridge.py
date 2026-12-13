"""Live bridge integrating modular backend/audio/tts with legacy synthesis and RPC.

Maintains thread-safe lazily initialized LiveTTSBridge managing:
- HardwareSnapshot detection and periodic AC/Battery power mode polling.
- ComputeBudget serialization for concurrent Horno workers.
- Adaptive ThreadBandState and paragraph metrics feedback.
- Model and voice compatibility payloads for RPC and UI.
"""

from __future__ import annotations

import contextlib
import threading
import time
from typing import Any, Iterator, Mapping

from backend.audio.tts.circuit_breaker import CircuitBreaker
from backend.audio.tts.compute_budget import ComputeBudget
from backend.audio.tts.contracts import (
    CompatibilityLevel,
    EngineKind,
    HardwareSnapshot,
    HardwareTier,
    HybridPolicy,
    ModelCompatibility,
)
from backend.audio.tts.hardware_profiler import (
    CalibrationCache,
    classify_hardware_tier,
    detect_hardware_snapshot,
    evaluate_model_compatibility,
    recommend_model_threads,
)
from backend.audio.tts.hybrid_router import HybridRouter
from backend.audio.tts.model_catalog import (
    MODEL_CATALOG,
    resolve_piper_model_id,
)
from backend.audio.tts.registry import EngineRegistry

# Global singleton lock and instance
_BRIDGE_LOCK = threading.RLock()
_GLOBAL_BRIDGE: LiveTTSBridge | None = None

BATTERY_CHECK_INTERVAL_S = 30.0


_KOKORO_PREFIXES = (
    "af_", "am_", "bf_", "bm_", "zf_", "zm_", "ef_", "em_",
    "ff_", "hf_", "if_", "jf_", "pf_",
)
_KOKORO_NAMES = frozenset({"kokoro", "kokoro-82m", "kokoro_82m"})
_POCKET_NAMES = frozenset({"pocket", "pocket-tts", "pocket_tts"})
_EDGE_NAMES = frozenset({"edge", "edge-neural", "edge_neural", "edge-tts", "edge_tts", "nube"})
_ONECORE_NAMES = frozenset({"onecore", "onecore-native", "onecore_native", "win-onecore", "win_onecore"})
_STATIC_MODELS = {
    "piper": "piper-medium",
    "piper-medium": "piper-medium",
    "piper_medium": "piper-medium",
    "piper-high": "piper-high",
    "piper_high": "piper-high",
    "kitten": "kitten-pico",
    "kitten-pico": "kitten-pico",
    "kitten_pico": "kitten-pico",
    "vits": "coqui-vits",
    "coqui": "coqui-vits",
    "coqui-vits": "coqui-vits",
    "coqui_vits": "coqui-vits",
    "mms": "coqui-vits",
    "supertonic": "supertonic-2",
    "supertonic-tts": "supertonic-2",
    "supertonic_2": "supertonic-2",
    "supertonic-2": "supertonic-2",
}


def _es_voz_o_motor_kokoro(cand: str, vid: str) -> bool:
    """Verifica si el identificador corresponde a Kokoro-82M."""
    if cand in _KOKORO_NAMES or "kokoro" in vid:
        return True
    return any(vid.startswith(pref) for pref in _KOKORO_PREFIXES)


def _detectar_motor_especial(cand: str, vid: str) -> str | None:
    """Detecta Edge, OneCore o Pocket."""
    if cand in _POCKET_NAMES or "pocket" in vid:
        return "pocket-tts"
    if cand in _EDGE_NAMES or ("neural" in cand) or ("neural" in vid):
        return "edge-tts"
    if cand in _ONECORE_NAMES or cand.startswith("microsoft") or vid.startswith("microsoft"):
        return "win-onecore"
    return None


def _map_legacy_engine_to_model_id(motor_or_id: str, voice_id: str = "") -> str:
    """Map legacy voice engine name or ID to canonical model_id in MODEL_CATALOG."""
    cand = (motor_or_id or "").strip().lower()
    vid = (voice_id or "").strip().lower()

    if cand.startswith("local-") or vid.startswith("local-"):
        return resolve_piper_model_id(voice_id or motor_or_id)
    mapped = _STATIC_MODELS.get(cand)
    if mapped:
        return mapped
    if _es_voz_o_motor_kokoro(cand, vid):
        return "kokoro-82m"
    return _detectar_motor_especial(cand, vid) or "piper-medium"


def _format_compatibility_dict(compat: ModelCompatibility) -> dict[str, Any]:
    """Serialize ModelCompatibility dataclass into frontend-friendly JSON format."""
    spec = MODEL_CATALOG.get(compat.model_id)
    supports_cloning = bool(spec and spec.supports_cloning)
    return {
        "nivel": compat.level.value,
        "viable": compat.viable,
        "hilosRecomendados": compat.recommended_threads,
        "hilosMaximos": compat.max_safe_threads,
        "avisos": list(compat.warnings),
        "soportaClonacion": supports_cloning,
    }


class LiveTTSBridge:
    """Thread-safe facade coordinating hardware profiling, budgets, and metrics."""

    def __init__(
        self,
        hardware: HardwareSnapshot | None = None,
        cache_path: str = "hardware_tts_cache.json",
    ) -> None:
        self.lock = threading.RLock()
        self.hardware = hardware or detect_hardware_snapshot()
        self.last_battery_check = time.monotonic()
        self.calibration_cache = CalibrationCache(cache_path)
        self.compute_budget = ComputeBudget()
        self.circuit_breaker = CircuitBreaker()
        self.registry = EngineRegistry()

        self.router = HybridRouter(
            registry=self.registry,
            hardware=self.hardware,
            policy=HybridPolicy.HYBRID_SMART,
            compute_budget=self.compute_budget,
            circuit_breaker=self.circuit_breaker,
            calibration_cache=self.calibration_cache,
        )

    def _maybe_refresh_power_state(self) -> None:
        """Poll battery status every ~30 seconds and notify router on AC/Battery shift."""
        now = time.monotonic()
        if now - self.last_battery_check < BATTERY_CHECK_INTERVAL_S:
            return
        self.last_battery_check = now
        new_hw = detect_hardware_snapshot()
        if new_hw.on_battery != self.hardware.on_battery:
            self.hardware = new_hw
            self.router.notify_power_change(new_hw)

    def resolve_threads_for_voice(
        self,
        voz_id: str,
        es_prioridad_max: bool = False,
    ) -> tuple[str, int, HardwareSnapshot]:
        """Resolve canonical model_id and budgeted thread count for a legacy voice ID."""
        with self.lock:
            self._maybe_refresh_power_state()
            mid = _map_legacy_engine_to_model_id(voz_id, voz_id)
            spec = MODEL_CATALOG.get(mid)
            if not spec or spec.engine_kind is EngineKind.CLOUD:
                return mid, 1, self.hardware

            band = self.router.get_band(mid)
            threads = band.current_threads

            if es_prioridad_max:
                threads = min(band.hard_session_ceiling, threads + 1)

            if mid == "pocket-tts":
                threads = max(1, min(2, threads))

            return mid, max(1, threads), self.hardware

    @contextlib.contextmanager
    def synthesis_slot_for_voice(
        self,
        voz_id: str,
        es_prioridad_max: bool = False,
    ) -> Iterator[tuple[str, int]]:
        """Context manager reserving synthesis concurrency slot via ComputeBudget."""
        model_id, threads, hw = self.resolve_threads_for_voice(voz_id, es_prioridad_max)
        with self.compute_budget.synthesis_slot(model_id, hw):
            yield model_id, threads

    def record_paragraph_metrics(
        self,
        voz_id: str,
        pcm_bytes: bytes,
        sample_rate: int,
        inference_s: float,
        buffer_ahead_s: float,
    ) -> None:
        """Record paragraph latency and rtfx back to the router's adaptive thread band."""
        if not pcm_bytes or sample_rate <= 0 or inference_s <= 0.0:
            return
        audio_dur_s = (len(pcm_bytes) / 2.0) / float(sample_rate)
        rtfx = audio_dur_s / inference_s
        mid = _map_legacy_engine_to_model_id(voz_id, voz_id)
        with self.lock:
            self.router.update_after_paragraph(
                model_id=mid,
                prev_rtfx=rtfx,
                prev_frames_dropped=0,
                prev_audio_dur_s=audio_dur_s,
                buffer_ahead_s=buffer_ahead_s,
            )

    @staticmethod
    def estimate_buffer_ahead_s(pasteleria_dict: Mapping[str, Any]) -> float:
        """Sum buffered PCM seconds across pending/cooked items safely."""
        total_s = 0.0
        if not pasteleria_dict:
            return total_s
        for item in pasteleria_dict.values():
            if not isinstance(item, dict):
                continue
            pcm = item.get("pcm")
            sr = item.get("sr") or 22050
            if isinstance(pcm, (bytes, bytearray)) and sr > 0:
                total_s += (len(pcm) / 2.0) / float(sr)
        return total_s

    def build_compatibility_payload(self, hw: HardwareSnapshot | None = None) -> dict[str, Any]:
        """Construct full JSON-serializable compatibility payload for all catalog models."""
        active_hw = hw or self.hardware
        models_data: dict[str, Any] = {}
        for mid in MODEL_CATALOG:
            compat = evaluate_model_compatibility(mid, active_hw)
            models_data[mid] = _format_compatibility_dict(compat)

        return {
            "tier": classify_hardware_tier(active_hw).value,
            "power_mode": "battery" if active_hw.on_battery else "cable",
            "on_battery": active_hw.on_battery,
            "physical_cores": active_hw.physical_cores,
            "logical_threads": active_hw.logical_threads,
            "ram_total_gb": active_hw.ram_total_gb,
            "models": models_data,
        }

    def build_voice_compatibility(
        self,
        motor_or_model: str,
        voice_id: str = "",
        hw: HardwareSnapshot | None = None,
    ) -> dict[str, Any]:
        """Evaluate compatibility for a single store voice or motor item."""
        active_hw = hw or self.hardware
        mid = _map_legacy_engine_to_model_id(motor_or_model, voice_id)
        if mid not in MODEL_CATALOG:
            return {
                "nivel": CompatibilityLevel.OPTIMAL.value,
                "viable": True,
                "hilosRecomendados": 1,
                "hilosMaximos": 1,
                "avisos": [],
                "soportaClonacion": False,
            }
        compat = evaluate_model_compatibility(mid, active_hw)
        return _format_compatibility_dict(compat)


def get_live_tts_bridge() -> LiveTTSBridge:
    """Retrieve or initialize the thread-safe global LiveTTSBridge singleton."""
    global _GLOBAL_BRIDGE
    if _GLOBAL_BRIDGE is None:
        with _BRIDGE_LOCK:
            if _GLOBAL_BRIDGE is None:
                _GLOBAL_BRIDGE = LiveTTSBridge()
    return _GLOBAL_BRIDGE


def reset_live_tts_bridge() -> None:
    """Reset the global LiveTTSBridge singleton (useful in test suites)."""
    global _GLOBAL_BRIDGE
    with _BRIDGE_LOCK:
        _GLOBAL_BRIDGE = None
