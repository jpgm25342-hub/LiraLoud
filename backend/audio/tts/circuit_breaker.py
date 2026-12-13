"""Per-model circuit breaker isolating broken dependencies or unstable subprocesses."""

from __future__ import annotations

import time
from dataclasses import dataclass


@dataclass
class _BreakerRecord:
    failures: int = 0
    opened: bool = False
    fatal_dependency: bool = False
    last_error: str = ""
    opened_at: float = 0.0


class CircuitBreaker:
    """Prevent a broken TTS engine from crashing or stalling the playback pipeline."""

    def __init__(self, failure_threshold: int = 2) -> None:
        self._threshold = max(1, int(failure_threshold))
        self._records: dict[str, _BreakerRecord] = {}

    def is_open(self, model_id: str) -> bool:
        rec = self._records.get(model_id)
        return bool(rec and rec.opened)

    def record_success(self, model_id: str) -> None:
        self._records.pop(model_id, None)

    def record_failure(
        self,
        model_id: str,
        error: Exception | str,
        fatal_dependency: bool = False,
    ) -> bool:
        """Record a failure and return True if the circuit is now open."""
        is_import_err = isinstance(error, (ImportError, ModuleNotFoundError))
        is_fatal = fatal_dependency or is_import_err
        rec = self._records.setdefault(model_id, _BreakerRecord())
        rec.failures += 1
        rec.last_error = str(error)
        rec.fatal_dependency = rec.fatal_dependency or is_fatal

        if is_fatal or rec.failures >= self._threshold:
            rec.opened = True
            rec.opened_at = time.time()
        return rec.opened

    def get_status(self, model_id: str) -> dict:
        rec = self._records.get(model_id)
        if rec is None:
            return {
                "model_id": model_id,
                "open": False,
                "failures": 0,
                "fatal_dependency": False,
                "last_error": "",
            }
        return {
            "model_id": model_id,
            "open": rec.opened,
            "failures": rec.failures,
            "fatal_dependency": rec.fatal_dependency,
            "last_error": rec.last_error,
        }

    def reset(self, model_id: str | None = None) -> None:
        if model_id is None:
            self._records.clear()
        else:
            self._records.pop(model_id, None)
