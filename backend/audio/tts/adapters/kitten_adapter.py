"""Kitten TTS 2 ONNX adapter (kitten-tts-2-pico and kitten-tts-2-mini)."""

from __future__ import annotations

from typing import Callable

from backend.audio.tts.adapters.base_onnx import OnnxSessionPool, is_module_installed
from backend.audio.tts.compute_budget import RamBudgetManager
from backend.audio.tts.contracts import SynthRequest, SynthResult

RunnerFn = Callable[[SynthRequest, int], SynthResult]


class KittenAdapter:
    engine_id = "kitten"
    supported_models = ("kitten-tts-2-pico", "kitten-tts-2-mini")

    def __init__(
        self,
        ram_manager: RamBudgetManager | None = None,
        synth_runner: RunnerFn | None = None,
    ) -> None:
        self._pool = OnnxSessionPool(ram_manager=ram_manager)
        self._runner = synth_runner

    def is_available(self, model_id: str = "") -> tuple[bool, str]:
        if self._runner is not None:
            return True, "ok"
        if not is_module_installed("onnxruntime"):
            return False, "Missing dependency: onnxruntime"
        return True, "ok"

    def synthesize(self, request: SynthRequest, threads: int) -> SynthResult:
        safe_threads = max(1, int(threads))
        if self._runner is not None:
            return self._runner(request, safe_threads)
        raise RuntimeError(
            f"Kitten runtime runner not configured for model '{request.model_id}'."
        )

    def unload(self, model_id: str | None = None) -> None:
        prefix = f"{model_id}:" if model_id else None
        self._pool.unload(prefix)
