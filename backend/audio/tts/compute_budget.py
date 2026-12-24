"""Global synthesis concurrency budget (Horno) and dynamic RAM LRU manager."""

from __future__ import annotations

import threading
import time
from contextlib import contextmanager
from typing import Callable, Iterator

from backend.audio.tts.contracts import EngineKind, HardwareSnapshot, HardwareTier
from backend.audio.tts.hardware_profiler import classify_hardware_tier, recommend_model_threads
from backend.audio.tts.model_catalog import get_model_spec

COLCHON_RAM_LIBRE_MB = 1536


def obtener_ram_disponible_mb() -> float | None:
    """Retorna la RAM disponible del sistema en MB o None si no hay telemetría."""
    try:
        import psutil

        return psutil.virtual_memory().available / (1024 * 1024)
    except Exception:
        return None


def puede_precargar_modelo_ram(
    ram_disponible_mb: float | None,
    peso_modelo_mb: int | float,
    colchon_mb: int | float = COLCHON_RAM_LIBRE_MB,
) -> bool:
    """Verifica si precargar un modelo mantiene al menos `colchon_mb` de RAM libre."""
    if ram_disponible_mb is None:
        return True
    return (ram_disponible_mb - peso_modelo_mb) >= colchon_mb


class ComputeBudget:
    """Coordinate active Horno synthesis slots so ONNX/Torch engines never over-subscribe CPU."""

    def __init__(self) -> None:
        self._lock = threading.Lock()
        self._semaphores: dict[str, threading.Semaphore] = {}

    def _pool_name(self, model_id: str) -> str:
        spec = get_model_spec(model_id)
        if spec.engine_kind is EngineKind.CLOUD:
            return "cloud_io"
        if spec.is_heavy_compute:
            return "local_heavy"
        return "local_light"

    def max_concurrent_workers(self, model_id: str, hw: HardwareSnapshot) -> int:
        spec = get_model_spec(model_id)
        if spec.engine_kind is EngineKind.CLOUD:
            return 3
        if spec.is_heavy_compute:
            return 1
        tier = classify_hardware_tier(hw)
        if tier >= HardwareTier.TIER_3_HIGH and not hw.on_battery:
            return 2
        return 1

    def threads_per_worker(self, model_id: str, hw: HardwareSnapshot) -> int:
        recommended, max_safe = recommend_model_threads(model_id, hw)
        workers = self.max_concurrent_workers(model_id, hw)
        if workers <= 1:
            return recommended
        return max(1, min(recommended, max_safe // workers))

    def _get_semaphore(self, pool_name: str, capacity: int) -> threading.Semaphore:
        key = f"{pool_name}:{capacity}"
        with self._lock:
            if key not in self._semaphores:
                self._semaphores[key] = threading.Semaphore(capacity)
            return self._semaphores[key]

    @contextmanager
    def synthesis_slot(self, model_id: str, hw: HardwareSnapshot) -> Iterator[int]:
        """Acquire a concurrency slot and yield the safe thread count for this synthesis."""
        pool = self._pool_name(model_id)
        workers = self.max_concurrent_workers(model_id, hw)
        threads = self.threads_per_worker(model_id, hw)
        sem = self._get_semaphore(pool, workers)
        sem.acquire()
        try:
            yield threads
        finally:
            sem.release()


class RamBudgetManager:
    """Dynamic RAM ceiling with LRU eviction across heterogeneous TTS model footprints."""

    def __init__(
        self,
        ram_total_gb: float,
        ratio: float = 0.18,
        min_budget_mb: int = 768,
        max_budget_mb: int = 2560,
        min_free_ram_mb: int = COLCHON_RAM_LIBRE_MB,
        available_ram_fn: Callable[[], float | None] | None = None,
    ) -> None:
        raw_mb = int(round(max(1.0, ram_total_gb) * 1024 * ratio))
        self.budget_mb = max(min_budget_mb, min(raw_mb, max_budget_mb))
        self.min_free_ram_mb = int(min_free_ram_mb)
        self._available_ram_fn = available_ram_fn
        self._sizes_mb: dict[str, int] = {}
        self._last_used: dict[str, float] = {}
        self._clock = 0

    def can_preload_model(
        self,
        est_mb: int,
        ram_disponible_mb: float | None = None,
    ) -> bool:
        avail = ram_disponible_mb
        if avail is None and self._available_ram_fn is not None:
            avail = self._available_ram_fn()
        return puede_precargar_modelo_ram(avail, est_mb, self.min_free_ram_mb)

    @property
    def current_usage_mb(self) -> int:
        return sum(self._sizes_mb.values())

    def touch(self, key: str) -> None:
        self._clock += 1
        self._last_used[key] = time.monotonic() + (self._clock * 1e-6)

    def remove(self, key: str) -> None:
        self._sizes_mb.pop(key, None)
        self._last_used.pop(key, None)

    def register_loaded(self, key: str, est_mb: int) -> list[str]:
        """Register a loaded model and return oldest LRU keys to evict to stay within RAM budget."""
        self._sizes_mb[key] = max(1, int(est_mb))
        self.touch(key)
        evicted: list[str] = []

        while self.current_usage_mb > self.budget_mb and len(self._sizes_mb) > 1:
            victim = self._pick_lru_victim(exclude_key=key)
            if victim is None:
                break
            self.remove(victim)
            evicted.append(victim)

        if self._available_ram_fn is not None:
            avail = self._available_ram_fn()
            while avail is not None and avail < self.min_free_ram_mb and len(self._sizes_mb) > 1:
                victim = self._pick_lru_victim(exclude_key=key)
                if victim is None:
                    break
                self.remove(victim)
                evicted.append(victim)
                avail = self._available_ram_fn()

        return evicted

    def _pick_lru_victim(self, exclude_key: str) -> str | None:
        candidates = [k for k in self._sizes_mb if k != exclude_key]
        if not candidates:
            return None
        return min(candidates, key=lambda k: self._last_used.get(k, 0.0))
