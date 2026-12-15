---
title: Feature — PDF Layout, OCR & Search states
owner: TBD
sources:
  - backend/documento/gestor_documento_layout_rpc.py
  - backend/documento/ocr_modelos.py
  - backend/documento/buscador_pdf.py
  - web/src/components/ocr/ocrStore.ts
  - web/src/components/buscadorPdf/buscadorPdfStore.ts
verified: 347c70e
status: current
---

# States

The PDF Layout, OCR & Search subsystem exposes state machines governing OCR batch scanning jobs, on-demand language model downloads, and frontend search queries.

## OCR batch execution lifecycle

A batch OCR operation scans a user-defined range of pages in a background worker thread (`gestor_documento_layout_rpc.py:337`), streaming incremental page-level updates to the frontend HUD.

```mermaid
stateDiagram-v2
    [*] --> Idle
    Idle --> Scanning: eelEjecutarBatchOcr(start, end)
    Scanning --> Scanning: Page processed (notify progress)
    Scanning --> Cancelled: abortar_batch_ocr = True
    Scanning --> Completed: All pages processed in range
    Scanning --> Failed: Uncaught worker exception
    Cancelled --> Idle: Acknowledge dismissal
    Completed --> Idle: Acknowledge completion
    Failed --> Idle: Close HUD
```

### Transition table: OCR batch execution

| From | Event / trigger | Target | Guard / condition | Output / action | Source |
|---|---|---|---|---|---|
| `Idle` | `ejecutar_batch_ocr(inicio, fin)` | `Scanning` | Document open in `estado_app.doc` | Launch worker thread, reset abort flag, open HUD modal | `gestor_documento_layout_rpc.py:337` |
| `Scanning` | Page completed | `Scanning` | Current page $< fin$ and not aborted | Increment progress, invoke frontend progress callback | `gestor_documento_layout_rpc.py:375` |
| `Scanning` | User clicks cancel | `Cancelled` | User triggers `cancelar_batch_ocr` | Set `estado_app.abortar_batch_ocr = True` | `gestor_documento_layout_rpc.py:392` |
| `Scanning` | Range finished | `Completed` | All pages in range checked or OCR'd | Fire toast notification, refresh active view | `gestor_documento_layout_rpc.py:382` |
| `Scanning` | Document error / crash | `Failed` | I/O or OCR failure | Log warning, inform frontend HUD error state | `gestor_documento_layout_rpc.py:388` |

---

## OCR model download lifecycle

On-demand download for non-default multilingual OCR models from HuggingFace (`ocr_modelos.py:120`), accounting for strict privacy settings and fallback mechanisms.

```mermaid
stateDiagram-v2
    [*] --> Unchecked
    Unchecked --> ReadyLocal: Files exist & size valid
    Unchecked --> Downloading: Missing & Network allowed
    Unchecked --> FallbackDefault: Strict privacy mode ON
    Downloading --> ReadyLocal: Atomic download of rec.onnx + dict.txt
    Downloading --> FallbackDefault: Network timeout / download error
    ReadyLocal --> Inference: Load RapidOCR session
    FallbackDefault --> Inference: Load RapidOCR default model
```

### Transition table: OCR model lifecycle

| From | Event / trigger | Target | Guard / condition | Output / action | Source |
|---|---|---|---|---|---|
| `Unchecked` | Language selected | `ReadyLocal` | `modelo_ocr_descargado(lang) == True` | Return paths `(rec.onnx, dict.txt)` | `ocr_modelos.py:82` |
| `Unchecked` | Language selected | `FallbackDefault` | `modo_privacidad_estricta == True` | Skip remote call, log info, return `(None, None)` | `ocr_modelos.py:145` |
| `Unchecked` | Language selected | `Downloading` | Missing files and privacy not strict | Acquire `_download_lock`, stream `rec.onnx` and `dict.txt` to temp paths | `ocr_modelos.py:151` |
| `Downloading` | Download success | `ReadyLocal` | Both files valid and renamed atomically | Log ready status, return paths | `ocr_modelos.py:161` |
| `Downloading` | Download error | `FallbackDefault` | Network failure / corrupted payload | Remove temp files, log warning, fallback to default bundled model | `ocr_modelos.py:166` |

---

## In-document search engine lifecycle

Frontend state engine for user search queries inside `buscadorPdfStore.ts:EstadoMotorBuscador`.

```mermaid
stateDiagram-v2
    [*] --> idle
    idle --> buscando: User submits query
    buscando --> resultados: Results returned (len > 0)
    buscando --> vacio: No matches found
    buscando --> error: Backend RPC failure
    resultados --> buscando: Next page batch requested
    resultados --> idle: Query cleared
    vacio --> idle: Query cleared
    error --> idle: User dismisses error
```

### Transition table: In-document search

| From | Event / trigger | Target | Guard / condition | Output / action | Source |
|---|---|---|---|---|---|
| `idle` | Input submitted | `buscando` | Query length $\ge 1$ | Set spinner, call `eelBuscarTextoAvanzadoLegacy` | `web/src/components/buscadorPdf/buscadorPdfStore.ts:45` |
| `buscando` | Matches returned | `resultados` | `resultados.length > 0` | Populate results array, highlight first instance on canvas | `web/src/components/buscadorPdf/buscadorPdfStore.ts:60` |
| `buscando` | Empty matches | `vacio` | `resultados.length == 0` | Display "No results found" label | `web/src/components/buscadorPdf/buscadorPdfStore.ts:72` |
| `buscando` | Exception | `error` | RPC rejected | Display error banner | `web/src/components/buscadorPdf/buscadorPdfStore.ts:80` |
| `resultados` | Clear / Close | `idle` | Panel closed or input emptied | Clear canvas highlight rectangles | `web/src/components/buscadorPdf/buscadorPdfStore.ts:95` |

## Open questions

- TBD (owner: TBD): Determine if background OCR batch jobs should resume automatically if interrupted by application shutdown.
