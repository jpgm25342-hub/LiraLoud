"""Public facade for LiraLoud modular multi-engine hybrid TTS package."""

from __future__ import annotations

from pathlib import Path

from backend.audio.tts.adapters import (
    EdgeAdapter,
    KittenAdapter,
    KokoroAdapter,
    OneCoreAdapter,
    PiperAdapter,
    PocketAdapter,
    VitsAdapter,
)
from backend.audio.tts.benchmark_validator import (
    load_benchmark_report,
    validate_benchmark_file,
)
from backend.audio.tts.catalog_extended import (
    CATALOGO_EXTENDIDO_SPECS,
    DIRECTORIO_COQUI,
    DIRECTORIO_KITTEN,
    DIRECTORIO_MMS,
    DIRECTORIO_SUPERTONIC,
    descargar_motor_extendido,
    eliminar_motor_extendido,
    escanear_voces_extendidas_instaladas,
    obtener_catalogo_motores_extendidos,
)
from backend.audio.tts.multilingual_engines import (
    IDIOMAS_SUPERTONIC_3,
    KITTEN_MINI_VOICES_BY_LANG,
    KITTEN_PICO_VOICES_BY_LANG,
    SUPERTONIC_STYLES,
    asegurar_modelo_multilingue,
    desinstalar_motor_multilingue,
    obtener_voces_multilingues_integradas,
    resolver_dir_local_kitten,
    resolver_dir_local_supertonic,
)
from backend.audio.tts.circuit_breaker import CircuitBreaker
from backend.audio.tts.compute_budget import ComputeBudget, RamBudgetManager
from backend.audio.tts.contracts import (
    BenchmarkStep,
    CompatibilityLevel,
    ElbowResult,
    EngineKind,
    HardwareSnapshot,
    HardwareTier,
    HybridPolicy,
    ModelCompatibility,
    ModelSpec,
    ReloadCost,
    ScalingClass,
    SynthRequest,
    SynthResult,
    TTSEngineAdapter,
)
from backend.audio.tts.elbow_solver import compute_shielded_elbow, detect_sawtooth_cliffs
from backend.audio.tts.hardware_profiler import (
    CalibrationCache,
    classify_hardware_tier,
    detect_hardware_snapshot,
    evaluate_model_compatibility,
    recommend_model_threads,
)
from backend.audio.tts.hybrid_router import HybridRouter
from backend.audio.tts.live_bridge import (
    LiveTTSBridge,
    get_live_tts_bridge,
    reset_live_tts_bridge,
)
from backend.audio.tts.model_catalog import (
    MODEL_CATALOG,
    PIPER_ADAPTER_ID,
    get_model_spec,
    list_local_models,
    resolve_piper_model_id,
)
from backend.audio.tts.registry import EngineRegistry
from backend.audio.tts.thread_band import (
    ThreadBandState,
    apply_power_transition,
    create_thread_band,
    create_thread_band_for_hardware,
    next_threads_for_next_paragraph,
)


def create_default_registry(
    ram_total_gb: float = 16.0,
    piper_voices_dir: str = "piper_voices",
) -> EngineRegistry:
    """Register all catalog engines with a single unified Piper adapter and shared RAM LRU."""
    ram_manager = RamBudgetManager(ram_total_gb=ram_total_gb)
    registry = EngineRegistry()
    registry.register(PiperAdapter(voices_dir=piper_voices_dir, ram_manager=ram_manager))
    registry.register(KokoroAdapter())
    registry.register(PocketAdapter())
    registry.register(KittenAdapter(ram_manager=ram_manager))
    registry.register(VitsAdapter())
    registry.register(EdgeAdapter())
    registry.register(OneCoreAdapter())
    return registry


def create_default_router(
    hardware: HardwareSnapshot | None = None,
    policy: HybridPolicy = HybridPolicy.HYBRID_SMART,
    cache_path: str | Path | None = None,
    piper_voices_dir: str = "piper_voices",
) -> HybridRouter:
    """Create a ready-to-use HybridRouter calibrated for the current or supplied hardware."""
    hw = hardware or detect_hardware_snapshot()
    registry = create_default_registry(
        ram_total_gb=hw.ram_total_gb,
        piper_voices_dir=piper_voices_dir,
    )
    cache = CalibrationCache(cache_path) if cache_path is not None else None
    return HybridRouter(
        registry=registry,
        hardware=hw,
        policy=policy,
        compute_budget=ComputeBudget(),
        circuit_breaker=CircuitBreaker(),
        calibration_cache=cache,
    )


__all__ = [
    "BenchmarkStep",
    "CalibrationCache",
    "CircuitBreaker",
    "CompatibilityLevel",
    "ComputeBudget",
    "EdgeAdapter",
    "ElbowResult",
    "EngineKind",
    "EngineRegistry",
    "HardwareSnapshot",
    "HardwareTier",
    "HybridPolicy",
    "HybridRouter",
    "KittenAdapter",
    "KokoroAdapter",
    "LiveTTSBridge",
    "MODEL_CATALOG",
    "ModelCompatibility",
    "ModelSpec",
    "OneCoreAdapter",
    "PIPER_ADAPTER_ID",
    "PiperAdapter",
    "PocketAdapter",
    "RamBudgetManager",
    "ReloadCost",
    "ScalingClass",
    "SynthRequest",
    "SynthResult",
    "TTSEngineAdapter",
    "ThreadBandState",
    "VitsAdapter",
    "apply_power_transition",
    "classify_hardware_tier",
    "compute_shielded_elbow",
    "create_default_registry",
    "create_default_router",
    "create_thread_band",
    "create_thread_band_for_hardware",
    "detect_hardware_snapshot",
    "detect_sawtooth_cliffs",
    "evaluate_model_compatibility",
    "get_live_tts_bridge",
    "get_model_spec",
    "list_local_models",
    "load_benchmark_report",
    "next_threads_for_next_paragraph",
    "recommend_model_threads",
    "reset_live_tts_bridge",
    "resolve_piper_model_id",
    "validate_benchmark_file",
    "CATALOGO_EXTENDIDO_SPECS",
    "DIRECTORIO_COQUI",
    "DIRECTORIO_KITTEN",
    "DIRECTORIO_MMS",
    "DIRECTORIO_SUPERTONIC",
    "descargar_motor_extendido",
    "eliminar_motor_extendido",
    "escanear_voces_extendidas_instaladas",
    "obtener_catalogo_motores_extendidos",
    "KITTEN_PICO_VOICES_BY_LANG",
    "KITTEN_MINI_VOICES_BY_LANG",
    "SUPERTONIC_STYLES",
    "IDIOMAS_SUPERTONIC_3",
    "resolver_dir_local_kitten",
    "resolver_dir_local_supertonic",
    "asegurar_modelo_multilingue",
    "obtener_voces_multilingues_integradas",
    "desinstalar_motor_multilingue",
]
