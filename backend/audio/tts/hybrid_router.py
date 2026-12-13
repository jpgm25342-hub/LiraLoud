"""Hybrid local/cloud TTS router with privacy guard, fallback chains, and adaptive bands."""

from __future__ import annotations

from dataclasses import replace

from backend.audio.tts.circuit_breaker import CircuitBreaker
from backend.audio.tts.compute_budget import ComputeBudget
from backend.audio.tts.contracts import (
    EngineKind,
    HardwareSnapshot,
    HybridPolicy,
    ModelSpec,
    SynthRequest,
    SynthResult,
)
from backend.audio.tts.hardware_profiler import (
    CalibrationCache,
    evaluate_model_compatibility,
)
from backend.audio.tts.model_catalog import MODEL_CATALOG, get_model_spec
from backend.audio.tts.registry import EngineRegistry
from backend.audio.tts.thread_band import (
    ThreadBandState,
    apply_power_transition,
    create_thread_band_for_hardware,
    next_threads_for_next_paragraph,
)


class HybridRouter:
    """Route synthesis requests across local & cloud engines honoring hardware, battery, and privacy."""

    def __init__(
        self,
        registry: EngineRegistry,
        hardware: HardwareSnapshot,
        policy: HybridPolicy = HybridPolicy.HYBRID_SMART,
        compute_budget: ComputeBudget | None = None,
        circuit_breaker: CircuitBreaker | None = None,
        calibration_cache: CalibrationCache | None = None,
    ) -> None:
        self._registry = registry
        self._hardware = hardware
        self._policy = policy
        self._budget = compute_budget or ComputeBudget()
        self._breaker = circuit_breaker or CircuitBreaker()
        self._cache = calibration_cache
        self._bands: dict[str, ThreadBandState] = {}

    @property
    def hardware(self) -> HardwareSnapshot:
        return self._hardware

    def get_band(self, model_id: str, hw: HardwareSnapshot | None = None) -> ThreadBandState:
        active_hw = hw or self._hardware
        if model_id not in self._bands:
            calibrated = self._read_calibrated_elbow(active_hw, model_id)
            self._bands[model_id] = create_thread_band_for_hardware(
                model_id, active_hw, calibrated_elbow=calibrated
            )
        return self._bands[model_id]

    def _read_calibrated_elbow(self, hw: HardwareSnapshot, model_id: str) -> int | None:
        if self._cache is None:
            return None
        entry = self._cache.get_entry(hw, model_id)
        return int(entry["elbow_threads"]) if entry and "elbow_threads" in entry else None

    def _allow_cloud(self, request: SynthRequest) -> bool:
        if request.privacy_strict:
            return False
        return self._policy is not HybridPolicy.LOCAL_ONLY

    def _is_model_runnable(self, model_id: str, allow_cloud: bool) -> bool:
        if not self._registry.has_model(model_id):
            return False
        if self._breaker.is_open(model_id):
            return False
        spec = get_model_spec(model_id)
        if spec.engine_kind is EngineKind.CLOUD and not allow_cloud:
            return False
        ok, _ = self._registry.get_adapter_for_model(model_id).is_available(model_id)
        return ok

    @staticmethod
    def _supports_language(spec: ModelSpec, language: str) -> bool:
        lang = (language or "").strip().lower()[:2]
        return not lang or "*" in spec.languages or lang in spec.languages

    def _is_valid_fallback(
        self,
        spec: ModelSpec,
        primary_model_id: str,
        language: str,
        allow_cloud: bool,
        hw: HardwareSnapshot,
    ) -> bool:
        if spec.model_id == primary_model_id or not spec.is_fallback_candidate:
            return False
        if not self._supports_language(spec, language):
            return False
        if not self._is_model_runnable(spec.model_id, allow_cloud):
            return False
        return evaluate_model_compatibility(spec.model_id, hw).viable

    def _build_fallback_chain(
        self,
        primary_model_id: str,
        request: SynthRequest,
        hw: HardwareSnapshot,
    ) -> list[str]:
        allow_cloud = self._allow_cloud(request)
        candidates = [
            spec
            for spec in MODEL_CATALOG.values()
            if self._is_valid_fallback(spec, primary_model_id, request.language, allow_cloud, hw)
        ]
        candidates.sort(key=lambda s: s.fallback_priority)
        chain = [spec.model_id for spec in candidates]
        if "win-onecore" not in chain and self._is_model_runnable("win-onecore", allow_cloud):
            chain.append("win-onecore")
        return chain

    def _should_keep_primary(
        self,
        spec: ModelSpec,
        viable: bool,
        primary_ok: bool,
    ) -> bool:
        if not primary_ok:
            return False
        return viable or spec.supports_cloning or self._policy is HybridPolicy.MANUAL

    def select_candidates(
        self,
        request: SynthRequest,
        hw: HardwareSnapshot | None = None,
    ) -> tuple[list[str], tuple[str, ...]]:
        """Return ordered candidate model_ids and any compatibility warnings."""
        active_hw = hw or self._hardware
        primary = self._registry.resolve_model_id(request.voice_id, request.model_id)
        spec = get_model_spec(primary)
        compat = evaluate_model_compatibility(primary, active_hw)
        allow_cloud = self._allow_cloud(request)
        warnings = list(compat.warnings)

        primary_ok = self._is_model_runnable(primary, allow_cloud)
        ordered: list[str] = []
        if self._should_keep_primary(spec, compat.viable, primary_ok):
            ordered.append(primary)
        elif spec.engine_kind is EngineKind.CLOUD and request.privacy_strict:
            warnings.append("Modo privacidad estricta activo: redirigiendo a motor local.")

        ordered.extend(self._build_fallback_chain(primary, request, active_hw))
        return ordered, tuple(warnings)

    def _attempt_model(
        self,
        model_id: str,
        request: SynthRequest,
        hw: HardwareSnapshot,
        warnings: tuple[str, ...],
    ) -> SynthResult | None:
        band = self.get_band(model_id, hw)
        adapter = self._registry.get_adapter_for_model(model_id)
        req = replace(request, model_id=model_id)
        try:
            with self._budget.synthesis_slot(model_id, hw) as budgeted_threads:
                threads = max(1, min(band.current_threads, budgeted_threads))
                result = adapter.synthesize(req, threads=threads)
            self._breaker.record_success(model_id)
            if warnings and not result.warning:
                result.warning = " ".join(warnings)
            return result
        except Exception as exc:
            self._breaker.record_failure(model_id, exc)
            return None

    def synthesize(self, request: SynthRequest, hw: HardwareSnapshot | None = None) -> SynthResult:
        """Synthesize audio with adaptive threads, concurrency budget, privacy guard, and fallbacks."""
        active_hw = hw or self._hardware
        candidates, warnings = self.select_candidates(request, active_hw)
        for model_id in candidates:
            result = self._attempt_model(model_id, request, active_hw, warnings)
            if result is not None and len(result.pcm) > 0:
                return result

        return SynthResult(
            pcm=b"",
            sample_rate=22050,
            text="",
            model_id=candidates[0] if candidates else "none",
            engine_id="none",
            threads_used=1,
            warning="No se encontró un motor TTS disponible para sintetizar este bloque.",
        )

    def update_after_paragraph(
        self,
        model_id: str,
        prev_rtfx: float,
        prev_frames_dropped: int,
        prev_audio_dur_s: float,
        buffer_ahead_s: float,
    ) -> tuple[int, str]:
        band = self.get_band(model_id)
        return next_threads_for_next_paragraph(
            band,
            prev_rtfx=prev_rtfx,
            prev_frames_dropped=prev_frames_dropped,
            prev_audio_dur_s=prev_audio_dur_s,
            buffer_ahead_s=buffer_ahead_s,
        )

    def notify_power_change(self, hw: HardwareSnapshot) -> dict[str, tuple[int, str]]:
        self._hardware = hw
        transitions: dict[str, tuple[int, str]] = {}
        for model_id, band in self._bands.items():
            transitions[model_id] = apply_power_transition(band, hw)
        return transitions
