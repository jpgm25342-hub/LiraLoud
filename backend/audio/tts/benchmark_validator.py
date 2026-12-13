"""Loader and validator for LiraLoud hardware TTS benchmark JSON reports."""

from __future__ import annotations

import json
from pathlib import Path

from backend.audio.tts.contracts import BenchmarkStep, HardwareSnapshot
from backend.audio.tts.elbow_solver import (
    compute_shielded_elbow,
    detect_sawtooth_cliffs,
)
from backend.audio.tts.hardware_profiler import (
    classify_hardware_tier,
    evaluate_model_compatibility,
)


def _infer_on_battery(path: Path, hw_raw: dict) -> bool:
    name_low = path.name.lower()
    if "sin cable" in name_low:
        return True
    if "cable" in name_low:
        return False
    plugged = hw_raw.get("enchufado_corriente", True)
    return not bool(plugged)


def _parse_step(raw: dict) -> BenchmarkStep:
    ui = raw.get("ui") or {}
    return BenchmarkStep(
        num_threads=int(raw.get("num_threads", 1)),
        rtfx=float(raw.get("rtfx", 0.0)),
        frames_dropped=int(ui.get("framesTrabados", 0)),
        ok=bool(raw.get("ok", False)),
        load_time_s=float(raw.get("load_time_s", 0.0)),
        ttfa_s=float(raw.get("ttfa_s", 0.0)),
        ram_peak_mb=float(raw.get("ram_peak_mb", 0.0)),
        audio_dur_s=float(raw.get("audio_dur_s", 0.0)),
        max_delay_ms=float(ui.get("maxDelayMs", 0.0)),
        error=str(raw.get("error", "")),
    )


def load_benchmark_report(json_path: str | Path) -> tuple[HardwareSnapshot, dict[str, list[BenchmarkStep]]]:
    """Parse a benchmark JSON file into HardwareSnapshot and per-model BenchmarkSteps."""
    path = Path(json_path)
    data = json.loads(path.read_text(encoding="utf-8"))
    hw_raw = data.get("hardware", {})
    hw = HardwareSnapshot(
        equipo_nombre=str(hw_raw.get("equipo_nombre", path.stem)),
        cpu_nombre=str(hw_raw.get("cpu_nombre", "unknown")),
        physical_cores=max(1, int(hw_raw.get("nucleos_fisicos", 1))),
        logical_threads=max(1, int(hw_raw.get("hilos_logicos", 1))),
        ram_total_gb=float(hw_raw.get("ram_total_gb", 8.0)),
        on_battery=_infer_on_battery(path, hw_raw),
        os_name=str(hw_raw.get("sistema_operativo", "Windows")),
    )
    by_model: dict[str, list[BenchmarkStep]] = {}
    for entry in data.get("results", []):
        model_id = str(entry.get("model_id", ""))
        if model_id:
            by_model[model_id] = [_parse_step(s) for s in entry.get("history", [])]
    return hw, by_model


def _measured_rtfx_for_threads(steps: list[BenchmarkStep], target_threads: int) -> float | None:
    valid = [s for s in steps if s.ok and s.frames_dropped == 0]
    if not valid:
        return None
    exact = next((s for s in valid if s.num_threads == target_threads), None)
    if exact is not None:
        return exact.rtfx
    nearest = min(valid, key=lambda s: abs(s.num_threads - target_threads))
    return nearest.rtfx


def validate_benchmark_file(json_path: str | Path) -> dict:
    """Compare static hardware profiles and shielded 94% elbows against real benchmark steps."""
    hw, by_model = load_benchmark_report(json_path)
    tier = classify_hardware_tier(hw)
    rows: list[dict] = []

    for model_id, steps in by_model.items():
        compat = evaluate_model_compatibility(model_id, hw)
        elbow = compute_shielded_elbow(steps, elbow_ratio=0.94)
        cliffs = detect_sawtooth_cliffs(steps, min_drop_ratio=0.15)
        measured_at_rec = _measured_rtfx_for_threads(steps, compat.recommended_threads)
        efficiency_vs_peak = (
            round(measured_at_rec / elbow.peak_rtfx, 4)
            if (measured_at_rec and elbow.peak_rtfx)
            else None
        )
        rows.append(
            {
                "model_id": model_id,
                "benchmark_viable": elbow.viable,
                "predicted_viable": compat.viable,
                "compatibility_level": compat.level.value,
                "recommended_threads": compat.recommended_threads,
                "max_safe_threads": compat.max_safe_threads,
                "elbow94_threads": elbow.elbow_threads,
                "elbow94_rtfx": elbow.elbow_rtfx,
                "peak_threads": elbow.peak_threads,
                "peak_rtfx": elbow.peak_rtfx,
                "measured_rtfx_at_recommended": measured_at_rec,
                "efficiency_vs_peak": efficiency_vs_peak,
                "sawtooth_cliffs": cliffs,
                "warnings": compat.warnings,
            }
        )

    return {
        "file": str(Path(json_path).name),
        "hardware": hw,
        "tier": int(tier),
        "models": rows,
    }
