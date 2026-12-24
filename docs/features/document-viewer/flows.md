---
title: Document Viewer (PDF / DOCX / Web) — Flows
owner: TBD
sources:
  - web/src/engines/herramientas/webReaderEngine.ts
  - web/src/engines/pdf/pdfDocumentoEngine.ts
  - web/src/engines/pdf/pdfCargaEngine.ts
  - web/src/engines/pdf/pdfCargaPreRender.ts
  - web/src/engines/visor/visorEventosDrag.ts
  - web/src/engines/visor/visorEventosClick.ts
  - backend/documento/gestor_documento_rpc.py
  - backend/documento/docx_engine.py
  - backend/estudio/web_reader.py
verified: ed42828
status: current
---

# Flows

This document details the sequences for opening multi-format documents (PDF, DOCX, web URL), the progressive two-phase page rendering and pre-rendering pipeline, interactive spatial manipulation (column cuts and exclusion zones), and word click speech synchronization.

## 1. Opening a Multi-Format Document (PDF, DOCX, Web URL)

Opening any supported document normalizes the file to a standard PDF via `docx_engine.py` or `web_reader.py`, loads it into PyMuPDF, restores reading progress from `biblioteca.json`, and displays the active page.

```mermaid
sequenceDiagram
    autonumber
    actor User
    participant Launcher as webReaderEngine.ts
    participant DocEng as pdfDocumentoEngine.ts
    participant RPC as gestor_documento_rpc.py
    participant Normalizer as docx_engine.py
    participant WebReader as web_reader.py
    participant Fitz as PyMuPDF (fitz)
    participant FileStore as gestor_archivos.py
    participant CargaEng as pdfCargaEngine.ts

    alt User Opens Local Document (PDF / DOCX / EPUB)
        User->>DocEng: abrirBuscador() / abrirDocumentoDesdeRuta()
        DocEng->>RPC: cargar_documento(ruta, tipoDoc)
        RPC->>Normalizer: preparar_documento_como_pdf(ruta)
        opt If DOCX / EPUB / Image
            Normalizer->>Normalizer: Convert or retrieve from temp_converted/
        end
        Normalizer-->>RPC: normalized_pdf_path
        RPC->>Fitz: fitz.open(normalized_pdf_path)
        RPC-->>DocEng: true (Document loaded)
    else User Imports Web URL
        User->>Launcher: ejecutarImportarURL(url)
        Launcher->>WebReader: importar_url_como_pdf(url)
        WebReader->>WebReader: Scrape HTML, clean DOM, render PDF
        WebReader-->>Launcher: { ok: true, ruta: pdf_path }
        Launcher->>DocEng: abrirDocumentoDesdeRuta(pdf_path, tipo="web")
        DocEng->>RPC: cargar_documento(pdf_path, "web")
        RPC->>Fitz: fitz.open(pdf_path)
        RPC-->>DocEng: true
    end

    DocEng->>FileStore: cargar_progreso_libro(ruta)
    FileStore-->>DocEng: { ultima_pagina, layouts, segmentacion }
    DocEng->>CargaEng: cargarPagina(pagina)
```

## 2. Progressive Two-Phase Page Rendering & Speculative Pre-Rendering

Pages render in two distinct phases: first, an immediate low-latency JPEG pixmap preview is drawn on the canvas, followed by full typographical parsing, RapidOCR (if needed), column sorting, and sentence segmentation. Once rendered, background workers pre-render the next page and pre-translate upcoming sentences.

```mermaid
sequenceDiagram
    autonumber
    actor User
    participant CargaEng as pdfCargaEngine.ts
    participant PreRender as pdfCargaPreRender.ts
    participant RPC as gestor_documento_rpc.py
    participant Lectura as gestor_documento_lectura.py
    participant TextProc as procesador_texto.py
    participant Canvas as HTML5 Canvas (Visor)

    User->>CargaEng: cargarPagina(pageNum)
    CargaEng->>CargaEng: Increment load token & cancel pending frames

    par Phase 1: Fast Preview Image
        CargaEng->>RPC: obtener_vista_rapida_pagina(pageNum)
        RPC->>RPC: Render 1.5x pixmap to JPEG base64
        RPC-->>CargaEng: { imagen, ancho_img, alto_img, total_paginas }
        CargaEng->>Canvas: Draw base preview image immediately
        CargaEng->>Canvas: Remove 'canvas-sin-imagen' class
    and Phase 2: Full Typographic / OCR & Sentence Data
        CargaEng->>RPC: obtener_pagina_data(pageNum, cortesV, limitesH, dict, ...)
        RPC->>Lectura: _obtener_palabras_pagina_con_ocr(pageNum)
        opt If scanned or forced OCR
            Lectura->>Lectura: RapidOCR pipeline / cache lookup
        end
        Lectura-->>RPC: palabras_raw with bbox & sub/superscript flags
        RPC->>TextProc: organizar_palabras_con_cortes_y_limites(palabras, cortesV, limitesH)
        RPC->>TextProc: procesar_oraciones_de_palabras(palabras_ordenadas)
        RPC-->>CargaEng: { oraciones, palabras, zoom, ancho_pagina_pdf, alto_pagina_pdf }
    end

    CargaEng->>Canvas: Render active sentence reading guide & karaoke overlays
    CargaEng->>CargaEng: Unblock navigation controls

    opt Speculative Lookahead
        CargaEng->>PreRender: programarPreRenderizadoYPreTraduccion(pageNum + 1)
        PreRender->>RPC: Background pre-render next page pixmap
        PreRender->>PreRender: Pre-translate upcoming sentences into cache
    end
```

## 3. Spatial Layout Editing: Column Cuts, Horizontal Bounds & Exclusion Zones

Users interact with page geometry by dragging column divider handles, setting top/bottom reading bounds, or creating exclusion zones to ignore unwanted content like headers or figure captions.

```mermaid
sequenceDiagram
    autonumber
    actor User
    participant Canvas as Visor Canvas (DOM)
    participant Drag as visorEventosDrag.ts
    participant Geom as visorGeometriaPure.ts
    participant State as visorRuntime / pdfState
    participant DocEng as pdfDocumentoEngine.ts
    participant FileStore as gestor_archivos.py

    alt Dragging Vertical Column Cut (CorteV)
        User->>Canvas: MouseDown near vertical cut line (within 18px)
        Canvas->>Drag: manejarMouseDown(event)
        Drag->>Geom: detectarHitCorteV(x, y, zoom, cortesV)
        Geom-->>Drag: { tipo: 'V', index: colIdx }
        Drag->>State: sincronizarEstadoEngine({ arrastre: { tipo: 'V', index } })
        User->>Canvas: MouseMove (Drag to new X position)
        Drag->>Canvas: Redraw canvas with updated guide line position
        User->>Canvas: MouseUp
        Drag->>State: Commit new corteV coordinate
        Drag->>DocEng: guardarEstadoPaginaActual()
        DocEng->>FileStore: guardar_progreso_libro(ruta, pag, memoriaLayout)
    else Creating Exclusion Zone (Alt + Drag)
        User->>Canvas: Alt + MouseDown on canvas
        Canvas->>Drag: manejarMouseDownZonaExcluida(event)
        Drag->>State: set creandoZonaExcluida = true, puntoInicio = {pdfX, pdfY}
        loop MouseMove
            User->>Canvas: Drag diagonal box
            Drag->>State: update zonaExcluidaTemp rect
            Drag->>Canvas: Redraw semi-transparent red exclusion box
        end
        User->>Canvas: MouseUp
        Drag->>State: Push new box to zonasExcluidas array
        Drag->>DocEng: guardarEstadoPaginaActual()
        DocEng->>FileStore: guardar_progreso_libro(ruta, pag, memoriaLayout)
        Drag->>Canvas: Reload page data excluding words inside box
    end
```

## 4. Word-Level Click Speech Synchronization

Clicking any recognized word on the canvas immediately synchronizes speech playback to begin reading from that exact sentence and word location.

```mermaid
sequenceDiagram
    autonumber
    actor User
    participant Canvas as Visor Canvas (DOM)
    participant Click as visorEventosClick.ts
    participant Runtime as visorRuntime.ts
    participant TTS as Audio TTS Engine

    User->>Canvas: Single click on rendered word
    Canvas->>Click: manejarClick(event)
    Click->>Runtime: leerPalabraHoverVisor()
    Runtime-->>Click: target_word_obj { texto, bbox }
    Click->>Runtime: buscarOracionPorGeometriaVisorLegacy(target_word_obj)
    Runtime-->>Click: sentence_index
    Click->>Runtime: detenerAudioGuillotinaVisorLegacy()
    Click->>TTS: reproducirSecuenciaVisorLegacy(sentence_index)
    TTS->>TTS: Start speech synthesis from sentence_index
    TTS->>Canvas: Update karaoke highlighting on clicked word
```
