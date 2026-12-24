# LiraLoud
# Copyright 2026 José Pablo González Macías
# Licensed under the Apache License, Version 2.0

"""Lock global de proceso para serializar llamadas a la librería C nativa libespeak-ng.

libespeak-ng (usada por piper.espeakbridge, Kokoro y phonemizer/Kitten) mantiene tablas
estáticas en C no thread-safe. Cuando dos workers de horno fonemizan en paralelo,
corrompe la tabla de fonemas ("Invalid instruction ... for phoneme") y aborta el proceso.
"""

import os
import re
import threading

ESPEAK_GLOBAL_LOCK = threading.RLock()
_ESPEAK_INITIALIZED = False
_RE_CTRL_ESPEAK = re.compile(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]")


def ensure_espeak_initialized(data_dir: str | None = None) -> None:
    """Inicializa piper.espeakbridge una sola vez por proceso bajo ESPEAK_GLOBAL_LOCK."""
    global _ESPEAK_INITIALIZED
    with ESPEAK_GLOBAL_LOCK:
        if _ESPEAK_INITIALIZED:
            return
        from piper import espeakbridge
        from piper.phonemize_espeak import ESPEAK_DATA_DIR

        resolved = str(data_dir or os.environ.get("ESPEAK_DATA_PATH") or ESPEAK_DATA_DIR)
        espeakbridge.initialize(resolved)
        _ESPEAK_INITIALIZED = True


def limpiar_texto_para_espeak(texto: str) -> str:
    """Elimina bytes nulos y caracteres de control C0 que rompen libespeak-ng."""
    if not texto:
        return ""
    return _RE_CTRL_ESPEAK.sub(" ", str(texto))
