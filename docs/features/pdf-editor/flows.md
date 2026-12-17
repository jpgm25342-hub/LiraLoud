---
title: PDF Interactive Editor & Shapes — Flows
owner: TBD
sources:
  - backend/documento/gestor_documento_edicion_rpc.py
  - backend/documento/edicion_pdf/editor.py
  - backend/documento/elementos_pdf/anotaciones.py
  - backend/documento/elementos_pdf/imagenes.py
  - backend/documento/historial_pdf.py
  - web/src/engines/editor/editorTextoEngine.ts
  - web/src/engines/herramientas/figurasPdfEngine.ts
  - web/src/engines/herramientas/moverElementosEngine.ts
verified: 347c70e
status: current
---

# Flows

This document details the sequences for editing existing PDF text in-place, creating and styling vector shapes, manipulating element positions/sizes, and performing atomic save rollbacks.

## 1. In-Place Text Editing & Font Redaction

When a user edits an existing text block on a PDF page, the backend redacts the old text using a sampled background rectangle, resolves font family fallbacks, and re-renders the updated text.

```mermaid
sequenceDiagram
    autonumber
    actor User
    participant UI as EditorTextoUI (DOM)
    participant Engine as editorTextoEngine.ts
    participant RPC as gestor_documento_edicion_rpc.py
    participant Editor as edicion_pdf/editor.py
    participant Fitz as PyMuPDF (fitz)
    participant Viewer as Document Viewer

    User->>UI: Click text block
    UI->>Engine: Focus block & open editing popup
    User->>UI: Type replacement text & press Enter / Commit
    Engine->>RPC: editar_texto_pdf(pdf_path, pagina_idx, datos)
    RPC->>Editor: _editar_texto_pdf(pdf_path, pagina_idx, datos, doc_obj)
    Editor->>Editor: Sample background color under old rect
    Editor->>Fitz: Draw redaction rectangle over old text
    Editor->>Editor: Resolve font & size (fuentes.py)
    Editor->>Fitz: Insert new text with matching metrics
    alt Incremental Save Success
        Editor->>Fitz: doc.save(incremental=True)
        RPC-->>Engine: { success: true }
    else Error NEEDS_FULL_SAVE
        RPC->>RPC: _ejecutar_full_save_seguro(pdf_path)
        RPC->>Fitz: doc.save(temp_path, garbage=1, deflate=True)
        RPC-->>Engine: { success: true }
    end
    RPC->>Viewer: _invalidar_layout(pagina_idx)
    Engine->>Viewer: Re-render page canvas
```

## 2. Vector Shape Creation & Styling

Drawing a vector shape (rectangle, circle, line, or arrow) creates a visual preview in the DOM, then commits a native PDF annotation object via RPC.

```mermaid
sequenceDiagram
    autonumber
    actor User
    participant Canvas as Visor Canvas (DOM)
    participant FigEngine as figurasPdfEngine.ts
    participant Utils as pdfEditorUtilsEngine.ts
    participant RPC as gestor_documento_edicion_rpc.py
    participant Hist as historial_pdf.py
    participant Anots as elementos_pdf/anotaciones.py
    participant Fitz as PyMuPDF (fitz)

    User->>Canvas: MouseDown & Drag
    Canvas->>FigEngine: onContainerMouseDownFiguras()
    FigEngine->>Canvas: Render preview SVG overlay (#figura-preview-svg)
    User->>Canvas: MouseUp
    FigEngine->>Utils: proyectarCanvasAPdfEditor(rectVisual)
    Utils-->>FigEngine: bbox [x0, y0, x1, y1] (PDF pts)
    FigEngine->>RPC: crear_figura_pdf_rpc(pdf_path, pag_idx, x0, y0, x1, y1, tipo, ...)
    RPC->>Hist: registrar_snapshot(pdf_path, pagina_idx)
    Hist-->>RPC: Snapshot saved to temp dir
    RPC->>Anots: _crear_figura_pdf(...)
    Anots->>Fitz: page.add_rect_annot() / add_circle_annot() / add_line_annot()
    Anots->>Fitz: Set border color, fill color, width, opacity
    Anots->>Fitz: annot.update()
    Anots->>Fitz: Save changes (incremental / safe full save)
    RPC-->>FigEngine: { success: true, xref: 1234, bbox: [...] }
    FigEngine->>Canvas: Display selection frame & styling popover
```

## 3. Element Manipulation (Move / Resize) with Error Rollback

Moving or resizing an element (image, FreeText annotation, or vector shape) creates a pre-mutation snapshot. If disk or PDF errors occur, the snapshot is discarded and the previous state is restored.

```mermaid
sequenceDiagram
    autonumber
    actor User
    participant MoveUI as moverElementosEngine.ts
    participant RPC as gestor_documento_edicion_rpc.py
    participant Hist as historial_pdf.py
    participant Elem as elementos_pdf/
    participant Disk as Local Filesystem

    User->>MoveUI: Drag element / Resize handle
    User->>MoveUI: Release mouse (MouseUp)
    MoveUI->>RPC: mover_elemento_pdf(pdf_path, pag_idx, el, nuevo_bbox)
    RPC->>Hist: registrar_snapshot(pdf_path, pag_idx)
    Hist->>Disk: shutil.copy2(pdf_path, snap_path)
    
    alt Successful Mutation
        RPC->>Elem: _mover_imagen() / _mover_redimensionar_freetext()
        Elem->>Disk: Apply modification & write to PDF
        RPC-->>MoveUI: { success: true, puede_deshacer: true }
        MoveUI->>MoveUI: Update selection bounding box
    else Mutation Failure / Exception
        RPC->>Elem: Throws FileAccessError / PyMuPDF Exception
        RPC->>Hist: descartar_ultimo_snapshot(pdf_path)
        Hist->>Disk: os.remove(snap_path)
        RPC->>RPC: _reabrir_estado_doc(target_path)
        RPC-->>MoveUI: { success: false, error: "Mutation failed" }
        MoveUI->>User: Display error toast notification & reset box
    end
```

## 4. Undo Mutation (Ctrl + Z)

Restoring previous states uses the snapshot stack managed by `historial_pdf.py`.

```mermaid
sequenceDiagram
    autonumber
    actor User
    participant MoveUI as moverElementosEngine.ts
    participant RPC as gestor_documento_edicion_rpc.py
    participant Hist as historial_pdf.py
    participant Fitz as estado_app.doc
    participant Disk as Local Filesystem
    participant Viewer as Document Viewer

    User->>MoveUI: Press Ctrl + Z
    MoveUI->>RPC: deshacer_edicion_pdf(pdf_path)
    RPC->>Hist: deshacer_snapshot(pdf_path, cerrar_reabrir_estado=True)
    Hist->>Fitz: doc.close()
    Hist->>Disk: Replace pdf_path with latest snap_*.pdf
    Hist->>Disk: Remove used snap_*.pdf
    Hist->>Fitz: Reopen doc = fitz.open(pdf_path)
    Hist-->>RPC: { success: true, pagina_idx: 2, restantes: 3 }
    RPC->>Viewer: _invalidar_layout(2)
    RPC-->>MoveUI: { success: true, puede_deshacer: true }
    MoveUI->>Viewer: Refresh canvas and elements layer
```

## Reliability & Error Recovery

- **Atomic Replacement via `.tmp`**: When incremental save fails with `NEEDS_FULL_SAVE`, the backend writes to `<pdf_path>.tmp` with `garbage=1, deflate=True`. On successful completion, `shutil.move` atomically replaces the target file (`backend/documento/gestor_documento_edicion_rpc.py:_ejecutar_full_save_seguro`).
- **File Lock Handling**: On Windows, files opened by other processes or PyMuPDF handles can lock. The backend ensures writing permissions using `asegurar_permiso_escritura(pdf_path)` before writing.
- **Garbage Collection**: Explicit `gc.collect()` calls are triggered between closing and opening documents to ensure Windows handles are promptly released.

## See also

[README](README.md) · [Data](data.md) · [States](states.md) · [Errors & Recovery](../../operations/errors.md)
