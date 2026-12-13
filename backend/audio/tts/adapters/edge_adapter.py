"""Microsoft Edge Neural cloud adapter with hard strict-privacy guard."""

from __future__ import annotations

from typing import Callable

from backend.audio.tts.adapters.base_onnx import is_module_installed
from backend.audio.tts.contracts import SynthRequest, SynthResult

RunnerFn = Callable[[SynthRequest, int], SynthResult]


class EdgeAdapter:
    engine_id = "edge"
    supported_models = ("edge-tts",)

    def __init__(self, synth_runner: RunnerFn | None = None) -> None:
        self._runner = synth_runner

    def is_available(self, model_id: str = "") -> tuple[bool, str]:
        if self._runner is not None:
            return True, "ok"
        if not is_module_installed("edge_tts"):
            return False, "Missing dependency: edge_tts"
        return True, "ok"

    def synthesize(self, request: SynthRequest, threads: int) -> SynthResult:
        if request.privacy_strict:
            return SynthResult(
                pcm=b"",
                sample_rate=24000,
                text="",
                model_id="edge-tts",
                engine_id=self.engine_id,
                threads_used=1,
                warning="Modo privacidad estricta activo: síntesis cloud Edge TTS bloqueada.",
            )
        if self._runner is not None:
            return self._runner(request, 1)
        raise RuntimeError("Edge cloud runner not configured.")

    def unload(self, model_id: str | None = None) -> None:
        pass
