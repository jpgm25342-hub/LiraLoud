---
title: Study Notes, Extractions & Screen Capture — Data Model
owner: TBD
sources:
  - backend/estudio/gestor_notas.py
  - backend/estudio/gestor_extracciones.py
  - backend/estudio/captura_pantalla.py
  - web/src/components/notas/types.ts
  - web/src/core/runtime/capturaTypes.ts
verified: 347c70e
status: current
---

# Data Model

The study notes, extractions, and screen capture subsystem uses a file-based storage architecture. Notes are stored as plain Markdown (`.md`) files with YAML frontmatter inside a configurable Obsidian-compatible vault directory (`lira_notas/`). Visual snippet extractions are stored as raster PNG files paired with a JSON metadata index file (`extracciones.json`) inside `lira_capturas/`.

## Entity-Relationship Diagram

```mermaid
erDiagram
    VAULT_DIR ||--o{ BOOK_DIR : contains
    BOOK_DIR ||--o{ CATEGORY_DIR : contains
    CATEGORY_DIR ||--o{ NOTE_MARKDOWN : contains

    NOTE_MARKDOWN {
        string id PK
        string titulo
        string libro
        int pagina
        string clasificacion
        string fecha_creacion
        string fecha_modificacion
        string ruta_relativa
        string ruta_absoluta
        string contenido
    }

    CAPTURAS_INDEX ||--o{ EXTRACTION_ENTRY : indexes
    EXTRACTION_ENTRY ||--|| PNG_ASSET : references

    EXTRACTION_ENTRY {
        string id PK
        string ruta_pdf
        string libro_nombre
        int pagina
        string titulo
        string archivo FK
        string fecha
        string data_url
    }

    SCREEN_CAPTURE_TEMP {
        string ruta PK
        string titulo
        int timestamp
    }
```

## Data Dictionary

### Note Entities (`lira_notas/`)

Stored hierarchically on disk as `{vault_dir}/{book_sanitized}/{category_sanitized}/{title_sanitized}.md` (`backend/estudio/gestor_notas.py:notas_guardar`).

| Field | Type | Meaning | Valid values | Units / precision | Written by |
|---|---|---|---|---|---|
| `id` | string | Normalized file basename without extension | Non-empty alphanumeric string | — | `gestor_notas.py:parsear_archivo_md` |
| `titulo` | string | User-provided or auto-generated note title | Any sanitized string | — | `web/src/components/notas/notasCrud.ts` |
| `libro` | string | Associated book or document name | Name of book or `"General"` | — | `web/src/components/notas/NotaRapidaPanel.tsx` |
| `pagina` | integer | Associated PDF page index (1-based in UI/frontmatter) | `>= 1` | integer | `web/src/components/notas/notasCoreState.ts` |
| `clasificacion` | string | Topic category or tag (e.g., General, Examen, Cita) | Sanitized folder name | — | `web/src/components/notas/notasCoreState.ts` |
| `fecha_creacion` | string | Initial creation timestamp | `YYYY-MM-DD HH:MM:SS` | 1 second | `backend/estudio/gestor_notas.py` |
| `fecha_modificacion` | string | Last modification timestamp | `YYYY-MM-DD HH:MM:SS` | 1 second | `backend/estudio/gestor_notas.py` |
| `ruta_relativa` | string | Relative path from vault root with forward slashes | Relative path | — | `backend/estudio/gestor_notas.py` |
| `ruta_absoluta` | string | Absolute path to markdown file on disk | Valid Windows / POSIX path | — | `backend/estudio/gestor_notas.py` |
| `contenido` | string | Markdown body content following YAML frontmatter block | Free-form Markdown text | — | `web/src/components/notas/NotasEditor.tsx` |

### Extraction Entities (`lira_capturas/`)

Indexed in `lira_capturas/extracciones.json` (`backend/estudio/gestor_extracciones.py:ARCHIVO_INDICE_CAPTURAS`).

| Field | Type | Meaning | Valid values | Units / precision | Written by |
|---|---|---|---|---|---|
| `id` | string | Unique extraction ID | `cap_{timestamp}_{uuid6}` | unique string | `backend/estudio/gestor_extracciones.py` |
| `ruta_pdf` | string | Absolute path to the source PDF document | Absolute file path or empty | — | `backend/estudio/gestor_extracciones.py` |
| `libro_nombre` | string | Base name of the source PDF document | String | — | `backend/estudio/gestor_extracciones.py` |
| `pagina` | integer | Zero-based page index where visual crop occurred | `>= 0` | integer | `web/src/components/capturaExtraccion/capturaOverlayEngine.ts` |
| `titulo` | string | Title or caption assigned to the extraction | String or default `"Captura Pág. X"` | — | `web/src/components/capturaExtraccion/CapturaGuardarModal.tsx` |
| `archivo` | string | PNG file name on disk inside `lira_capturas/` | `{id}.png` | — | `backend/estudio/gestor_extracciones.py` |
| `fecha` | string | Creation timestamp | `YYYY-MM-DD HH:MM:SS` | 1 second | `backend/estudio/gestor_extracciones.py` |
| `data_url` | string (runtime) | Base64-encoded `data:image/png;base64,...` data URL for UI display | Valid PNG data URL | — | Generated dynamically in `obtener_capturas_libro` |

### Desktop Screen Snips (`temp_converted/`)

| Field | Type | Meaning | Valid values | Units / precision | Written by |
|---|---|---|---|---|---|
| `ruta` | string | Path to generated single-page PDF containing screen snippet | `temp_converted/captura_{timestamp}.pdf` | — | `backend/estudio/captura_pantalla.py` |
| `titulo` | string | Generated snip title | `"Captura de Pantalla {timestamp}"` | — | `backend/estudio/captura_pantalla.py` |
| `ok` | boolean | Outcome status flag | `true` or `false` | — | `backend/estudio/captura_pantalla.py` |

## Retention

- **Notes (`lira_notas/`)**: Permanent storage by default. Deletion occurs only when the user explicitly triggers note removal via the UI (`backend/estudio/gestor_notas.py:notas_eliminar`), which removes the `.md` file and recursively cleans up empty parent category and book directories up to the vault base.
- **Extractions (`lira_capturas/`)**: Permanent storage by default. Deleting an extraction via `eliminar_captura_extraccion(id_captura)` deletes the image file from disk and updates `extracciones.json`.
- **Screen Captures (`temp_converted/`)**: Ephemeral storage. Saved under `temp_converted/` which is subject to session cleanups or manual cleanup (retention policy: TBD, owner: TBD).

## Open questions

- `OQ-DATA-01`: Should notes metadata support multi-tag arrays in YAML frontmatter rather than a single `clasificacion` directory level? (owner: TBD)
- `OQ-DATA-02`: Should extractions index support bidirectional links or embedding directly into Markdown notes via standard `![[cap_...png]]` Obsidian wikilinks? (owner: TBD)

## See also

- [Feature Overview](./README.md)
- [States](./states.md)
- [Flows](./flows.md)
- [Data Classification](../../security/data-classification.md)
