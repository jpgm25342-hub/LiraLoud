---
title: Feature — Audio & TTS Playback
owner: TBD
sources:
  - backend/audio/**
  - web/src/engines/audio/**
  - web/src/core/runtime/audioRuntime.ts
  - web/src/components/tiendaVoces/**
  - web/src/components/config/configVoiceLabAudio.ts
verified: 347c70e
status: current
---

# Feature — Audio & TTS Playback

The Audio & TTS Playback feature orchestrates synthesized speech production, text-to-speech engine abstraction, word-accurate karaoke timeline tracking, voice profile management (Kokoro blends, Pocket zero-shot clones, Piper ONNX models), background pre-baking workers, and system-level media integration.

## Purpose & Users

- **Readers & Learners**: Listen to continuous synthesized narration of loaded documents with real-time word-by-word visual karaoke highlighting and bilingual learning translation playback.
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
        PiperEngine["PiperVoice (ONNX Runtime)"]
        HybridRouter["tts/hybrid_router.py & live_bridge.py"]
        EdgeTTS["edge_tts (Cloud Fallback)"]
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
    SintesisRouter --> HybridRouter
    SintesisRouter --> EdgeTTS

    StreamingWorker --> MediaCtrl
    MediaCtrl --> WinSMTC
```

| Component | Responsibility | Source Path |
|---|---|---|
| `audioRuntime` & `runtimeProxy` | Tracks client-side playback session IDs (`readingSessionID`), scheduled audio buffer times, DSP parameters, and karaoke alignment states. | `web/src/core/runtime/audioRuntime.ts` |
| `dspAudioEngine` & `dspAudioPiper` | Web Audio API node graph manager with biquad filters, dynamics compressor, and poll loop consuming chunks from Eel (`cicloConsumoPiper`). | `web/src/engines/audio/dspAudioEngine.ts:initAudioContext`, `web/src/engines/audio/dspAudioPiper.ts:cicloConsumoPiper` |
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
