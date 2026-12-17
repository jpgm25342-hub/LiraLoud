---
title: Feature — Export Studio Lifecycle States
owner: TBD
sources:
  - backend/audio/exportador_audio.py
  - backend/audio/pistas_exporter.py
  - backend/audio/motor_audio/exportacion_rpc.py
  - backend/documento/gestor_documento_export_rpc.py
  - web/src/components/exportadorMP3/exportadorMP3Store.ts
verified: 347c70e
status: current
---

# Export Studio — States

The Export Studio lifecycle encompasses UI modal visibility, configuration validation, native file dialog interaction, active audio track synthesis and PDF subdocument rendering, live progress reporting, and user cancellation cleanup.

## Export Job Lifecycle

```mermaid
stateDiagram-v2
    [*] --> Idle: Application running & document open
    Idle --> ModalOpen: User opens export dialog
    ModalOpen --> Validating: User clicks Export Audio or Save PDF
    Validating --> ModalOpen: Invalid page range or missing voice
    Validating --> PromptingSavePath: Inputs valid
    PromptingSavePath --> Cancelled: User cancels file dialog
    PromptingSavePath --> ActiveExport: Destination path confirmed

    state ActiveExport {
        [*] --> Preparing
        Preparing --> SynthesizingAudio: Audio export (MP3/WAV)
        Preparing --> SlicingPDF: PDF export

        state SynthesizingAudio {
            [*] --> PageSentencePrep
            PageSentencePrep --> TextTranslation: If translation enabled
            TextTranslation --> EngineInference: Edge-TTS / Piper / Kokoro / OneCore
            EngineInference --> WritingPCM: Append to temp WAV
            WritingPCM --> CheckingTrackCut: Cut threshold reached?
            CheckingTrackCut --> EncodingTrack: Next track triggered
            EncodingTrack --> WritingPCM: New track opened
            CheckingTrackCut --> PageSentencePrep: Next sentence / page
        }

        SynthesizingAudio --> FinalizingAudio: All pages completed
        FinalizingAudio --> BundlingZip: Multiple tracks & zip requested
        BundlingZip --> Completed: Archive created
        FinalizingAudio --> Completed: Single track finished

        state SlicingPDF {
            [*] --> SubdocExtraction: fitz.insert_pdf
            SubdocExtraction --> StrippingAnnotations: If highlights excluded
            StrippingAnnotations --> BakingAnnotations: If aplanar enabled
            BakingAnnotations --> WritingTempPdf: Save with garbage & deflate
            WritingTempPdf --> Completed: Move temp to final target
        }
    }

    ActiveExport --> Cancelling: User closes modal or cancels
    Cancelling --> CleaningUp: Cancel flag set & queues cleared
    CleaningUp --> Cancelled: Scratch files unlinked

    ActiveExport --> Failed: Synthesis / disk error
    Completed --> ModalOpen: Alert displayed & modal closed
    Failed --> ModalOpen: Error alert displayed
    Cancelled --> Idle: Modal hidden & queues reset
```

## State Transition Table

| Current State | Target State | Trigger / Event | Guard / Condition | Code Reference |
|---|---|---|---|---|
| `Idle` | `ModalOpen` | User invokes export action (`abrirModalDescarga`) | Document loaded (`totalPaginas > 0`) | `exportadorMP3Store.ts:135` |
| `ModalOpen` | `Validating` | User clicks export button (`iniciarDescargaFinal` / `iniciarExportacionPdfConfigurado`) | Modal active | `exportadorMP3Store.ts:192,254` |
| `Validating` | `ModalOpen` | Range validation fails | `!esRangoPaginasValidoExport(ini, fin, total)` | `exportadorMP3Store.ts:197,258` |
| `Validating` | `PromptingSavePath` | Range & voice valid | Destination not yet selected | `exportacion_rpc.py:17` |
| `PromptingSavePath` | `Cancelled` | User cancels native file save dialog | `ruta_guardado is None` | `exportacion_rpc.py:36`, `gestor_documento_export_rpc.py:133` |
| `PromptingSavePath` | `Preparing` | File path confirmed | Valid file path string | `exportacion_rpc.py:48` |
| `Preparing` | `SynthesizingAudio` | Audio export requested | `estado_app.doc` present; lock acquired | `exportador_audio.py:433` |
| `SynthesizingAudio` | `TextTranslation` | Translation active | `trad_activa and traductor_global` | `exportador_audio.py:470` |
| `TextTranslation` | `EngineInference` | Next sentence text prepared | Sentence string not empty | `exportador_audio.py:486` |
| `EngineInference` | `WritingPCM` | Synthesizer yields PCM | `resultado and "pcm" in resultado` | `exportador_audio.py:492` |
| `WritingPCM` | `EncodingTrack` | Cut boundary met | Mode page, section, or duration exceeded | `exportador_audio.py:444,457` |
| `EncodingTrack` | `WritingPCM` | FFmpeg encodes track | `_codificar_pista` executes | `pistas_exporter.py:47` |
| `SynthesizingAudio` | `BundlingZip` | Loop completes | Multiple tracks & `empaquetar_zip == True` | `exportador_audio.py:512` |
| `Preparing` | `SlicingPDF` | PDF export requested | Document lock acquired (`lock_edicion_pdf`) | `gestor_documento_export_rpc.py:136` |
| `SlicingPDF` | `Completed` | Temp PDF moved to target | Subdocument closed and saved | `gestor_documento_export_rpc.py:157` |
| `ActiveExport` | `Cancelling` | User triggers cancel (`cancelar_exportacion_mp3` / `cerrarModalDescarga`) | `exportacion_activa == True` | `exportacion_rpc.py:69` |
| `Cancelling` | `Cancelled` | Background task halted | Worker thread sees `exportacion_activa == False` | `exportador_audio.py:507` |
| `ActiveExport` | `Failed` | Exception during synthesis or saving | Unhandled exception caught | `exportador_audio.py:529`, `gestor_documento_export_rpc.py:180` |

## Findings

- **Cross-Playback Cancellation Guarantee**:
  - Calling `cancelar_exportacion_mp3()` synchronously clears the main reading playback queue (`estado_app.audio_queue.queue.clear()`) and sets `estado_app.streaming_active = False` (`exportacion_rpc.py:71-75`). This ensures that canceling an export cleanly terminates any concurrent synthesis operations without leaving phantom threads running in the background.
- **In-Flight Page Clean Up**:
  - If the user cancels an audio export midway, `gestor.limpiar_pistas()` deletes all intermediate `.temp.wav` files and any finished track parts that were already written to disk, preventing partial debris from lingering in the user's target directory (`exportador_audio.py:508`, `pistas_exporter.py:127-133`).

## See also

[README](README.md) · [Data](data.md) · [Flows](flows.md) · [Errors](../../operations/errors.md)
