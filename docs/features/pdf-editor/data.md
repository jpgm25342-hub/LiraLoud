---
title: PDF Interactive Editor & Shapes — Data Model
owner: TBD
sources:
  - backend/documento/gestor_documento_edicion_rpc.py
  - backend/documento/edicion_pdf/comun.py
  - backend/documento/elementos_pdf/comun.py
  - backend/documento/elementos_pdf/anotaciones.py
  - backend/documento/elementos_pdf/imagenes.py
  - backend/documento/historial_pdf.py
  - web/src/core/runtime/moverFigurasTypes.ts
  - web/src/engines/editor/types.ts
verified: 347c70e
status: current
---

# Data model

The PDF Interactive Editor manages editable text blocks, free-form text annotations, vector shapes, raster images, and disk-backed undo snapshots. Coordinates are translated between interactive browser canvas pixels and PDF points (72 points per inch).

```mermaid
erDiagram
    PDF_DOCUMENT ||--o{ PDF_PAGE : contains
    PDF_DOCUMENT ||--o{ UNDO_SNAPSHOT : tracks
    PDF_PAGE ||--o{ EDITABLE_BLOCK : detects
    PDF_PAGE ||--o{ PDF_ELEMENT : holds
    PDF_PAGE ||--o{ PDF_HIGHLIGHT : contains

    PDF_ELEMENT ||--o| FREETEXT_ANNOTATION : specializes
    PDF_ELEMENT ||--o| VECTOR_SHAPE : specializes
    PDF_ELEMENT ||--o| RASTER_IMAGE : specializes

    EDITABLE_BLOCK ||--o{ TEXT_SPAN : includes

    PDF_DOCUMENT {
        string file_path PK
        int page_count
        boolean is_closed
    }

    UNDO_SNAPSHOT {
        int seq_id PK
        string file_path FK
        string temp_snapshot_path
        int page_index
    }

    PDF_PAGE {
        int page_index PK
        float width_pts
        float height_pts
        int rotation_degrees
    }

    PDF_ELEMENT {
        string element_id PK
        string element_type
        int xref
        float bbox_x0
        float bbox_y0
        float bbox_x1
        float bbox_y1
    }

    FREETEXT_ANNOTATION {
        string text_content
        string font_family
        float font_size
        string text_color
    }

    VECTOR_SHAPE {
        string shape_type
        string stroke_color
        string fill_color
        float stroke_width
        float opacity
        string vertices_json
    }

    RASTER_IMAGE {
        int image_index
        float rotation_angle
        boolean is_cropped_zone
    }

    EDITABLE_BLOCK {
        string block_id PK
        float bbox_x0
        float bbox_y0
        float bbox_x1
        float bbox_y1
        string combined_text
        boolean is_ocr
    }

    TEXT_SPAN {
        string text
        string font_name
        float font_size
        string color_hex
        boolean is_bold
        boolean is_italic
        boolean is_underline
    }

    PDF_HIGHLIGHT {
        string annot_id PK
        string color_hex
        string quad_points
        string extracted_text
    }
```

## Data dictionary

| Entity.field | Type | Meaning | Valid values | Units / precision | Written by |
|---|---|---|---|---|---|
| `PDF_ELEMENT.element_id` | string | Frontend element identifier | `img-{xref}`, `freetext-{xref}`, `figura-{xref}` | Alphanumeric string | `elementos_pdf/` & frontend stores |
| `PDF_ELEMENT.element_type` | string | Category of movable/resizable PDF element | `'imagen'`, `'freetext'`, `'figura'` | Enum string | `elementos_pdf/comun.py` |
| `PDF_ELEMENT.xref` | integer | PyMuPDF internal object reference ID | $> 0$ | Integer | PyMuPDF engine |
| `PDF_ELEMENT.bbox` | float[4] | Normalized visual bounding box `[x0, y0, x1, y1]` in visible page space | $x_0 < x_1, y_0 < y_1$ | PDF Points ($1/72$ inch) | `edicion_pdf/`, `elementos_pdf/` |
| `VECTOR_SHAPE.shape_type` | string | Vector geometry primitive | `'rect'`, `'circle'`, `'arrow'`, `'line'` | Enum string | `figurasPdfEngine.ts`, `anotaciones.py` |
| `VECTOR_SHAPE.stroke_color` | string | Stroke outline hex color | `#RRGGBB` format | Hex color string | `figurasPdfEngine.ts:actualizarEstiloToolbarFiguras` |
| `VECTOR_SHAPE.fill_color` | string / null | Interior fill color or transparent | `#RRGGBB` or `null` | Hex or null | `figurasPdfEngine.ts:actualizarEstiloToolbarFiguras` |
| `VECTOR_SHAPE.stroke_width` | float | Thickness of border line | $1.0 \le w \le 20.0$ | Points | User selection in UI toolbar |
| `VECTOR_SHAPE.opacity` | float | Shape transparency alpha factor | $0.0 \le \alpha \le 1.0$ | Normalized decimal | Default $1.0$ in `crear_figura_pdf_rpc` |
| `RASTER_IMAGE.rotation_angle` | float | Image rotation angle relative to page | Arbitrary angle in degrees | Degrees (float) | `elementos_pdf/imagenes.py:rotar_imagen` |
| `UNDO_SNAPSHOT.temp_snapshot_path` | string | Temporary disk path of document backup | `.../liraloud_undo_*/snap_*.pdf` | File path | `backend/documento/historial_pdf.py:registrar_snapshot` |
| `EDITABLE_BLOCK.is_ocr` | boolean | Whether text block was derived from OCR word lines rather than digital PDF streams | `true`, `false` | Boolean | `edicion_pdf/editor.py:_construir_bloque_ocr` |

## Coordinate systems

Coordinate transformations between visual browser screen representation and persistent PDF files follow strict mathematical rules defined in `web/src/engines/herramientas/pdfEditorUtilsEngine.ts` and `backend/documento/elementos_pdf/comun.py`:

1. **Screen Canvas Space (`px`)**:
   - Origin `(0, 0)` is at the top-left of the DOM viewer wrapper (`#pdf-crop-wrapper`).
   - Position incorporates canvas offsets (`offsetLeft`, `offsetTop`) and zoom scale factor $S = \text{baseEscala} \times \text{nivelZoomPDF}$.
2. **PDF Point Space (`pt`)**:
   - Standard PDF typographical points where $1 \text{ pt} = 1/72 \text{ inch}$.
   - Projection formula from Canvas to PDF:
     $$X_{\text{pdf}} = \frac{X_{\text{canvas}} - \text{originX}}{S}, \quad Y_{\text{pdf}} = \frac{Y_{\text{canvas}} - \text{originY}}{S}$$
   - Projection formula from PDF to Canvas:
     $$X_{\text{canvas}} = \text{originX} + X_{\text{pdf}} \times S, \quad Y_{\text{canvas}} = \text{originY} + Y_{\text{pdf}} \times S$$
3. **Rotation & CropBox Derotation**:
   - PDFs with intrinsic page rotation ($90^\circ, 180^\circ, 270^\circ$) use `page.rotation_matrix` and `page.derotation_matrix` in PyMuPDF (`elementos_pdf/comun.py:_rect_a_visible`) to ensure visual bounding boxes align with physical display orientation.

## Money rules

N/A. This feature does not handle currency or financial calculations.

## Retention

- **In-Memory History**: Undo snapshots are capped at `MAX_SNAPSHOTS = 15` per document key (`backend/documento/historial_pdf.py:MAX_SNAPSHOTS`). Older snapshots are purged automatically using FIFO.
- **Disk Cleanup**: Temp folders prefixed with `liraloud_undo_` are created in system temp (`tempfile.mkdtemp`). An `atexit` hook in `historial_pdf.py` invokes `limpiar_todo_historial_pdf()` to clean up residual temporary files when the Python process terminates.
- **PDF File Retention**: Changes are committed directly to the opened PDF file either incrementally or via full save replacement (`.tmp` atomic move via `shutil.move`).

## See also

[README](README.md) · [States](states.md) · [Flows](flows.md) · [Architecture: C4 Containers](../../architecture/c4-containers.md)
