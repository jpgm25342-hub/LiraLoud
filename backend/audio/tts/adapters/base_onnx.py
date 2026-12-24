"""Shared ONNX session builder and RAM-budgeted session cache for local adapters."""

from __future__ import annotations

import gc
import importlib.util
from typing import Any, Callable

from backend.audio.tts.compute_budget import RamBudgetManager


def is_module_installed(module_name: str) -> bool:
    return importlib.util.find_spec(module_name) is not None


def build_onnx_session_options(threads: int) -> Any:
    import onnxruntime as ort  # type: ignore

    opts = ort.SessionOptions()
    opts.intra_op_num_threads = max(1, int(threads))
    opts.inter_op_num_threads = 1
    return opts


class OnnxSessionPool:
    """Cache ONNX sessions keyed by model/voice and recreate only when thread count changes."""

    def __init__(self, ram_manager: RamBudgetManager | None = None) -> None:
        self._ram = ram_manager
        self._entries: dict[str, tuple[Any, int]] = {}

    def has(self, key: str) -> bool:
        return key in self._entries

    def get_or_create(
        self,
        key: str,
        threads: int,
        est_mb: int,
        loader: Callable[[int], Any],
    ) -> Any:
        cached = self._entries.get(key)
        if cached is not None and cached[1] == threads:
            if self._ram is not None:
                self._ram.touch(key)
            return cached[0]

        self._evict_key(key)
        session = loader(threads)
        self._entries[key] = (session, threads)
        self._apply_ram_budget(key, est_mb)
        return session

    def _apply_ram_budget(self, key: str, est_mb: int) -> None:
        if self._ram is None:
            return
        for victim in self._ram.register_loaded(key, est_mb):
            self._evict_key(victim)

    def _evict_key(self, key: str) -> None:
        if key in self._entries:
            del self._entries[key]
            if self._ram is not None:
                self._ram.remove(key)
            gc.collect()

    def unload(self, key_prefix: str | None = None) -> None:
        if key_prefix is None:
            keys = list(self._entries.keys())
        else:
            keys = [k for k in self._entries if k.startswith(key_prefix)]
        for key in keys:
            self._evict_key(key)
