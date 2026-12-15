---
title: Feature — PDF Layout, OCR & Search data model
owner: TBD
sources:
  - backend/documento/ocr_engine.py
  - backend/documento/ocr_modelos.py
  - backend/documento/gestor_documento_layout_rpc.py
  - backend/documento/layout_cortes.py
  - backend/documento/buscador_pdf.py
  - web/src/core/runtime/buscadorOcrTypes.ts
verified: 347c70e
status: current
---

# Data model

The PDF Layout, OCR & Search subsystem manages cached OCR page extractions, persisted page layout partitions, dynamic model catalog availability, and paginated in-memory search match collections.

```mermaid
erDiagram
    DOCUMENT ||--o{ OCR_CACHE_ENTRY : caches_ocr
    DOCUMENT ||--o{ LAYOUT_CACHE_FILE : caches_layout
    LAYOUT_CACHE_FILE ||--o{ PAGE_LAYOUT : contains
    PAGE_LAYOUT ||--o{ VERTICAL_CUT : defines
    PAGE_LAYOUT ||--o{ EXCLUDED_ZONE : defines
    OCR_MODEL_INFO ||--o{ OCR_CACHE_ENTRY : processes_with
    DOCUMENT ||--o{ SEARCH_RESULT_ITEM : matches

    OCR_CACHE_ENTRY {
        int coord_version
        string modo_ocr
        string idioma_ocr
        json palabras
    }

    LAYOUT_CACHE_FILE {
        string document_fingerprint PK
        json pages_map
    }

    PAGE_LAYOUT {
        int page_number PK
        int columnas
        json cortes_v
        json limites_h
        json zonas_excluidas
        json estructura
    }

    VERTICAL_CUT {
        float cut_x
        float top_seed_y
        float bot_seed_y
    }

    EXCLUDED_ZONE {
        int x1
        int y1
        int x2
        int y2
    }

    OCR_MODEL_INFO {
        string id PK
        string nombre
        string carpeta
        boolean descargado
    }

    SEARCH_RESULT_ITEM {
        int pagina
        string frase
        float x0
        float y0
        float x1
        float y1
    }
```

## Data dictionary

| Entity.field | Type | Meaning | Valid values | Units / precision | Written by |
|---|---|---|---|---|---|
| `OCR_CACHE_ENTRY.coord_version` | `int` | Version format identifier for word bounding box normalization (`backend/documento/ocr_engine.py:49`). | Constant `2` | Integer | `ocr_engine.py:guardar_palabras_cache_ocr` |
| `OCR_CACHE_ENTRY.modo_ocr` | `string` | Execution profile used during character detection and recognition (`backend/documento/ocr_engine.py:270`). | `"rapido"`, `"precision"` | Discrete string | `ocr_engine.py:guardar_palabras_cache_ocr` |
| `OCR_CACHE_ENTRY.idioma_ocr` | `string` | Active language code for dictionary and recognition model (`backend/documento/ocr_engine.py:271`). | Catalog keys (`"latin"`, `"english"`, `"chinese"`, `"eslav"`, `"arabic"`, etc.) | Discrete string | `ocr_engine.py:guardar_palabras_cache_ocr` |
| `OCR_CACHE_ENTRY.palabras` | `List[Tuple]` | Extracted words with normalized coordinates and ordering index (`backend/documento/ocr_engine.py:272`). | Elements format: `(x0, y0, x1, y1, word_text, block_no, line_no, word_no)` | Points (float coordinate rect + strings/ints) | `ocr_engine.py:guardar_palabras_cache_ocr` |
| `LAYOUT_CACHE_FILE.document_fingerprint` | `string` | Truncated SHA-256 hash identifying file path, size, and modification timestamp (`backend/documento/gestor_documento_layout_rpc.py:43`). | 24-character hexadecimal string | Hex string | `gestor_documento_layout_rpc.py:_ruta_cache_layout` |
| `PAGE_LAYOUT.columnas` | `int` | Detected or overridden column count for the page (`backend/documento/gestor_documento_layout_rpc.py:202`). | Integer $\ge 1$ (typically 1 or 2) | Integer | `gestor_documento_layout_rpc.py:calcular_layout_pagina` |
| `PAGE_LAYOUT.cortes_v` | `List[Dict]` | Vertical splitting boundaries separating reading columns (`backend/documento/layout_cortes.py:45`). | Array of `{x, top_seed_y, bot_seed_y}` objects | Floating points | `layout_cortes.py:_detectar_cortes_por_palabras` |
| `PAGE_LAYOUT.limites_h` | `Dict[str, Tuple]` | Top and bottom horizontal content bounds for each column band (`backend/documento/layout_cortes.py:118`). | Mapping from column index string to `[min_y, max_y]` | Floating points | `layout_cortes.py:_calcular_limites_horizontales` |
| `PAGE_LAYOUT.zonas_excluidas` | `List[List[int]]` | Bounding boxes of images, figures, or tables excluded from linear text speech (`backend/documento/layout_engine.py:126`). | Array of `[x1, y1, x2, y2]` integer arrays | Pixel / point units | `layout_engine.py:analizar_layout_pagina` |
| `OCR_MODEL_INFO.id` | `string` | Unique language identifier in catalog (`backend/documento/ocr_modelos.py:27`). | `"latin"`, `"english"`, `"chinese"`, `"eslav"`, `"arabic"`, `"hindi"`, `"korean"`, `"greek"`, `"thai"` | Key | `ocr_modelos.py:CATALOGO_IDIOMAS_OCR` |
| `OCR_MODEL_INFO.descargado` | `boolean` | Flag indicating if ONNX model and character dictionary exist locally with sufficient file size (`backend/documento/ocr_modelos.py:82`). | `true`, `false` | Boolean | `ocr_modelos.py:modelo_ocr_descargado` |
| `SEARCH_RESULT_ITEM.pagina` | `int` | Zero-indexed page index where query match was detected (`backend/documento/buscador_pdf.py:53`). | $0 \le pagina < total\_paginas$ | Integer | `buscador_pdf.py:_recolectar_coincidencias_pagina` |
| `SEARCH_RESULT_ITEM.frase` | `string` | Contextual text snippet around match (~35 characters before and after) (`backend/documento/buscador_pdf.py:28`). | Snippet string with leading/trailing ellipsis | UTF-8 text | `buscador_pdf.py:_construir_snippet` |
| `SEARCH_RESULT_ITEM.coords` | `List[float]` | Bounding rectangle coordinates `[x0, y0, x1, y1]` for visual canvas highlight (`backend/documento/buscador_pdf.py:55`). | Non-negative floats | PDF page points | `buscador_pdf.py:_recolectar_coincidencias_pagina` |

## Storage paths and layout

- **OCR Cache Directory**: `lira_db/ocr_cache/ocr_<md5_16>_p<num_pagina>.json` (`backend/documento/ocr_engine.py:202`).
  - Stores single-page OCR extraction payloads with metadata (`coord_version`, `modo_ocr`, `idioma_ocr`, `palabras`).
- **Layout Cache Directory**: `cache_layout/<fingerprint_24>.json` (`backend/documento/gestor_documento_layout_rpc.py:41`).
  - Stores multi-page layout structures (`cortes_v`, `columnas`, `limites_h`, `zonas_excluidas`) keyed by page index string.
- **OCR Models Directory**: `lira_db/ocr_models/<idioma>/` (`backend/documento/ocr_modelos.py:22`).
  - Contains `rec.onnx` (recognition ONNX model) and `dict.txt` (character vocabulary map).
- **YOLO Layout Weights**: `layout_models/doclayout_yolo_docstructbench_imgsz1024.onnx` (`backend/documento/layout_engine.py:20`).
  - Read-only ONNX weight model for document layout segmentation.

## Open questions

- TBD (owner: TBD): Determine maximum cache size thresholds and cleanup routines for stale OCR and layout JSON files.
