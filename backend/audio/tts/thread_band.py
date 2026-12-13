"""Adaptive per-session thread band controller with EMA, hysteresis, and reload guards."""

from __future__ import annotations

from dataclasses import dataclass, field

from backend.audio.tts.contracts import HardwareSnapshot, ReloadCost
from backend.audio.tts.hardware_profiler import recommend_model_threads
from backend.audio.tts.model_catalog import get_model_spec

MIN_PARAGRAPH_DUR_S = 3.0
CONTENTION_DROP_RATIO = 0.85
EMA_ALPHA = 0.45
HYSTERESIS_STEPS = 2


@dataclass
class ThreadBandState:
    model_id: str
    min_threads: int
    max_safe_threads: int
    current_threads: int
    hard_session_ceiling: int
    reload_cost: ReloadCost = ReloadCost.MEDIUM
    last_rtfx: float | None = None
    rtfx_ema: float | None = None
    scaled_up_baseline_rtfx: float | None = None
    last_action: str = "init"
    consecutive_tight: int = 0
    consecutive_relaxed: int = 0
    cooldown_remaining: int = 0
    history_threads: list[int] = field(default_factory=list)

    def __post_init__(self) -> None:
        self.min_threads = max(1, self.min_threads)
        self.max_safe_threads = max(self.min_threads, self.max_safe_threads)
        self.hard_session_ceiling = max(
            self.min_threads,
            min(self.hard_session_ceiling, self.max_safe_threads),
        )
        self.current_threads = max(
            self.min_threads,
            min(self.current_threads, self.hard_session_ceiling),
        )


def create_thread_band(
    model_id: str,
    elbow_threads: int,
    model_cap: int,
    available_threads: int,
    on_battery: bool = False,
    min_threads: int = 1,
    reload_cost: ReloadCost = ReloadCost.MEDIUM,
) -> ThreadBandState:
    """Create an operational thread band [min_threads, max_safe_threads] anchored on the 94% elbow."""
    effective_cap = max(1, min(model_cap, available_threads))
    if on_battery:
        effective_cap = max(1, min(effective_cap, max(2, elbow_threads)))

    start_threads = max(min_threads, min(elbow_threads, effective_cap))
    return ThreadBandState(
        model_id=model_id,
        min_threads=min_threads,
        max_safe_threads=effective_cap,
        current_threads=start_threads,
        hard_session_ceiling=effective_cap,
        reload_cost=reload_cost,
    )


def create_thread_band_for_hardware(
    model_id: str,
    hw: HardwareSnapshot,
    calibrated_elbow: int | None = None,
) -> ThreadBandState:
    """Build a ThreadBandState directly from a ModelSpec and HardwareSnapshot."""
    spec = get_model_spec(model_id)
    recommended, max_safe = recommend_model_threads(model_id, hw)
    start = calibrated_elbow if calibrated_elbow is not None else recommended
    start = max(spec.min_threads, min(start, max_safe))
    return ThreadBandState(
        model_id=spec.model_id,
        min_threads=spec.min_threads,
        max_safe_threads=max_safe,
        current_threads=start,
        hard_session_ceiling=max_safe,
        reload_cost=spec.reload_cost,
    )


def _update_ema(state: ThreadBandState, rtfx: float) -> float:
    if state.rtfx_ema is None:
        state.rtfx_ema = rtfx
    else:
        state.rtfx_ema = EMA_ALPHA * rtfx + (1.0 - EMA_ALPHA) * state.rtfx_ema
    return state.rtfx_ema


def _apply_backoff(state: ThreadBandState, prev_rtfx: float, action: str) -> tuple[int, str]:
    new_threads = max(state.min_threads, state.current_threads - 1)
    state.hard_session_ceiling = min(state.hard_session_ceiling, new_threads)
    state.current_threads = new_threads
    state.scaled_up_baseline_rtfx = None
    state.consecutive_tight = 0
    state.consecutive_relaxed = 0
    state.cooldown_remaining = 2
    state.last_rtfx = prev_rtfx
    state.last_action = action
    return state.current_threads, action


def _evaluate_relax(state: ThreadBandState, rtfx_ema: float, buffer_ahead_s: float) -> str | None:
    is_relaxed = rtfx_ema >= 3.5 and buffer_ahead_s >= 8.0 and state.current_threads > state.min_threads
    if not is_relaxed:
        state.consecutive_relaxed = 0
        return None
    if state.reload_cost is ReloadCost.MEDIUM:
        return "hold_avoid_reload"
    state.consecutive_relaxed += 1
    if state.consecutive_relaxed < HYSTERESIS_STEPS:
        return "hold_hysteresis"
    state.current_threads = max(state.min_threads, state.current_threads - 1)
    state.consecutive_relaxed = 0
    state.cooldown_remaining = 2
    return "relax_threads"


def _is_tight_margin(prev_rtfx: float, prev_audio_dur_s: float, buffer_ahead_s: float) -> bool:
    return (prev_rtfx < 1.8 and prev_audio_dur_s >= 4.0) or buffer_ahead_s < 2.5


def _evaluate_scale_up(
    state: ThreadBandState,
    prev_rtfx: float,
    prev_audio_dur_s: float,
    buffer_ahead_s: float,
    step_up: int,
) -> str | None:
    if not _is_tight_margin(prev_rtfx, prev_audio_dur_s, buffer_ahead_s):
        state.consecutive_tight = 0
        return None
    if state.current_threads >= state.hard_session_ceiling:
        state.consecutive_tight = 0
        return None
    state.consecutive_tight += 1
    needs_wait = (
        state.reload_cost is ReloadCost.MEDIUM
        and buffer_ahead_s >= 1.5
        and state.consecutive_tight < HYSTERESIS_STEPS
    )
    if needs_wait:
        return "hold_hysteresis"
    state.scaled_up_baseline_rtfx = state.rtfx_ema if state.rtfx_ema is not None else prev_rtfx
    state.current_threads = min(state.hard_session_ceiling, state.current_threads + max(1, step_up))
    state.consecutive_tight = 0
    state.cooldown_remaining = 2
    return "scale_up_tight_buffer"


def _has_scale_up_contention(state: ThreadBandState, prev_rtfx: float) -> bool:
    if state.scaled_up_baseline_rtfx is None:
        return False
    ref = state.scaled_up_baseline_rtfx
    state.scaled_up_baseline_rtfx = None
    return prev_rtfx < ref * CONTENTION_DROP_RATIO


def _finalize_action(state: ThreadBandState, prev_rtfx: float, action: str) -> tuple[int, str]:
    state.last_rtfx = prev_rtfx
    state.last_action = action
    return state.current_threads, action


def next_threads_for_next_paragraph(
    state: ThreadBandState,
    prev_rtfx: float,
    prev_frames_dropped: int,
    prev_audio_dur_s: float,
    buffer_ahead_s: float,
    step_up: int = 1,
) -> tuple[int, str]:
    """Select thread count for the next paragraph using EMA, hysteresis, and reload guards."""
    state.history_threads.append(state.current_threads)

    if prev_frames_dropped > 0:
        return _apply_backoff(state, prev_rtfx, "back_off_ui_lag")
    if state.reload_cost is ReloadCost.EXTREME:
        return _finalize_action(state, prev_rtfx, "hold_extreme_reload")
    if prev_audio_dur_s < MIN_PARAGRAPH_DUR_S:
        return _finalize_action(state, prev_rtfx, "hold_short_paragraph")

    if _has_scale_up_contention(state, prev_rtfx):
        _update_ema(state, prev_rtfx)
        return _apply_backoff(state, prev_rtfx, "back_off_contention")

    ema = _update_ema(state, prev_rtfx)
    if state.cooldown_remaining > 0:
        state.cooldown_remaining -= 1
        return _finalize_action(state, prev_rtfx, "hold_cooldown")

    action = _evaluate_relax(state, ema, buffer_ahead_s) or _evaluate_scale_up(
        state, prev_rtfx, prev_audio_dur_s, buffer_ahead_s, step_up
    )
    return _finalize_action(state, prev_rtfx, action or "hold")


def apply_power_transition(state: ThreadBandState, hw: HardwareSnapshot) -> tuple[int, str]:
    """Adjust session ceilings smoothly when the laptop switches between AC and Battery."""
    recommended, max_safe = recommend_model_threads(state.model_id, hw)
    state.max_safe_threads = max_safe
    state.hard_session_ceiling = min(state.hard_session_ceiling, max_safe) if hw.on_battery else max_safe
    target = min(state.current_threads, state.hard_session_ceiling) if hw.on_battery else max(
        state.min_threads, min(recommended, state.hard_session_ceiling)
    )
    state.current_threads = max(state.min_threads, target)
    state.consecutive_tight = 0
    state.consecutive_relaxed = 0
    action = "power_transition_battery" if hw.on_battery else "power_transition_ac"
    state.last_action = action
    return state.current_threads, action
