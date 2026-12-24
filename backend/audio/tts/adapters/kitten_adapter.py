"""Kitten TTS 2 ONNX adapter (kitten-tts-2-pico and kitten-tts-2-mini)."""

from __future__ import annotations

import os
import time
from contextlib import contextmanager
from typing import Callable, Iterator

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
    "kitten-tts-2-pico": "Sofia",
    "kitten-tts-2-mini": "Javier",
}


@contextmanager
def _onnx_threads_scope(threads: int) -> Iterator[None]:
    """Enforce ONNX Runtime intra/inter thread counts while KittenTTS loads its sessions."""
    import onnxruntime as ort  # type: ignore

    os.environ["OMP_NUM_THREADS"] = str(threads)
    orig_cls = getattr(ort, "InferenceSession", None)
    orig_fn = getattr(orig_cls, "__init__", None) if isinstance(orig_cls, type) else None
    if orig_cls is None or not callable(orig_fn):
        yield
        return

    def _patched_init(self, path_or_bytes, sess_options=None, *args, **kwargs):
        opts = sess_options if sess_options is not None else ort.SessionOptions()
        opts.intra_op_num_threads = threads
        opts.inter_op_num_threads = 1
        return orig_fn(self, path_or_bytes, opts, *args, **kwargs)

    try:
        orig_cls.__init__ = _patched_init  # type: ignore[method-assign]
        yield
    finally:
        orig_cls.__init__ = orig_fn  # type: ignore[method-assign]


def _resolve_voice_for_language(model: object, requested_voice: str, lang: str) -> str:
    avail = getattr(model, "available_voices", None)
    if not isinstance(avail, dict):
        return requested_voice
    lang_voices = avail.get(lang)
    if not isinstance(lang_voices, (list, tuple)) or not lang_voices:
        return requested_voice
    if requested_voice in lang_voices:
        return requested_voice
    return str(lang_voices[0])


def _ensure_kitten_g2p_fallback(lang: str) -> None:
    """Fall back to Kitten's built-in EspeakG2P if an optional misaki G2P dependency is missing."""
    espeak_map = {"ja": "ja", "zh": "cmn", "ko": "ko", "vi": "vi"}
    espeak_lang = espeak_map.get((lang or "").strip().lower())
    if not espeak_lang:
        return
    try:
        from kittenml.kittentts2_tiny.frontend import espeak as kitten_espeak  # type: ignore
        from kittenml.kittentts2_tiny.frontend import phonemize_v1  # type: ignore
    except Exception:
        return
    if lang in phonemize_v1._CACHE:
        return
    try:
        phonemize_v1.get_g2p(lang)
    except (ImportError, ModuleNotFoundError):
        phonemize_v1._CACHE[lang] = kitten_espeak.EspeakG2P(language=espeak_lang)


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

    def _load_model(self, source: str, threads: int) -> object:
        from kittenml import KittenTTS  # type: ignore

        with _onnx_threads_scope(threads):
            return KittenTTS(source)

    def _resolve_source(self, model_id: str, repo_id: str, voice_id: str) -> str:
        from backend.audio.tts.multilingual_engines import resolver_dir_local_kitten

        local_dir = resolver_dir_local_kitten(model_id, kitten_dir=self._kitten_dir)
        if local_dir:
            return local_dir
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

        source = self._resolve_source(request.model_id, repo_id, request.voice_id)
        lang = request.language or "es"
        default_voice = _DEFAULT_VOICES.get(request.model_id, "Sofia")
        requested_voice = parse_prefixed_voice(request.voice_id, default_voice)
        pool_key = f"{request.model_id}:{source}"
        est_mb = get_model_spec(request.model_id).ram_estimate_mb

        model = self._pool.get_or_create(
            pool_key,
            safe_threads,
            est_mb,
            lambda t: self._load_model(source, t),
        )

        voice_name = _resolve_voice_for_language(model, requested_voice, lang)
        t0 = time.perf_counter()
        speed = float(request.speed or 1.0)
        from backend.audio.espeak_lock import ESPEAK_GLOBAL_LOCK

        with ESPEAK_GLOBAL_LOCK:
            _ensure_kitten_g2p_fallback(lang)
            audio = model.generate(  # type: ignore
                request.text,
                voice=voice_name,
                language=lang,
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

    def _resolve_model_id(self, voice_id: str, model_id: str = "") -> str:
        if model_id:
            return model_id
        vid = (voice_id or "").strip().lower()
        if vid.startswith("kitten-mini:"):
            return "kitten-tts-2-mini"
        return "kitten-tts-2-pico"

    def is_loaded(self, voice_id: str, model_id: str = "") -> bool:
        mid = self._resolve_model_id(voice_id, model_id)
        repo_id = _KITTEN_REPOS.get(mid)
        if not repo_id:
            return False
        source = self._resolve_source(mid, repo_id, voice_id)
        pool_key = f"{mid}:{source}"
        if hasattr(self._pool, "has"):
            return bool(self._pool.has(pool_key))
        return pool_key in getattr(self._pool, "_entries", {})

    def preload(self, voice_id: str, threads: int = 2, model_id: str = "") -> bool:
        mid = self._resolve_model_id(voice_id, model_id)
        ok, _ = self.is_available(mid)
        if not ok:
            return False
        repo_id = _KITTEN_REPOS.get(mid)
        if not repo_id:
            return False
        source = self._resolve_source(mid, repo_id, voice_id)
        if source == repo_id:
            return False
        pool_key = f"{mid}:{source}"
        est_mb = get_model_spec(mid).ram_estimate_mb
        safe_threads = max(1, int(threads))
        try:
            self._pool.get_or_create(
                pool_key,
                safe_threads,
                est_mb,
                lambda t: self._load_model(source, t),
            )
            return True
        except Exception:
            return False

    def unload(self, model_id: str | None = None) -> None:
        prefix = f"{model_id}:" if model_id else None
        self._pool.unload(prefix)
