---
title: Document Viewer (PDF / DOCX / Web) — Feature
owner: TBD
sources:
  - backend/documento/gestor_documento_rpc.py
  - backend/documento/gestor_documento_lectura.py
  - backend/documento/docx_engine.py
  - backend/documento/historial_pdf.py
  - backend/documento/comic_layout_engine.py
  - backend/documento/comic_deteccion.py
  - backend/documento/comic_ordenamiento.py
  - backend/documento/comic_escenas.py
  - backend/documento/comic_overrides.py
  - web/src/engines/visor/**
  - web/src/engines/pdf/**
  - web/src/engines/herramientas/webReaderEngine.ts
  - web/src/engines/herramientas/bibliotecaEngine.ts
  - web/src/components/biblioteca/**
  - web/src/components/organizarPdf/**
  - web/src/components/lector/EditorVinietasBar.tsx
  - web/src/components/lector/ReproducirSecuenciaOverlay.tsx
  - web/src/core/runtime/visorRuntime.ts
  - web/src/core/runtime/pdfRuntime.ts
  - web/src/types/bridge.d.ts
verified: cf3bf22
status: current
---

# Document Viewer (PDF / DOCX / Web)

The Document Viewer provides multi-format document rendering, pre-rendering pipelines, spatial reading flow control, Comic & Manga Mode, Online Library (*Biblioteca*), PDF page organization, and interactive page geometry manipulation in LIRALOUD2. It normalizes native PDFs, Word documents (`.docx`/`.doc`), eBooks (`.epub`, `.fb2`), comics (`.cbz`/`.cbr`), images (`.webp`, `.png`, `.jpg`, `.bmp`, `.tiff`), and scraped web pages into a unified PyMuPDF document representation rendered on an HTML5 interactive canvas.

## Purpose & Users

- **Target users**: Readers, students, and language learners who need synchronized visual tracking, multi-format reading, column/zone layout adjustment, and high-performance document rendering.
- **Main use cases**:
  - Multi-format ingestion: Open and normalize PDF, DOCX, EPUB, image, or web URL into a paged PyMuPDF document (`backend/documento/docx_engine.py:preparar_documento_como_pdf`).
  - Two-phase fast page rendering: Instant low-fidelity preview (`obtener_vista_rapida_pagina`) followed by full typographic text/OCR and sentence segmentation (`obtener_pagina_data`).
  - Speculative pre-rendering & lookahead: Background caching of adjacent page bitmaps and pre-translation pipelines (`web/src/engines/pdf/pdfCargaPreRender.ts:programarPreRenderizadoYPreTraduccion`).
  - Spatial layout manipulation: Interactive vertical cut lines (`cortesV`) for multi-column documents and per-column horizontal reading limits (`limitesH`) (`web/src/engines/visor/visorEventosDrag.ts:manejarMouseDown`).
  - Exclusion zones: Visual masking of headers, footers, sidebars, or figures with Alt+Drag box creation (`web/src/engines/visor/visorEventosDrag.ts:manejarMouseDownZonaExcluida`).
  - **Comic & Manga Mode**: RT-DETR INT8 ONNX vignette and speech-bubble detection (`comic_layout_engine.py`, `comic_deteccion.py`), R→L / L→R reading order (`comic_ordenamiento.py`), normalized `[0..1]` manual overrides (`comic_overrides.py`), Comic sub-dock (`EditorVinietasBar.tsx`), and animated vignette sequence playback (`ReproducirSecuenciaOverlay.tsx`).
  - **Online Library (*Biblioteca*)**: Netflix-style modal (`bibliotecaEngine.ts`, `web/src/components/biblioteca/`) integrating Gutendex, Open Library, Internet Archive, and MangaDex chapter PDF building.
  - **Organize PDF**: Page reordering, rotation, deletion, and merging (`web/src/components/organizarPdf/`).
  - Reading progress & geometry persistence: Auto-saving last read page, segmentation heuristics, and page layout geometry in `biblioteca.json` (`backend/core/gestor_archivos.py:guardar_progreso_libro`).

## Components (C4 level 3)

```mermaid
flowchart TB
    subgraph Frontend["Frontend (Web / Preact + TypeScript Engines)"]
        Launcher["webReaderEngine\nDocument Launcher & Importer"]
        DocEngine["pdfDocumentoEngine\nDocument Lifecycle & Persistence"]
        CargaEngine["pdfCargaEngine\nTwo-Phase Fast Render & Pre-render"]
        VisorCanvas["visorCanvasRenderer\nCanvas Rendering & Karaoke Guide"]
        VisorDrag["visorEventosDrag\nCortesV, LimitesH & Exclusion Zones"]
        VisorClick["visorEventosClick\nClick Navigation & Word Jump"]
        VisorGeom["visorGeometriaPure\nHit Testing & Geometry Math"]
    end

    subgraph Backend["Backend (Python / Eel RPC & PyMuPDF)"]
        DocRPC["gestor_documento_rpc.py\nDocument RPC Facade"]
        DocxEng["docx_engine.py\nDOCX / EPUB / Image Normalizer"]
        WebReader["web_reader.py\nWeb URL Scraping to PDF"]
        Lectura["gestor_documento_lectura.py\nWord Extraction & OCR Pipeline"]
        TextProc["procesador_texto.py\nColumn Sorting & Sentence Segmentation"]
        HistUndo["historial_pdf.py\nDocument Undo History"]
        FileStore["gestor_archivos.py\nbiblioteca.json & config"]
    end

    subgraph Storage["File Storage & OS"]
        TempConv["temp_converted/\nCached Converted PDFs"]
        BiblioJSON["biblioteca.json\nProgress & Layouts"]
        FavsJSON["favoritos.json\nFavorite Voices"]
        ReglasJSON["libros_reglas.json\nPer-book Rules"]
    end

    Launcher -->|"Eel RPC"| DocRPC
    Launcher -->|"Eel RPC"| WebReader
    DocEngine -->|"Eel RPC"| DocRPC
    DocEngine --> DocRPC
    CargaEngine -->|"Eel RPC: vista_rapida / pagina_data"| DocRPC
    VisorCanvas --> VisorGeom
    VisorDrag --> VisorGeom
    VisorDrag --> DocEngine
    VisorClick --> DocEngine

    DocRPC --> DocxEng
    DocRPC --> Lectura
    DocRPC --> HistUndo
    DocRPC --> FileStore
    DocxEng --> TempConv
    FileStore --> BiblioJSON
    FileStore --> FavsJSON
    FileStore --> ReglasJSON
    Lectura --> TextProc
```

| Component | Responsibility | Code |
|---|---|---|
| `webReaderEngine.ts` | Modal launcher UI for opening local files, entering web URLs, or pasting raw text to convert into readable documents. | `web/src/engines/herramientas/webReaderEngine.ts:1` |
| `pdfDocumentoEngine.ts` | Coordinates document open/switch lifecycle, restores reading progress, saves per-page layouts, and evaluates scanned documents. | `web/src/engines/pdf/pdfDocumentoEngine.ts:147` |
| `pdfCargaEngine.ts` | Manages two-phase page loading (fast preview image then structured OCR/typography) and schedules background pre-rendering. | `web/src/engines/pdf/pdfCargaEngine.ts:1` |
| `visorCanvasRenderer.ts` | Renders PDF page image, sentence reading guides, karaoke word highlights, column dividers, and exclusion boxes on HTML5 canvas. | `web/src/engines/visor/visorCanvasRenderer.ts:1` |
| `visorEventosDrag.ts` | Handles mouse drag interactions for vertical cut lines (`cortesV`), horizontal limits (`limitesH`), and exclusion box creation/resizing. | `web/src/engines/visor/visorEventosDrag.ts:1` |
| `visorEventosClick.ts` | Handles single/double-click navigation, jumping speech playback to clicked words, and contextual dictionary lookups. | `web/src/engines/visor/visorEventosClick.ts:1` |
| `visorGeometriaPure.ts` | Pure mathematical routines for hit-testing handles, clipping coordinates, and calculating karaoke progress widths. | `web/src/engines/visor/visorGeometriaPure.ts:1` |
| `gestor_documento_rpc.py` | Primary RPC interface exposing `cargar_documento`, `obtener_vista_rapida_pagina`, `obtener_pagina_data`, and file dialogues. | `backend/documento/gestor_documento_rpc.py:53` |
| `docx_engine.py` | Multi-format converter normalizing `.docx`, `.doc`, `.epub`, `.fb2`, `.cbz`, and images into cached standard PDF documents. | `backend/documento/docx_engine.py:28` |
| `gestor_documento_lectura.py` | Font-aware span extraction, typographic sub/superscript tagging, RapidOCR fallback, and sentence segmentation. | `backend/documento/gestor_documento_lectura.py:1` |
| `procesador_texto.py` | Column sorting with vertical cuts, horizontal limit filtering, abbreviation protection, and regex word replacement. | `backend/documento/procesador_texto.py:1` |
| `historial_pdf.py` | Multi-snapshot document undo manager maintaining atomic temporary PDF clones on disk (`MAX_SNAPSHOTS = 15`). | `backend/documento/historial_pdf.py:24` |
| `gestor_archivos.py` | JSON storage driver for `biblioteca.json` (reading progress and layout geometries), `favoritos.json`, and `libros_reglas.json`. | `backend/core/gestor_archivos.py:20` |

## Depends on / used by

- Uses:
  - PyMuPDF (`fitz`): Document rendering, page pixmap generation, PDF manipulation, and format conversion (`backend/documento/docx_engine.py:283`).
  - RapidOCR: Fallback text recognition for scanned pages or graphic documents (`backend/documento/ocr_engine.py:114`).
  - Webview Bridge (`eel`): Two-way RPC communication between Python and TypeScript (`backend/core/webview_bridge.py:1`).
- Used by:
  - Audio TTS: Synchronizes speech playback with sentence rects and word bounding boxes supplied by the viewer.
  - [PDF OCR Search](../pdf-ocr-search/README.md): Searches and highlights search hits across pages within the viewer canvas.
  - [PDF Interactive Editor](../pdf-editor/README.md): Overlays interactive text editing, vector shapes, and element moving tools on top of the document canvas.
  - AI RAG: Uses current page text and library context for grounded chat answers.
  - Study Notes: Captures highlighted sentences or cropped reading zones directly from the viewer.

## See also

[Data](data.md) · [States](states.md) · [Flows](flows.md) · [Architecture: C4 Containers](../../architecture/c4-containers.md) · [Operations: Errors](../../operations/errors.md)
