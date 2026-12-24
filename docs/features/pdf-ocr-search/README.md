---
title: Feature — PDF Layout, OCR & Search
owner: TBD
sources:
  - backend/documento/ocr_engine.py
  - backend/documento/ocr_layout.py
  - backend/documento/ocr_modelos.py
  - backend/documento/layout_engine.py
  - backend/documento/layout_cortes.py
  - backend/documento/buscador_pdf.py
  - backend/documento/gestor_documento_layout_rpc.py
  - web/src/components/ocr/**
  - web/src/components/buscadorPdf/**
  - web/src/core/runtime/buscadorOcrRuntime.ts
  - web/src/engines/pdf/pdfLayoutPure.ts
  - web/src/engines/pdf/pdfLayoutCortesEngine.ts
verified: ed42828
status: current
---

# PDF Layout, OCR & Search

The PDF Layout, OCR & Search feature provides reading-order recovery for complex multi-column documents, optical character recognition (OCR) with word-level bounding boxes for scanned or image-only pages, on-demand multingual OCR model distribution, and in-document paginated text search with bounding-box highlights.

- Primary users: Readers and students processing academic papers, scanned textbooks, multi-column articles, and documents requiring text search or karaoke-synchronized speech.
- Core use cases:
  - Automatic column boundary detection and reading order classification (YOLO and geometric raycasting).
  - Background batch and on-demand single-page OCR with persistent caching and visual karaoke synchronization.
  - On-demand download and fallback resolution for multilingual OCR models (`PaddleOCR` ONNX models hosted on HuggingFace).
  - Fast in-document paginated text search with accent normalization and viewport bounding-box navigation.

## Sibling documents

- [Data model](./data.md) — Schemas for OCR cache entries (`lira_db/ocr_cache/`), layout cache (`cache_layout/`), OCR model catalog (`lira_db/ocr_models/`), and search result payloads.
- [Lifecycle & states](./states.md) — State machines for OCR batch jobs, model download with privacy fallback, and search query lifecycle.
- [System flows](./flows.md) — Sequence diagrams for scanned page OCR (cache hit/miss and model download), column layout analysis, and in-document search.

## Components (C4 level 3)

```mermaid
flowchart TB
    subgraph Frontend["Frontend Container (React + Vite)"]
        UI_OCR["OCR UI (OcrModales, ocrStore)"]
        UI_Search["Search UI (BuscadorPdfPanel, buscadorPdfStore)"]
        Layout_Engine["pdfLayoutCortesEngine & Pure Layout"]
        Runtime["buscadorOcrRuntime"]
    end

    subgraph Backend["Backend Container (Python + Eel)"]
        RPC_Layout["gestor_documento_layout_rpc"]
        OCR_Engine["ocr_engine (RapidOCR + ONNX)"]
        OCR_Models["ocr_modelos (Catalog & Downloader)"]
        Layout_Engine_Py["layout_engine (DocLayout-YOLO)"]
        Layout_Cuts["layout_cortes (Geometric Raycasting)"]
        Search_Py["buscador_pdf (PyMuPDF Search)"]
    end

    subgraph Storage["Local Storage & Models"]
        Disk_Layout["cache_layout/*.json"]
        Disk_OCR["lira_db/ocr_cache/*.json"]
        Disk_Models["lira_db/ocr_models/<lang>/"]
        Local_YOLO["layout_models/doclayout_yolo_*.onnx"]
    end

    subgraph External["External Services"]
        HF["HuggingFace Hub (monkt/paddleocr-onnx)"]
    end

    UI_OCR --> Runtime
    UI_Search --> Runtime
    Layout_Engine --> Runtime
    Runtime -->|"Eel IPC"| RPC_Layout

    RPC_Layout --> Layout_Engine_Py
    RPC_Layout --> OCR_Engine
    RPC_Layout --> Search_Py
    Layout_Engine_Py --> Layout_Cuts
    Layout_Engine_Py --> Local_YOLO
    OCR_Engine --> OCR_Models
    OCR_Engine --> Disk_OCR
    RPC_Layout --> Disk_Layout
    OCR_Models --> Disk_Models
    OCR_Models -.->|"HTTPS Download (if allowed)"| HF
```

## Component responsibilities

| Component | Repository path | Primary responsibility |
|---|---|---|
| `ocr_engine.py` | `backend/documento/ocr_engine.py` | RapidOCR inference runner, coordinate normalization to version 2, OCR caching, high-precision mode toggling. |
| `ocr_modelos.py` | `backend/documento/ocr_modelos.py` | Multilingual model catalog, atomic downloads from HuggingFace, strict privacy checks, and fallback to default engine. |
| `ocr_layout.py` | `backend/documento/ocr_layout.py` | Reading order reordering (1-column vs. 2-column gutter detection) and OCR line segmentation into word bboxes. |
| `layout_engine.py` | `backend/documento/layout_engine.py` | DocLayout-YOLO ONNX model inference for identifying tables, figures, titles, and text blocks on PDF page renders. |
| `layout_cortes.py` | `backend/documento/layout_cortes.py` | Algorithmic column separation, vertical cut raycasting, word histogram gap detection, and horizontal limits. |
| `buscador_pdf.py` | `backend/documento/buscador_pdf.py` | In-document paginated text searching via PyMuPDF (`fitz.Page.search_for`), Unicode normalization (NFKD), and snippet extraction. |
| `gestor_documento_layout_rpc.py` | `backend/documento/gestor_documento_layout_rpc.py` | Eel RPC endpoints for layout invalidation, lookahead prefetching, batch OCR workers, and layout persistence. |
| `ocrStore.ts` & modales | `web/src/components/ocr/` | Nanostores state management for OCR progress HUD, decision modals, language selectors, and batch execution triggers. |
| `buscadorPdfStore.ts` & panel | `web/src/components/buscadorPdf/` | Search input state, result navigation, active match highlighting, and scroll positioning synchronization. |
| `pdfLayoutPure.ts` & cortes | `web/src/engines/pdf/` | Frontend canvas projection, manual/auto vertical cut manipulation, and horizontal boundary calculations. |

## External and model dependencies

- **DocLayout-YOLO (`doclayout_yolo_docstructbench_imgsz1024.onnx`)**: Bundled or local ONNX model executed via ONNX Runtime (`backend/documento/layout_engine.py:22`) for document structure decomposition.
- **RapidOCR / PaddleOCR ONNX**: Execution runtime (`rapidocr_onnxruntime`) using detection and recognition models (`backend/documento/ocr_engine.py:121`).
- **HuggingFace Multilingual Models (`monkt/paddleocr-onnx`)**: Remote repository hosting ONNX recognition models and character dictionaries for Latin, Cyrillic, Arabic, Hindi, Korean, Greek, and Thai scripts (`backend/documento/ocr_modelos.py:24`).
- **PyMuPDF (`fitz`)**: Document rendering, native text word extraction, and geometric pattern searching (`backend/documento/buscador_pdf.py:1`).

## Open questions

- TBD (owner: TBD): Define disk space eviction / retention policy for `lira_db/ocr_cache/` and `cache_layout/` files.
- TBD (owner: TBD): Establish offline packaging strategy for non-Latin OCR models when running under strict privacy mode.
