# LiraLoud
# Copyright 2026 José Pablo González Macías
# Licensed under the Apache License, Version 2.0

"""Lock global de proceso para serializar llamadas a la librería C nativa libespeak-ng.

libespeak-ng (usada por piper.espeakbridge, Kokoro y phonemizer/Kitten) mantiene tablas
estáticas en C no thread-safe. Cuando dos workers de horno fonemizan en paralelo,
corrompe la tabla de fonemas ("Invalid instruction ... for phoneme") y aborta el proceso.
"""

import threading

ESPEAK_GLOBAL_LOCK = threading.RLock()
