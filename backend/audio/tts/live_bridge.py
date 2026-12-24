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
    SynthRequest,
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
    get_model_spec,
    resolve_piper_model_id,
)
from backend.audio.tts.registry import EngineRegistry

# Global singleton lock and instance
_BRIDGE_LOCK = threading.RLock()
_GLOBAL_BRIDGE: LiveTTSBridge | None = None

BATTERY_CHECK_INTERVAL_S = 30.0


_EXTENDED_PREFIX_MAP: dict[str, str] = {
    "kitten-pico:": "kitten-tts-2-pico",
    "kitten-mini:": "kitten-tts-2-mini",
    "supertonic:": "supertonic-3",
    "coqui:": "coqui-vits",
    "mms:": "mms-tts",
}


def is_extended_voice(voz_id: str) -> bool:
    """Check if voice ID belongs to the 5 new local engines."""
    vid = (voz_id or "").strip()
    return any(vid.startswith(pref) for pref in _EXTENDED_PREFIX_MAP)


def _resolve_extended_model_id(voz_id: str) -> str:
    """Find canonical model_id from voice prefix."""
    vid = (voz_id or "").strip()
    for pref, mid in _EXTENDED_PREFIX_MAP.items():
        if vid.startswith(pref):
            return mid
    return "piper-medium"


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
    "kitten": "kitten-tts-2-pico",
    "kitten-pico": "kitten-tts-2-pico",
    "kitten_pico": "kitten-tts-2-pico",
    "kitten-mini": "kitten-tts-2-mini",
    "kitten_mini": "kitten-tts-2-mini",
    "vits": "coqui-vits",
    "coqui": "coqui-vits",
    "coqui-vits": "coqui-vits",
    "coqui_vits": "coqui-vits",
    "mms": "mms-tts",
    "mms-tts": "mms-tts",
    "supertonic": "supertonic-3",
    "supertonic-tts": "supertonic-3",
    "supertonic_3": "supertonic-3",
    "supertonic-3": "supertonic-3",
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


def _detectar_extended_si_aplica(cand: str, vid: str) -> str | None:
    """Detecta si cand o vid corresponden a una voz extendida."""
    if is_extended_voice(vid):
        return _resolve_extended_model_id(vid)
    if is_extended_voice(cand):
        return _resolve_extended_model_id(cand)
    return None


def _detectar_piper_si_aplica(cand: str, vid: str) -> str | None:
    """Detecta si cand o vid corresponden a un modelo Piper (excluyendo Local-*-kokoro/pocket)."""
    for s in (cand, vid):
        if "-kokoro-" in s or "-pocket-" in s:
            return None
    if cand.startswith("local-") or vid.startswith("local-"):
        return resolve_piper_model_id(vid or cand)
    return None


def _map_legacy_engine_to_model_id(motor_or_id: str, voice_id: str = "") -> str:
    """Map legacy voice engine name or ID to canonical model_id in MODEL_CATALOG."""
    cand = (motor_or_id or "").strip().lower()
    vid = (voice_id or "").strip().lower()

    ext = _detectar_extended_si_aplica(cand, vid)
    if ext is not None:
        return ext

    pip = _detectar_piper_si_aplica(cand, vid)
    if pip is not None:
        return pip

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
        registry: EngineRegistry | None = None,
    ) -> None:
        self.lock = threading.RLock()
        self.hardware = hardware or detect_hardware_snapshot()
        self.last_battery_check = time.monotonic()
        self.calibration_cache = CalibrationCache(cache_path)
        self.compute_budget = ComputeBudget()
        self.circuit_breaker = CircuitBreaker()
        self.registry = registry or self._build_default_registry()

        self.router = HybridRouter(
            registry=self.registry,
            hardware=self.hardware,
            policy=HybridPolicy.HYBRID_SMART,
            compute_budget=self.compute_budget,
            circuit_breaker=self.circuit_breaker,
            calibration_cache=self.calibration_cache,
        )

    def _build_default_registry(self) -> EngineRegistry:
        from backend.audio.tts import create_default_registry

        return create_default_registry(ram_total_gb=self.hardware.ram_total_gb)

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

    def _log_msg(self, msg: str) -> None:
        try:
            print(msg)
        except Exception:
            try:
                safe = msg.encode("ascii", errors="replace").decode("ascii")
                print(safe)
            except Exception:
                pass

    def _synthesize_via_adapter(
        self,
        adapter: Any,
        req: SynthRequest,
        model_id: str,
        voz_id: str,
    ) -> dict[str, Any]:
        band = self.router.get_band(model_id, self.hardware)
        t0 = time.perf_counter()
        threads = band.current_threads
        try:
            res = adapter.synthesize(req, threads=threads)
            self.circuit_breaker.record_success(model_id)
            inf_s = max(0.001, time.perf_counter() - t0)
            rtfx = getattr(res, "rtfx", 0.0) or ((res.duration_s / inf_s) if inf_s > 0 else 0.0)
            self._log_msg(f"⚡ [TTS] {model_id} | {voz_id} | {threads}h | {res.duration_s:.2f}s | {rtfx:.2f}x")
            return {"pcm": res.pcm, "texto": res.text, "sr": res.sample_rate}
        except Exception as exc:
            self.circuit_breaker.record_failure(model_id, exc)
            self._log_msg(f"🔥 [TTS] Error en {model_id} ({voz_id}): {exc}")
            return {"pcm": b"", "texto": "", "sr": 24000, "warning": str(exc)}

    def synthesize_extended_voice(
        self,
        texto: str,
        voz_id: str,
        vel: float = 1.0,
        privacy_strict: bool = False,
        language: str = "es",
    ) -> dict[str, Any]:
        """Synthesize extended voice through registered adapter with circuit breaker and budget."""
        model_id = self.registry.resolve_model_id(voz_id)
        adapter = self.registry.get_adapter_for_model(model_id)
        ok, reason = adapter.is_available(model_id)
        if not ok:
            self._log_msg(f"⚠️ [TTS] Motor '{model_id}' ({voz_id}) no disponible: {reason}")
            self.circuit_breaker.record_failure(model_id, ModuleNotFoundError(reason))
            return {"pcm": b"", "texto": "", "sr": 24000, "warning": reason}

        req = SynthRequest(
            text=texto,
            voice_id=voz_id,
            model_id=model_id,
            speed=float(vel or 1.0),
            language=language,
            privacy_strict=privacy_strict,
        )
        return self._synthesize_via_adapter(adapter, req, model_id, voz_id)

    def is_preloadable_extended_voice(self, voice_id: str) -> bool:
        vid = (voice_id or "").strip().lower()
        return (
            vid.startswith(("kitten-pico:", "kitten-mini:", "supertonic:", "coqui:", "mms:", "pocket:"))
            or "-pocket-" in vid
            or vid == "pocket-tts"
            or vid == "pocket"
        )

    def get_extended_preload_key(self, voice_id: str) -> str:
        vid = (voice_id or "").strip()
        low = vid.lower()
        if low.startswith("supertonic:"):
            return "supertonic-3"
        if low.startswith("kitten-pico:"):
            return "kitten-tts-2-pico"
        if low.startswith("kitten-mini:"):
            return "kitten-tts-2-mini"
        if low.startswith("pocket:") or "-pocket-" in low or low in ("pocket", "pocket-tts"):
            return "pocket-tts"
        if low.startswith("coqui:") or low.startswith("mms:"):
            return vid
        return vid

    def get_voice_ram_estimate_mb(self, voice_id: str) -> int:
        mid = _map_legacy_engine_to_model_id(voice_id, voice_id)
        return get_model_spec(mid).ram_estimate_mb

    def is_extended_voice_loaded(self, voice_id: str) -> bool:
        if not self.is_preloadable_extended_voice(voice_id):
            return False
        try:
            mid = _map_legacy_engine_to_model_id(voice_id, voice_id)
            adapter = self.registry.get_adapter_for_model(mid)
            if hasattr(adapter, "is_loaded"):
                return bool(adapter.is_loaded(voice_id))
        except Exception:
            return False
        return False

    def preload_extended_voice(self, voice_id: str) -> bool:
        if not self.is_preloadable_extended_voice(voice_id):
            return False
        try:
            mid = _map_legacy_engine_to_model_id(voice_id, voice_id)
            adapter = self.registry.get_adapter_for_model(mid)
            if not hasattr(adapter, "preload"):
                return False
            threads = self.compute_budget.threads_per_worker(mid, self.hardware)
            return bool(adapter.preload(voice_id, threads=threads))
        except Exception:
            return False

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
