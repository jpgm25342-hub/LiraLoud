---
title: Feature — Audio & TTS Playback Flows
owner: TBD
sources:
  - backend/audio/motor_audio/streaming.py
  - backend/audio/motor_audio/sintesis.py
  - backend/audio/tts/compute_budget.py
  - backend/audio/gestor_voces_rpc.py
  - backend/audio/voice_downloader.py
  - backend/audio/media_control.py
  - web/src/engines/audio/dspAudioPiper.ts
  - web/src/engines/audio/dspAudioEngine.ts
  - web/src/core/bootstrap/bootstrapRamNotice.ts
verified: cf3bf22
status: current
---

# Flows — Audio & TTS Playback

This document details sequence diagrams and control paths for key audio workflows: speech synthesis & streaming karaoke playback, voice profile switching & RAM management, model downloads with pause/cancel, and Windows SMTC background media controls.

---

## 1. Speech Synthesis & Streaming Karaoke Flow

```mermaid
sequenceDiagram
    autonumber
    actor User
    participant UI as Audio UI & Runtime
    participant DSP as dspAudioPiper & dspAudioEngine
    participant RPC as Eel RPC Bridge
    participant Worker as motor_audio/streaming.py
    participant Oven as motor_audio/prerender (Pastelería)
    participant Synth as motor_audio/sintesis.py

    User->>UI: Click "Play" or select sentence
    UI->>DSP: initAudioContext() & update readingSessionID
    UI->>RPC: run_local_logic_v21(sid, texto, voz, vel, ...)
    RPC->>Worker: Enqueue task into cola_de_trabajo
    Worker->>Oven: Check pasteleria_dict for cached t_id
    alt Cache Hit (Pre-baked in Oven)
        Oven-->>Worker: Return pre-rendered PCM & timestamps
    else Cache Miss
        Worker->>Synth: cocinar_ahora_pro(texto, voz, vel)
        Synth-->>Worker: Return synthesized PCM + timestamps
    end
    Worker->>RPC: Stream meta chunk (sample rate)
    RPC-->>DSP: enrutarPaquetePiper(meta)
    Worker->>RPC: Stream lyrics chunk (word timings)
    RPC-->>DSP: enrutarLyricsPiper(lyrics)
    loop Stream Audio Chunks
        Worker->>RPC: Stream chunk 'a' (base64 PCM slice)
        RPC-->>DSP: procesarAudioRaw(chunk, sid)
        DSP->>DSP: Decode base64 -> Float32Array & schedule Web Audio buffer
    end
    Worker->>RPC: Stream 'fin' packet
    RPC-->>DSP: manejarFinFrasePiper()
    DSP->>DSP: setTimeout(ejecutarFinFrasePiper, calculatedDelay)
    DSP-->>UI: Advance highlight to next sentence or complete
```

- **Idempotency & Race Handling**: Each synthesis request carries an incremental session ID (`sid`). When the frontend advances or stops, any incoming chunk carrying an older `sid` is discarded in `dspAudioPiper.ts:enrutarPaqueteObjeto`.
- **Thread-Safe Phonemization**: Concurrent oven workers (`worker_horno`) serialize all native `libespeak-ng` calls through `ESPEAK_GLOBAL_LOCK` (`backend/audio/espeak_lock.py`) to prevent phoneme table corruption.
- **Comic Vignette Sequence Playback**: In Comic/Manga mode, `secuenciaVinietasEngine.ts` steps through ordered `EscenaVinieta` items, dispatching TTS via `karaokeHablar.ts:hablarTexto` and concurrent SFX groups via `secuenciaSfxPlayer.ts:reproducirGrupoSfxYEsperar`.
- **Pre-baking Optimization**: The oven (`pasteleria_dict`) indexes results by normalized text, voice ID, and speed multiplier. If the user navigates linearly, sentences are loaded instantly from RAM without invoking ONNX/Torch inference.
- **ComputeBudget Concurrency & Thread Scaling**: `sintesis.py` acquires a `ComputeBudget.synthesis_slot` (`backend/audio/tts/compute_budget.py`) before synthesis, capping workers by pool (`cloud_io` max 3, `local_heavy` max 1, `local_light` max 2 on Tier 3+ plugged in) and scaling ONNX threads dynamically.
- **RAM-Aware Favorite Preloading & LRU Eviction**: At startup, `gestionar_ram_favoritos` (`backend/audio/gestor_voces_rpc.py`) checks `puede_precargar_modelo_ram` against `COLCHON_RAM_LIBRE_MB = 1536` (1.5 GB free RAM cushion) and `RamBudgetManager` (18% dynamic RAM ratio bounded 768–2560 MB), while `_recolectar_lru_piper_ram` enforces `LIMITE_VOCES_RAM = 3`. If any favorite voices are omitted to preserve the cushion, `bootstrapRamNotice.ts` (`notificarLimiteRamPrecarga`) displays a warning toast so omitted voices load on demand.

---

## 2. Voice Switching & RAM Preload Flow

```mermaid
sequenceDiagram
    autonumber
    actor User
    participant UI as ZenPanelVoz / Settings
    participant RPC as Eel RPC Bridge
    participant Manager as gestor_voces_rpc.py
    participant Piper as Piper ONNX Cache
    participant Kokoro as Kokoro Singleton Engine

    User->>UI: Select new voice or favorite list
    UI->>RPC: gestionar_ram_favoritos(favoritos_ids)
    RPC->>Manager: gestionar_ram_favoritos()
    alt Kokoro voice included in favorites
        Manager->>Kokoro: asegurar_modelo_cargado()
        Kokoro->>Kokoro: Initialize ONNX inference session in RAM
    end
    loop Evict non-favorite voices
        Manager->>Piper: Delete session from estado_app.voces_cargadas
    end
    loop Preload newly added favorite Piper voices
        Manager->>Piper: PiperVoice.load(path) & attach ort.InferenceSession
        Piper-->>Manager: Session cached in RAM
    end
    Manager->>Manager: gc.collect()
    Manager-->>RPC: Return True
    RPC-->>UI: Update voice status indicators
```

- **Memory Protection**: System RAM is strictly managed by unloading unselected Piper ONNX models before allocating new inference sessions.
- **Lazy Loading**: Non-favorite models remain unloaded on disk until requested for active playback.

---

## 3. Hugging Face Voice Download with Pause / Resume / Cancel

```mermaid
sequenceDiagram
    autonumber
    actor User
    participant StoreUI as TiendaVoces Component
    participant RPC as Eel RPC Bridge
    participant Downloader as voice_downloader.py
    participant HF as Hugging Face Hub (HTTPS)

    User->>StoreUI: Click "Download" on model card
    StoreUI->>RPC: descargar_voz_tienda(motor, voz_id)
    RPC->>Downloader: _descargar_archivo(url, destino, callback)
    Downloader->>HF: GET model files (Bearer token if configured)
    loop Stream Chunks with Progress
        HF-->>Downloader: HTTP response chunks
        Downloader->>Downloader: _verificar_cancelacion_o_pausa()
        Downloader->>RPC: eel.actualizarProgresoVozTienda(vid, pct)
        RPC-->>StoreUI: Update download percentage bar
        alt User clicks Pause
            User->>StoreUI: Click Pause
            StoreUI->>RPC: pausar_descarga_voz_tienda(vid)
            RPC->>Downloader: pausar_descarga_voz() -> set pausada=True
            Downloader->>Downloader: Loop sleep while pausada == True
        else User clicks Cancel
            User->>StoreUI: Click Cancel
            StoreUI->>RPC: cancelar_descarga_voz_tienda(vid)
            RPC->>Downloader: cancelar_descarga_voz() -> set cancelada=True
            Downloader-->>RPC: Raise RuntimeError("__CANCELADA__") & unlink partial file
        end
    end
    Downloader-->>RPC: Return success status
    RPC-->>StoreUI: Refresh local catalog (model installed)
```

- **Resilience**: Temporary download parts are flushed on cancellation to prevent corrupt files from remaining on disk.
- **Authentication**: When `hf_token.json` is provided, download requests attach authorization headers to support gated or restricted community checkpoints.

---

## 4. Windows System Media Transport Controls (SMTC) & Audio Ducking

```mermaid
sequenceDiagram
    autonumber
    actor ForeignApp as Spotify / Chrome / YouTube
    actor User as User Keyboard (Media Key)
    participant SMTC as Windows SMTC (winsdk)
    participant MediaCtrl as media_control.py
    participant PyCaw as PyCaw Audio Sessions
    participant AudioApp as LiraLoud Playback Engine

    Note over AudioApp,ForeignApp: User starts reading document in LiraLoud
    AudioApp->>MediaCtrl: duck_audio(pause_system=True)
    MediaCtrl->>SMTC: GlobalSystemMediaTransportControls.get_current_session()
    alt Other media is playing (status == 4)
        MediaCtrl->>SMTC: session.try_pause_async()
        Note over ForeignApp: Background music pauses automatically
    end
    alt Persistent ducking configured
        AudioApp->>MediaCtrl: apply_persistent_duck(duck_level=0.2)
        MediaCtrl->>PyCaw: Attenuate master volume of all non-LiraLoud PIDs
    end

    Note over User,SMTC: User presses hardware "Play/Pause" key
    User->>SMTC: Hardware Media Key pressed
    SMTC->>MediaCtrl: Event received
    MediaCtrl->>AudioApp: Toggle play / pause state

    Note over AudioApp: Reading finished or user stops playback
    AudioApp->>MediaCtrl: unduck_audio(unpause_system=True)
    MediaCtrl->>SMTC: session.try_play_async() (resumes background music)
    AudioApp->>MediaCtrl: remove_persistent_duck()
    MediaCtrl->>PyCaw: Restore original audio volume levels
```

- **Graceful Fallback**: If running on non-Windows platforms or if `winsdk` / `pycaw` are absent, `MediaController` detects their absence and logs a warning while audio playback proceeds without ducking (`backend/audio/media_control.py:WINSDK_AVAILABLE`).

## See also

[README](README.md) · [Data](data.md) · [States](states.md) · [Threat Model](../../security/threat-model.md) · [Errors](../../operations/errors.md)
