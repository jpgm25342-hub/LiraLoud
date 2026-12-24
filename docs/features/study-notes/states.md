---
title: Study Notes, Extractions & Screen Capture — States
owner: TBD
sources:
  - web/src/components/notas/notasCoreState.ts
  - web/src/components/notas/notasCrud.ts
  - web/src/components/notas/notasDictado.ts
  - web/src/components/capturaExtraccion/capturaOverlayEngine.ts
  - backend/estudio/captura_pantalla.py
verified: cf3bf22
status: current
---

# States

The study notes, extractions, and screen capture subsystems encompass three distinct lifecycles:
1. **Note Editor & Autosave Lifecycle** (`$editorEstadoGuardado` / `$notaRapidaEstadoGuardado` in Nanostores).
2. **Local Voice Dictation Lifecycle** (`$dictadoEstadoPorBoton` in `notasDictado.ts`).
3. **Screen Snippet & Canvas Extraction Lifecycle** (`capturaOverlayEngine.ts` and `captura_pantalla.py`).

## 1. Note Editor & Saving Lifecycle

The state machine for both the main editor (`$editorEstadoGuardado`) and the floating quick note panel (`$notaRapidaEstadoGuardado`):

```mermaid
stateDiagram-v2
    [*] --> idle: Editor opened / hydrated
    idle --> dirty: User edits title, tags, or content
    dirty --> guardando: User clicks Save / Auto-trigger
    guardando --> guardada: Eel RPC returns exito=True
    guardando --> idle: Eel RPC returns failure (error shown)
    guardada --> idle: Timer resets feedback (700ms - 900ms)
    dirty --> idle: Discard changes / switch note
    idle --> [*]: Modal closed
```

| From | To | Trigger | Guard | Code |
|---|---|---|---|---|
| `idle` | `dirty` | User types in title, classification input, or markdown content area | Content changed | `web/src/components/notas/NotasEditor.tsx` |
| `dirty` | `guardando` | `guardarNotaActual()` or `guardarNotaRapida()` invoked | Not already saving | `web/src/components/notas/notasCrud.ts` |
| `guardando` | `guardada` | Backend `notas_guardar` succeeds (`exito: True`) | — | `web/src/components/notas/notasCrud.ts` |
| `guardando` | `idle` | Backend `notas_guardar` throws error or returns `exito: False` | Alert dialog displayed | `web/src/components/notas/notasCrud.ts` |
| `guardada` | `idle` | Timer callback completes | 700ms (quick) / 900ms (editor) timeout | `web/src/components/notas/notasCoreState.ts` |

## 2. Voice Dictation Lifecycle

Dictation uses browser `MediaRecorder` with lazy CPU `faster-whisper` backend transcription:

```mermaid
stateDiagram-v2
    [*] --> inactivo: Initial button mount
    inactivo --> grabando: User clicks Dictate button (requests mic)
    grabando --> inactivo: User cancels or mic permission denied
    grabando --> procesando: User stops recording (MediaRecorder stops)
    procesando --> inactivo: Whisper completes transcription & inserts text
    procesando --> inactivo: Whisper fails (network/model/import error)
    inactivo --> [*]: Unmount / dialog closed
```

| From | To | Trigger | Guard | Code |
|---|---|---|---|---|
| `inactivo` | `grabando` | User clicks microphone dictate button | `navigator.mediaDevices.getUserMedia` approved | `web/src/components/notas/notasDictado.ts:iniciarDictadoVoz` |
| `grabando` | `procesando` | User clicks Stop button | Recorded chunks present | `web/src/components/notas/notasDictado.ts:detenerDictadoVoz` |
| `grabando` | `inactivo` | User aborts or dialog unmounts | `liberarStreamDictado()` | `web/src/components/notas/notasDictado.ts:detenerDictadoVoz` |
| `procesando` | `inactivo` | Backend `transcribir_dictado_voz` returns transcribed text | `res.exito === true` | `web/src/components/notas/notasDictado.ts` |
| `procesando` | `inactivo` | Backend error or timeout | Error alert shown | `web/src/components/notas/notasDictado.ts` |

## 3. Screen Snippet & Extraction Lifecycle

Capturing visual regions from the PDF viewer canvas or native desktop:

```mermaid
stateDiagram-v2
    [*] --> Idle: Visor viewing mode
    Idle --> CanvasSnipping: User toggles PDF Crop tool
    CanvasSnipping --> SavingCrop: User draws selection rectangle on canvas
    CanvasSnipping --> Idle: User presses Escape or cancels
    SavingCrop --> Idle: User confirms save in modal (saved to lira_capturas/)
    SavingCrop --> Idle: User cancels save dialog
    
    Idle --> DesktopSnipping: User triggers desktop snipper (iniciar_captura_pantalla)
    DesktopSnipping --> DesktopProcessing: Tkinter overlay snip drawn
    DesktopSnipping --> Idle: User presses Escape (snip aborted)
    DesktopProcessing --> Idle: PDF generated in temp_converted/ and opened
```

| From | To | Trigger | Guard | Code |
|---|---|---|---|---|
| `Idle` | `CanvasSnipping` | `toggleModoRecorteExtraccion(true)` | PDF viewer canvas exists | `web/src/components/capturaExtraccion/capturaOverlayEngine.ts` |
| `CanvasSnipping` | `SavingCrop` | `mouseup` on selection overlay with bbox `> 10px` | Valid bounding box | `web/src/components/capturaExtraccion/capturaOverlayEngine.ts:procesarRecorteVisual` |
| `CanvasSnipping` | `Idle` | User presses Escape | Key event listener | `web/src/components/capturaExtraccion/capturaOverlayEngine.ts` |
| `SavingCrop` | `Idle` | `guardarCapturaRecorte()` completes | RPC returns success | `web/src/components/capturaExtraccion/capturaExtraccionStore.ts` |
| `Idle` | `DesktopSnipping` | `iniciar_captura_pantalla()` called | Pywebview hidden, Tkinter root launched | `backend/estudio/captura_pantalla.py` |
| `DesktopSnipping` | `DesktopProcessing` | Selection release on Tkinter canvas overlay | Width & Height `> 10px` | `backend/estudio/captura_pantalla.py:MultiMonitorSnipper` |
| `DesktopProcessing` | `Idle` | Snipped image saved as PDF | Pywebview window restored | `backend/estudio/captura_pantalla.py` |

## Findings

- If the user renames a note's title or changes its category in the editor, `backend/estudio/gestor_notas.py:notas_guardar` deletes the old file path and writes the new file, ensuring no orphaned duplicate notes remain.
- If voice dictation is triggered when the `faster-whisper` model is not yet cached and strict offline privacy mode is enabled (`modo_privacidad_estricta`), the RPC gracefully aborts with an informative message rather than hanging indefinitely.

## Open questions

- `OQ-STATE-01`: Should note editor support periodic debounced auto-saving while typing, in addition to explicit button saves? (owner: TBD)

## See also

- [Feature Overview](./README.md)
- [Data Model](./data.md)
- [Flows](./flows.md)
- [Errors & Troubleshooting](../../operations/errors.md)
