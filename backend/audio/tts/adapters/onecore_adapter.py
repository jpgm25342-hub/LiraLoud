"""Windows OneCore SAPI local fallback adapter."""

from __future__ import annotations

import sys
from typing import Callable

from backend.audio.tts.contracts import SynthRequest, SynthResult

RunnerFn = Callable[[SynthRequest, int], SynthResult]


class OneCoreAdapter:
    engine_id = "onecore"
    supported_models = ("win-onecore",)

    def __init__(self, synth_runner: RunnerFn | None = None) -> None:
        self._runner = synth_runner

    def is_available(self, model_id: str = "") -> tuple[bool, str]:
        if self._runner is not None:
            return True, "ok"
        if sys.platform != "win32":
            return False, "Windows OneCore is only available on Windows"
        return True, "ok"

    def synthesize(self, request: SynthRequest, threads: int) -> SynthResult:
        if self._runner is not None:
            return self._runner(request, 1)
        raise RuntimeError("Windows OneCore runner not configured.")

    def unload(self, model_id: str | None = None) -> None:
        pass
