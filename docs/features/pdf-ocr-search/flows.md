---
title: Feature — PDF Layout, OCR & Search flows
owner: TBD
sources:
  - backend/documento/ocr_engine.py
  - backend/documento/ocr_modelos.py
  - backend/documento/layout_engine.py
  - backend/documento/layout_cortes.py
  - backend/documento/buscador_pdf.py
  - backend/documento/gestor_documento_layout_rpc.py
  - web/src/components/ocr/ocrStore.ts
  - web/src/components/buscadorPdf/buscadorPdfStore.ts
verified: ed42828
status: current
---

# Flows

The PDF Layout, OCR & Search feature orchestrates scanned page text extraction, multi-column layout segmentation, and interactive document search across frontend and backend boundaries.

## Running OCR on a scanned page

Extracts words and bounding boxes from a PDF page, utilizing local disk cache or executing RapidOCR with model download checks.

```mermaid
sequenceDiagram
    autonumber
    actor User
    participant UI as OCR Frontend (ocrStore)
    participant RPC as Backend RPC (gestor_documento_layout_rpc)
    participant Engine as OCR Engine (ocr_engine)
    participant ModelMgr as OCR Models (ocr_modelos)
    participant Disk as Local Storage (lira_db/ocr_cache)
    participant HF as HuggingFace Hub

    User->>UI: Request OCR (Forzar OCR or Auto-OCR)
    UI->>RPC: forzar_ocr_pagina_actual(num_pagina)
    RPC->>Engine: obtener_palabras_pagina_ocr(doc, num_pagina)
    Engine->>Disk: Check cache (esta_en_cache_ocr)

    alt Cache Hit (valid coord_version & mode)
        Disk-->>Engine: Cached words JSON
        Engine-->>RPC: Return cached words list
    else Cache Miss
        Engine->>ModelMgr: obtener_rutas_modelo_ocr(idioma)
        alt Model downloaded locally
            ModelMgr-->>Engine: (rec_path, dict_path)
        else Missing & privacy allows download
            ModelMgr->>HF: GET rec.onnx & dict.txt
            alt Download succeeds
                HF-->>ModelMgr: Model weights + Dict
                ModelMgr->>Disk: Save to lira_db/ocr_models/<lang>/
                ModelMgr-->>Engine: (rec_path, dict_path)
            else Download fails / timeout
                ModelMgr-->>Engine: Fallback to (None, None) (default model)
            end
        else Strict privacy mode ON
            ModelMgr-->>Engine: Fallback to (None, None) (no remote request)
        end

        Engine->>Engine: Render page pixmap & run RapidOCR inference
        Engine->>Engine: Order lines (_ordenar_lineas_ocr_lectura)
        Engine->>Disk: Save words to lira_db/ocr_cache/*.json
        Engine-->>RPC: Return extracted words list
    end

    RPC-->>UI: Words payload with bounding boxes
    UI->>User: Render text overlay and visual karaoke highlights
```

---

## Layout analysis & column cuts detection

Analyzes document structure using DocLayout-YOLO and geometric raycasting to detect reading column boundaries.

```mermaid
sequenceDiagram
    autonumber
    actor Reader
    participant UI as PDF Layout Engine (Web)
    participant RPC as Backend RPC (gestor_documento_layout_rpc)
    participant LayoutYOLO as Layout Engine (DocLayout-YOLO)
    participant Raycast as Layout Cuts (layout_cortes)
    participant Disk as Layout Cache (cache_layout)

    Reader->>UI: Navigate to page N
    UI->>RPC: calcular_layout_pagina(num_pagina)
    RPC->>Disk: Check cache_layout/<fingerprint>.json

    alt Layout cached on disk
        Disk-->>RPC: Stored layout configuration
    else Layout calculation required
        RPC->>LayoutYOLO: analizar_layout_pagina(page)
        LayoutYOLO->>LayoutYOLO: Run DocLayout-YOLO ONNX model
        LayoutYOLO-->>RPC: Raw bboxes (tables, figures, text blocks)

        RPC->>Raycast: _detectar_cortes_yolo_raycasting & word histogram
        Raycast->>Raycast: Fire vertical lasers to establish column gutters
        Raycast->>Raycast: Calculate horizontal boundaries per column
        Raycast-->>RPC: Computed vertical cuts & horizontal bounds

        RPC->>Disk: Write page layout to cache_layout/<fingerprint>.json
    end

    RPC-->>UI: Layout payload (cortes_v, limites_h, zonas_excluidas)
    UI->>UI: Project vertical cut guidelines onto canvas
    UI->>Reader: Display columns & guide reading cursor
```

---

## In-document PDF text search

Performs paginated substring matching across pages with accent normalization and visual bounding-box positioning.

```mermaid
sequenceDiagram
    autonumber
    actor User
    participant SearchUI as BuscadorPdfPanel
    participant Store as buscadorPdfStore
    participant Runtime as buscadorOcrRuntime
    participant Backend as buscador_pdf (Python)

    User->>SearchUI: Type query string and press Enter
    SearchUI->>Store: ejecutarBusqueda(query)
    Store->>Runtime: eelBuscarTextoAvanzadoLegacy(query, start_page, offset)
    Runtime->>Backend: buscar_texto_en_doc_paginado(doc, query, max_res)

    loop Across document pages (starting from start_page)
        Backend->>Backend: Normalize text and query (NFKD strip accents)
        Backend->>Backend: Find matching instances (page.search_for)
        Backend->>Backend: Extract ~35-char context snippet
    end

    Backend-->>Runtime: { resultados, hay_mas, siguiente_pagina, siguiente_offset }
    Runtime-->>Store: Batch match results
    Store->>SearchUI: Populate results list with page badges & snippets

    User->>SearchUI: Click search result item
    SearchUI->>Store: seleccionarResultado(item)
    Store->>SearchUI: Scroll PDF canvas to match coordinates [x0, y0, x1, y1]
    SearchUI->>User: Display active search highlight rectangle
```

## Open questions

- TBD (owner: TBD): Determine if search highlights should support regex matching in future releases.
