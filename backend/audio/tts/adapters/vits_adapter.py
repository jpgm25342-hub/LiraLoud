"""VITS-family adapter covering mms-tts, coqui-vits, and supertonic-3 with dependency guards."""

from __future__ import annotations

import os
import re
import time
from typing import Any, Callable

from backend.audio.tts.adapters.audio_utils import (
    compute_pcm_duration_s,
    expand_numbers_to_words,
    float_audio_to_pcm16,
    parse_prefixed_voice,
    sanitize_control_chars,
)
from backend.audio.tts.adapters.base_onnx import is_module_installed
from backend.audio.tts.contracts import SynthRequest, SynthResult

RunnerFn = Callable[[SynthRequest, int], SynthResult]
ModuleCheckFn = Callable[[str], bool]

_ISO_MAP = {
    "es": "spa",
    "en": "eng",
    "fr": "fra",
    "de": "deu",
    "pt": "por",
    "it": "ita",
    "ru": "rus",
    "ar": "ara",
    "hi": "hin",
    "tr": "tur",
    "vi": "vie",
}


def _resolve_iso3(lang: str) -> str:
    cleaned = (lang or "spa").strip().lower()
    return _ISO_MAP.get(cleaned, cleaned)


def _is_mod_available(name: str, check_fn: ModuleCheckFn) -> bool:
    try:
        return check_fn(name)
    except ValueError:
        import sys
        return name in sys.modules
    except Exception:
        return False


class VitsAdapter:
    engine_id = "vits"
    supported_models = ("mms-tts", "coqui-vits", "supertonic-3")

    def __init__(
        self,
        synth_runner: RunnerFn | None = None,
        module_checker: ModuleCheckFn | None = None,
        supertonic_dir: str = "supertonic_models",
        mms_dir: str = "mms_models",
        coqui_dir: str = "coqui_models",
    ) -> None:
        self._runner = synth_runner
        self._check_module = module_checker or is_module_installed
        self._supertonic_dir = supertonic_dir
        self._mms_dir = mms_dir
        self._coqui_dir = coqui_dir
        self._models: dict[Any, Any] = {}

    def is_available(self, model_id: str = "") -> tuple[bool, str]:
        if self._runner is not None:
            return True, "ok"
        if model_id == "coqui-vits":
            if _is_mod_available("sherpa_onnx", self._check_module):
                return True, "ok"
            return self._check_available(("six", "torch", "TTS"))
        if model_id == "supertonic-3":
            return self._check_available(("supertonic", "onnxruntime"))
        if model_id == "mms-tts":
            if _is_mod_available("sherpa_onnx", self._check_module):
                return True, "ok"
            if _is_mod_available("transformers", self._check_module) and _is_mod_available("torch", self._check_module):
                return True, "ok"
            return False, "Missing dependency: sherpa_onnx or (transformers and torch)"
        return True, "ok"

    def _check_available(self, mods: tuple[str, ...]) -> tuple[bool, str]:
        for mod in mods:
            if not _is_mod_available(mod, self._check_module):
                return False, f"Missing dependency: {mod}"
        return True, "ok"

    def synthesize(self, request: SynthRequest, threads: int) -> SynthResult:
        safe_threads = max(1, int(threads))
        if self._runner is not None:
            return self._runner(request, safe_threads)
        ok, reason = self.is_available(request.model_id)
        if not ok:
            raise ModuleNotFoundError(reason)

        t0 = time.perf_counter()
        if request.model_id == "supertonic-3":
            audio, sr = self._synth_supertonic(request, safe_threads)
        elif request.model_id == "coqui-vits":
            audio, sr = self._synth_coqui(request, safe_threads)
        elif request.model_id == "mms-tts":
            audio, sr = self._synth_mms(request, safe_threads)
        else:
            raise ValueError(f"Unknown VITS model: {request.model_id}")

        inf_s = max(0.001, time.perf_counter() - t0)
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

    def _resolve_supertonic_dir(self, voice_name: str) -> str:
        from backend.audio.tts.multilingual_engines import resolver_dir_local_supertonic

        local_dir = resolver_dir_local_supertonic(supertonic_dir=self._supertonic_dir)
        if local_dir:
            return local_dir
        safe_voice = f"supertonic__{voice_name}"
        cand = os.path.join(self._supertonic_dir, safe_voice)
        if os.path.isfile(os.path.join(cand, "onnx", "tts.json")):
            return cand
        return self._supertonic_dir

    def _synth_supertonic(self, req: SynthRequest, threads: int) -> tuple[Any, int]:
        voice_name = parse_prefixed_voice(req.voice_id, "M1")
        target_dir = self._resolve_supertonic_dir(voice_name)
        has_onnx = os.path.isfile(os.path.join(target_dir, "onnx", "tts.json"))
        os.environ["SUPERTONIC_CACHE_DIR"] = target_dir
        os.environ["SUPERTONIC_INTRA_OP_THREADS"] = str(threads)
        os.environ["SUPERTONIC_INTER_OP_THREADS"] = "1"

        cache_key = ("supertonic-3", threads, target_dir)
        if cache_key not in self._models:
            from supertonic import TTS as SupertonicTTS  # type: ignore

            self._models[cache_key] = SupertonicTTS(auto_download=not has_onnx)

        model = self._models[cache_key]
        style = model.get_voice_style(voice_name=voice_name)
        speed = float(req.speed or 1.0)
        lang = req.language or "es"
        clean_text = sanitize_control_chars(req.text)
        wav, _ = model.synthesize(clean_text, voice_style=style, lang=lang, speed=speed, total_steps=8)
        sr = int(getattr(model, "sample_rate", 44100))
        return wav, sr

    def _fonemizar_espeak_codepoints(self, text: str, espeak_voice: str) -> list[list[int]]:
        """Phonemize text into IPA codepoints via piper.espeakbridge for sherpa-onnx VITS."""
        from piper import espeakbridge  # type: ignore
        from backend.audio.espeak_lock import (
            ESPEAK_GLOBAL_LOCK,
            ensure_espeak_initialized,
            limpiar_texto_para_espeak,
        )

        texto_seguro = limpiar_texto_para_espeak(text)
        if not texto_seguro.strip():
            return []
        with ESPEAK_GLOBAL_LOCK:
            ensure_espeak_initialized()
            espeakbridge.set_voice(espeak_voice)
            clauses = espeakbridge.get_phonemes(texto_seguro)

        partes: list[str] = []
        for phonemes_str, terminator_str, _ in clauses:
            cleaned = re.sub(r"\([^)]+\)", "", phonemes_str or "").strip()
            term = terminator_str or ""
            if cleaned:
                partes.append(cleaned + term)
            elif term:
                partes.append(term)
        ipa = " ".join(partes).strip()
        return [[ord(ch) for ch in ipa]] if ipa else []

    def _detect_coqui_espeak_voice(self, model_p: str, lang: str) -> str:
        """Read the espeak voice from ONNX model metadata or infer from language code."""
        try:
            import onnxruntime as ort  # type: ignore

            sess = ort.InferenceSession(model_p, providers=["CPUExecutionProvider"])
            meta = sess.get_modelmeta().custom_metadata_map or {}
            if meta.get("has_espeak") == "1" and meta.get("voice"):
                return str(meta["voice"])
        except Exception:
            pass
        lang_map = {"en": "en-us", "es": "es", "fr": "fr-fr", "de": "de", "it": "it", "pt": "pt-br"}
        return lang_map.get((lang or "en").strip().lower()[:2], "en-us")

    def _synth_coqui_sherpa(self, req: SynthRequest, threads: int, local_dir: str) -> tuple[Any, int]:
        import sherpa_onnx  # type: ignore

        cache_key = ("coqui_sherpa", local_dir, threads)
        if cache_key not in self._models:
            model_p = os.path.join(local_dir, "model.onnx")
            tokens_p = os.path.join(local_dir, "tokens.txt")
            espeak_dir = os.path.join(local_dir, "espeak-ng-data")
            data_dir = espeak_dir if os.path.isdir(espeak_dir) else ""

            cfg = sherpa_onnx.OfflineTtsConfig(
                model=sherpa_onnx.OfflineTtsModelConfig(
                    vits=sherpa_onnx.OfflineTtsVitsModelConfig(
                        model=model_p,
                        lexicon="",
                        tokens=tokens_p,
                        data_dir=data_dir,
                    ),
                    num_threads=threads,
                ),
                max_num_sentences=1,
            )
            espeak_voice = self._detect_coqui_espeak_voice(model_p, req.language) if data_dir else ""
            self._models[cache_key] = (sherpa_onnx.OfflineTts(cfg), espeak_voice)

        tts, espeak_voice = self._models[cache_key]
        speed = float(req.speed or 1.0)
        text_in = sanitize_control_chars(req.text)
        if not espeak_voice:
            text_in = expand_numbers_to_words(text_in, req.language)
        audio = tts.generate(text_in, sid=0, speed=speed)
        samples = getattr(audio, "samples", audio)
        if len(samples) == 0 and espeak_voice and hasattr(sherpa_onnx, "GenerationConfig"):
            cps = self._fonemizar_espeak_codepoints(text_in, espeak_voice)
            if cps:
                gcfg = sherpa_onnx.GenerationConfig()
                gcfg.phoneme_codepoints = cps
                gcfg.speed = speed
                audio = tts.generate(text_in, gcfg)
                samples = getattr(audio, "samples", audio)
        return samples, int(audio.sample_rate)

    def _synth_coqui(self, req: SynthRequest, threads: int) -> tuple[Any, int]:
        safe_id = req.voice_id.replace(":", "__").replace("/", "_")
        local_dir = os.path.join(self._coqui_dir, safe_id)
        has_onnx = os.path.isfile(os.path.join(local_dir, "model.onnx"))
        has_tokens = os.path.isfile(os.path.join(local_dir, "tokens.txt"))
        has_sherpa = _is_mod_available("sherpa_onnx", self._check_module)

        if has_sherpa and has_onnx and has_tokens:
            return self._synth_coqui_sherpa(req, threads, local_dir)

        # Legacy fallback to TTS.api.TTS
        import torch  # type: ignore

        torch.set_num_threads(threads)
        model_name = "tts_models/es/css10/vits"
        cache_key = ("coqui-vits", model_name)
        if cache_key not in self._models:
            from TTS.api import TTS as CoquiTTS  # type: ignore

            self._models[cache_key] = CoquiTTS(model_name=model_name, gpu=False)

        model = self._models[cache_key]
        wav = model.tts(req.text)
        return wav, 22050

    def _synth_mms(self, req: SynthRequest, threads: int) -> tuple[Any, int]:
        iso3 = _resolve_iso3(req.language)
        local_dir = os.path.join(self._mms_dir, f"vits-mms-{iso3}") if self._mms_dir else f"vits-mms-{iso3}"
        onnx_model = os.path.join(local_dir, "model.onnx")
        tokens_file = os.path.join(local_dir, "tokens.txt")

        has_sherpa = _is_mod_available("sherpa_onnx", self._check_module)
        has_local = os.path.exists(onnx_model) and os.path.exists(tokens_file)

        if has_sherpa and has_local:
            return self._synth_mms_sherpa(req, threads, onnx_model, tokens_file, iso3)
        return self._synth_mms_torch(req, threads, iso3)

    def _synth_mms_sherpa(self, req: SynthRequest, threads: int, model_p: str, tokens_p: str, iso3: str) -> tuple[Any, int]:
        cache_key = ("sherpa", iso3, threads)
        if cache_key not in self._models:
            import sherpa_onnx  # type: ignore

            cfg = sherpa_onnx.OfflineTtsConfig(
                model=sherpa_onnx.OfflineTtsModelConfig(
                    vits=sherpa_onnx.OfflineTtsVitsModelConfig(
                        model=model_p,
                        lexicon="",
                        tokens=tokens_p,
                        data_dir="",
                    ),
                    num_threads=threads,
                ),
                max_num_sentences=1,
            )
            self._models[cache_key] = sherpa_onnx.OfflineTts(cfg)

        tts = self._models[cache_key]
        speed = float(req.speed or 1.0)
        text_in = expand_numbers_to_words(sanitize_control_chars(req.text), req.language)
        audio = tts.generate(text_in, sid=0, speed=speed)
        samples = getattr(audio, "samples", audio)
        return samples, int(audio.sample_rate)

    def _resolve_mms_transformers_source(self, iso3: str) -> tuple[str, bool]:
        cand1 = os.path.join(self._mms_dir, f"mms__{iso3}")
        if os.path.isdir(cand1) and os.path.isfile(os.path.join(cand1, "config.json")):
            return cand1, True
        cand2 = os.path.join(self._mms_dir, f"vits-mms-{iso3}")
        if os.path.isdir(cand2) and os.path.isfile(os.path.join(cand2, "config.json")):
            return cand2, True
        return f"facebook/mms-tts-{iso3}", False

    def _synth_mms_torch(self, req: SynthRequest, threads: int, iso3: str) -> tuple[Any, int]:
        import torch  # type: ignore
        from transformers import AutoTokenizer, VitsModel  # type: ignore

        torch.set_num_threads(threads)
        source, is_local = self._resolve_mms_transformers_source(iso3)
        cache_key = ("torch_mms", iso3, source)
        if cache_key not in self._models:
            kw = {"local_files_only": True} if is_local else {}
            tok = AutoTokenizer.from_pretrained(source, **kw)
            model = VitsModel.from_pretrained(source, **kw)
            self._models[cache_key] = (tok, model)

        tok, model = self._models[cache_key]
        text_in = expand_numbers_to_words(sanitize_control_chars(req.text), req.language)
        inputs = tok(text_in, return_tensors="pt")
        with torch.no_grad():
            output = model(**inputs).waveform
        sr = int(getattr(model.config, "sampling_rate", 16000))
        return output, sr

    def _resolve_model_id(self, voice_id: str, model_id: str = "") -> str:
        if model_id:
            return model_id
        vid = (voice_id or "").strip().lower()
        if vid.startswith("supertonic:"):
            return "supertonic-3"
        if vid.startswith("coqui:"):
            return "coqui-vits"
        if vid.startswith("mms:"):
            return "mms-tts"
        return ""

    def is_loaded(self, voice_id: str, model_id: str = "") -> bool:
        mid = self._resolve_model_id(voice_id, model_id)
        if mid == "supertonic-3":
            return any(isinstance(k, tuple) and k[0] == "supertonic-3" for k in self._models)
        if mid == "coqui-vits":
            safe_id = voice_id.replace(":", "__").replace("/", "_")
            local_dir = os.path.join(self._coqui_dir, safe_id)
            return any(
                isinstance(k, tuple) and k[0] in ("coqui_sherpa", "coqui-vits") and (len(k) < 2 or k[1] == local_dir)
                for k in self._models
            )
        if mid == "mms-tts":
            iso3 = _resolve_iso3(parse_prefixed_voice(voice_id, "spa"))
            return any(
                isinstance(k, tuple) and k[0] in ("sherpa", "torch_mms") and len(k) > 1 and k[1] == iso3
                for k in self._models
            )
        return False

    def preload(self, voice_id: str, threads: int = 2, model_id: str = "") -> bool:
        mid = self._resolve_model_id(voice_id, model_id)
        ok, _ = self.is_available(mid)
        if not ok:
            return False
        safe_threads = max(1, int(threads))
        try:
            if mid == "supertonic-3":
                voice_name = parse_prefixed_voice(voice_id, "M1")
                target_dir = self._resolve_supertonic_dir(voice_name)
                if not os.path.isfile(os.path.join(target_dir, "onnx", "tts.json")):
                    return False
                os.environ["SUPERTONIC_CACHE_DIR"] = target_dir
                os.environ["SUPERTONIC_INTRA_OP_THREADS"] = str(safe_threads)
                os.environ["SUPERTONIC_INTER_OP_THREADS"] = "1"
                cache_key = ("supertonic-3", safe_threads, target_dir)
                if cache_key not in self._models:
                    from supertonic import TTS as SupertonicTTS  # type: ignore

                    self._models[cache_key] = SupertonicTTS(auto_download=False)
                return True
            if mid == "coqui-vits":
                safe_id = voice_id.replace(":", "__").replace("/", "_")
                local_dir = os.path.join(self._coqui_dir, safe_id)
                model_p = os.path.join(local_dir, "model.onnx")
                tokens_p = os.path.join(local_dir, "tokens.txt")
                if not (os.path.isfile(model_p) and os.path.isfile(tokens_p) and _is_mod_available("sherpa_onnx", self._check_module)):
                    return False
                import sherpa_onnx  # type: ignore

                cache_key = ("coqui_sherpa", local_dir, safe_threads)
                if cache_key not in self._models:
                    espeak_dir = os.path.join(local_dir, "espeak-ng-data")
                    data_dir = espeak_dir if os.path.isdir(espeak_dir) else ""
                    cfg = sherpa_onnx.OfflineTtsConfig(
                        model=sherpa_onnx.OfflineTtsModelConfig(
                            vits=sherpa_onnx.OfflineTtsVitsModelConfig(
                                model=model_p,
                                lexicon="",
                                tokens=tokens_p,
                                data_dir=data_dir,
                            ),
                            num_threads=safe_threads,
                        ),
                        max_num_sentences=1,
                    )
                    espeak_voice = self._detect_coqui_espeak_voice(model_p, "es") if data_dir else ""
                    self._models[cache_key] = (sherpa_onnx.OfflineTts(cfg), espeak_voice)
                return True
            if mid == "mms-tts":
                iso3 = _resolve_iso3(parse_prefixed_voice(voice_id, "spa"))
                local_dir = os.path.join(self._mms_dir, f"vits-mms-{iso3}") if self._mms_dir else f"vits-mms-{iso3}"
                model_p = os.path.join(local_dir, "model.onnx")
                tokens_p = os.path.join(local_dir, "tokens.txt")
                if not (os.path.isfile(model_p) and os.path.isfile(tokens_p) and _is_mod_available("sherpa_onnx", self._check_module)):
                    return False
                import sherpa_onnx  # type: ignore

                cache_key = ("sherpa", iso3, safe_threads)
                if cache_key not in self._models:
                    cfg = sherpa_onnx.OfflineTtsConfig(
                        model=sherpa_onnx.OfflineTtsModelConfig(
                            vits=sherpa_onnx.OfflineTtsVitsModelConfig(
                                model=model_p,
                                lexicon="",
                                tokens=tokens_p,
                                data_dir="",
                            ),
                            num_threads=safe_threads,
                        ),
                        max_num_sentences=1,
                    )
                    self._models[cache_key] = sherpa_onnx.OfflineTts(cfg)
                return True
        except Exception:
            return False
        return False

    def unload(self, model_id: str | None = None) -> None:
        if model_id is None:
            self._models.clear()
        else:
            self._models = {k: v for k, v in self._models.items() if k[0] != model_id}
