---
title: Feature — Translation, Dictionary & Theater Mode
owner: TBD
sources:
  - backend/ia/traductor.py
  - backend/estudio/servicios_rpc/traduccion_busqueda.py
  - backend/documento/traduccion_pdf/**
  - backend/documento/gestor_documento_traduccion_rpc.py
  - backend/core/gestor_archivos.py
  - backend/documento/procesador_texto.py
  - web/src/components/diccionario/**
  - web/src/components/teatro/**
  - web/src/components/traduccion/**
  - web/src/core/runtime/traduccionDocRuntime.ts
  - web/src/engines/audio/karaokeTraduccion.ts
  - web/src/components/config/configTraduccionStore.ts
verified: ed42828
status: current
---

# Feature — Translation, Dictionary & Theater Mode

The Translation, Dictionary & Theater Mode feature provides bilingual learning overlays, an abbreviation substitution dictionary, and dramatic multi-voice roleplay playback for books and dialogue-rich documents.

## Purpose & Users

- **Bilingual Readers & Language Learners**: Read foreign language documents with live translated subtitles synchronized with audio playback, or hear dual-readings (original sentence followed by translated sentence) across a searchable **133-language selector** (`SelectorIdiomaTraduccion.tsx`, `idiomasTraduccionCatalog.ts`) with offline Argos catalog (`IDIOMAS_ARGOS_CODES`) and Strict Privacy Mode filtering.
- **Document Translators (In-Place PDF & Comic)**: Translate PDF pages and comic speech bubbles directly inside the document (`traduccion_pdf/motor.py`, `comic_motor.py`) while preserving typography, color palette, and layout, backed by persistent translation memory (`traduccion_doc_memoria.json`).
- **Academic, Technical & Domain Specialists**: Expand domain-specific acronyms, technical terms, and complex abbreviations into phonetic or descriptive spoken forms before TTS synthesis runs, scoped globally or per-book (`DiccionarioTerminos.tsx`).
- **Audiobook & Play Enthusiasts**: Assign distinctive synthetic character voices to detected dramatis personae (e.g., `Hamlet:`, `Narrador:` in `dos_puntos` mode) or paint character ranges directly on text/bubbles via **Theater Brush Marking Mode** (`TeatroMarcajeBar.tsx`, `teatroMarcajeStore.ts`), with live voice switching and obra switching (`teatroStore.ts`).

## Components (C4 level 3)

```mermaid
flowchart TB
    subgraph Frontend["Frontend Client (web/src)"]
        KaraokeTrad["karaokeTraduccion.ts<br/>(Dual & Solo Pipeline)"]
        ConfigTrad["configTraduccionStore.ts<br/>(Subtitle Overlay UI)"]
        DiccStore["diccionarioStore.ts & UI<br/>(Acronyms & Sections)"]
        TeatroStore["teatroStore.ts & UI<br/>(Casting & Book Compilation)"]
        TeatroEngine["teatroLibroEngine.ts<br/>(Dialogue & Character Parser)"]
        TradDocUI["traduccionDocStore.ts & UI<br/>(In-Place PDF Translation)"]
    end

    subgraph BackendBridge["Eel RPC Layer (backend)"]
        TradRPC["traduccion_busqueda.py<br/>(traducir_texto_backend,<br/>pretraducir_bloque_paginas)"]
        DocTradRPC["gestor_documento_traduccion_rpc.py<br/>(traducir_documento_pagina,<br/>iniciar_traduccion_documento_batch)"]
        GestorArchivos["gestor_archivos.py<br/>(cargar/guardar diccionario,<br/>teatro, reglas_libro)"]
        TextoProc["procesador_texto.py<br/>(aplicar_reemplazos,<br/>_aplicar_teatro_a_texto)"]
    end

    subgraph TranslationCore["Translation Engine (backend/ia/traductor.py)"]
        GestorTrad["GestorTraduccionHibrida<br/>(Memory Cache & Pacing)"]
        ArgosEngine["Argos Translate<br/>(Local CTranslate2 / Stanza)"]
        CloudFallbacks["Cloud APIs<br/>(Google GTX / Dict / MyMemory)"]
    end

    subgraph PDFTranslation["In-Place PDF Engine (backend/documento/traduccion_pdf)"]
        TradPDFMotor["motor.py<br/>(Two-Phase Atomic Mutation)"]
        TradPDFCtx["contexto.py & geometria.py<br/>(YOLO Layout & Adaptive Font)"]
    end

    subgraph Storage["Persistent Files (.json)"]
        TradCache[("traducciones_cache.json")]
        TeatroDB[("teatro.json")]
        AbrevDB[("abreviaturas.json")]
        LibrosReglas[("libros_reglas.json")]
    end

    KaraokeTrad --> ConfigTrad
    KaraokeTrad -->|"Eel RPC"| TradRPC
    ConfigTrad -->|"Eel RPC"| TradRPC
    DiccStore -->|"Eel RPC"| GestorArchivos
    TeatroStore --> TeatroEngine
    TeatroStore -->|"Eel RPC"| GestorArchivos
    TeatroEngine --> TextoProc
    TradDocUI -->|"Eel RPC"| DocTradRPC

    TradRPC --> GestorTrad
    DocTradRPC --> TradPDFMotor
    TradPDFMotor --> TradPDFCtx
    TradPDFMotor --> GestorTrad
    GestorArchivos --> TeatroDB
    GestorArchivos --> AbrevDB
    GestorArchivos --> LibrosReglas

    GestorTrad --> TradCache
    GestorTrad --> ArgosEngine
    GestorTrad --> CloudFallbacks
    TextoProc --> AbrevDB
    TextoProc --> TeatroDB
    TextoProc --> LibrosReglas
```

| Component | Responsibility | Source Path |
|---|---|---|
| `GestorTraduccionHibrida` | Hybrid translation orchestrator handling local in-memory cache, debounced disk write to `traducciones_cache.json`, online rate-limiting (40ms pacing), network cooldowns (20s), and fallback cascading between Cloud and Argos Translate. | `backend/ia/traductor.py:GestorTraduccionHibrida` |
| `traduccion_busqueda.py` | Exposes Eel RPC endpoints `traducir_texto_backend`, `pretraducir_bloque_paginas` (multi-threaded page pre-translation pool), `obtener_catalogo_idiomas_traduccion`, and `limpiar_cache_traducciones`. | `backend/estudio/servicios_rpc/traduccion_busqueda.py:traducir_texto_backend` |
| `karaokeTraduccion.ts` | Frontend audio-synchronized translation driver supporting dual-mode playback (`reproducirModoAprendizajeDual`), translation-only TTS (`reproducirModoSoloTraduccion`), and lookahead queue baking (`programarHornoProactivo`). | `web/src/engines/audio/karaokeTraduccion.ts:reproducirModoAprendizajeDual` |
| `configTraduccionStore.ts` | Nanostores controller managing floating subtitle positioning, line height, word gap spacing, active karaoke word highlighting, and translation settings persistence. | `web/src/components/config/configTraduccionStore.ts:mostrarSubtituloTraduccion` |
| `diccionarioStore.ts` & `diccionarioSecciones.ts` | Store and business logic for section-based acronym management, automatic punctuation and accent variant generation, order persistence, and per-book dictionary isolation. | `web/src/components/diccionario/diccionarioStore.ts:abrirDiccionario`, `web/src/components/diccionario/diccionarioSecciones.ts:toggleSeccionDiccionario` |
| `teatroStore.ts` & `teatroLibroEngine.ts` | Dramatic script compiler detecting dialogue prefixes (e.g. `Character: dialogue`), mapping characters to voice models and pitch/rate parameters, and compiling page-level theatrical interventions. | `web/src/components/teatro/teatroStore.ts:compilarLibroTeatroPagina`, `web/src/components/teatro/teatroLibroEngine.ts:detectarPersonajeEnTextoTeatro` |
| `procesador_texto.py` | Server-side text normalizer applying structural filtering, abbreviation expansion, and theatrical character voice detection (`_aplicar_teatro_a_texto`) before TTS synthesis. | `backend/documento/procesador_texto.py:aplicar_reemplazos` |
| `gestor_archivos.py` | Persistent storage bridge for reading and saving `abreviaturas.json`, `teatro.json`, and `libros_reglas.json`. | `backend/core/gestor_archivos.py:cargar_diccionario`, `backend/core/gestor_archivos.py:cargar_diccionario_teatro` |
| `traduccion_pdf/` (`contexto.py`, `geometria.py`, `motor.py`) | In-place PDF translation engine: paragraph context reconstruction, DocLayout-YOLO column/exclusion filtering, anti-overlap bounding box & bidirectional adaptive font sizing, and two-phase atomic page mutation via `edicion_pdf`. | `backend/documento/traduccion_pdf/motor.py:traducir_pagina_pdf`, `backend/documento/traduccion_pdf/motor.py:traducir_rango_paginas_pdf` |
| `gestor_documento_traduccion_rpc.py` | Exposes Eel RPCs `traducir_documento_pagina`, `iniciar_traduccion_documento_batch` (range/all in background thread with undo snapshot), and `cancelar_traduccion_documento`. | `backend/documento/gestor_documento_traduccion_rpc.py:traducir_documento_pagina` |
| `TraduccionDocumentoSeccion.tsx` & `traduccionDocStore.ts` | Sidebar (`#details-traduccion-main`) and Zen (`#zen-details-traduccion`) UI separated from Real-Time Translation by a `--ui-accent-warm` divider, with page, range (`TraduccionRangoModal.tsx`), and all-pages (`TraduccionProgresoModal.tsx`) controls, wired via `traduccionDocRuntime.ts` and `traduccionDocPure.ts` (23 `trad-doc-*` i18n keys across 10 locales). | `web/src/components/traduccion/TraduccionDocumentoSeccion.tsx`, `web/src/components/traduccion/traduccionDocStore.ts:$traduccionDocState` |

## Depends on / used by

- **Uses**:
  - [Audio & TTS Playback](../audio-tts/README.md): Receives synthesized voice assignments from Theater mode and coordinates translated subtitle timing with `dspAudioPiper`.
  - [Document Viewer](../document-viewer/README.md): Supplies active document page text and triggers pre-translation background threads upon page turns.
  - `backend/documento/edicion_pdf`: Reused for paragraph grouping, font metrics, text reflow, surgical redaction, and safe PDF saving during in-place document translation.
  - `backend/documento/layout_engine.py`: Provides DocLayout-YOLO ONNX page layout analysis (columns `cortesV` and excluded figure/formula zones) with safe fallback.
  - `backend/core/estado_global.py`: Shared app state (`estado_app`) for `modo_privacidad_estricta` and `abortar_pretraduccion`.
  - `argostranslate` & `stanza`: Local neural machine translation using CTranslate2 models.
- **Used by**:
  - [Audio & TTS Playback](../audio-tts/README.md): Expands text abbreviations via `procesador_texto.py` before audio oven pre-rendering.
  - [Study Notes](../study-notes/README.md): Captures translated snippets and vocabulary terms.
  - Shell Settings: Provides configuration for translation language pairs and strict offline mode.

## Open questions

- `TBD (owner: TBD)`: Strategy for dynamic automatic downloading of non-English language pairs for Argos Translate without triggering unexpected broadband consumption.

## See also

[Data](data.md) · [States](states.md) · [Flows](flows.md) · [Security Auth](../../security/auth.md) · [Errors](../../operations/errors.md)
