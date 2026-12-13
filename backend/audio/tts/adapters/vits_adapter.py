"""VITS-family adapter covering mms-tts, coqui-vits, and supertonic-3 with dependency guards."""

from __future__ import annotations

from typing import Callable

from backend.audio.tts.adapters.base_onnx import is_module_installed
from backend.audio.tts.contracts import SynthRequest, SynthResult

RunnerFn = Callable[[SynthRequest, int], SynthResult]
ModuleCheckFn = Callable[[str], bool]

_MODEL_REQUIRED_MODULES: dict[str, tuple[str, ...]] = {
    "coqui-vits": ("six", "torch"),
    "mms-tts": ("torch",),
    "supertonic-3": ("onnxruntime",),
}


class VitsAdapter:
    engine_id = "vits"
    supported_models = ("mms-tts", "coqui-vits", "supertonic-3")

    def __init__(
        self,
        synth_runner: RunnerFn | None = None,
        module_checker: ModuleCheckFn | None = None,
    ) -> None:
        self._runner = synth_runner
        self._check_module = module_checker or is_module_installed

    def is_available(self, model_id: str = "") -> tuple[bool, str]:
        if self._runner is not None:
            return True, "ok"
        required = _MODEL_REQUIRED_MODULES.get(model_id, ())
        for mod_name in required:
            if not self._check_module(mod_name):
                return False, f"Missing dependency: {mod_name}"
        return True, "ok"

    def synthesize(self, request: SynthRequest, threads: int) -> SynthResult:
        safe_threads = max(1, int(threads))
        if self._runner is not None:
            return self._runner(request, safe_threads)
        ok, reason = self.is_available(request.model_id)
        if not ok:
            raise ModuleNotFoundError(reason)
        raise RuntimeError(
            f"VITS runtime runner not configured for model '{request.model_id}'."
        )

    def unload(self, model_id: str | None = None) -> None:
        pass
