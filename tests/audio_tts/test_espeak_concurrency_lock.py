import threading
import time
import unittest
from types import SimpleNamespace
from unittest.mock import MagicMock, patch

from backend.audio.espeak_lock import ESPEAK_GLOBAL_LOCK
from backend.audio.kokoro_engine import KokoroTimestampEngine, kokoro_engine_global
from backend.audio.motor_audio.sintesis import _construir_input_feed_piper
from backend.audio.tts.adapters.kitten_adapter import KittenAdapter
from backend.audio.tts.adapters.piper_adapter import PiperAdapter
from backend.audio.tts.contracts import SynthRequest


class TestEspeakConcurrencyLock(unittest.TestCase):
    def test_kokoro_usa_el_lock_global_compartido_de_espeak(self):
        engine = KokoroTimestampEngine(models_dir=".")
        self.assertIs(engine._espeak_lock, ESPEAK_GLOBAL_LOCK)
        self.assertIs(kokoro_engine_global._espeak_lock, ESPEAK_GLOBAL_LOCK)

    def test_piper_y_sintesis_serializan_phonemize_bajo_espeak_global_lock(self):
        activos = 0
        max_activos = 0
        mu = threading.Lock()

        def _fake_phonemize(_texto):
            nonlocal activos, max_activos
            with mu:
                activos += 1
                max_activos = max(max_activos, activos)
            time.sleep(0.03)
            with mu:
                activos -= 1
            return [["a"]]

        fake_voice = SimpleNamespace(
            phonemize=_fake_phonemize,
            config=SimpleNamespace(phoneme_id_map={"a": [1]}),
            session=SimpleNamespace(
                get_inputs=lambda: [],
                run=lambda *_a, **_kw: [MagicMock(squeeze=lambda: MagicMock(clip=lambda *_c: MagicMock(astype=lambda *_t: MagicMock(tobytes=lambda: b"\x00\x00"))))],
            ),
        )

        import numpy as np

        errores = []

        def _run_sintesis():
            try:
                _construir_input_feed_piper(fake_voice, "hola", 1.0)
            except Exception as e:
                errores.append(e)

        def _run_piper_adapter():
            try:
                PiperAdapter._run_piper_session(fake_voice, "hola", 1.0, np)
            except Exception as e:
                errores.append(e)

        t1 = threading.Thread(target=_run_sintesis)
        t2 = threading.Thread(target=_run_piper_adapter)
        t1.start()
        t2.start()
        t1.join()
        t2.join()

        self.assertEqual(errores, [])
        self.assertEqual(max_activos, 1, "voice.phonemize() no debe ejecutarse en paralelo sin ESPEAK_GLOBAL_LOCK")

    def test_kitten_serializa_generate_bajo_espeak_global_lock(self):
        activos = 0
        max_activos = 0
        mu = threading.Lock()

        import numpy as np

        class _FakeKittenModel:
            sample_rate = 24000
            available_voices = ["Javier"]

            def generate(self, *_args, **_kwargs):
                nonlocal activos, max_activos
                with mu:
                    activos += 1
                    max_activos = max(max_activos, activos)
                time.sleep(0.03)
                with mu:
                    activos -= 1
                return np.zeros(240, dtype=np.float32)

        adapter = KittenAdapter()
        req = SynthRequest(text="Hola mundo", voice_id="kitten-mini:Javier", model_id="kitten-tts-2-mini", language="es", speed=1.0)
        errores = []

        def _worker():
            try:
                adapter.synthesize(req, threads=1)
            except Exception as e:
                errores.append(e)

        with patch.object(adapter, "is_available", return_value=(True, "")), \
             patch.object(adapter, "_resolve_source", return_value="fake_dir"), \
             patch.object(adapter._pool, "get_or_create", return_value=_FakeKittenModel()):
            t1 = threading.Thread(target=_worker)
            t2 = threading.Thread(target=_worker)
            t1.start()
            t2.start()
            t1.join()
            t2.join()

        self.assertEqual(errores, [])
        self.assertEqual(max_activos, 1, "KittenAdapter.generate() debe serializar espeak-ng bajo ESPEAK_GLOBAL_LOCK")

    def test_kokoro_fonemiza_inyecciones_codigo_y_null_bytes_sin_romper_espeak(self):
        from backend.audio.espeak_lock import limpiar_texto_para_espeak

        self.assertNotIn("\x00", limpiar_texto_para_espeak("Hola \x00 mundo \x01\x1f"))
        payloads = [
            "Hola \x00 mundo \x01\x02\x1f fin.",
            "Hola [[6W/p]] [[yH/N]] <script>alert(1)</script>",
            "'; DROP TABLE users; -- def f(x): return [i for i in range(5)]",
        ]
        for p in payloads:
            ipa = kokoro_engine_global._fonemizar_clausula(p, "es")
            self.assertIsInstance(ipa, str)
            self.assertGreater(len(ipa), 0)

    def test_exportador_piper_serializa_phonemize_bajo_espeak_global_lock(self):
        from backend.audio.exportador_audio import ExportadorAudio

        activos = 0
        max_activos = 0
        mu = threading.Lock()
        import numpy as np

        def _fake_phonemize(_texto):
            nonlocal activos, max_activos
            with mu:
                activos += 1
                max_activos = max(max_activos, activos)
            time.sleep(0.03)
            with mu:
                activos -= 1
            return [["a"]]

        fake_voice = SimpleNamespace(
            phonemize=_fake_phonemize,
            config=SimpleNamespace(phoneme_id_map={"a": [1]}, sample_rate=22050),
            session=SimpleNamespace(
                get_inputs=lambda: [],
                run=lambda *_a, **_kw: [np.zeros((1, 200), dtype=np.float32)],
            ),
        )
        exp = ExportadorAudio()
        errores = []

        def _run_exp():
            try:
                with patch.object(exp, "esta_activo", return_value=True), \
                     patch.object(exp, "_obtener_modelo_piper", return_value=fake_voice):
                    exp.sintetizar_piper("hola mundo", "Local-es-fake.onnx", 1.0)
            except Exception as e:
                errores.append(e)

        t1 = threading.Thread(target=_run_exp)
        t2 = threading.Thread(target=_run_exp)
        t1.start()
        t2.start()
        t1.join()
        t2.join()

        self.assertEqual(errores, [])
        self.assertEqual(max_activos, 1, "ExportadorAudioLira.sintetizar_piper() debe serializar voice.phonemize() bajo ESPEAK_GLOBAL_LOCK")


if __name__ == "__main__":
    unittest.main()
