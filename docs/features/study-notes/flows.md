---
title: Study Notes, Extractions & Screen Capture — Flows
owner: TBD
sources:
  - backend/estudio/gestor_notas.py
  - backend/estudio/gestor_extracciones.py
  - backend/estudio/captura_pantalla.py
  - backend/estudio/servicios_rpc/dictado_rpc.py
  - web/src/components/notas/notasCrud.ts
  - web/src/components/notas/notasDictado.ts
  - web/src/components/capturaExtraccion/capturaOverlayEngine.ts
verified: cf3bf22
status: current
---

# Flows

This document details the core operational flows for creating and managing Markdown study notes, capturing visual extractions from PDF pages, executing multi-monitor screen snips, and transcribing speech via local voice dictation.

## 1. Creating and Saving Markdown Study Notes

```mermaid
sequenceDiagram
    autonumber
    actor User
    participant UI as NotasEditor / QuickNote
    participant Store as notasStore (Nanostores)
    participant Bridge as Eel RPC Bridge
    participant Backend as gestor_notas.py
    participant Disk as lira_notas/ (Vault)

    User->>UI: Types notes content and clicks Save
    UI->>Store: guardarNotaActual(contentHtml)
    Store->>Store: Set $editorEstadoGuardado = "guardando"
    Store->>Bridge: eel.notas_guardar(payload, vaultPath)
    Bridge->>Backend: notas_guardar(nota_data, config_ruta)
    Backend->>Backend: Sane filenames & parse YAML frontmatter
    alt Rename / category change detected
        Backend->>Disk: Remove previous file & prune empty folders
    end
    Backend->>Disk: Write new .md file with frontmatter
    Backend-->>Bridge: { exito: true, ruta_absoluta, fecha_modificacion }
    Bridge-->>Store: Result payload
    Store->>Store: Set $editorEstadoGuardado = "guardada"
    Store->>Bridge: eel.notas_listar(...) (reload notes list)
    Bridge->>Backend: Scan directory tree & parse headers
    Backend-->>Bridge: List of note metadata
    Bridge-->>Store: Update $notasLista
    Note over Store: Timer resets feedback to "idle" after 900ms
```

### Edge cases and error handling:
- **Path collisions or invalid characters**: The backend sanitizes invalid OS characters (`[\\/*?:"<>|]`) via `limpiar_nombre_carpeta()` to prevent filesystem errors.
- **Write failure**: If disk write fails (permissions or disk full), `notas_guardar` catches the exception and returns `{ exito: False, error: str(e) }`. The UI notifies the user via alert dialog and returns the editor to the editable state without losing typed text.

---

## 2. Visual PDF Snippet Extraction

```mermaid
sequenceDiagram
    autonumber
    actor User
    participant Overlay as capturaOverlayEngine.ts
    participant Modal as CapturaGuardarModal
    participant Store as capturaExtraccionStore.ts
    participant Bridge as Eel RPC Bridge
    participant Backend as gestor_extracciones.py
    participant Disk as lira_capturas/

    User->>Overlay: Toggle Crop Mode & drag selection box
    Overlay->>Overlay: Compute intersection with #lienzo-pdf canvas
    Overlay->>Modal: Open Save Modal with cropped Image DataURL
    User->>Modal: Enter title and click "Guardar Extracción"
    Modal->>Store: guardarCapturaRecorte(titulo)
    Store->>Bridge: eel.guardar_captura_extraccion(ruta_pdf, pagina, titulo, b64)
    Bridge->>Backend: guardar_captura_extraccion(...)
    Backend->>Backend: Decode Base64 image & generate ID cap_{ts}_{uuid}
    Backend->>Disk: Write cap_{ts}_{uuid}.png
    Backend->>Disk: Append record to lira_capturas/extracciones.json
    Backend-->>Bridge: { success: true, captura: record }
    Bridge-->>Store: Update captures state
    Store-->>User: Show toast confirmation
```

### Edge cases and error handling:
- **Cancellation**: Pressing `Escape` at any point during drawing dismounts the overlay banner and selection box cleanly without saving.
- **Zero-area selection**: If the dragged box is less than 10x10 pixels, the selection is discarded.

---

## 3. Desktop Multi-Monitor Screen Snip (Win32)

```mermaid
sequenceDiagram
    autonumber
    actor User
    participant UI as Web Frontend
    participant Bridge as Eel RPC Bridge
    participant Backend as captura_pantalla.py
    participant Win32 as Win32 / Tkinter Overlay
    participant Disk as temp_converted/

    User->>UI: Click Desktop Screen Capture
    UI->>Bridge: eel.iniciar_captura_pantalla()
    Bridge->>Backend: iniciar_captura_pantalla()
    Backend->>Backend: webview.windows[0].hide()
    Backend->>Backend: EnumDisplayMonitors & PIL ImageGrab(all_screens=True)
    Backend->>Win32: Launch MultiMonitorSnipper Tkinter root in worker thread
    Note over Win32: Fullscreen darkened overlay on each monitor
    User->>Win32: Drag bounding box & release mouse
    Win32-->>Backend: Return cropped bounding box (x0, y0, x1, y1)
    Backend->>Win32: Destroy Tkinter windows
    Backend->>Backend: webview.windows[0].show() & restore()
    Backend->>Disk: Save cropped image as temp_converted/captura_{ts}.pdf
    Backend-->>Bridge: { ok: true, ruta: pdfPath, titulo: ... }
    Bridge-->>UI: Open generated PDF in Document Viewer
```

### Edge cases and error handling:
- **User aborts**: If user presses `Escape` or draws an area smaller than 10x10 pixels, Tkinter exits with `result_bbox = None`. The webview window is restored and the RPC returns `{ ok: false, error: "Captura cancelada por el usuario." }`.
- **WebView repaint**: On Windows, hiding and restoring pywebview can cause display glitches. `iniciar_captura_pantalla` forces a resize event and WebKit/Blink repaint via `document.body.style.transform = 'translateZ(0)'`.

---

## 4. Local Voice Dictation (faster-whisper)

```mermaid
sequenceDiagram
    autonumber
    actor User
    participant UI as notasDictado.ts
    participant Media as MediaRecorder (Web API)
    participant Bridge as Eel RPC Bridge
    participant Backend as dictado_rpc.py
    participant Whisper as faster-whisper (CPU int8)

    User->>UI: Click "Dictar con Micrófono"
    UI->>Media: navigator.mediaDevices.getUserMedia({ audio: true })
    Media-->>UI: MediaStream
    UI->>Media: MediaRecorder.start() -> Status: "grabando"
    User->>UI: Speaks thoughts, then clicks "Detener"
    UI->>Media: MediaRecorder.stop() -> Chunks collected
    UI->>UI: Convert audio Blob to Base64 (audio/webm)
    UI->>UI: Status: "procesando"
    UI->>Bridge: eel.transcribir_dictado_voz(audio_base64, mime, idioma)
    Bridge->>Backend: transcribir_dictado_voz(...)
    Backend->>Backend: Write temp audio file & normalize language
    Backend->>Whisper: Lazy load WhisperModel("tiny", device="cpu", compute_type="int8")
    Whisper->>Whisper: Transcribe with vad_filter=True
    Whisper-->>Backend: Transcribed segments & language info
    Backend->>Backend: Delete temp audio file
    Backend-->>Bridge: { exito: true, texto: transcribedText, idioma: ... }
    Bridge-->>UI: Insert text into active Note editor
    UI->>UI: Status: "inactivo"
```

### Edge cases and error handling:
- **Missing faster-whisper package**: Returns `{ exito: false, error: "El motor de dictado local (faster-whisper) no está instalado..." }`.
- **Missing model in Strict Offline Mode**: If `modo_privacidad_estricta` is enabled and model files are not found locally, the backend returns a clear error informing the user to disable offline mode once to download the model.
- **Empty or silent audio**: Handled gracefully; if `texto` is empty, nothing is appended to the editor.

## Open questions

- `OQ-FLOWS-01`: Should long dictation sessions support streaming partial transcriptions rather than single batch execution at stop? (owner: TBD)

## See also

- [Feature Overview](./README.md)
- [Data Model](./data.md)
- [States](./states.md)
- [Audio & TTS Engine](../audio-tts/README.md)
- [Document Viewer](../document-viewer/README.md)
