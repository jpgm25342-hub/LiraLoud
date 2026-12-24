---
title: PDF Interactive Editor & Shapes — Feature
owner: TBD
sources:
  - backend/documento/gestor_documento_edicion_rpc.py
  - backend/documento/edicion_pdf/**
  - backend/documento/elementos_pdf/**
  - backend/documento/historial_pdf.py
  - backend/documento/guardado_seguro.py
  - backend/documento/gestor_fuentes.py
  - web/src/components/editorHerramientas/**
  - web/src/components/figurasPdf/**
  - web/src/engines/editor/**
  - web/src/engines/herramientas/**
verified: ed42828
status: current
---

# PDF Interactive Editor & Shapes

Interactive in-place PDF editing engine and vector shape annotation tool suite for LIRALOUD2. It allows users to modify existing PDF text blocks with font matching, create free-form text boxes, draw vector shapes (rectangles, circles, lines, arrows), manipulate page elements (move, resize, rotate, crop zone, layer reorder, replace images), and manage document-level undo snapshots backed by disk copies.

## Purpose & Users

- **Target users**: Students, researchers, and professionals reviewing or amending PDF documents without external heavy PDF editors.
- **Main use cases**:
  - In-place text edits with automatic background sampling, redaction, and font synthesis (`backend/documento/edicion_pdf/editor.py:editar_texto_pdf`).
  - Insertion of FreeText annotation boxes with customizable styling and typography (`backend/documento/edicion_pdf/comun.py:agregar_anotacion_freetext`).
  - Drawing native vector annotations including rectangles, circles/ellipses, and arrows (`web/src/engines/herramientas/figurasPdfEngine.ts:invocarCrearFiguraRpc`).
  - Interactive manipulation of raster images, FreeText annotations, and vector shapes with 8-handle resizing and free angle rotation (`web/src/engines/herramientas/moverElementosEngine.ts:iniciarOperacionCajaMover`).
  - Zone cropping into movable duplicate or cutout image elements (`backend/documento/elementos_pdf/imagenes.py:recortar_zona_como_imagen_pdf`).
  - Reversible mutation history with up to 15 full-document disk snapshots (`backend/documento/historial_pdf.py:MAX_SNAPSHOTS`) and **Shadow-Baseline Safe Save** (`backend/documento/guardado_seguro.py`) with a persistent journal (`lira_db/guardado_seguro_pendientes`) and window-close confirmation hook.
  - Improved font catalog/rendering (`edicion_pdf/fuentes.py`, `fuentes_render.py`, `gestor_fuentes.py`), paragraph geometry reflow (`geometria_caja.py`, `layout_texto.py`, `parrafos.py`), and in-editor font/search UI (`editorTextoBuscadorModal.ts`, `editorTextoFuentes.ts`, `editorTextoPopup.ts`).

## Components (C4 level 3)

```mermaid
flowchart TB
    subgraph Frontend["Web Frontend (React + TypeScript Engines)"]
        ToolUI["EditorHerramientasUI & ToolbarFigurasPdf"]
        TextEngine["editorTextoEngine\nIn-place Text Editor"]
        MoveEngine["moverElementosEngine\nElement Drag, Resize, Rotate"]
        ShapeEngine["figurasPdfEngine\nShape Drawing & Styling"]
        CoordUtils["pdfEditorUtilsEngine\nCanvas to PDF Coordinate Projection"]
    end

    subgraph Backend["Python Backend (Eel RPC Bridge & PyMuPDF)"]
        RPC["gestor_documento_edicion_rpc.py\nThreaded Lock & RPC Facade"]
        History["historial_pdf.py\nSnapshot Stack (MAX_SNAPSHOTS=15)"]
        TextEd["edicion_pdf/editor.py\nText Redaction & Font Synthesis"]
        ElemPdf["elementos_pdf/\nImages, FreeText & Shapes"]
        FontMgr["gestor_fuentes.py\nFont Discovery & Catalog Cache"]
    end

    subgraph Storage["Storage & Runtime Engine"]
        PyMuPDF["PyMuPDF (fitz.Document)\nIncremental / Full Save Temp"]
        DiskDoc["PDF File on Disk"]
        TempSnaps["Temp Directory\nliraloud_undo_*"]
    end

    ToolUI --> TextEngine
    ToolUI --> MoveEngine
    ToolUI --> ShapeEngine
    TextEngine --> CoordUtils
    MoveEngine --> CoordUtils
    ShapeEngine --> CoordUtils

    TextEngine -->|"Eel RPC"| RPC
    MoveEngine -->|"Eel RPC"| RPC
    ShapeEngine -->|"Eel RPC"| RPC

    RPC --> History
    RPC --> TextEd
    RPC --> ElemPdf
    RPC --> FontMgr

    History --> TempSnaps
    History --> DiskDoc
    TextEd --> PyMuPDF
    ElemPdf --> PyMuPDF
    PyMuPDF --> DiskDoc
```

| Component | Responsibility | Code |
|---|---|---|
| `gestor_documento_edicion_rpc.py` | Thread-safe RPC exposure via `estado_app.lock_edicion_pdf`, safe full-save execution, and cache invalidation. | `backend/documento/gestor_documento_edicion_rpc.py:1` |
| `historial_pdf.py` | Multi-level undo stack (`MAX_SNAPSHOTS = 15`) storing document disk clones in `tempfile.mkdtemp`. | `backend/documento/historial_pdf.py:24` |
| `edicion_pdf/editor.py` | Text block replacement, background color sampling, span normalization, and font fallback injection. | `backend/documento/edicion_pdf/editor.py:1` |
| `elementos_pdf/anotaciones.py` | Creation, resizing, and layer movement of FreeText, Square, Circle, and Line/Arrow PDF annotations. | `backend/documento/elementos_pdf/anotaciones.py:1` |
| `elementos_pdf/imagenes.py` | Image repositioning, resizing, stream replacement, transparency rotation, and page zone extraction. | `backend/documento/elementos_pdf/imagenes.py:1` |
| `figurasPdfEngine.ts` | Frontend drawing engine for shapes, live overlay preview, snapping, and style synchronization. | `web/src/engines/herramientas/figurasPdfEngine.ts:1` |
| `moverElementosEngine.ts` | Interactive bounding-box overlays with 8 resize handles, drag-and-drop movement, and free angle rotation. | `web/src/engines/herramientas/moverElementosEngine.ts:1` |
| `editorTextoEngine.ts` | In-place text block editor projecting text spans into DOM editing overlays with real-time text measurement. | `web/src/engines/editor/editorTextoEngine.ts:1` |
| `pdfEditorUtilsEngine.ts` | Two-way mathematical projection between DOM screen canvas pixels and native PDF point space (72 DPI). | `web/src/engines/herramientas/pdfEditorUtilsEngine.ts:46` |

## Depends on / used by

- Uses:
  - Document Viewer: Consumes page viewport metrics, zoom level (`nivelZoomPDF`), canvas offsets, and layout cache invalidation (`invalidar_layout_pagina`).
  - PyMuPDF (`fitz`): Native low-level library for PDF parsing, annotation management, image extraction, and incremental saves.
  - Python Standard Library (`tempfile`, `shutil`, `threading.RLock`): Manages snapshot temporary directories and disk synchronization.
- Used by:
  - Study Notes: Extracted highlights and cropped regions can be referenced in study workflows.
  - Export Studio: Exports annotated, edited, or flattened PDF documents.

## See also

[Data](data.md) · [States](states.md) · [Flows](flows.md) · [Architecture: C4 Containers](../../architecture/c4-containers.md)
