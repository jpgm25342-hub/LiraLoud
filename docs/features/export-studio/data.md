---
title: Feature — Export Studio Data Model
owner: TBD
sources:
  - backend/audio/exportador_audio.py
  - backend/audio/pistas_exporter.py
  - backend/audio/motor_audio/exportacion_rpc.py
  - backend/documento/gestor_documento_export_rpc.py
  - web/src/components/exportadorMP3/exportadorMP3Pure.ts
  - web/src/components/exportadorMP3/exportadorMP3Store.ts
verified: 347c70e
status: current
---

# Export Studio — Data Model

Export Studio operations are transient in-memory jobs triggered on demand without a persistent relational database. However, they rely on structured options payloads passed across the Eel RPC bridge, memory-managed session states, dynamic audio track descriptors, and physical filesystem artifact structures (MP3, WAV, PDF, ZIP, temporary PCM files, and lock flags).

## Entity Relationship Overview

```mermaid
erDiagram
    EXPORT_SESSION ||--o| MP3_EXPORT_OPTIONS : configures
    EXPORT_SESSION ||--o| PDF_EXPORT_OPTIONS : configures
    EXPORT_SESSION ||--o{ AUDIO_TRACK_JOB : generates
    EXPORT_SESSION ||--o{ PDF_SLICE_RANGE : generates
    AUDIO_TRACK_JOB ||--o{ SENTENCE_TASK : synthesizes
    SENTENCE_TASK ||--o| TRANSLATION_PAIR : expands
    EXPORT_SESSION ||--o| EXPORT_LOCK_STATE : guarded_by

    EXPORT_SESSION {
        string session_type "mp3 | pdf"
        int pag_ini "1-based"
        int pag_fin "1-based"
        string ruta_salida "Target path selected by user"
        boolean activo "Flag exportacion_activa"
    }

    MP3_EXPORT_OPTIONS {
        string voz_id "Voice technical ID"
        float velocidad "Speaking rate 0.2 to 5.0"
        string corte_modo "unico | pagina | seccion | duracion"
        int corte_paginas "Pages per track"
        float corte_minutos "Max track duration"
        boolean empaquetar_zip "Package multiple tracks"
        boolean usar_limites "Apply layout cuts"
        boolean modo_teatro "Use actor voice script"
        string obra_actual "Theater play key"
    }

    PDF_EXPORT_OPTIONS {
        boolean incluir_subrayados "Keep highlights"
        boolean aplanar_anotaciones "Bake annotations"
        boolean optimizar_peso "Deflate & garbage collect"
        string corte_modo "unico | pagina | seccion"
        int corte_paginas "Pages per PDF block"
    }

    AUDIO_TRACK_JOB {
        int idx_pista "Sequence index 1..N"
        string ruta_final "Path to final mp3/wav"
        string ruta_wav_temp "Path to scratch temp.wav"
        float seg_en_pista "Accumulated audio duration"
        int sr_maestro "Master sample rate e.g. 22050"
    }

    SENTENCE_TASK {
        int num_pag "Page index 0-based"
        string texto_frase "Text segment"
        string voz_frase "Designated voice ID"
    }

    TRANSLATION_PAIR {
        string texto_origen "Original sentence"
        string texto_traducido "Translated sentence"
        string trad_modo "solo_traduccion | aprendizaje"
    }

    PDF_SLICE_RANGE {
        int p_ini_idx "Start page 0-based"
        int p_fin_idx "End page 0-based"
        string nombre_archivo "Calculated item filename"
    }

    EXPORT_LOCK_STATE {
        boolean exportacion_activa "Audio exporter lock flag"
        boolean lock_edicion_pdf "RLock guarding fitz.Document"
    }
```

## Data Dictionary

| Entity.field | Type | Meaning | Valid values | Units / precision | Written by |
|---|---|---|---|---|---|
| `EXPORT_SESSION.session_type` | enum | Type of export requested from the modal | `'mp3'`, `'pdf'` | — | `exportadorMP3Store.ts` |
| `EXPORT_SESSION.pag_ini` | integer | Starting page number of export range | `1 <= pag_ini <= pag_fin` | 1-based page index | User via UI inputs |
| `EXPORT_SESSION.pag_fin` | integer | Ending page number of export range | `pag_ini <= pag_fin <= totalPaginas` | 1-based page index | User via UI inputs |
| `EXPORT_SESSION.ruta_salida` | string | Chosen destination file or directory path | Non-empty Windows filesystem path | Absolute path | `puente_webview.create_file_dialog` |
| `MP3_EXPORT_OPTIONS.corte_modo` | enum | Splitting strategy for audio tracks | `'unico'`, `'pagina'`, `'seccion'`, `'duracion'` | String | `exportadorMP3Pure.ts:normalizarModoCorteMp3` |
| `MP3_EXPORT_OPTIONS.corte_minutos` | float | Target time threshold for duration cuts | `>= 1.0` (default 15.0) | Minutes (converted to seconds) | `exportador_audio.py:382` |
| `MP3_EXPORT_OPTIONS.corte_paginas` | integer | Number of pages per generated track block | `>= 1` (default 1) | Page count | `exportador_audio.py:383` |
| `MP3_EXPORT_OPTIONS.empaquetar_zip` | boolean | Package multi-track outputs into a `.zip` | `true`, `false` | Boolean | `exportador_audio.py:397` |
| `MP3_EXPORT_OPTIONS.usar_limites` | boolean | Respect column layout cuts and excluded zones | `true`, `false` | Boolean | `exportador_audio.py:398` |
| `MP3_EXPORT_OPTIONS.traduccion_activa` | boolean | Enable translation cascade during speech synthesis | `true`, `false` | Boolean | `exportador_audio.py:384` |
| `MP3_EXPORT_OPTIONS.traduccion_modo` | enum | Translation playback sequence | `'solo_traduccion'`, `'aprendizaje'` | String | `exportador_audio.py:403` |
| `PDF_EXPORT_OPTIONS.incluir_subrayados` | boolean | Retain highlight annotations in exported PDF | `true`, `false` | Boolean | `gestor_documento_export_rpc.py:84` |
| `PDF_EXPORT_OPTIONS.aplanar_anotaciones` | boolean | Burn annotations into visual page content via `.bake()` | `true`, `false` | Boolean | `gestor_documento_export_rpc.py:85` |
| `PDF_EXPORT_OPTIONS.optimizar_peso` | boolean | Enable PyMuPDF `garbage=3, deflate=True` saving | `true`, `false` | Boolean | `gestor_documento_export_rpc.py:86` |
| `AUDIO_TRACK_JOB.sr_maestro` | integer | Primary audio sample rate of the track | `22050`, `24000`, `16000` | Hertz (Hz) | `pistas_exporter.py:92` |
| `AUDIO_TRACK_JOB.seg_en_pista` | float | Total accumulated audio duration written | `>= 0.0` | Seconds (float) | `pistas_exporter.py:105` |
| `PROGRESS_UPDATE.paso_actual` | integer | Current page processed in the batch | `1 <= paso_actual <= total_pasos` | Page step | `exportador_audio.py:441` |
| `PROGRESS_UPDATE.total_pasos` | integer | Total pages in the batch range | `>= 1` | Total pages | `exportador_audio.py:435` |

## Filesystem Artifacts & Lock Protocols

- **Audio Scratch Files (`<ruta_final>.temp.wav`)**:
  - Raw uncompressed 16-bit PCM single-channel WAV written chunk by chunk (`pistas_exporter.py:80-87`).
  - If output format is MP3, converted to final `.mp3` via FFmpeg (`libmp3lame -b:a 192k`), and the `.temp.wav` file is immediately deleted (`pistas_exporter.py:47-66`).
- **Archive Bundles (`<base_nombre>.zip`)**:
  - When multi-track export produces more than 1 file and `empaquetar_zip` is true, all individual `.mp3` or `.wav` parts are packaged with standard deflate compression and unlinked from disk (`pistas_exporter.py:136-146`).
- **PDF Scratch Files (`<ruta_destino>.tmp`)**:
  - Generated subdocuments are written to a temporary `.tmp` sibling file before being atomically moved into place using `shutil.move` (`gestor_documento_export_rpc.py:148-158`).
- **Filesystem & Concurrency Locks**:
  > Inferred: In early designs a physical lockfile such as `exportacion_en_curso.lock` was considered, but in the current codebase the lock is held exclusively in memory via `exportador_audio_global._lock` (`exportador_audio.py:86`), `estado_app.exportacion_activa` flag (`estado_global.py:60`), and the document mutex `estado_app.lock_edicion_pdf` (`estado_global.py:23`).
  - Native filesystem access permissions on Windows are ensured before overwriting destination PDFs via `asegurar_permiso_escritura(ruta_destino)` (`edicion_pdf.py`).

## Retention

- Exported `.mp3`, `.wav`, `.pdf`, and `.zip` files reside in user-selected directories and are owned by the user with no automatic expiration or retention purging.
- Intermediate `.temp.wav` and `.tmp` scratch files are automatically removed upon track completion or when cancellation is requested (`pistas_exporter.py:117-134`).

## See also

[README](README.md) · [States](states.md) · [Flows](flows.md) · [Audio & TTS Playback](../audio-tts/data.md) · [Document Viewer](../document-viewer/data.md)
