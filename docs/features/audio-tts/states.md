---
title: Feature — Audio & TTS Playback States
owner: TBD
sources:
  - backend/audio/motor_audio/streaming.py
  - backend/audio/motor_audio/prerender.py
  - backend/audio/voice_downloader.py
  - web/src/core/runtime/audioRuntime.ts
  - web/src/engines/audio/dspAudioPiper.ts
verified: ed42828
status: current
---

# States — Audio & TTS Playback

The Audio & TTS subsystem governs three distinct, interacting lifecycles:
1. **Frontend Audio Playback & Karaoke Timeline** (client-side `AudioContext` schedule and sentence advancement).
2. **Background Synthesis & Pre-baking Workforce** (server-side `worker_horno` and opportunistic lookahead).
3. **Voice Download & Model Acquisition** (pauseable/cancelable Hugging Face HTTP chunk downloads).

---

## 1. Frontend Audio Playback Lifecycle

```mermaid
stateDiagram-v2
    [*] --> Idle: Document loaded / Engine mounted
    Idle --> Buffering: speak() called / readingSessionID incremented
    Buffering --> Playing: First audio chunk decoded & Web Audio scheduled
    Playing --> Paused: User clicks pause / smart ducking activates
    Paused --> Playing: User clicks resume / smart ducking releases
    Playing --> FinishingSentence: Last chunk played (delay reached)
    FinishingSentence --> Buffering: Next sentence present
    FinishingSentence --> Idle: End of document reached or Stop clicked
    Playing --> Idle: Stop clicked / Session mismatch (SID invalidated)
    Paused --> Idle: Stop clicked
```

| From | To | Trigger | Guard | Code |
|---|---|---|---|---|
| `Idle` | `Buffering` | User triggers sentence or continuous playback | Document open and voice selected | `web/src/engines/audio/dspAudioPiper.ts:cicloConsumoPiper` |
| `Buffering` | `Playing` | `AudioBufferSourceNode.start(nextScheduleTime)` scheduled | Valid audio chunk PCM base64 | `web/src/engines/audio/dspAudioEngine.ts:procesarAudioRaw` |
| `Playing` | `Paused` | User action or Windows SMTC event | Playback active (`leyendo === true`) | `web/src/core/runtime/audioRuntime.ts` |
| `Paused` | `Playing` | Play button clicked or SMTC resume | Context resumed | `web/src/engines/audio/dspAudioEngine.ts:initAudioContext` |
| `Playing` | `FinishingSentence` | `fin` / `FIN` packet arrives from streaming RPC | Elapsed audio time matches calculated delay | `web/src/engines/audio/dspAudioPiper.ts:manejarFinFrasePiper` |
| `FinishingSentence` | `Buffering` | Auto-advancement callback executed | Next sentence exists in page sentences array | `web/src/engines/audio/dspAudioPiper.ts:ejecutarFinFrasePiper` |
| `Any` | `Idle` | Stop button pressed or session ID mismatch (`sid !== readingSessionID`) | Session cancellation detected | `web/src/engines/audio/dspAudioPiper.ts:enrutarPaqueteObjeto` |

---

## 2. Pre-baking Workforce & Oven ("Horno") Lifecycle

```mermaid
stateDiagram-v2
    [*] --> Standby: App startup (workers spawned)
    Standby --> Queued: New sentence or pre-render block submitted
    Queued --> Synthesizing: worker_horno pulls task from queue
    Synthesizing --> Baked: cocinar_ahora_pro succeeds & silence trimmed
    Synthesizing --> Aborted: Navigation change triggers abortar_renderizado
    Baked --> StoredInRAM: epoch == pasteleria_epoch
    Baked --> Discarded: epoch != pasteleria_epoch (stale epoch)
    StoredInRAM --> Standby: Task completed
    Aborted --> Standby: Cleanup threads
    Discarded --> Standby: Next task
```

| From | To | Trigger | Guard | Code |
|---|---|---|---|---|
| `Standby` | `Queued` | `pre_renderizar_bloque_paginas` or auto-lookahead task dispatched | Voice is neither Pocket nor Kokoro (to protect CPU) | `backend/audio/motor_audio/prerender.py:pre_renderizar_bloque_paginas` |
| `Queued` | `Synthesizing` | Queue worker acquires lock on `t_id` | `t_id not in pasteleria_dict and t_id not in textos_en_proceso` | `backend/audio/motor_audio/streaming.py:_procesar_tarea_horno` |
| `Synthesizing` | `Baked` | Synthesis backend outputs PCM buffer | Output length > 0 | `backend/audio/motor_audio/streaming.py:_guardar_resultado_horno` |
| `Synthesizing` | `Aborted` | Page switch or cancel signal sets `abortar_renderizado = True` | User changed page | `backend/audio/motor_audio/prerender.py:pre_renderizar_bloque_paginas:18` |
| `Baked` | `StoredInRAM` | Commit cache entry to `estado_app.pasteleria_dict` | `epoch_tarea == estado_app.pasteleria_epoch` | `backend/audio/motor_audio/streaming.py:_guardar_resultado_horno` |
| `Baked` | `Discarded` | Epoch advanced while synthesizing | `epoch_tarea != estado_app.pasteleria_epoch` | `backend/audio/motor_audio/streaming.py:_guardar_resultado_horno` |

---

## 3. Voice Download Lifecycle

```mermaid
stateDiagram-v2
    [*] --> Pending: User initiates download in Tienda
    Pending --> Downloading: HTTP chunk connection established
    Downloading --> Paused: User pauses download in UI
    Paused --> Downloading: User clicks resume
    Downloading --> Finalizing: 100% bytes received
    Finalizing --> Installed: Hash verified and moved to target directory
    Downloading --> Cancelled: User cancels download or connection broken
    Paused --> Cancelled: User cancels paused download
    Installed --> [*]
    Cancelled --> [*]
```

| From | To | Trigger | Guard | Code |
|---|---|---|---|---|
| `Pending` | `Downloading` | `descargar_voz_tienda(motor, voz_id)` RPC invoked | Disk space available, directory exists | `backend/audio/voice_downloader.py:_descargar_archivo` |
| `Downloading` | `Paused` | `pausar_descarga_voz(voz_id)` called | Active download session exists in `_ESTADO_DESCARGAS` | `backend/audio/voice_downloader.py:pausar_descarga_voz` |
| `Paused` | `Downloading` | `reanudar_descarga_voz(voz_id)` called | Download still alive | `backend/audio/voice_downloader.py:reanudar_descarga_voz` |
| `Downloading` | `Finalizing` | All HTTP stream chunks retrieved | Temporary file closed | `backend/audio/voice_downloader.py:_descargar_archivo` |
| `Finalizing` | `Installed` | Model moved into `piper_models/` or engine dir | Success status returned | `backend/audio/voice_downloader.py:_descargar_archivo` |
| `Downloading` | `Cancelled` | `cancelar_descarga_voz(voz_id)` called | `_verificar_cancelacion_o_pausa` raises `RuntimeError("__CANCELADA__")` | `backend/audio/voice_downloader.py:_verificar_cancelacion_o_pausa` |

---

## Findings & Edge Transitions

1. **Stale Audio Delivery on Fast Skips**: If a user quickly navigates through consecutive sentences, in-flight chunks for a previous sentence might arrive after the new reading session is started.
   > **Guard**: The audio receiver checks `if (paquete.sid !== undefined && paquete.sid !== sesionActual) return;` (`web/src/engines/audio/dspAudioPiper.ts:enrutarPaqueteObjeto`), discarding outdated audio immediately.
2. **Heavy Model Pre-render Prevention**: Kokoro and Pocket-TTS require significant CPU/GPU compute. If pre-rendered across full book pages, system responsiveness would degrade.
   > **Guard**: `pre_renderizar_bloque_paginas` explicitly checks `if not voz or es_voz_pocket(voz) or es_voz_kokoro(voz): return False` to prevent compute saturation (`backend/audio/motor_audio/prerender.py:16`).

## 4. Comic Vignette Sequence Playback Lifecycle

`secuenciaVinietasEngine.ts:$secuenciaVinietas` tracks `EstadoSecuenciaVinietas` across `'inactivo'`, `'cargando'`, `'hablando'`, `'silencio'`, `'pausado'`, `'fin'`, and `'error'`. Each scene step coordinates `hablarTexto` narration with `secuenciaSfxPlayer.ts` (`pausarAudioSfxActivo`, `reanudarAudioSfxActivo`, `detenerAudioSfxActivo`) under a monotonic `sessionToken` guard.

## See also

[README](README.md) · [Data](data.md) · [Flows](flows.md) · [Errors](../../operations/errors.md)
