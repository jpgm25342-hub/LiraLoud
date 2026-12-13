"""Declarative catalog of all supported local and cloud TTS engines."""

from __future__ import annotations

from backend.audio.tts.contracts import (
    EngineKind,
    HardwareTier,
    ModelSpec,
    ReloadCost,
    ScalingClass,
)

PIPER_ADAPTER_ID = "piper"

_SPECS: tuple[ModelSpec, ...] = (
    ModelSpec(
        model_id="piper-medium",
        adapter_id=PIPER_ADAPTER_ID,
        display_name="Piper (Medium)",
        engine_kind=EngineKind.LOCAL_ONNX,
        scaling_class=ScalingClass.EARLY_KNEE,
        model_thread_cap_ac=6,
        model_thread_cap_battery=6,
        base_physical_ratio=0.75,
        ram_estimate_mb=340,
        reload_cost=ReloadCost.MEDIUM,
        min_tier_ac=HardwareTier.TIER_1_ENTRY,
        min_tier_battery=HardwareTier.TIER_1_ENTRY,
        languages=("es", "en", "fr", "de", "it", "pt", "ru", "zh", "uk", "pl"),
        is_heavy_compute=False,
        fallback_priority=10,
    ),
    ModelSpec(
        model_id="piper-high",
        adapter_id=PIPER_ADAPTER_ID,
        display_name="Piper (High)",
        engine_kind=EngineKind.LOCAL_ONNX,
        scaling_class=ScalingClass.HIGH_SCALE,
        model_thread_cap_ac=13,
        model_thread_cap_battery=13,
        base_physical_ratio=1.0,
        ram_estimate_mb=320,
        reload_cost=ReloadCost.MEDIUM,
        min_tier_ac=HardwareTier.TIER_1_ENTRY,
        min_tier_battery=HardwareTier.TIER_2_MID_LAPTOP,
        languages=("es", "en", "fr", "de", "it", "pt"),
        is_heavy_compute=True,
        fallback_priority=30,
    ),
    ModelSpec(
        model_id="kitten-tts-2-pico",
        adapter_id="kitten",
        display_name="Kitten TTS 2 Pico",
        engine_kind=EngineKind.LOCAL_ONNX,
        scaling_class=ScalingClass.EARLY_KNEE,
        model_thread_cap_ac=6,
        model_thread_cap_battery=6,
        base_physical_ratio=0.75,
        ram_estimate_mb=335,
        reload_cost=ReloadCost.MEDIUM,
        min_tier_ac=HardwareTier.TIER_0_LEGACY,
        min_tier_battery=HardwareTier.TIER_0_LEGACY,
        languages=("de", "en", "es", "fr", "hi", "it", "pt", "ru"),
        is_heavy_compute=False,
        fallback_priority=5,
    ),
    ModelSpec(
        model_id="kitten-tts-2-mini",
        adapter_id="kitten",
        display_name="Kitten TTS 2 Mini",
        engine_kind=EngineKind.LOCAL_ONNX,
        scaling_class=ScalingClass.MEDIUM_SCALE,
        model_thread_cap_ac=11,
        model_thread_cap_battery=11,
        base_physical_ratio=0.9,
        ram_estimate_mb=600,
        reload_cost=ReloadCost.MEDIUM,
        min_tier_ac=HardwareTier.TIER_2_MID_LAPTOP,
        min_tier_battery=HardwareTier.TIER_3_HIGH,
        languages=("da", "de", "en", "es", "fi", "fr", "hi", "it", "ja", "ko", "nl", "pt", "ru", "sv", "sw", "tr"),
        is_heavy_compute=True,
        fallback_priority=45,
    ),
    ModelSpec(
        model_id="coqui-vits",
        adapter_id="vits",
        display_name="Coqui VITS",
        engine_kind=EngineKind.LOCAL_ONNX,
        scaling_class=ScalingClass.EARLY_KNEE,
        model_thread_cap_ac=8,
        model_thread_cap_battery=5,
        base_physical_ratio=0.65,
        ram_estimate_mb=510,
        reload_cost=ReloadCost.MEDIUM,
        min_tier_ac=HardwareTier.TIER_2_MID_LAPTOP,
        min_tier_battery=HardwareTier.TIER_2_MID_LAPTOP,
        languages=("es", "en", "fr", "de", "pt", "nl", "pl", "uk", "bn", "ro", "sv"),
        is_heavy_compute=True,
        fallback_priority=35,
    ),
    ModelSpec(
        model_id="mms-tts",
        adapter_id="vits",
        display_name="Meta MMS-TTS",
        engine_kind=EngineKind.LOCAL_TORCH,
        scaling_class=ScalingClass.MEDIUM_SCALE,
        model_thread_cap_ac=8,
        model_thread_cap_battery=7,
        base_physical_ratio=0.95,
        ram_estimate_mb=310,
        reload_cost=ReloadCost.MEDIUM,
        min_tier_ac=HardwareTier.TIER_1_ENTRY,
        min_tier_battery=HardwareTier.TIER_2_MID_LAPTOP,
        languages=("es", "en", "fr", "de", "pt", "it", "ar", "hi", "ru", "tr", "vi"),
        is_heavy_compute=True,
        fallback_priority=25,
    ),
    ModelSpec(
        model_id="supertonic-3",
        adapter_id="vits",
        display_name="Supertonic 3",
        engine_kind=EngineKind.LOCAL_ONNX,
        scaling_class=ScalingClass.FLAT,
        model_thread_cap_ac=3,
        model_thread_cap_battery=3,
        base_physical_ratio=0.5,
        ram_estimate_mb=515,
        reload_cost=ReloadCost.MEDIUM,
        min_tier_ac=HardwareTier.TIER_1_ENTRY,
        min_tier_battery=HardwareTier.TIER_3_HIGH,
        languages=(
            "ar", "bg", "cs", "da", "de", "el", "en", "es", "et", "fi", "fr", "hi",
            "hr", "hu", "id", "it", "ja", "ko", "lt", "lv", "nl", "pl", "pt", "ro",
            "ru", "sk", "sl", "sv", "tr", "uk", "vi",
        ),
        is_heavy_compute=True,
        fallback_priority=40,
    ),
    ModelSpec(
        model_id="kokoro-82m",
        adapter_id="kokoro",
        display_name="Kokoro-82M",
        engine_kind=EngineKind.LOCAL_ONNX,
        scaling_class=ScalingClass.HIGH_SCALE,
        model_thread_cap_ac=11,
        model_thread_cap_battery=11,
        base_physical_ratio=1.0,
        ram_estimate_mb=710,
        reload_cost=ReloadCost.MEDIUM,
        min_tier_ac=HardwareTier.TIER_2_MID_LAPTOP,
        min_tier_battery=HardwareTier.TIER_3_HIGH,
        languages=("es", "en", "fr", "it", "pt", "ja", "hi", "zh"),
        is_heavy_compute=True,
        fallback_priority=20,
    ),
    ModelSpec(
        model_id="pocket-tts",
        adapter_id="pocket",
        display_name="Pocket TTS (Clonación)",
        engine_kind=EngineKind.LOCAL_TORCH,
        scaling_class=ScalingClass.FLAT,
        model_thread_cap_ac=2,
        model_thread_cap_battery=1,
        base_physical_ratio=0.25,
        ram_estimate_mb=880,
        reload_cost=ReloadCost.EXTREME,
        min_tier_ac=HardwareTier.TIER_2_MID_LAPTOP,
        min_tier_battery=HardwareTier.TIER_3_HIGH,
        languages=("de", "en", "es", "fr", "it", "pt"),
        supports_cloning=True,
        warning_on_modest_or_battery=True,
        is_fallback_candidate=False,
        is_heavy_compute=True,
        fallback_priority=90,
    ),
    ModelSpec(
        model_id="edge-tts",
        adapter_id="edge",
        display_name="Microsoft Edge Neural (Cloud)",
        engine_kind=EngineKind.CLOUD,
        scaling_class=ScalingClass.FLAT,
        model_thread_cap_ac=1,
        model_thread_cap_battery=1,
        base_physical_ratio=0.1,
        ram_estimate_mb=40,
        reload_cost=ReloadCost.NONE,
        min_tier_ac=HardwareTier.TIER_0_LEGACY,
        min_tier_battery=HardwareTier.TIER_0_LEGACY,
        languages=("*",),
        is_heavy_compute=False,
        fallback_priority=60,
    ),
    ModelSpec(
        model_id="win-onecore",
        adapter_id="onecore",
        display_name="Windows OneCore (Local SAPI)",
        engine_kind=EngineKind.LOCAL_SAPI,
        scaling_class=ScalingClass.FLAT,
        model_thread_cap_ac=1,
        model_thread_cap_battery=1,
        base_physical_ratio=0.1,
        ram_estimate_mb=60,
        reload_cost=ReloadCost.NONE,
        min_tier_ac=HardwareTier.TIER_0_LEGACY,
        min_tier_battery=HardwareTier.TIER_0_LEGACY,
        languages=("*",),
        is_heavy_compute=False,
        fallback_priority=99,
    ),
)

MODEL_CATALOG: dict[str, ModelSpec] = {spec.model_id: spec for spec in _SPECS}


def get_model_spec(model_id: str) -> ModelSpec:
    if model_id == PIPER_ADAPTER_ID:
        return MODEL_CATALOG["piper-medium"]
    if model_id not in MODEL_CATALOG:
        raise KeyError(f"Unknown TTS model_id: {model_id}")
    return MODEL_CATALOG[model_id]


def list_local_models() -> tuple[ModelSpec, ...]:
    return tuple(
        spec for spec in _SPECS if spec.engine_kind is not EngineKind.CLOUD
    )


def resolve_piper_model_id(voice_id: str) -> str:
    """Resolve a Piper voice identifier onto the unified Piper quality profile."""
    normalized = (voice_id or "").strip().lower()
    if "-high" in normalized or "_high" in normalized:
        return "piper-high"
    return "piper-medium"
