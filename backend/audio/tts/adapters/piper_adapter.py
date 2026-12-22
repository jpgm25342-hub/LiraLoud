"""Unified Piper ONNX adapter serving both piper-medium and piper-high profiles."""

from __future__ import annotations

import os
import time
from typing import Callable

from backend.audio.tts.adapters.base_onnx import (
    OnnxSessionPool,
    build_onnx_session_options,
    is_module_installed,
)
from backend.audio.tts.compute_budget import RamBudgetManager
from backend.audio.tts.contracts import SynthRequest, SynthResult
from backend.audio.tts.model_catalog import (
    PIPER_ADAPTER_ID,
    get_model_spec,
    resolve_piper_model_id,
)

RunnerFn = Callable[[SynthRequest, int], SynthResult]


class PiperAdapter:
    """Single unified Piper adapter differentiated by ModelSpec (medium vs high)."""

    engine_id = PIPER_ADAPTER_ID
    supported_models = ("piper-medium", "piper-high")

    def __init__(
        self,
        voices_dir: str = "piper_voices",
        ram_manager: RamBudgetManager | None = None,
        synth_runner: RunnerFn | None = None,
    ) -> None:
        self._voices_dir = voices_dir
        self._pool = OnnxSessionPool(ram_manager=ram_manager)
        self._runner = synth_runner

    def is_available(self, model_id: str = "") -> tuple[bool, str]:
        if self._runner is not None:
            return True, "ok"
        if not is_module_installed("onnxruntime"):
            return False, "Missing dependency: onnxruntime"
        if not is_module_installed("piper"):
            return False, "Missing dependency: piper"
        return True, "ok"

    def _normalize_request(self, request: SynthRequest) -> SynthRequest:
        model_id = request.model_id
        if not model_id or model_id == PIPER_ADAPTER_ID:
            model_id = resolve_piper_model_id(request.voice_id)
        if model_id == request.model_id:
            return request
        return SynthRequest(
            text=request.text,
            voice_id=request.voice_id,
            model_id=model_id,
            speed=request.speed,
            language=request.language,
            privacy_strict=request.privacy_strict,
            priority_high=request.priority_high,
            clone_ref_path=request.clone_ref_path,
        )

    def synthesize(self, request: SynthRequest, threads: int) -> SynthResult:
        req = self._normalize_request(request)
        safe_threads = max(1, int(threads))
        if self._runner is not None:
            return self._runner(req, safe_threads)
        return self._synthesize_onnx(req, safe_threads)

    def _load_voice(self, path_onnx: str, threads: int):
        import onnxruntime as ort  # type: ignore
        from piper.voice import PiperVoice  # type: ignore
        from backend.audio.espeak_lock import ESPEAK_GLOBAL_LOCK

        with ESPEAK_GLOBAL_LOCK:
            voice = PiperVoice.load(path_onnx, use_cuda=False)
        voice.session = ort.InferenceSession(path_onnx, build_onnx_session_options(threads))
        return voice

    def _synthesize_onnx(self, req: SynthRequest, threads: int) -> SynthResult:
        import numpy as np  # type: ignore

        t0 = time.perf_counter()
        filename = req.voice_id.replace("Local-", "")
        path_onnx = os.path.join(self._voices_dir, filename)
        spec = get_model_spec(req.model_id)
        cache_key = f"{req.model_id}:{path_onnx}"
        voice = self._pool.get_or_create(
            cache_key,
            threads=threads,
            est_mb=spec.ram_estimate_mb,
            loader=lambda n: self._load_voice(path_onnx, n),
        )
        pcm = self._run_piper_session(voice, req.text, req.speed, np)
        inf_s = max(1e-6, time.perf_counter() - t0)
        sr = int(voice.config.sample_rate)
        dur_s = (len(pcm) / 2.0) / sr if sr > 0 else 0.0
        return SynthResult(
            pcm=pcm,
            sample_rate=sr,
            text=req.text,
            model_id=req.model_id,
            engine_id=self.engine_id,
            threads_used=threads,
            duration_s=dur_s,
            inference_s=inf_s,
            rtfx=dur_s / inf_s if dur_s > 0 else 0.0,
        )

    @staticmethod
    def _run_piper_session(voice, text: str, speed: float, np_mod) -> bytes:
        from backend.audio.espeak_lock import ESPEAK_GLOBAL_LOCK

        scale = 1.0 / max(0.25, float(speed or 1.0))
        with ESPEAK_GLOBAL_LOCK:
            phonemes = voice.phonemize(text)
        id_map = voice.config.phoneme_id_map
        pids = _flatten_phoneme_ids(phonemes, id_map)
        final_ids = [0]
        for pid in pids:
            final_ids.extend([pid, 0])
        id_tensor = np_mod.expand_dims(np_mod.array(final_ids, dtype=np_mod.int64), 0)
        feed = {
            "input": id_tensor,
            "input_lengths": np_mod.array([id_tensor.shape[1]], dtype=np_mod.int64),
            "scales": np_mod.array([0.667, scale, 0.8], dtype=np_mod.float32),
        }
        if any(inp.name == "sid" for inp in voice.session.get_inputs()):
            feed["sid"] = np_mod.array([0], dtype=np_mod.int64)
        audio = voice.session.run(None, feed)[0]
        return (audio.squeeze() * 32767).clip(-32768, 32767).astype(np_mod.int16).tobytes()

    def unload(self, model_id: str | None = None) -> None:
        prefix = f"{model_id}:" if model_id else None
        self._pool.unload(prefix)


def _flatten_phoneme_ids(phonemes, id_map: dict) -> list[int]:
    result: list[int] = []
    for item in phonemes:
        items = item if isinstance(item, list) else [item]
        for sub in items:
            if sub in id_map:
                result.extend(id_map[sub])
    return result
