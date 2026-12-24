---
title: Feature — Audio & TTS Playback
owner: TBD
sources:
  - backend/audio/**
  - web/src/engines/audio/**
  - web/src/core/runtime/audioRuntime.ts
  - web/src/core/bootstrap/bootstrapRamNotice.ts
  - web/src/components/tiendaVoces/**
  - web/src/components/config/configVoiceLabAudio.ts
verified: cf3bf22
status: current
---

# Feature — Audio & TTS Playback

The Audio & TTS Playback feature orchestrates synthesized speech production, multi-engine text-to-speech abstraction, thread-safe `libespeak-ng` phonemization, word-accurate karaoke timeline tracking, comic vignette audio/SFX sequence playback, voice profile management (Kokoro blends, Pocket zero-shot clones, Piper/Kitten/Coqui/MMS ONNX models), background pre-baking workers, and system-level media integration.

## Purpose & Users

- **Readers & Learners**: Listen to continuous synthesized narration of loaded documents with real-time word-by-word visual karaoke highlighting and bilingual learning translation playback.
- **Low-Memory / Multi-Voice Systems**: Benefit from RAM-aware favorite-voice preloading (`COLCHON_RAM_LIBRE_MB = 1536`, `RamBudgetManager`), LRU Piper eviction (`LIMITE_VOCES_RAM = 3`), and `ComputeBudget` concurrency pools that prevent CPU/RAM oversubscription.
- **Audio Enthusiasts & Voice Crafters**: Blend acoustic vectors (Kokoro Voice Lab), clone voices zero-shot from audio snippets (Pocket-TTS), install neural voices via Hugging Face Hub, and customize EQ / audio-ducking profiles.
- **Accessibility & Hands-Free Users**: Control playback via global Windows System Media Transport Controls (SMTC) or keyboard shortcuts while other media sources duck or pause intelligently.

## Components (C4 level 3)

```mermaid
flowchart TB
    subgraph UI["Frontend UI & Web Audio (web/src)"]
        UIControls["ZenPanelVoz & Player Bar"]
        VoiceStore["TiendaVoces Component"]
        AudioRuntime["audioRuntime & runtimeProxy"]
        DSPEngine["dspAudioEngine & Biquad Filters"]
        AudioBridge["Eel Audio RPC Client"]
    end

    subgraph BackendAudio["Backend Audio Service (backend/audio)"]
        GestorVoces["gestor_voces_rpc.py"]
        VoiceLab["voice_lab_rpc.py"]
        VoiceDownloader["voice_downloader.py"]
        StreamingWorker["motor_audio/streaming.py (Horno & Reproductor)"]
        Prerender["motor_audio/prerender.py (Pre-baking)"]
        SintesisRouter["motor_audio/sintesis.py (cocinar_ahora_pro)"]
        MediaCtrl["media_control.py (SMTC & PyCaw)"]
    end

    subgraph Engines["TTS Engine Adapters (backend/audio/tts)"]
        KokoroEngine["kokoro_engine.py (82M ONNX)"]
        PocketEngine["pocket_engine.py (100M Mimi/Torch)"]
        PiperEngine["piper_adapter.py & PiperVoice"]
        ExtendedAdapters["kitten_adapter.py, vits_adapter.py (Coqui/MMS)"]
        EspeakLock["espeak_lock.py (ESPEAK_GLOBAL_LOCK)"]
        HybridRouter["tts/hybrid_router.py & model_catalog.py"]
        EdgeTTS["edge_tts / Windows OneCore"]
    end

    subgraph External["External System & Network"]
        HFHub["Hugging Face Hub"]
        WinSMTC["Windows SMTC & PyCaw APIs"]
        AudioHw["AudioContext (Web Audio API)"]
    end

    UIControls --> AudioRuntime
    VoiceStore --> AudioBridge
    AudioRuntime --> DSPEngine
    DSPEngine --> AudioHw
    AudioBridge -->|"Eel WebSocket RPC"| GestorVoces
    AudioBridge -->|"Eel WebSocket RPC"| StreamingWorker
    AudioBridge -->|"Eel WebSocket RPC"| VoiceLab

    VoiceLab --> KokoroEngine
    VoiceLab --> PocketEngine
    VoiceDownloader -->|"HTTPS (Bearer token)"| HFHub
    GestorVoces --> VoiceDownloader

    StreamingWorker --> Prerender
    StreamingWorker --> SintesisRouter
    SintesisRouter --> KokoroEngine
    SintesisRouter --> PocketEngine
    SintesisRouter --> PiperEngine
    SintesisRouter --> ExtendedAdapters
    SintesisRouter --> HybridRouter
    SintesisRouter --> EdgeTTS
    KokoroEngine --> EspeakLock
    PiperEngine --> EspeakLock
    ExtendedAdapters --> EspeakLock

    StreamingWorker --> MediaCtrl
    MediaCtrl --> WinSMTC
```

| Component | Responsibility | Source Path |
|---|---|---|
| `audioRuntime` & `gestorVocesEngine` | Tracks client-side playback session IDs (`readingSessionID`), scheduled audio buffer times, DSP parameters, and voice store/selection state (replacing the retired `vocesRuntime` legacy bridge). | `web/src/core/runtime/audioRuntime.ts`, `web/src/engines/audio/gestorVocesEngine.ts` |
| `secuenciaVinietasEngine` & `secuenciaSfxPlayer` | Orchestrates Comic & Manga vignette sequence playback (`$secuenciaVinietas`), synchronizing TTS narration with concurrent sound-effect (`AudioSfxVinieta`) playback and silence timers. | `web/src/engines/audio/secuenciaVinietasEngine.ts`, `web/src/engines/audio/secuenciaVinietasTrigger.ts`, `web/src/engines/audio/secuenciaSfxPlayer.ts` |
| `dspAudioEngine` & `dspAudioPiper` | Web Audio API node graph manager with biquad filters, dynamics compressor, and poll loop consuming chunks from RPC (`cicloConsumoPiper`). | `web/src/engines/audio/dspAudioEngine.ts:initAudioContext`, `web/src/engines/audio/dspAudioPiper.ts:cicloConsumoPiper` |
| `espeak_lock.py` | Process-global `RLock` (`ESPEAK_GLOBAL_LOCK`), one-time `piper.espeakbridge` initialization, and control-character sanitization for thread-safe `libespeak-ng` phonemization. | `backend/audio/espeak_lock.py:ensure_espeak_initialized` |
| `tts/model_catalog.py` & `tts/catalog_extended.py` | Declarative hardware-tiered catalog and installation/download specs for Piper, Kitten TTS 2 (Pico/Mini), Coqui VITS, Meta MMS-TTS, Kokoro, Pocket-TTS, Windows OneCore, and Edge TTS. | `backend/audio/tts/model_catalog.py`, `backend/audio/tts/catalog_extended.py:obtener_catalogo_motores_extendidos` |
| `motor_audio/streaming.py` | Hosts background workforce threads: `worker_horno` (chunk pre-baking) and `worker_reproductor` (pipeline audio dispatch). | `backend/audio/motor_audio/streaming.py:iniciar_fuerza_laboral` |
| `motor_audio/prerender.py` | Multi-page opportunistic sentence pre-renderer with priority sorting (current page > next page > previous page) and cancellation triggers. | `backend/audio/motor_audio/prerender.py:pre_renderizar_bloque_paginas` |
| `motor_audio/sintesis.py` | Master synthesis dispatcher (`cocinar_ahora_pro`) handling Edge TTS fallback, Piper ONNX inference, Kokoro 82M phoneme alignment, and Pocket TTS. | `backend/audio/motor_audio/sintesis.py:cocinar_ahora_pro` |
| `gestor_voces_rpc.py` | Exposes RPC endpoints for scanning Piper/Kokoro/Pocket models, managing RAM caching for favorite voices, and toggling strict privacy mode. | `backend/audio/gestor_voces_rpc.py:escanear_voces_piper` |
| `voice_lab_rpc.py` | Handles linear vector blending between Kokoro voice styles and zero-shot voice cloning execution with Pocket-TTS. | `backend/audio/voice_lab_rpc.py:guardar_nueva_mezcla_kokoro` |
| `voice_downloader.py` | Multi-threaded model and voice downloader with pause/resume/cancel mechanics and Hugging Face OAuth token authorization. | `backend/audio/voice_downloader.py:_descargar_archivo` |
| `media_control.py` | Interacts with Windows SMTC (`winsdk`) for media keys/pause and `pycaw` for persistent audio ducking across foreign running processes. | `backend/audio/media_control.py:MediaController` |

## Depends on / used by

- **Uses**:
  - `backend/core/estado_global.py`: Shared singleton (`estado_app`) for playback queues, bakery caches, and privacy flags.
  - `backend/core/gestor_archivos.py`: Persistence for voice configurations (`voz_default.json`, `kokoro_blends.json`, `pocket_clones.json`, `ajustes_lectura.json`).
  - `backend/ia/traductor.py`: Optional real-time translation injection in `aprendizaje` (learning) and `solo_traduccion` modes during synthesis.
  - `backend/documento/procesador_texto.py`: Regular expression replacements, abbreviations, and word boundary mapping.
- **Used by**:
  - [Document Viewer](../document-viewer/README.md): Controls sentence playback, pause, resume, and triggers visual word highlights.
  - Translation Theater: Selects designated actor voices per dramatic role.
  - Export Studio: Reuses synthesis engines to export offline audio files (MP3/WAV/Zip).
  - Shell Settings: Configures reading speeds, pitch, voice selections, and strict offline privacy mode.

## Open questions

- `TBD (owner: TBD)`: Hardware performance budget threshold for auto-switching to lightweight TTS engines when battery saver is active.

## See also

[Data](data.md) · [States](states.md) · [Flows](flows.md) · [Threat Model](../../security/threat-model.md) · [Errors](../../operations/errors.md)
