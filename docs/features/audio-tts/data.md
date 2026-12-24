---
title: Feature — Audio & TTS Playback Data Model
owner: TBD
sources:
  - backend/core/gestor_archivos.py
  - backend/audio/kokoro_engine.py
  - backend/audio/pocket_engine.py
  - backend/audio/voice_downloader.py
  - web/src/engines/audio/types.ts
verified: ed42828
status: current
---

# Data Model — Audio & TTS Playback

The audio playback subsystem coordinates persistent configuration files on disk (stored under the project root or user configuration folders), in-memory queue state structures, and runtime streaming audio chunk interfaces.

## Entity-Relationship Diagram

```mermaid
erDiagram
    VOZ_DEFAULT ||--o| PERFIL_VOZ : selects
    KOKORO_BLEND ||--o{ PERFIL_VOZ : creates
    POCKET_CLONE ||--o{ PERFIL_VOZ : creates
    PAQUETE_AUDIO_CHUNK ||--o{ PARTITURA_PALABRA : contains
    COLA_TRABAJO ||--o{ PAQUETE_AUDIO_CHUNK : produces
    PASTELERIA_CACHE ||--o{ PAQUETE_AUDIO_CHUNK : caches

    VOZ_DEFAULT {
        string voz
    }

    KOKORO_BLEND {
        string id PK
        string voice_key
        string lang
        string espeak_voice
        string nombre
        string nombre_simple
        string voz_a
        float peso_a
        string voz_b
        float peso_b
        string voz_c
        float peso_c
        string perfil_eq
        float style_scale
        float cadencia
    }

    POCKET_CLONE {
        string id PK
        string nombre
        string ruta_audio
        string ruta_perfil_pt
        int sample_rate
        string fecha_creacion
    }

    PAQUETE_AUDIO_CHUNK {
        string t
        int sid
        string d
        int sr
    }

    PARTITURA_PALABRA {
        string w
        float s
        float e
        int vIdx
        int sub_i
        int sub_t
    }

    PASTELERIA_CACHE {
        string t_id PK
        bytes pcm
        string texto
        int sr
        array partitura
    }

    COLA_TRABAJO {
        int sid
        string texto
        string voz
        float vel
        boolean t_on
        string obra
        string idioma_filtro
    }
```

## Data Dictionary

| Entity.field | Type | Meaning | Valid values | Units / precision | Written by |
|---|---|---|---|---|---|
| `voz_default.json.voz` | string | Global default TTS voice identifier | e.g. `Local-es_MX-ald-medium.onnx`, `Local-es-kokoro-custom_blend`, Edge ID | — | `backend/core/gestor_archivos.py:guardar_voz_default` |
| `KOKORO_BLEND.id` | string (PK) | Unique identifier for blended neural voice | Formatted as `Local-{lang}-kokoro-custom_{slug}` | Unique slug | `backend/audio/voice_lab_rpc.py:_construir_registro_mezcla_kokoro` |
| `KOKORO_BLEND.voice_key` | string | Interpolation recipe formula for acoustic vector mixing | e.g. `af_bella:0.6+af_sarah:0.4` | Weights summing to ~1.0 | `backend/audio/voice_lab_rpc.py:_construir_registro_mezcla_kokoro` |
| `KOKORO_BLEND.style_scale` | float | Expressiveness / prosodic dynamism scalar | `0.1` to `2.0` | 2 decimal places | `backend/audio/voice_lab_rpc.py:_construir_registro_mezcla_kokoro` |
| `KOKORO_BLEND.cadencia` | float | Synthesis speed multiplier for Kokoro model | `0.5` to `3.0` | 2 decimal places | `backend/audio/voice_lab_rpc.py:_construir_registro_mezcla_kokoro` |
| `POCKET_CLONE.id` | string (PK) | Unique identifier for cloned voice | Formatted as `pocket_clone_{slug}` or `-pocket-{timestamp}` | Unique string | `backend/audio/pocket_engine.py:clonar_voz_pocket` |
| `POCKET_CLONE.ruta_perfil_pt` | string | Relative path to serialized PyTorch Mimi neural audio vector | Subpath under `pocket_models/voices/*.pt` | File path | `backend/audio/pocket_engine.py:guardar_clones_pocket` |
| `PAQUETE_AUDIO_CHUNK.t` | string | Streaming packet discriminator type | `'a'` (audio), `'lyrics'` (karaoke timings), `'meta'` (sample rate), `'fin'` (end-of-sentence) | Enum string | `backend/audio/motor_audio/streaming.py:run_local_logic_v21` |
| `PAQUETE_AUDIO_CHUNK.sid` | integer | Incremental reading session identifier matching client tracking | Positive integer (`>= 0`) | Integer session counter | `backend/audio/motor_audio/streaming.py` |
| `PAQUETE_AUDIO_CHUNK.d` | string | Base64-encoded PCM audio slice (16-bit signed integer mono) | Base64 string | Chunk slice | `backend/audio/motor_audio/sintesis.py:cocinar_ahora_pro` |
| `PARTITURA_PALABRA.w` | string | Surface visual word token matching screen layout | Text token | String | `backend/audio/kokoro_engine.py`, `backend/audio/motor_audio/sintesis.py` |
| `PARTITURA_PALABRA.s` | float | Word highlight onset timestamp relative to sentence beginning | `>= 0.0` | Seconds (float) | `backend/audio/kokoro_engine.py`, `backend/audio/motor_audio/sintesis.py` |
| `PARTITURA_PALABRA.e` | float | Word highlight offset timestamp relative to sentence beginning | `> s` | Seconds (float) | `backend/audio/kokoro_engine.py`, `backend/audio/motor_audio/sintesis.py` |
| `SecuenciaVinietasState.estado` | string | Current comic vignette sequence playback state | `'inactivo' \| 'cargando' \| 'hablando' \| 'silencio' \| 'pausado' \| 'fin' \| 'error'` | Enum string | `web/src/engines/audio/secuenciaVinietasEngine.ts:$secuenciaVinietas` |
| `PASTELERIA_CACHE.t_id` | string (PK) | Pre-baked synthesized audio segment lookup key | `{normalizar_texto(texto)}\|{voz}\|{round(vel, 2)}` | Composite string | `backend/audio/motor_audio/streaming.py:_procesar_tarea_horno` |

## Retention & Storage Rules

- **Voice Blends & Clones**: Persisted permanently in JSON metadata (`kokoro_blends.json`, `pocket_clones.json`) and binary model artifacts (`kokoro_models/`, `pocket_models/voices/*.pt`, `piper_models/*.onnx`). They are retained until explicitly removed by the user via Voice Store or Voice Lab RPC endpoints (`eliminar_mezcla_kokoro`, `eliminar_clon_pocket`, `eliminar_voz_tienda`).
- **Pre-baked Audio Cache (Pastelería)**: Held exclusively in RAM (`estado_app.pasteleria_dict`). Flushed when the document changes, when reading session invalidates, or when `estado_app.pasteleria_epoch` increments.
- **Downloaded Models**: Saved under local directories (`piper_models/`, `kokoro_models/`, `pocket_models/`). Retained offline across app restarts.
- **Hugging Face Authentication**: User OAuth access token and username are stored in `hf_token.json` under root (or read from environment variable `HF_TOKEN`). Zero credentials are baked into tracked repository source code (`backend/audio/voice_downloader.py:_leer_hf_config`).

## See also

[README](README.md) · [States](states.md) · [Flows](flows.md) · [Threat Model](../../security/threat-model.md) · [Config](../../operations/config.md)
