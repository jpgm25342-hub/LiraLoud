---
title: PDF Interactive Editor & Shapes — States
owner: TBD
sources:
  - web/src/engines/herramientas/figurasPdfEngine.ts
  - web/src/engines/herramientas/moverElementosEngine.ts
  - web/src/engines/herramientas/moverElementosState.ts
  - web/src/engines/editor/editorTextoEngine.ts
  - backend/documento/historial_pdf.py
  - backend/documento/gestor_documento_edicion_rpc.py
verified: ed42828
status: current
---

# States

The PDF editor operates as a stateful interactive layer overlaid on the document viewer. It transitions between viewing modes, specialized tool drawing modes, interactive element manipulation, and mutation save lifecycles.

## Editor Tool Modes & Mutation Lifecycle

```mermaid
stateDiagram-v2
    [*] --> IdleView : Document Loaded

    state ToolSelection {
        IdleView --> ModeTextEditor : Toggle In-Place Text Editor
        IdleView --> ModeMoveElements : Toggle Element Mover / Selector
        IdleView --> ModeDrawShape : Select Shape Tool (Rect / Circle / Arrow / Crop)

        ModeTextEditor --> IdleView : Deactivate / Escape
        ModeMoveElements --> IdleView : Deactivate / Escape
        ModeDrawShape --> IdleView : Deactivate / Escape
    }

    state InPlaceTextState {
        ModeTextEditor --> TextBlockFocused : Click Existing Text Block
        TextBlockFocused --> EditingText : Popup Displayed & Input Active
        EditingText --> TextBlockFocused : Cancel / Escape
        EditingText --> CommittingText : Press Enter / Commit
        CommittingText --> ModeTextEditor : Text Replaced in PDF
    }

    state ElementManipulationState {
        ModeMoveElements --> ElementSelected : Click Element Box
        ElementSelected --> DragMoving : MouseDown on Body
        ElementSelected --> Resizing : MouseDown on Resize Handle (8-dir)
        ElementSelected --> Rotating : MouseDown on Rotation Ring / Handle

        DragMoving --> ElementSelected : MouseUp (Delta < Threshold)
        DragMoving --> PersistingMutation : MouseUp (Delta >= Threshold)

        Resizing --> ElementSelected : MouseUp (No Size Change)
        Resizing --> PersistingMutation : MouseUp (Valid New BBox)

        Rotating --> ElementSelected : MouseUp (Angle Unchanged)
        Rotating --> PersistingMutation : MouseUp (Angle Changed)

        ElementSelected --> ModeMoveElements : Click Outside / Deselect
    }

    state ShapeDrawingState {
        ModeDrawShape --> DrawingPreview : MouseDown on Canvas
        DrawingPreview --> DrawingPreview : MouseMove (Update DOM Preview)
        DrawingPreview --> ModeDrawShape : MouseUp (Size < Min Threshold)
        DrawingPreview --> PersistingMutation : MouseUp (Valid Geometry)
    }

    state SaveAndUndoLifecycle {
        PersistingMutation --> SnapshotCreated : Save Disk Copy (snap_N.pdf)
        SnapshotCreated --> ApplyingPyMuPDF : Execute Native fitz Mutation
        ApplyingPyMuPDF --> MutationSuccess : Incremental Save OK
        ApplyingPyMuPDF --> FullSaveFallback : Error == NEEDS_FULL_SAVE
        FullSaveFallback --> MutationSuccess : Atomic .tmp Move OK
        ApplyingPyMuPDF --> MutationRollback : Exception Raised
        FullSaveFallback --> MutationRollback : File Lock / Disk Error

        MutationRollback --> DiscardSnapshot : Reopen Document from Disk
        DiscardSnapshot --> ModeMoveElements : Toast Notification Displayed

        MutationSuccess --> ModeMoveElements : Invalidate Page Layout Cache & Refresh
    }

    state UndoState {
        ModeMoveElements --> RestoringSnapshot : Ctrl + Z / Undo RPC
        RestoringSnapshot --> ModeMoveElements : Snapshot Applied (Pop History)
    }
```

## State transition table

| From | To | Trigger | Guard | Code |
|---|---|---|---|---|
| `IdleView` | `ModeTextEditor` | User toggles text editor button | No blocking modal dialog open | `editorTextoEngine.ts:actualizarBotonesUIEditorTexto` |
| `IdleView` | `ModeMoveElements` | User activates element move tool | Document path loaded and active | `moverElementosEngine.ts:actualizarBotonesUI` |
| `IdleView` | `ModeDrawShape` | User clicks shape toolbar icon | Tool is active in state | `figurasPdfEngine.ts:actualizarBotonesUI` |
| `ModeDrawShape` | `DrawingPreview` | `mousedown` on viewer container | Left mouse button ($button = 0$), not in UI popup | `figurasPdfEngine.ts:onContainerMouseDownFiguras` |
| `DrawingPreview` | `PersistingMutation` | `mouseup` on window | Shape dimension $\ge 6\text{px}$ ($\ge 8\text{px}$ for arrows) | `figurasPdfEngine.ts:crearRectOCirculoDesdeDibujo` |
| `ModeMoveElements` | `ElementSelected` | `mousedown` on element box | Clicked element has valid xref / id | `moverElementosEngine.ts:seleccionarElementoMover` |
| `ElementSelected` | `Resizing` | `mousedown` on one of 8 handles | Handle is in `['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w']` | `moverElementosEngine.ts:agregarHandlesACaja` |
| `ElementSelected` | `PersistingMutation` | `mouseup` after move or resize | Bounding box delta $> 0.5\text{ pt}$ | `moverElementosAcciones.ts:finalizarOperacionCaja` |
| `PersistingMutation` | `SnapshotCreated` | `_ejecutar_mutacion_elemento` | History lock acquired; disk copy saved | `gestor_documento_edicion_rpc.py:255` |
| `SnapshotCreated` | `FullSaveFallback` | PyMuPDF incremental save fails | Return dict has error `"NEEDS_FULL_SAVE"` | `gestor_documento_edicion_rpc.py:273` |
| `SnapshotCreated` | `MutationRollback` | PyMuPDF raises Exception | Mutation throws Python error | `gestor_documento_edicion_rpc.py:263` |
| `ModeMoveElements` | `RestoringSnapshot` | Key shortcut `Ctrl+Z` / Menu undo | `puede_deshacer(pdf_path) == True` | `historial_pdf.py:deshacer_snapshot` |

## Findings

- **Snapshot File Size Invariant**: As recorded in `backend/documento/historial_pdf.py:8`, snapshots clone the entire PDF file to disk (`shutil.copy2`) up to 15 times. For large PDFs (e.g., 200MB+ scans), 15 snapshots consume up to 3 GB of temporary storage.
> Inferred: The design prioritizes crash safety and atomic rollback over memory footprint, relying on OS temp cleanup and `atexit` hooks.
- **Concurrent Edit Lock**: All backend mutation operations use `estado_app.lock_edicion_pdf`. If an edit is triggered during a background OCR scan or save operation, execution waits sequentially to prevent corrupting the open `fitz.Document`.

## See also

[README](README.md) · [Data](data.md) · [Flows](flows.md) · [Errors & Recovery](../../operations/errors.md)
