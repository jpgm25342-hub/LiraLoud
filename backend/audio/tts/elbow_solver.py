"""Shielded 94% efficiency elbow solver and sawtooth contention detector."""

from __future__ import annotations

from typing import Iterable

from backend.audio.tts.contracts import BenchmarkStep, ElbowResult

DEFAULT_MIN_RTFX = 1.0
DEFAULT_ELBOW_RATIO = 0.94


def filter_valid_steps(
    steps: Iterable[BenchmarkStep],
    min_rtfx: float = DEFAULT_MIN_RTFX,
) -> list[BenchmarkStep]:
    """Keep only steps meeting the shielded rule: ok, rtfx >= min_rtfx, frames_dropped == 0."""
    return [
        step
        for step in steps
        if step.ok and step.rtfx >= min_rtfx and step.frames_dropped == 0
    ]


def compute_shielded_elbow(
    steps: Iterable[BenchmarkStep],
    elbow_ratio: float = DEFAULT_ELBOW_RATIO,
    min_rtfx: float = DEFAULT_MIN_RTFX,
    max_threads_cap: int | None = None,
) -> ElbowResult:
    """Select the lowest thread count reaching >= elbow_ratio of valid peak RTFx."""
    valid = filter_valid_steps(steps, min_rtfx=min_rtfx)
    if max_threads_cap is not None:
        capped = [step for step in valid if step.num_threads <= max_threads_cap]
        valid = capped or valid

    if not valid:
        return ElbowResult(
            viable=False,
            elbow_threads=None,
            elbow_rtfx=None,
            peak_threads=None,
            peak_rtfx=None,
            threshold_rtfx=None,
            reason="no_valid_step_meeting_shielded_rule",
        )

    peak = max(valid, key=lambda step: (step.rtfx, -step.num_threads))
    threshold = peak.rtfx * elbow_ratio
    candidates = [step for step in valid if step.rtfx >= threshold]
    elbow = min(candidates, key=lambda step: step.num_threads)

    return ElbowResult(
        viable=True,
        elbow_threads=elbow.num_threads,
        elbow_rtfx=elbow.rtfx,
        peak_threads=peak.num_threads,
        peak_rtfx=peak.rtfx,
        threshold_rtfx=threshold,
        reason="ok",
    )


def detect_sawtooth_cliffs(
    steps: Iterable[BenchmarkStep],
    min_drop_ratio: float = 0.15,
) -> list[dict]:
    """Identify adjacent thread increases where RTFx drops steeply (contention cliffs)."""
    ordered = sorted((s for s in steps if s.ok and s.rtfx > 0), key=lambda s: s.num_threads)
    cliffs: list[dict] = []
    for prev, curr in zip(ordered, ordered[1:]):
        drop_ratio = (prev.rtfx - curr.rtfx) / prev.rtfx
        if drop_ratio >= min_drop_ratio:
            cliffs.append(
                {
                    "from_threads": prev.num_threads,
                    "to_threads": curr.num_threads,
                    "from_rtfx": prev.rtfx,
                    "to_rtfx": curr.rtfx,
                    "drop_ratio": round(drop_ratio, 4),
                }
            )
    return cliffs
