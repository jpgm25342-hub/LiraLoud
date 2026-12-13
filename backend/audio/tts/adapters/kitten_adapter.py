"""Kitten TTS 2 ONNX adapter (kitten-tts-2-pico and kitten-tts-2-mini)."""

from __future__ import annotations

import os
import time
from typing import Callable

from backend.audio.tts.adapters.audio_utils import (
    compute_pcm_duration_s,
    float_audio_to_pcm16,
    parse_prefixed_voice,
)
from backend.audio.tts.adapters.base_onnx import OnnxSessionPool, is_module_installed
from backend.audio.tts.compute_budget import RamBudgetManager
from backend.audio.tts.contracts import SynthRequest, SynthResult
from backend.audio.tts.model_catalog import get_model_spec

RunnerFn = Callable[[SynthRequest, int], SynthResult]
ModuleCheckFn = Callable[[str], bool]

_KITTEN_REPOS: dict[str, str] = {
    "kitten-tts-2-pico": "KittenML/kitten-tts-2-pico",
    "kitten-tts-2-mini": "KittenML/kitten-tts-2-mini",
}
_DEFAULT_VOICES: dict[str, str] = {
    "kitten-tts-2-pico": "Paul",
    "kitten-tts-2-mini": "Javier",
}


def _is_mod_available(name: str, check_fn: ModuleCheckFn) -> bool:
    try:
        return check_fn(name)
    except ValueError:
        import sys
        return name in sys.modules
    except Exception:
        return False


class KittenAdapter:
    engine_id = "kitten"
    supported_models = ("kitten-tts-2-pico", "kitten-tts-2-mini")

    def __init__(
        self,
        ram_manager: RamBudgetManager | None = None,
        synth_runner: RunnerFn | None = None,
        module_checker: ModuleCheckFn | None = None,
        kitten_dir: str = "kitten_models",
    ) -> None:
        self._pool = OnnxSessionPool(ram_manager=ram_manager)
        self._runner = synth_runner
        self._check_module = module_checker or is_module_installed
        self._kitten_dir = kitten_dir

    def is_available(self, model_id: str = "") -> tuple[bool, str]:
        if self._runner is not None:
            return True, "ok"
        for mod_name in ("onnxruntime", "kittenml"):
            if not _is_mod_available(mod_name, self._check_module):
                return False, f"Missing dependency: {mod_name}"
        return True, "ok"

    def _load_model(self, repo_id: str, threads: int) -> object:
        from kittenml import KittenTTS  # type: ignore

        return KittenTTS(repo_id, threads=threads)

    def _resolve_source(self, repo_id: str, voice_id: str) -> str:
        safe_id = voice_id.replace(":", "__").replace("/", "_")
        cand_local = os.path.join(self._kitten_dir, safe_id)
        if os.path.isdir(cand_local) and os.path.isfile(os.path.join(cand_local, "config.json")):
            return cand_local
        return repo_id

    def synthesize(self, request: SynthRequest, threads: int) -> SynthResult:
        safe_threads = max(1, int(threads))
        if self._runner is not None:
            return self._runner(request, safe_threads)

        ok, reason = self.is_available(request.model_id)
        if not ok:
            raise ModuleNotFoundError(reason)

        repo_id = _KITTEN_REPOS.get(request.model_id)
        if not repo_id:
            raise ValueError(f"Unsupported Kitten model: {request.model_id}")

        source = self._resolve_source(repo_id, request.voice_id)
        default_voice = _DEFAULT_VOICES.get(request.model_id, "Paul")
        voice_name = parse_prefixed_voice(request.voice_id, default_voice)
        pool_key = f"{request.model_id}:{source}"
        est_mb = get_model_spec(request.model_id).ram_estimate_mb

        model = self._pool.get_or_create(
            pool_key,
            safe_threads,
            est_mb,
            lambda t: self._load_model(source, t),
        )

        t0 = time.perf_counter()
        speed = float(request.speed or 1.0)
        audio = model.generate(  # type: ignore
            request.text,
            voice=voice_name,
            language=request.language or "es",
            speed=speed,
        )
        inf_s = max(0.001, time.perf_counter() - t0)

        sr = int(getattr(model, "sample_rate", 24000))
        pcm_bytes = float_audio_to_pcm16(audio)
        dur_s = compute_pcm_duration_s(pcm_bytes, sr)
        rtfx = (dur_s / inf_s) if inf_s > 0 else 0.0

        return SynthResult(
            pcm=pcm_bytes,
            sample_rate=sr,
            text=request.text,
            model_id=request.model_id,
            engine_id=self.engine_id,
            threads_used=safe_threads,
            duration_s=dur_s,
            inference_s=inf_s,
            rtfx=rtfx,
        )

    def unload(self, model_id: str | None = None) -> None:
        prefix = f"{model_id}:" if model_id else None
        self._pool.unload(prefix)
