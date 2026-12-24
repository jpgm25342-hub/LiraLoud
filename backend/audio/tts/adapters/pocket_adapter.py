"""Pocket TTS adapter preserving zero-shot voice cloning with a strict 1-2 thread cap."""

from __future__ import annotations

import time
from typing import Callable

from backend.audio.tts.adapters.base_onnx import is_module_installed
from backend.audio.tts.contracts import SynthRequest, SynthResult

RunnerFn = Callable[[SynthRequest, int], SynthResult]
POCKET_HARD_MAX_THREADS = 2


class PocketAdapter:
    """Preserves pocket-tts for voice cloning while enforcing 1-2 thread bounds."""

    engine_id = "pocket"
    supported_models = ("pocket-tts",)

    def __init__(self, engine=None, synth_runner: RunnerFn | None = None) -> None:
        self._engine = engine
        self._runner = synth_runner

    def is_available(self, model_id: str = "") -> tuple[bool, str]:
        if self._runner is not None or self._engine is not None:
            return True, "ok"
        if not is_module_installed("torch"):
            return False, "Missing dependency: torch"
        return True, "ok"

    def _resolve_engine(self):
        if self._engine is None:
            from backend.audio.pocket_engine import pocket_engine_global

            self._engine = pocket_engine_global
        return self._engine

    @staticmethod
    def clamp_threads(threads: int) -> int:
        return max(1, min(int(threads), POCKET_HARD_MAX_THREADS))

    def synthesize(self, request: SynthRequest, threads: int) -> SynthResult:
        safe_threads = self.clamp_threads(threads)
        if self._runner is not None:
            return self._runner(request, safe_threads)

        t0 = time.perf_counter()
        engine = self._resolve_engine()
        raw = engine.sintetizar(
            texto=request.text,
            voz_id=request.voice_id,
            velocidad=request.speed,
        )
        pcm = raw.get("pcm", b"") if isinstance(raw, dict) else b""
        sr = int(raw.get("sr", 24000)) if isinstance(raw, dict) else 24000
        inf_s = max(1e-6, time.perf_counter() - t0)
        dur_s = (len(pcm) / 2.0) / sr if sr > 0 else 0.0
        return SynthResult(
            pcm=pcm,
            sample_rate=sr,
            text=request.text,
            model_id="pocket-tts",
            engine_id=self.engine_id,
            threads_used=safe_threads,
            duration_s=dur_s,
            inference_s=inf_s,
            rtfx=dur_s / inf_s if dur_s > 0 else 0.0,
        )

    @staticmethod
    def _extraer_idioma_pocket(voice_id: str) -> str:
        low = (voice_id or "").strip().lower()
        if low.startswith("local-") and "-pocket-" in low:
            parte = low[len("local-"):].split("-pocket-", 1)[0]
            if parte:
                return parte
        return "spanish"

    def is_loaded(self, voice_id: str = "") -> bool:
        try:
            engine = self._resolve_engine()
        except Exception:
            return False
        models = getattr(engine, "_models", None)
        if isinstance(models, dict) and len(models) > 0:
            return True
        return getattr(engine, "model", None) is not None or getattr(engine, "tts_model", None) is not None

    def preload(self, voice_id: str = "", threads: int = 2) -> bool:
        ok, _ = self.is_available("pocket-tts")
        if not ok:
            return False
        try:
            engine = self._resolve_engine()
            if self.is_loaded(voice_id):
                return True
            if hasattr(engine, "_obtener_modelo"):
                idioma = self._extraer_idioma_pocket(voice_id)
                return engine._obtener_modelo(idioma) is not None
            if hasattr(engine, "asegurar_modelo_cargado"):
                return bool(engine.asegurar_modelo_cargado())
            if hasattr(engine, "cargar_modelo"):
                return bool(engine.cargar_modelo())
        except Exception:
            return False
        return False

    def unload(self, model_id: str | None = None) -> None:
        if self._engine is not None and hasattr(self._engine, "descargar"):
            self._engine.descargar()
