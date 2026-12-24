---
title: Document Viewer (PDF / DOCX / Web) — Data Model
owner: TBD
sources:
  - backend/core/gestor_archivos.py
  - backend/documento/docx_engine.py
  - backend/documento/gestor_documento_rpc.py
  - backend/documento/gestor_documento_lectura.py
  - backend/documento/historial_pdf.py
  - web/src/engines/pdf/types.ts
  - web/src/engines/visor/types.ts
  - web/src/types/bridge.d.ts
verified: ed42828
status: current
---

# Data model

The Document Viewer coordinates document metadata, persistent reading progress and page geometries (`biblioteca.json`), user voice favorites (`favoritos.json`), book-specific pronunciation and theater rules (`libros_reglas.json`), and temporary disk conversion caches. Coordinates are represented in standard PDF point space (72 points per inch), scaled by dynamic zoom multipliers on the frontend canvas.

```mermaid
erDiagram
    BIBLIOTECA_ENTRY ||--o{ PAGINA_LAYOUT : contains
    BIBLIOTECA_ENTRY ||--o| SEGMENTACION_CONFIG : configures
    PAGINA_LAYOUT ||--o{ CORTE_VERTICAL : defines
    PAGINA_LAYOUT ||--o{ LIMITE_HORIZONTAL : defines
    PAGINA_LAYOUT ||--o{ ZONA_EXCLUIDA : defines

    PAGINA_DATA ||--o{ ORACION_PDF : segments
    ORACION_PDF ||--o{ PALABRA_PDF : contains

    BOOK_RULES ||--o| TEATRO_BOOK_RULES : contains
    BOOK_RULES ||--o| DICCIONARIO_BOOK_RULES : contains

    BIBLIOTECA_ENTRY {
        string ruta PK
        int ultima_pagina
    }

    SEGMENTACION_CONFIG {
        boolean usarBloquesNativos
        float sensibilidadSalto
        boolean detectarSangria
    }

    PAGINA_LAYOUT {
        string pagina_idx PK
        float width
        float height
        float escala
        int canvasWidth
        int canvasHeight
        boolean limitesHManual
        boolean configuradaManualmente
        boolean autoDetectado
    }

    CORTE_VERTICAL {
        float x
        float yMin
        float yMax
    }

    LIMITE_HORIZONTAL {
        string columna_idx PK
        float y_top
        float y_bottom
    }

    ZONA_EXCLUIDA {
        float x0
        float y0
        float x1
        float y1
    }

    PAGINA_DATA {
        int pagina_idx PK
        int total_paginas
        float ancho_pagina_pdf
        float alto_pagina_pdf
        float factor_zoom
        string imagen_base64
    }

    ORACION_PDF {
        int index PK
        string texto
        string personaje
        string voz
    }

    PALABRA_PDF {
        string texto
        float bbox_x0
        float bbox_y0
        float bbox_x1
        float bbox_y1
        string tipo_script
    }

    BOOK_RULES {
        string book_filename PK
    }
```

## Data dictionary

| Entity.field | Type | Meaning | Valid values | Units / precision | Written by |
|---|---|---|---|---|---|
| `biblioteca.json[ruta]` | `string` (Key) | Canonical normalized path of the document on local disk. | Valid absolute path | — | `pdfDocumentoEngine.ts:guardarEstadoPaginaActual` |
| `biblioteca.json[ruta].ultima_pagina` | `integer` | Last active 0-indexed page viewed by the user. | `0 <= ultima_pagina < total_paginas` | Page index (0-based) | `backend/core/gestor_archivos.py:guardar_progreso_libro` |
| `biblioteca.json[ruta].layouts[page].cortesV` | `array` | List of vertical cut lines separating reading columns. | Array of `number` or `{ x, yMin, yMax }` | Points (72 DPI), `x >= 0` | `pdfDocumentoEngine.ts:guardarEstadoPaginaActual` |
| `biblioteca.json[ruta].layouts[page].limitesH` | `object` | Mapping from column index (`"0"`, `"1"`, …) to vertical reading bounds `[yTop, yBottom]`. | Tuple `[number, number]` where `0 <= yTop < yBottom <= height` | Points (72 DPI) | `pdfDocumentoEngine.ts:guardarEstadoPaginaActual` |
| `biblioteca.json[ruta].layouts[page].zonasExcluidas` | `array` | List of bounding boxes `[x0, y0, x1, y1]` excluded from text extraction and speech. | Array of 4-element float tuples | Points (72 DPI) | `visorEventosDrag.ts:eliminarZonaExcluidaEnIndice` |
| `biblioteca.json[ruta].segmentacion.usarBloquesNativos` | `boolean` | Whether segmentation relies on PyMuPDF native block boundaries. | `true`, `false` | Boolean | `pdfDocumentoEngine.ts:construirSegmentacionActual` |
| `biblioteca.json[ruta].segmentacion.sensibilidadSalto` | `number` | Sensitivity slider controlling editorial line break detection. | `0.0 <= val <= 1.0` | Unitless ratio | `pdfDocumentoEngine.ts:construirSegmentacionActual` |
| `biblioteca.json[ruta].segmentacion.detectarSangria` | `boolean` | Whether paragraph indentation triggers sentence breaks. | `true`, `false` | Boolean | `pdfDocumentoEngine.ts:construirSegmentacionActual` |
| `favoritos.json` | `string[]` | Ordered list of pinned favorite voice IDs for RAM pre-loading. | Valid voice IDs | String identifiers | `backend/core/gestor_archivos.py:guardar_lista_favoritos` |
| `libros_reglas.json[book].diccionario` | `object` | Per-book phonetic pronunciation and term replacement rules. | Map of term to replacement string | String key/value | `backend/core/gestor_archivos.py:guardar_reglas_libro` |
| `libros_reglas.json[book].teatro` | `object` | Per-book character voice assignments and theater mode activation status. | `{ actors: Record<string, string>, active: boolean }` | Structured JSON | `backend/core/gestor_archivos.py:guardar_reglas_libro` |
| `palabra.tipo_script` | `string | null` | Typographic vertical alignment indicator for footnotes/math. | `'sup'`, `'sub'`, or `null` | Categorical | `backend/documento/gestor_documento_lectura.py:_clasificar_script_span` |

## Storage & Conversion Policies

- **Temporary PDF Conversion Cache**: Converted documents (Word `.docx`/`.doc`, eBooks `.epub`/`.fb2`, comics `.cbz`/`.cbr`, and images `.jpg`/`.png`/`.webp`/`.bmp`/`.tiff`) are cached in `temp_converted/` (`backend/documento/docx_engine.py:DIR_TEMP_CONVERTED`). The filename format is `{clean_name}_{hash16}.pdf`, where the 16-character MD5 hash is derived from `file_path + file_size + file_mtime`.
- **Comic Overrides**: Manual vignette/bubble edits are persisted in normalized `[0..1]` coordinates under `DIR_COMIC_OVERRIDES` (`backend/documento/comic_overrides.py`).
- **Conversion Reuse**: If a converted PDF file already exists in `temp_converted/` and has a size greater than 0 bytes, conversion is bypassed and the cached file is opened directly.

## Retention

- `biblioteca.json`: Kept permanently in user app directory; retains layout configurations and last-read page until manually removed by user.
- `favoritos.json`: Retained permanently until the user unpins favorite voices in the UI.
- `libros_reglas.json`: Retained permanently keyed by document filename.
- `temp_converted/`: Temporary PDFs remain on disk until explicit cleanup or OS temp directory purge; `TBD (owner: TBD)` on automatic size-based pruning policy.
- `historial_pdf.py` snapshots: Up to 15 snapshots are kept during an active editing session in a process-scoped temporary directory (`tempfile.mkdtemp(prefix="liraloud_undo_")`). All snapshots are purged on process exit via `atexit.register` or when opening a new document.
