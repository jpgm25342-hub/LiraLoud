---
title: Feature — Export Studio Execution Flows
owner: TBD
sources:
  - backend/audio/exportador_audio.py
  - backend/audio/pistas_exporter.py
  - backend/audio/motor_audio/exportacion_rpc.py
  - backend/documento/gestor_documento_export_rpc.py
  - web/src/components/exportadorMP3/exportadorMP3Store.ts
  - web/src/core/bootstrap/bootstrapPantallaCarga.ts
verified: 347c70e
status: current
---

# Export Studio — Flows

This document details the execution flows for batch MP3/audiobook synthesis and configured PDF export, covering modal interactions, lock acquisition, progress streaming, FFmpeg encoding, cancellation, and error cleanup.

## Batch Audiobook & MP3 Audio Export

```mermaid
sequenceDiagram
    autonumber
    actor User as User
    participant UI as ExportadorMP3 Modal
    participant Store as exportadorMP3Store
    participant RPC as motor_audio/exportacion_rpc
    participant Exp as ExportadorAudio
    participant TextMixin as ExportadorTextoMixin
    participant TTS as Synthesis Engine (Edge/Piper/Kokoro)
    participant Gestor as GestorPistasExportacion
    participant FFmpeg as FFmpeg CLI

    User->>UI: Select page range, voice, cut mode & click "Export Audio"
    UI->>Store: iniciarDescargaFinal()
    Store->>RPC: descargar_audio_dedicado(pag_ini, pag_fin, voz, vel, ...)
    RPC->>RPC: puente_webview.create_file_dialog(SAVE, "*.mp3")
    alt User cancels file dialog
        RPC-->>Store: "Cancelado por el usuario."
        Store-->>UI: Reset status
    else Destination confirmed
        RPC->>Exp: exportar_rango(doc, pag_ini, pag_fin, voz, ruta_salida, ...)
        Exp->>Exp: Acquire self._lock & set exportacion_activa = True
        Exp->>Gestor: GestorPistasExportacion(ruta_salida, corte_modo)
        Gestor->>Gestor: abrir_nueva_pista() (creates temp.wav)

        loop For each page in range [pag_ini - 1 .. pag_fin - 1]
            Exp->>RPC: progress_callback(hoja_actual, total_pags)
            RPC->>UI: eel.actualizar_progreso_modal(paso, total)
            Exp->>TextMixin: preparar_texto_pagina(doc, num_pag, layout, teatro)
            TextMixin-->>Exp: List of (texto_oracion, voz_asignada)

            loop For each sentence
                alt Splitting cut threshold reached (duration, page, section)
                    Exp->>Gestor: abrir_nueva_pista()
                    Gestor->>FFmpeg: ffmpeg -y -i temp.wav -codec:a libmp3lame -b:a 192k pista.mp3
                    Gestor->>Gestor: Unlink temp.wav
                end

                alt Translation active
                    Exp->>Exp: Call traductor_global.traducir(texto)
                end

                Exp->>TTS: generar_audio_oracion(texto, voz, velocidad)
                TTS-->>Exp: {"pcm": bytes, "sr": sample_rate}
                Exp->>Gestor: escribir_pcm(pcm_bytes, sr)
                Gestor->>Gestor: Resample to master rate if needed & append
            end
        end

        Exp->>Gestor: cerrar_pista_actual()
        Gestor->>FFmpeg: ffmpeg -i last_temp.wav -b:a 192k last_pista.mp3

        alt Multi-track and empaquetar_zip == True
            Exp->>Gestor: empaquetar_zip()
            Gestor->>Gestor: Compress all tracks into .zip & unlink audio files
        end

        Exp->>Exp: Release self._lock & set exportacion_activa = False
        Exp-->>RPC: {"exito": True, "mensaje": "...", "pistas": [...]}
        RPC-->>Store: Final status message
        Store->>UI: Display success alert & close modal
    end
```

### Cancellation and Cleanup Path

```mermaid
sequenceDiagram
    autonumber
    actor User as User
    participant UI as ExportadorMP3 Modal
    participant Store as exportadorMP3Store
    participant RPC as motor_audio/exportacion_rpc
    participant Exp as ExportadorAudio
    participant Gestor as GestorPistasExportacion

    User->>UI: Click Cancel / Close Modal
    UI->>Store: cerrarModalDescarga()
    Store->>RPC: cancelar_exportacion_mp3()
    RPC->>Exp: cancelar()
    Exp->>Exp: Acquire self._lock & set exportacion_activa = False
    RPC->>RPC: estado_app.streaming_active = False
    RPC->>RPC: Clear estado_app.audio_queue
    RPC-->>Store: True

    Note over Exp: In background loop: checks esta_activo()
    Exp->>Exp: Detects cancellation flag
    Exp->>Gestor: limpiar_pistas()
    Gestor->>Gestor: Unlink all generated partial tracks & scratch files
    Exp-->>RPC: {"exito": False, "mensaje": "Exportación cancelada por el usuario."}
    Store->>UI: Reset progress and hide modal
```

## Configured PDF / Document Export

```mermaid
sequenceDiagram
    autonumber
    actor User as User
    participant UI as ExportadorMP3 TabPdf
    participant Store as exportadorMP3Store
    participant RPC as gestor_documento_export_rpc
    participant DocLock as estado_app.lock_edicion_pdf
    participant FitzDoc as PyMuPDF fitz.Document
    participant FileSys as Filesystem / Win32 Dialog

    User->>UI: Set page range, highlight options, optimization & click "Export PDF"
    UI->>Store: iniciarExportacionPdfConfigurado()
    Store->>RPC: exportar_pdf_configurado(opciones)

    RPC->>DocLock: Acquire lock_edicion_pdf
    RPC->>RPC: _preparar_plan_exportacion_pdf(doc, opciones)
    RPC->>DocLock: Release lock_edicion_pdf

    RPC->>FileSys: _dialogo_guardar_pdf_nativo(nombre_sugerido, es_zip)
    alt User cancels dialog
        FileSys-->>RPC: Empty path
        RPC-->>Store: {"ok": False, "cancelado": True}
        Store-->>UI: Reset PDF status
    else Destination confirmed
        RPC->>DocLock: Acquire lock_edicion_pdf
        alt Single PDF output
            RPC->>FitzDoc: _construir_subdocumento_pdf(doc, p0, p1)
            alt Highlight annotations excluded
                RPC->>FitzDoc: Delete annot types 8, 9, 10, 11
            end
            alt Aplanar (baking) active
                RPC->>FitzDoc: sub_doc.bake()
            end
            RPC->>FileSys: Save to ruta_destino + ".tmp" (garbage=3, deflate=True)
            RPC->>FitzDoc: Close sub_doc
            RPC->>FileSys: Move .tmp to ruta_destino
        else Multiple PDF blocks (Split by page or section)
            loop For each slice (p0, p1, filename)
                RPC->>FitzDoc: Build subdocument & render to bytes
                RPC->>FileSys: Add bytes to ZipFile in ruta_destino
                RPC->>FitzDoc: Close sub_doc
            end
        end
        RPC->>DocLock: Release lock_edicion_pdf
        RPC-->>Store: {"ok": True, "ruta": ruta_destino, "archivos": N}
        Store->>UI: Display success alert & close modal
    end
```

## Error Handling & Resiliency

- **Sample Rate Mismatches**:
  - TTS engines may output different sample rates (e.g. Kokoro at 24000 Hz, Piper at 22050 Hz). `GestorPistasExportacion.escribir_pcm()` automatically detects rate changes and resamples the audio buffer using linear interpolation (`np.interp`) to match the track's master rate (`pistas_exporter.py:93-103`).
- **Missing Audio Output**:
  - If a particular sentence fails synthesis (e.g. cloud timeout in Edge-TTS), the exporter logs the warning and continues synthesizing the remaining sentences, ensuring one bad line does not abort a multi-chapter audiobook.
- **Corrupt File Protection**:
  - Output files are initially written to `.temp.wav` or `.tmp` before renaming/moving. If a failure occurs before completion, incomplete files are deleted or cleanly unlinked.

## See also

[README](README.md) · [Data](data.md) · [States](states.md) · [Audio & TTS Playback](../audio-tts/flows.md) · [Document Viewer](../document-viewer/flows.md)
