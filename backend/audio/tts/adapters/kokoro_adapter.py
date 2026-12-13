"""Kokoro-82M ONNX engine adapter."""

from __future__ import annotations

import time
from typing import Callable

from backend.audio.tts.adapters.base_onnx import is_module_installed
from backend.audio.tts.contracts import SynthRequest, SynthResult

RunnerFn = Callable[[SynthRequest, int], SynthResult]


class KokoroAdapter:
    engine_id = "kokoro"
    supported_models = ("kokoro-82m",)

    def __init__(self, engine=None, synth_runner: RunnerFn | None = None) -> None:
        self._engine = engine
        self._runner = synth_runner

    def is_available(self, model_id: str = "") -> tuple[bool, str]:
        if self._runner is not None or self._engine is not None:
            return True, "ok"
        if not is_module_installed("onnxruntime"):
            return False, "Missing dependency: onnxruntime"
        return True, "ok"

    def _resolve_engine(self):
        if self._engine is None:
            from backend.audio.kokoro_engine import kokoro_engine_global

            self._engine = kokoro_engine_global
        return self._engine

    def synthesize(self, request: SynthRequest, threads: int) -> SynthResult:
        safe_threads = max(1, int(threads))
        if self._runner is not None:
            return self._runner(request, safe_threads)

        t0 = time.perf_counter()
        engine = self._resolve_engine()
        raw = engine.sintetizar(
            texto=request.text,
            voz_id=request.voice_id,
            velocidad=request.speed,
            hilos=safe_threads,
        )
        pcm = raw.get("pcm", b"") if isinstance(raw, dict) else b""
        sr = int(raw.get("sr", 24000)) if isinstance(raw, dict) else 24000
        inf_s = max(1e-6, time.perf_counter() - t0)
        dur_s = (len(pcm) / 2.0) / sr if sr > 0 else 0.0
        return SynthResult(
            pcm=pcm,
            sample_rate=sr,
            text=request.text,
            model_id="kokoro-82m",
            engine_id=self.engine_id,
            threads_used=safe_threads,
            duration_s=dur_s,
            inference_s=inf_s,
            rtfx=dur_s / inf_s if dur_s > 0 else 0.0,
            meta_words=list(raw.get("meta_palabras", [])) if isinstance(raw, dict) else [],
        )

    def unload(self, model_id: str | None = None) -> None:
        if self._engine is not None and hasattr(self._engine, "descargar"):
            self._engine.descargar()
