---
title: Document Viewer (PDF / DOCX / Web) — States
owner: TBD
sources:
  - web/src/engines/pdf/pdfDocumentoEngine.ts
  - web/src/engines/pdf/pdfCargaEngine.ts
  - web/src/engines/pdf/pdfState.ts
  - web/src/engines/visor/visorEventosDrag.ts
  - web/src/engines/visor/visorEventosClick.ts
  - web/src/engines/visor/visorCanvasRenderer.ts
  - backend/documento/gestor_documento_rpc.py
verified: ed42828
status: current
---

# States

The Document Viewer manages lifecycles for document loading, progressive two-phase page rendering, and interactive canvas manipulation (column cuts, reading limits, exclusion zones, and speech word jumping).

## Document & Canvas Interaction Lifecycles

```mermaid
stateDiagram-v2
    [*] --> IdleNoDocument : App Launch / Initial

    state DocumentLoadingLifecycle {
        IdleNoDocument --> NormalizingFormat : Open File / URL / Text
        NormalizingFormat --> OpeningPyMuPDF : Converted to PDF
        OpeningPyMuPDF --> EvaluatingScan : Open fitz.Document
        EvaluatingScan --> LoadingPageData : Native Text / Cache Ready
        EvaluatingScan --> PromptingScanOCR : Scanned Pages Detected
        PromptingScanOCR --> LoadingPageData : OCR Batch / On-Demand Chosen
    }

    state PageRenderingLifecycle {
        LoadingPageData --> FastPreviewRendered : obtener_vista_rapida_pagina (1.5x Pixmap)
        FastPreviewRendered --> LayoutAwaiting : Auto-Layout / AI Active
        FastPreviewRendered --> LayoutSynchronized : Stored Layout in biblioteca.json
        LayoutAwaiting --> LayoutSynchronized : Layout RPC Resolved / Animated Fade-In
        LayoutSynchronized --> FullDataReady : obtener_pagina_data (Typography & Sentences)
        FullDataReady --> IdleViewingPage : Canvas Drawn & Controls Unblocked
    }

    state CanvasInteractionLifecycle {
        IdleViewingPage --> DraggingCorteV : MouseDown on Vertical Cut Handle
        DraggingCorteV --> IdleViewingPage : MouseUp (Update Column Boundaries)

        IdleViewingPage --> DraggingLimiteH : MouseDown on Column Top/Bottom Bar
        DraggingLimiteH --> IdleViewingPage : MouseUp (Adjust Reading Bounds)

        IdleViewingPage --> CreatingExclusionZone : Alt + MouseDown (Drag Box)
        CreatingExclusionZone --> IdleViewingPage : MouseUp (Register Excluded BBox)

        IdleViewingPage --> DraggingExclusionZone : MouseDown on Existing Zone Handle
        DraggingExclusionZone --> IdleViewingPage : MouseUp (Resize / Move Zone)

        IdleViewingPage --> JumpingWordPlayback : Click on Word Box
        JumpingWordPlayback --> IdleViewingPage : Trigger Speech from Sentence
    }

    IdleViewingPage --> LoadingPageData : Change Page (Next / Prev / Jump)
    IdleViewingPage --> NormalizingFormat : Open Different Document
    IdleViewingPage --> IdleNoDocument : Close Document
```

## Transition table

| From | To | Trigger | Guard | Code |
|---|---|---|---|---|
| `IdleNoDocument` | `NormalizingFormat` | User selects file or inputs web URL / text | Valid path or URL string | `webReaderEngine.ts:abrirDocumentoImportado` |
| `NormalizingFormat` | `OpeningPyMuPDF` | Conversion finishes or format is native PDF | File exists on disk | `docx_engine.py:preparar_documento_como_pdf` |
| `OpeningPyMuPDF` | `EvaluatingScan` | PyMuPDF opens PDF stream | `fitz.open` succeeds | `gestor_documento_rpc.py:cargar_documento` |
| `EvaluatingScan` | `PromptingScanOCR` | Scanned document detection heuristic triggers | Document has no digital text and OCR un-cached | `pdfDocumentoEngine.ts:evaluarDocumentoEscaneado` |
| `EvaluatingScan` | `LoadingPageData` | Document has digital text or OCR cached | Digital text present | `pdfDocumentoEngine.ts:evaluarDocumentoEscaneado` |
| `LoadingPageData` | `FastPreviewRendered` | `obtener_vista_rapida_pagina` returns JPEG base64 | Token matches current load cycle | `pdfCargaEngine.ts:aplicarImagenVistaRapida` |
| `FastPreviewRendered` | `LayoutSynchronized` | Cached layout retrieved from `memoriaLayout` | Page key exists in memory | `pdfCargaEngine.ts:sincronizarLayoutPendiente` |
| `FastPreviewRendered` | `LayoutAwaiting` | Auto-layout requested and not cached | `ctxCarga.esperaAutoLayout === true` | `pdfCargaEngine.ts:sincronizarLayoutPendiente` |
| `LayoutAwaiting` | `LayoutSynchronized` | Background auto-layout RPC resolves | Token matches active load | `pdfCargaEngine.ts:aplicarLayoutIAPostDeteccion` |
| `LayoutSynchronized` | `FullDataReady` | `obtener_pagina_data` returns sentences and word bboxes | Payload not null | `pdfCargaEngine.ts:cargarPagina` |
| `FullDataReady` | `IdleViewingPage` | Canvas rendered and navigation buttons unblocked | Canvas context active | `pdfCargaEngine.ts:cargarPagina` |
| `IdleViewingPage` | `DraggingCorteV` | MouseDown within 18px of vertical line | Not in text edit mode | `visorEventosDrag.ts:manejarMouseDown` |
| `DraggingCorteV` | `IdleViewingPage` | MouseUp on canvas | Drag state active | `visorEventosDrag.ts:manejarMouseUp` |
| `IdleViewingPage` | `DraggingLimiteH` | MouseDown on horizontal limit handle | Within 18px of limit | `visorEventosDrag.ts:manejarMouseDown` |
| `DraggingLimiteH` | `IdleViewingPage` | MouseUp on canvas | Drag state active | `visorEventosDrag.ts:manejarMouseUp` |
| `IdleViewingPage` | `CreatingExclusionZone` | Alt + MouseDown on canvas background | Left mouse button | `visorEventosDrag.ts:manejarMouseDownZonaExcluida` |
| `CreatingExclusionZone` | `IdleViewingPage` | MouseUp on canvas | Valid width/height threshold | `visorEventosDrag.ts:manejarMouseUp` |
| `IdleViewingPage` | `JumpingWordPlayback` | Click on recognized word bounding box | Speech audio ready | `visorEventosClick.ts:iniciarLecturaEnPalabra` |

## Findings

- If `obtener_vista_rapida_pagina` fails (e.g. out-of-range page index or corrupt page), the engine logs a warning and proceeds directly to `obtener_pagina_data` without aborting the page load.
- In `texto_escrito` mode, layout calculation and vertical cut editing are forcefully disabled (`lista_cortes_v = None`, `limites_h = {}`, `zonas_excluidas = []` in `backend/documento/gestor_documento_rpc.py:270`), enforcing a uniform single-column layout.
