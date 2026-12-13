"""Hardware tier classification, thread recommendation, and calibration cache."""

from __future__ import annotations

import json
import os
import platform
import time
from pathlib import Path

from backend.audio.tts.contracts import (
    CompatibilityLevel,
    EngineKind,
    HardwareSnapshot,
    HardwareTier,
    ModelCompatibility,
    ModelSpec,
    ScalingClass,
)
from backend.audio.tts.model_catalog import get_model_spec

try:
    import psutil  # type: ignore
except Exception:  # pragma: no cover - optional runtime dependency
    psutil = None


def detect_hardware_snapshot(equipo_nombre: str = "") -> HardwareSnapshot:
    """Probe local CPU topology, RAM, and battery state safely."""
    logical = os.cpu_count() or 4
    physical = logical
    ram_gb = 8.0
    on_battery = False

    if psutil is not None:
        physical = psutil.cpu_count(logical=False) or max(1, logical // 2)
        ram_gb = round(psutil.virtual_memory().total / (1024**3), 2)
        battery = _read_battery_plugged()
        if battery is not None:
            on_battery = not battery

    return HardwareSnapshot(
        equipo_nombre=equipo_nombre or platform.node() or "local-pc",
        cpu_nombre=platform.processor() or "unknown-cpu",
        physical_cores=max(1, int(physical)),
        logical_threads=max(1, int(logical)),
        ram_total_gb=ram_gb,
        on_battery=on_battery,
        os_name=f"{platform.system()} {platform.release()}".strip(),
    )


def _read_battery_plugged() -> bool | None:
    try:
        info = psutil.sensors_battery()
        return None if info is None else bool(info.power_plugged)
    except Exception:
        return None


def classify_hardware_tier(hw: HardwareSnapshot) -> HardwareTier:
    """Map hardware topology into 4 empirically calibrated tiers."""
    if hw.physical_cores <= 2 or hw.ram_total_gb < 8.5:
        return HardwareTier.TIER_0_LEGACY
    if hw.physical_cores <= 4 and hw.logical_threads <= 4:
        return HardwareTier.TIER_1_ENTRY
    if hw.physical_cores < 6:
        return HardwareTier.TIER_2_MID_LAPTOP
    return HardwareTier.TIER_3_HIGH


def _compute_effective_cap(spec: ModelSpec, hw: HardwareSnapshot) -> int:
    model_cap = spec.model_thread_cap_battery if hw.on_battery else spec.model_thread_cap_ac
    hw_limit = _hardware_thread_envelope(spec, hw)
    return max(spec.min_threads, min(model_cap, hw_limit, hw.logical_threads))


def _hardware_thread_envelope(spec: ModelSpec, hw: HardwareSnapshot) -> int:
    """Anchor thread limits on physical cores to avoid SMT/E-core sawtooth drops."""
    if spec.scaling_class is ScalingClass.FLAT:
        return max(1, min(spec.model_thread_cap_ac, hw.physical_cores))
    if spec.scaling_class is ScalingClass.EARLY_KNEE:
        return max(1, hw.physical_cores)
    if spec.scaling_class is ScalingClass.MEDIUM_SCALE:
        return max(1, min(hw.logical_threads, int(round(hw.physical_cores * 1.35))))
    return max(1, min(hw.logical_threads, int(round(hw.physical_cores * 1.5))))


def recommend_model_threads(model_id: str, hw: HardwareSnapshot) -> tuple[int, int]:
    """Return (recommended_elbow_threads, max_safe_threads) for a model and hardware."""
    spec = get_model_spec(model_id)
    if spec.engine_kind in (EngineKind.CLOUD, EngineKind.LOCAL_SAPI):
        return 1, 1

    max_safe = _compute_effective_cap(spec, hw)
    raw_elbow = max(1, int(round(hw.physical_cores * spec.base_physical_ratio)))
    if hw.on_battery and spec.scaling_class is ScalingClass.FLAT:
        raw_elbow = 1
    recommended = max(spec.min_threads, min(raw_elbow, max_safe))
    return recommended, max_safe


def _build_warnings(spec: ModelSpec, hw: HardwareSnapshot, tier: HardwareTier) -> tuple[str, ...]:
    warnings: list[str] = []
    if spec.warning_on_modest_or_battery and tier <= HardwareTier.TIER_2_MID_LAPTOP:
        warnings.append(
            f"{spec.display_name}: hardware modesto detectado (Tier {int(tier)}); "
            "la clonación puede tardar al cargar o correr con margen justo."
        )
    if spec.warning_on_modest_or_battery and hw.on_battery:
        warnings.append(
            f"{spec.display_name}: equipo en batería; hilos acotados a {spec.model_thread_cap_battery} "
            "para evitar contención y drenaje excesivo."
        )
    if hw.ram_total_gb < (spec.ram_estimate_mb / 1024.0) * 6.0:
        warnings.append(
            f"{spec.display_name}: uso estimado de ~{spec.ram_estimate_mb} MB de RAM."
        )
    return tuple(warnings)


def evaluate_model_compatibility(model_id: str, hw: HardwareSnapshot) -> ModelCompatibility:
    """Determine viability, UI traffic-light level, thread band, and warnings."""
    spec = get_model_spec(model_id)
    tier = classify_hardware_tier(hw)
    recommended, max_safe = recommend_model_threads(model_id, hw)
    warnings = _build_warnings(spec, hw, tier)

    required_now = spec.min_tier_battery if hw.on_battery else spec.min_tier_ac
    if tier >= required_now:
        return ModelCompatibility(
            model_id=spec.model_id,
            level=CompatibilityLevel.OPTIMAL,
            viable=True,
            recommended_threads=recommended,
            max_safe_threads=max_safe,
            warnings=warnings,
            reason="viable_for_tier_and_power",
        )

    if hw.on_battery and tier >= spec.min_tier_ac:
        return ModelCompatibility(
            model_id=spec.model_id,
            level=CompatibilityLevel.CABLE_RECOMMENDED,
            viable=False,
            recommended_threads=recommended,
            max_safe_threads=max_safe,
            warnings=warnings + ("Recomendado conectar a corriente para lectura fluida.",),
            reason="throttled_on_battery",
        )

    return ModelCompatibility(
        model_id=spec.model_id,
        level=CompatibilityLevel.NOT_RECOMMENDED,
        viable=False,
        recommended_threads=recommended,
        max_safe_threads=max_safe,
        warnings=warnings + ("Equipo por debajo del perfil mínimo recomendado para tiempo real.",),
        reason="below_minimum_hardware_tier",
    )


class CalibrationCache:
    """Persist calibrated elbow threads keyed by (cpu_signature, power_mode, model_id)."""

    def __init__(self, cache_path: str | Path) -> None:
        self._path = Path(cache_path)
        self._data: dict[str, dict] = self._load()

    def _load(self) -> dict[str, dict]:
        if not self._path.exists():
            return {}
        try:
            raw = json.loads(self._path.read_text(encoding="utf-8"))
            return raw if isinstance(raw, dict) else {}
        except Exception:
            return {}

    @staticmethod
    def _make_key(hw: HardwareSnapshot, model_id: str) -> str:
        return f"{hw.signature}|{hw.power_mode}|{model_id}"

    def get_entry(self, hw: HardwareSnapshot, model_id: str) -> dict | None:
        return self._data.get(self._make_key(hw, model_id))

    def save_entry(
        self,
        hw: HardwareSnapshot,
        model_id: str,
        elbow_threads: int,
        rtfx: float,
    ) -> None:
        self._data[self._make_key(hw, model_id)] = {
            "elbow_threads": int(elbow_threads),
            "rtfx": round(float(rtfx), 4),
            "updated_at": round(time.time(), 2),
        }
        self._path.parent.mkdir(parents=True, exist_ok=True)
        self._path.write_text(
            json.dumps(self._data, indent=2, ensure_ascii=False),
            encoding="utf-8",
        )
