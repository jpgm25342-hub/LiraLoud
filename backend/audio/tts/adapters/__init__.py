"""Engine adapters for LiraLoud modular hybrid TTS."""

from backend.audio.tts.adapters.edge_adapter import EdgeAdapter
from backend.audio.tts.adapters.kitten_adapter import KittenAdapter
from backend.audio.tts.adapters.kokoro_adapter import KokoroAdapter
from backend.audio.tts.adapters.onecore_adapter import OneCoreAdapter
from backend.audio.tts.adapters.piper_adapter import PiperAdapter
from backend.audio.tts.adapters.pocket_adapter import PocketAdapter
from backend.audio.tts.adapters.vits_adapter import VitsAdapter

__all__ = [
    "EdgeAdapter",
    "KittenAdapter",
    "KokoroAdapter",
    "OneCoreAdapter",
    "PiperAdapter",
    "PocketAdapter",
    "VitsAdapter",
]
