"""Core contracts, enums, and dataclasses for LiraLoud hybrid TTS engines."""

from __future__ import annotations

from dataclasses import dataclass, field
from enum import Enum, IntEnum
from typing import Protocol, runtime_checkable


class ScalingClass(str, Enum):
    FLAT = "flat"
    EARLY_KNEE = "early_knee"
    MEDIUM_SCALE = "medium_scale"
    HIGH_SCALE = "high_scale"


class ReloadCost(str, Enum):
    NONE = "none"
    LOW = "low"
    MEDIUM = "medium"
    EXTREME = "extreme"


class HardwareTier(IntEnum):
    TIER_0_LEGACY = 0
    TIER_1_ENTRY = 1
    TIER_2_MID_LAPTOP = 2
    TIER_3_HIGH = 3


class HybridPolicy(str, Enum):
    LOCAL_ONLY = "local_only"
    HYBRID_SMART = "hybrid_smart"
    MANUAL = "manual"


class CompatibilityLevel(str, Enum):
    OPTIMAL = "optimal"
    CABLE_RECOMMENDED = "cable_recommended"
    NOT_RECOMMENDED = "not_recommended"


class EngineKind(str, Enum):
    LOCAL_ONNX = "local_onnx"
    LOCAL_TORCH = "local_torch"
    LOCAL_SAPI = "local_sapi"
    CLOUD = "cloud"


@dataclass(frozen=True)
class HardwareSnapshot:
    equipo_nombre: str
    cpu_nombre: str
    physical_cores: int
    logical_threads: int
    ram_total_gb: float
    on_battery: bool = False
    os_name: str = "Windows"

    @property
    def power_mode(self) -> str:
        return "battery" if self.on_battery else "ac"

    @property
    def signature(self) -> str:
        ram_bucket = int(round(self.ram_total_gb))
        return f"{self.cpu_nombre}|{self.physical_cores}c/{self.logical_threads}t|{ram_bucket}GB"


@dataclass(frozen=True)
class ModelSpec:
    model_id: str
    adapter_id: str
    display_name: str
    engine_kind: EngineKind
    scaling_class: ScalingClass
    model_thread_cap_ac: int
    model_thread_cap_battery: int
    min_threads: int = 1
    base_physical_ratio: float = 0.75
    ram_estimate_mb: int = 350
    reload_cost: ReloadCost = ReloadCost.MEDIUM
    min_tier_ac: HardwareTier = HardwareTier.TIER_1_ENTRY
    min_tier_battery: HardwareTier = HardwareTier.TIER_2_MID_LAPTOP
    languages: tuple[str, ...] = ("es", "en")
    supports_cloning: bool = False
    warning_on_modest_or_battery: bool = False
    is_fallback_candidate: bool = True
    is_heavy_compute: bool = True
    fallback_priority: int = 50


@dataclass(frozen=True)
class BenchmarkStep:
    num_threads: int
    rtfx: float
    frames_dropped: int = 0
    ok: bool = True
    load_time_s: float = 0.0
    ttfa_s: float = 0.0
    ram_peak_mb: float = 0.0
    audio_dur_s: float = 0.0
    max_delay_ms: float = 0.0
    error: str = ""


@dataclass(frozen=True)
class ElbowResult:
    viable: bool
    elbow_threads: int | None
    elbow_rtfx: float | None
    peak_threads: int | None
    peak_rtfx: float | None
    threshold_rtfx: float | None
    reason: str = "ok"


@dataclass(frozen=True)
class ModelCompatibility:
    model_id: str
    level: CompatibilityLevel
    viable: bool
    recommended_threads: int
    max_safe_threads: int
    warnings: tuple[str, ...] = ()
    reason: str = "ok"


@dataclass(frozen=True)
class SynthRequest:
    text: str
    voice_id: str
    model_id: str = ""
    speed: float = 1.0
    language: str = "es"
    privacy_strict: bool = False
    priority_high: bool = False
    clone_ref_path: str = ""


@dataclass
class SynthResult:
    pcm: bytes
    sample_rate: int
    text: str
    model_id: str
    engine_id: str
    threads_used: int = 1
    duration_s: float = 0.0
    inference_s: float = 0.0
    rtfx: float = 0.0
    meta_words: list[dict] = field(default_factory=list)
    warning: str = ""


@runtime_checkable
class TTSEngineAdapter(Protocol):
    engine_id: str
    supported_models: tuple[str, ...]

    def is_available(self, model_id: str = "") -> tuple[bool, str]:
        ...

    def synthesize(self, request: SynthRequest, threads: int) -> SynthResult:
        ...

    def unload(self, model_id: str | None = None) -> None:
        ...
