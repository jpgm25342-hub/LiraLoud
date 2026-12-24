---
title: Glossary
owner: TBD
sources:
  - app_principal.pyw
  - backend/core/webview_bridge.py
  - backend/core/gestor_archivos.py
  - backend/estudio/servidor_extension.py
  - backend/audio/tts/registry.py
  - backend/documento/ocr_engine.py
  - backend/ia/rag_module/nucleo.py
  - backend/ia/traductor.py
verified: cf3bf22
status: current
---

# Glossary

Canonical domain terms used across LiraLoud's architecture and feature documentation.

| Term | Meaning | Not to be confused with | In code |
|---|---|---|---|
| **Abreviaturas Dictionary** | Rule set expanding acronyms and domain abbreviations into spoken phonetic text before TTS synthesis, automatically generating punctuation and accent variants. | UI localization bundles (`web/src/i18n/locales/`) | `abreviaturas.json`, `backend/documento/procesador_texto.py`, `web/src/components/diccionario/` |
| **Ajustes Sync** | Bidirectional synchronization pipeline connecting Preact settings controls, Nanostores (`$ajustes`), and `ajustes_lectura.json` over the WebView2 RPC bridge. | In-memory backend state (`estado_global.py`) | `web/src/store/ajustesSync.ts`, `backend/core/gestor_archivos.py` |
| **Annotation Baking (`bake`)** | PyMuPDF operation that flattens PDF annotations and highlights directly into the page content stream so they become static graphics on export. | Interactive PDF editing (`pdf-editor`) | `backend/documento/gestor_documento_export_rpc.py` |
| **App Shell** | Persistent desktop SPA frame, top bar, sidebars, launcher, and loading watchdog hosting all LiraLoud features. | Native Windows window host (`app_principal.pyw`) | `web/src/main.tsx`, `web/src/components/shell/` |
| **Argos Translate** | Offline neural machine translation engine powered by local CTranslate2 models and Stanza tokenization, used as the offline fallback in hybrid translation. | Cloud translators (Google GTX, MyMemory) | `backend/ia/traductor.py` |
| **Atajos Engine** | Centralized keyboard shortcut router intercepting global key combos outside editable inputs and dispatching feature actions. | Browser default shortcuts | `web/src/engines/herramientas/atajosEngine.ts`, `atajos.json` |
| **Audio Pre-baking / Pastelería (`fuerza_laboral` / Cola del Horno)** | Multi-threaded background TTS synthesis pipeline that pre-generates upcoming audio segments into a cache before playback reaches them. | Batch audiobook export (`export-studio`) | `backend/audio/motor_audio/` |
| **Biblioteca (Online Library)** | In-app Netflix-style catalog modal querying Gutendex, Open Library, Internet Archive, and MangaDex, with chapter PDF assembly and cover caching. | Local reading history (`biblioteca.json`) | `backend/estudio/gestor_biblioteca.py`, `web/src/components/biblioteca/BibliotecaModal.tsx` |
| **Biblioteca JSON** | Persistent per-document reading catalog storing last read page, layout geometry (`cortesV`, `limitesH`, `zonasExcluidas`), and segmentation settings. | Favorites list (`favoritos.json`) | `biblioteca.json`, `backend/core/gestor_archivos.py` |
| **Comic / Manga Mode** | Specialized visual reading mode using RT-DETR INT8 ONNX vignette/bubble detection, R→L & L→R reading order, vignette editor sub-dock, and animated sequence playback. | Standard PDF text-layer narration | `backend/documento/comic_engine.py`, `web/src/engines/comic/` |
| **Companion Browser Extension** | Separate external Chromium/Edge extension (`liraloud-extension`, tracked outside this repo) sending web pages and PDF URLs to LiraLoud over local HTTP loopback `127.0.0.1:54321`. | Built-in Web Reader engine (`webReaderEngine.ts`) | `backend/estudio/servidor_extension.py`, `backend/estudio/extension_mirror.py` |
| **ComputeBudget / RamBudgetManager** | Global Horno synthesis concurrency coordinator (`cloud_io`, `local_heavy`, `local_light` pools with dynamic ONNX thread scaling) and dynamic RAM LRU manager (18% RAM bounded 768–2560 MB) preventing CPU oversubscription and OOM. | Hybrid TTS Router (`registry.py`) | `backend/audio/tts/compute_budget.py` |
| **Cortes Verticales (`cortesV`)** | Vertical dividing lines placed on a PDF canvas to split multi-column layouts into ordered reading columns. | Horizontal column limits (`limitesH`) | `backend/documento/layout_cortes.py`, `web/src/engines/pdf/pdfLayoutCortesEngine.ts` |
| **CropBox Derotation** | Coordinate matrix conversion mapping between rotated PDF page space and visible display orientation during element editing. | Canvas zoom scaling | `backend/documento/edicion_pdf/`, `web/src/engines/visor/visorGeometriaPure.ts` |
| **DocLayout-YOLO** | ONNX vision model performing document layout segmentation to detect text blocks, titles, tables, headers, footers, and figures to exclude. | RapidOCR (character recognition) | `backend/documento/layout_engine.py`, `layout_models/` |
| **Edge WebView2** | Embedded Chromium rendering host managed by `pywebview` on Windows to display the Preact SPA (`web/index.html`). | Standalone Chrome/Edge browser running the Companion Extension | `app_principal.pyw`, `backend/core/webview_bridge.py` |
| **Export Studio** | Subsystem converting documents into multi-track MP3/WAV audiobooks, plain text, or sliced/baked PDFs while enforcing single-job export locks. | Live streaming TTS playback (`audio-tts`) | `backend/audio/exportador_audio.py`, `backend/audio/pistas_exporter.py`, `web/src/components/exportadorMP3/` |
| **FreeText Annotation** | Native PDF `/FreeText` annotation object inserted as an editable standalone text box in the PDF editor. | In-place PDF content-stream text replacement | `backend/documento/edicion_pdf/`, `web/src/engines/herramientas/cuadroTextoEngine.ts` |
| **FTS5 Store** | Local SQLite full-text search database (`lira_db/fts_index.sqlite`) running in WAL mode for deterministic, offline BM25 lexical retrieval. | ChromaDB dense vector store (`./lira_db`) | `backend/ia/fts_store.py` |
| **GestorTraduccionHibrida** | Multi-tier translation orchestrator cascading across Google GTX, Google Dict, MyMemory, and offline Argos Translate with MD5 disk caching. | UI internationalization (`web/src/i18n/`) | `backend/ia/traductor.py`, `traducciones_cache.json` |
| **Hybrid TTS Router** | Hardware-aware dispatcher selecting and routing across local neural TTS engines (Kokoro, Pocket-TTS, Piper, Kitten TTS 2, Coqui VITS, MMS-TTS, OneCore) and optional Edge TTS. | Phase 0 RAG Router | `backend/audio/tts/registry.py`, `backend/audio/motor_audio/` |
| **Incremental Save** | PyMuPDF save strategy appending edits to the end of a PDF file, falling back to full atomic `.tmp` replacement when `NEEDS_FULL_SAVE` is required. | Undo snapshot cloning (`historial_pdf.py`) | `backend/documento/gestor_documento_edicion_rpc.py` |
| **In-App Auto-Updater (`Actualizador`)** | Built-in release checker and installer launcher querying GitHub Releases API over whitelisted HTTPS hosts, verifying `sha256sums.txt` before atomic `os.replace`, and respecting `modo_privacidad_estricta`. | Manual GitHub browser download | `backend/core/actualizador.py`, `backend/core/actualizador_rpc.py`, `web/src/components/actualizador/` |
| **Karaoke Sync / Highlighting** | Real-time word- or sentence-level visual highlighting synchronized with TTS audio progression across PDF coordinates or LiraAI chat spans (`.ia-k-palabra`). | Persistent PDF highlight annotations (`study-notes`) | `web/src/engines/audio/`, `web/src/engines/liraAIAudioEngine.ts` |
| **LazyModalSlot** | Preact dynamic import wrapper deferring heavy modal bundle loading until the corresponding Nanostore open-state atom becomes true. | Static top-level modal imports | `web/src/components/common/LazyModalSlot.tsx`, `web/src/AppModals.tsx` |
| **Learning Mode (`Aprendizaje Dual`)** | Bilingual playback mode narrating each sentence in its source language followed immediately by its translated speech. | Translation-only playback | `web/src/engines/audio/karaokeTraduccion.ts` |
| **LiraHttpServer** | Custom multi-threaded WSGI asset server for pywebview with TCP backlog 128, no-cache headers, and Windows `SO_EXCLUSIVEADDRUSE` port-hijack protection. | Companion Extension HTTP Server (`127.0.0.1:54321`) | `backend/core/http_server.py` |
| **Límites Horizontales (`limitesH`)** | Per-column top and bottom bounds excluding repeating headers and footers from text extraction and narration. | Excluded rectangular zones (`zonasExcluidas`) | `backend/documento/layout_cortes.py`, `web/src/engines/visor/` |
| **LiraAI / LiraRAG** | Integrated AI research assistant combining offline SQLite FTS5 BM25 search and ChromaDB vector embeddings with cloud LLMs or local Ollama models. | Standalone dictionary or translation lookup | `backend/ia/rag_module/`, `web/src/components/liraAI/` |
| **Master Sample Rate (`sr_maestro`)** | Target audio sample rate (e.g., 22,050 Hz or 24,000 Hz) to which heterogeneous TTS outputs are resampled during multi-track audiobook export. | Individual neural TTS engine native rate | `backend/audio/exportador_audio.py`, `backend/audio/pistas_exporter.py` |
| **Phase 0 Router** | Query-complexity dispatcher inside LiraRAG routing prompts to predefined academic templates, dynamic sub-question decomposition, or direct passage retrieval. | LLM provider factory (`provider_factory.py`) | `backend/ia/rag_module/` |
| **Pywebview Bridge (`puente_webview`)** | Bidirectional RPC layer registering Python functions (`@eel.expose` / `@puente_webview.expose`) onto `window.pywebview.api` for the Preact SPA. | Localhost HTTP Extension Server (`127.0.0.1:54321`) | `backend/core/webview_bridge.py`, `web/src/core/webviewBridge.ts`, `web/src/types/bridge.d.ts` |
| **RAM Safety Cushion (`COLCHON_RAM_LIBRE_MB`)** | Minimum 1,536 MB (1.5 GB) free system RAM reserve enforced before preloading favorite TTS voices at startup; omitted voices load on demand and trigger a UI toast notice. | `LIMITE_VOCES_RAM` (max 3 Piper voices in RAM) | `backend/audio/tts/compute_budget.py`, `web/src/core/bootstrap/bootstrapRamNotice.ts` |
| **RapidOCR** | Local ONNX Runtime OCR engine using PaddleOCR models to extract text and word-level bounding boxes from scanned PDF pages. | DocLayout-YOLO (layout segmentation) | `backend/documento/ocr_engine.py`, `backend/documento/ocr_modelos.py` |
| **Raycasting (Layout)** | Geometric projection algorithm tracing vertical gutters between text columns until hitting layout obstacles to place `cortesV`. | Visual PDF shape drawing | `backend/documento/layout_cortes.py` |
| **Reciprocal Rank Fusion (RRF)** | Hybrid retrieval scoring formula (`1 / (60 + rank)`) merging SQLite FTS5 BM25 rankings with ChromaDB vector similarity rankings. | Single-index lexical or vector search | `backend/ia/rag_module/` |
| **RedactingApiKeyFilter** | Logging filter scrubbing query parameters such as `?key=...` before writing entries to `app.log`. | Secret storage (`api_keys.json`) | `backend/core/logger_config.py` |
| **SafeRotatingFileHandler** | Windows-hardened log rotation handler preventing `WinError 32` file-locking failures during log rollover. | Python stdlib `RotatingFileHandler` | `backend/core/logger_config.py` |
| **Shadow-Baseline Safe Save** | Atomic PDF save guard comparing against a shadow baseline copy to prevent silent corruption or unintended data loss during in-place edits. | Incremental Save | `backend/documento/guardado_seguro.py` |
| **Sifu Tutorial Hub** | Vertical modular onboarding hub providing audio-synced interactive lessons across LiraLoud features. | Legacy linear welcome modal | `web/src/engines/tutorial/tutorialHub.ts`, `web/src/components/tutorial/TourGuia.tsx` |
| **Strict Privacy Mode (`modo_privacidad_estricta`)** | Application setting disabling outbound cloud LLM, cloud translation, and online voice/model download requests to enforce offline-only operation. | Windows firewall / OS network settings | `backend/core/estado_global.py`, `web/src/store/appStore.ts` |
| **System Media Transport Controls (SMTC)** | Native Windows media API integration exposing hardware play/pause keys, OS media overlay metadata, and audio ducking. | In-app toolbar playback buttons | `backend/audio/media_control.py` |
| **Theater Mode (`Modo Teatro`)** | Multi-voice dramatic reading mode parsing dialogue speakers (e.g., `Character: line`) and assigning distinct TTS voices and prosody per actor. | Single-voice standard narration | `teatro.json`, `web/src/components/teatro/` |
| **Tienda Ollama** | In-app manager for discovering, pulling, and sizing local Ollama LLM and GGUF embedding models against detected hardware. | Voice Store (`tiendaVoces`) | `backend/ia/ollama_store.py`, `web/src/components/tiendaOllama/` |
| **Track Slicing Mode (`corte_modo`)** | Partitioning strategy for exported audiobooks and PDFs: single file (`unico`), page count (`pagina`), heading/TOC (`seccion`), or max duration (`duracion`). | PDF layout column cuts (`cortesV`) | `backend/audio/pistas_exporter.py`, `backend/documento/gestor_documento_export_rpc.py` |
| **Translation Memory (`traduccion_doc_memoria.json`)** | Persistent per-document source-to-target translation cache used by In-Place PDF Translation to maintain terminology consistency. | General translation cache (`traducciones_cache.json`) | `backend/documento/traduccion_pdf/memoria.py` |
| **Two-Phase Page Rendering** | Progressive viewer strategy displaying an immediate 1.5x pixmap preview (`obtener_vista_rapida_pagina`) while full text extraction and OCR resolve asynchronously. | Batch background OCR | `backend/documento/gestor_documento_lectura.py`, `web/src/engines/pdf/pdfCargaEngine.ts` |
| **Warm Café Design System** | LiraLoud's visual token system built on a 60% warm paper/café surface, 30% espresso ink/controls, and 10% interactive green accent balance. | Individual browser default styles | `design/system.md`, `web/css/` |
| **xref** | PDF internal cross-reference integer identifying an indirect object inside PyMuPDF (`fitz`). | Visual page number (1-based) | `backend/documento/elementos_pdf/` |
| **Zen Mode (`modo-minimalista`)** | Distraction-free reading mode hiding surrounding chrome and reparenting playback controls into collapsible floating drawers. | Fullscreen browser F11 | `web/src/engines/herramientas/zenModeEngine.ts`, `web/src/components/zenPaneles/` |
| **Zonas Excluidas** | User- or model-defined rectangular masks excluding images, margins, or sidebars from OCR, text extraction, and audio narration. | Horizontal column limits (`limitesH`) | `web/src/engines/visor/visorZonasRenderer.ts`, `backend/documento/layout_engine.py` |
