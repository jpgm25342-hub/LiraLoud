---
title: Feature — Export Studio (MP3 / Audio / Text & PDF)
owner: TBD
sources:
  - backend/audio/exportador_audio.py
  - backend/audio/exportador_texto.py
  - backend/audio/pistas_exporter.py
  - backend/audio/motor_audio/exportacion_rpc.py
  - backend/documento/gestor_documento_export_rpc.py
  - web/src/components/exportadorMP3/**
  - web/src/core/runtime/exportadorRuntime.ts
  - web/src/core/runtime/exportadorTypes.ts
verified: 347c70e
status: current
---

# Feature — Export Studio (MP3 / Audio / Text & PDF)

The Export Studio provides offline multi-track audio production (MP3/WAV), audiobook batch generation, and tailored PDF extraction from loaded documents. It connects TTS voice synthesis engines, translation cascades, Teatro mode multi-character voice mapping, layout column slicing, and PyMuPDF document transformations behind an interactive export modal with live preview rendering.

## Purpose & Users

- **Commuters & Audiobook Listeners**: Convert entire documents, chapters, or page ranges into organized multi-track MP3 audio files or single zip packages for offline listening on mobile devices or car stereos.
- **Bilingual & Language Students**: Export synthesized audiobooks with inline translated speech sentences or dedicated translation tracks (`solo_traduccion` or `aprendizaje` dual-reading mode).
- **Audio Dramatists**: Export scripts and theatrical books where dialogue turns are spoken by distinct character actor voices configured in Translation Theater mode (`libro_teatro`).
- **Scholars & Document Curators**: Export subset PDF documents with optional annotation flattening, highlight stripping, file-size optimization, and chapter/page splitting.

## Components (C4 level 3)

```mermaid
flowchart TB
    subgraph UI["Frontend UI (web/src)"]
        Modal["ExportadorMP3Modal.tsx"]
        TabAudio["ExportadorMP3TabAudio.tsx"]
        TabPdf["ExportadorMP3TabPdf.tsx"]
        Store["exportadorMP3Store.ts & Pure"]
        Runtime["exportadorRuntime.ts & runtimeProxy"]
    end

    subgraph BackendBridge["Eel RPC Layer (backend)"]
        AudioRPC["motor_audio/exportacion_rpc.py"]
        PdfRPC["gestor_documento_export_rpc.py"]
    end

    subgraph AudioCore["Audio Export Core (backend/audio)"]
        AudioExp["exportador_audio.py (ExportadorAudio)"]
        TextoMixin["exportador_texto.py (ExportadorTextoMixin)"]
        PistasExp["pistas_exporter.py (GestorPistasExportacion)"]
    end

    subgraph DocumentCore["Document Processing (backend/documento)"]
        FitzDoc["PyMuPDF fitz.Document"]
        EdicionLock["lock_edicion_pdf"]
        OCREngine["ocr_engine.py"]
        LayoutCortes["layout_cortes.py & layout_engine.py"]
    end

    subgraph External["External System / Binaries"]
        FFmpegBin["FFmpeg CLI (libmp3lame 192k)"]
        NativeDialog["pywebview / Win32 FileDialog"]
        EdgeTTSCloud["Edge-TTS (Azure Speech)"]
        PiperLocal["Piper Voice (ONNX Runtime)"]
        KokoroLocal["Kokoro Voice (ONNX)"]
    end

    Modal --> TabAudio
    Modal --> TabPdf
    TabAudio --> Store
    TabPdf --> Store
    Store --> Runtime
    Runtime -->|"Eel WebSocket RPC"| AudioRPC
    Runtime -->|"Eel WebSocket RPC"| PdfRPC

    AudioRPC --> NativeDialog
    AudioRPC --> AudioExp
    PdfRPC --> NativeDialog
    PdfRPC --> FitzDoc
    PdfRPC --> EdicionLock

    AudioExp --> TextoMixin
    AudioExp --> PistasExp
    AudioExp --> EdgeTTSCloud
    AudioExp --> PiperLocal
    AudioExp --> KokoroLocal

    TextoMixin --> FitzDoc
    TextoMixin --> OCREngine
    TextoMixin --> LayoutCortes

    PistasExp --> FFmpegBin
```

| Component | Responsibility | Source Path |
|---|---|---|
| `ExportadorMP3Modal.tsx` | Main floating modal container displaying tab headers (`MP3` and `PDF`), monitor previews, speed adjustments, and progress bars. | `web/src/components/exportadorMP3/ExportadorMP3Modal.tsx:1` |
| `ExportadorMP3TabAudio.tsx` | UI tab for audio configuration: voice selector, reading speed, cutting strategy (single, page, section, duration), translation options, and teatro mode toggle. | `web/src/components/exportadorMP3/ExportadorMP3TabAudio.tsx:1` |
| `ExportadorMP3TabPdf.tsx` | UI tab for PDF export: page range selection, highlight inclusion toggle, annotation flattening (`bake`), compression optimization, and multi-file slicing. | `web/src/components/exportadorMP3/ExportadorMP3TabPdf.tsx:1` |
| `exportadorMP3Store.ts` | Reactive Nanostores map (`$exportadorMP3`) managing modal visibility, active tab, loading status, preview image URLs, and cancel operations. | `web/src/components/exportadorMP3/exportadorMP3Store.ts:1` |
| `exportadorMP3Pure.ts` | Pure validation and payload construction functions (`construirOpcionesExportMp3`, `construirOpcionesExportPdf`, page range validation). | `web/src/components/exportadorMP3/exportadorMP3Pure.ts:1` |
| `exportadorRuntime.ts` | Runtime proxy extracting document totals, column layout cuts, teatro scripts, dictionaries, and Eel bridge interfaces from the legacy window context. | `web/src/core/runtime/exportadorRuntime.ts:1` |
| `exportacion_rpc.py` | Eel RPC endpoint (`descargar_audio_dedicado`, `cancelar_exportacion_mp3`) driving native file save dialogs and streaming progress callbacks back to the frontend. | `backend/audio/motor_audio/exportacion_rpc.py:1` |
| `gestor_documento_export_rpc.py` | Eel RPC endpoint (`exportar_pdf_configurado`) executing document slicing, annotation baking, and ZIP packaging under `lock_edicion_pdf`. | `backend/documento/gestor_documento_export_rpc.py:1` |
| `exportador_audio.py` | Master audio synthesis controller (`ExportadorAudio`) coordinating page-by-page sentence iteration, translation expansion, voice routing, and job cancellation. | `backend/audio/exportador_audio.py:59` |
| `exportador_texto.py` | Text preparation mixin (`ExportadorTextoMixin`) resolving column cuts, OCR fallbacks, excluded zones, regex dictionaries, and theater actor mapping. | `backend/audio/exportador_texto.py:12` |
| `pistas_exporter.py` | Audio track manager (`GestorPistasExportacion`) tracking sample rates (master 22.05 kHz or 24 kHz), writing temp WAV files, invoking FFmpeg MP3 encoding, and building ZIP archives. | `backend/audio/pistas_exporter.py:44` |

## Depends on / used by

- **Uses**:
  - [Audio & TTS Playback](../audio-tts/README.md): Voice synthesis engines (Kokoro ONNX, Piper ONNX, Windows OneCore, Edge TTS).
  - [Document Viewer](../document-viewer/README.md): Document handle (`estado_app.doc`), page rendering preview images (`obtener_vista_rapida_pagina`), layout boundary definitions, and reading progress metadata.
  - [Translation Theater](../translation-theater/README.md): `libro_teatro` character-to-voice script mapping and hybrid neural translation cascades (`traductor_global`).
  - [PDF OCR & Search](../pdf-ocr-search/README.md): Automatic OCR page text fallback when pages lack digital selectable text streams (`procesar_ocr_pagina`).
  - [PDF Editor](../pdf-editor/README.md): Document concurrency mutual exclusion lock (`estado_app.lock_edicion_pdf`) and permission assurance (`asegurar_permiso_escritura`).
- **Used by**:
  - Main Document Toolbar & Zen Panel: Accessible via user export action buttons and hotkeys to initiate audio or PDF file generation.

## Open questions

- `TBD (owner: TBD)`: Should custom ID3 tags (artist, album, chapter title, cover art) be written into generated MP3 files via FFmpeg metadata flags?
- `TBD (owner: TBD)`: Should an export job queue manager allow background audio exports while playback continues in the main reader?

## See also

[Data](data.md) · [States](states.md) · [Flows](flows.md) · [Audio & TTS Playback](../audio-tts/README.md) · [Document Viewer](../document-viewer/README.md)
