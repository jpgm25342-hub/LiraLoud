---
title: Containers (C4 level 2)
owner: TBD
sources:
  - app_principal.pyw
  - backend/core/http_server.py
  - backend/core/webview_bridge.py
  - backend/core/version.py
  - backend/core/actualizador.py
  - backend/core/actualizador_rpc.py
  - backend/estudio/servidor_extension.py
  - backend/ia/rag_module/nucleo.py
  - backend/ia/fts_store.py
  - web/src/main.tsx
  - web/src/AppModals.tsx
  - web/index.html
verified: cf3bf22
status: current
---

# Containers

LiraLoud runs as a single desktop process on Windows 10/11 (`app_principal.pyw:1-167`), combining a native Python runtime host and an embedded Chromium/Edge WebView2 presentation layer. Inside this process, background worker threads handle audio pre-rendering, speech synthesis, OCR, layout detection, and an HTTP receiver loop for the companion browser extension. Persistent storage is divided into SQLite databases, local vector stores, and structured JSON configuration files on disk.

```mermaid
flowchart TB
    user(["Desktop User<br/>[User]"])
    companionExt["Companion Browser Extension<br/>[External Chromium Extension]<br/>(liraloud-extension)"]

    subgraph appBoundary["LiraLoud Desktop Application Host (LiraLoud.exe / Python 3.10+)"]
        subgraph uiContainer["Frontend Presentation Layer"]
            spa["Single Page Application<br/><i>Preact 10, TypeScript, Nano Stores, LazyModalSlot</i><br/>Mounted in Edge WebView2 via LiraHttpServer"]
        end

        subgraph bridgeLayer["Inter-Process Bridge"]
            bridge["Bidirectional RPC Bridge<br/><i>pywebview js_api (puente_webview)</i><br/>Window API evaluation"]
        end

        subgraph backendContainer["Python Core Runtime & Services"]
            dispatcher["RPC Dispatcher & App State<br/><i>backend/core/ (estado_global, LiraHttpServer)</i>"]
            audioSubsystem["Audio Synthesis & Streaming Engine<br/><i>backend/audio/ (Kokoro, Pocket, Piper, Kitten, VITS)</i>"]
            docSubsystem["Document, OCR & Comic Engine<br/><i>backend/documento/ (PyMuPDF, RapidOCR, RT-DETR)</i>"]
            aiSubsystem["RAG & LLM Subsystem<br/><i>backend/ia/ (LiraRAG, Hybrid Search)</i>"]
            extServer["Extension Listener Server<br/><i>backend/estudio/servidor_extension.py</i><br/>HTTP ThreadingHTTPServer (Port 54321)"]
        end

        subgraph storageContainer["Local Persistence Layer (Disk)"]
            ftsDb[("Lexical Search Index<br/><i>SQLite FTS5 + BM25 (WAL Mode)</i><br/>lira_db/fts_index.sqlite")]
            vectorDb[("Vector Embeddings Store<br/><i>ChromaDB DuckDB/Parquet</i><br/>lira_db/")]
            jsonStore[("Config & Session Store<br/><i>JSON files</i><br/>ajustes, api_keys, biblioteca")]
            notesStore[("Study Notes & Clips Store<br/><i>JSON files</i><br/>lira_notas/")]
        end
    end

    extServiceOllama["Local Ollama Service<br/>[External Daemon]<br/>127.0.0.1:11434"]
    extCloudAPIs["Cloud AI Providers<br/>[External HTTPS REST]<br/>Gemini, Groq, OpenAI, DeepSeek"]

    user -->|"Interacts with UI"| spa
    spa <-->|"Native RPC calls & events via window.pywebview.api"| bridge
    bridge <-->|"Method dispatch"| dispatcher

    companionExt -->|"POST /abrir, /ping (HTTP loopback)"| extServer
    extServer -->|"Injects document URI / triggers UI focus"| dispatcher

    dispatcher --> audioSubsystem
    dispatcher --> docSubsystem
    dispatcher --> aiSubsystem

    docSubsystem -->|"Indexes text chunks"| ftsDb
    aiSubsystem -->|"BM25 lexical queries"| ftsDb
    aiSubsystem -->|"Dense vector queries"| vectorDb
    dispatcher -->|"Reads & writes settings/library"| jsonStore
    dispatcher -->|"Reads & writes notes/extractions"| notesStore

    aiSubsystem -->|"Inference & embeddings"| extServiceOllama
    aiSubsystem -->|"Streaming prompts"| extCloudAPIs
```

## Container Decomposition

| Container | Technology | Responsibility | Code Location | Deployed As |
|---|---|---|---|---|
| Single Page Application (UI) | Preact 10, TypeScript, Vite, Nano Stores | Renders document viewers (PDF canvas, Comic/Manga mode, text editor), audio karaoke playback controls, RAG assistant panels, `ActualizadorModal`, `CreditosModal` (SBOM), and `LazyModalSlot` dynamic modal chunks | `web/src/main.tsx`, `web/src/AppModals.tsx`, `web/index.html` | Static assets with Vite manual chunks served by `LiraHttpServer` into Edge WebView2 |
| Local Asset Server (`LiraHttpServer`) | Python `wsgiref` + `ThreadingMixIn` + `bottle` | Serves SPA ES modules and CSS on loopback with TCP backlog 128, `SO_EXCLUSIVEADDRUSE` Windows port-hijack guard, and no-cache headers | `backend/core/http_server.py:72-120` | In-process local WSGI server bound to `127.0.0.1` |
| pywebview Bridge | Python `puente_webview`, Win32 Edge WebView2 | Exposes Python RPC methods dynamically onto `window.pywebview.api` and pushes JavaScript evaluations to the UI (legacy `window.eel` and `web/js/` runtimes retired) | `backend/core/webview_bridge.py:27-118` | In-process Python bridge object attached to `webview.create_window` |
| RPC Dispatcher & Core State | Python 3.10+ | Centralizes global runtime state (`estado_app`), handles thread-safe coordination, routes UI events to domain engines, and manages in-app auto-updates (`actualizador.py`, `actualizador_rpc.py`) | `backend/core/estado_global.py`, `backend/core/actualizador.py`, `backend/core/actualizador_rpc.py`, `app_principal.pyw:40-85` | In-process Python controller |
| Audio Synthesis Engine | Kokoro-82M (ONNX), Pocket-TTS, Piper ONNX, Kitten TTS 2, Coqui VITS, MMS-TTS, Windows OneCore, Edge TTS | Generates speech audio chunks, manages multi-threaded pre-rendering worker pools, and streams audio data to the player | `backend/audio/motor_audio/`, `backend/audio/tts/registry.py` | In-process multi-threaded background worker pool |
| Document Processing Engine | PyMuPDF (fitz), DocLayout-YOLO (ONNX), RT-DETR INT8 (ONNX), RapidOCR (ONNX) | Extracts structured text from PDFs/DOCX/EPUB/FB2/CBZ/CBR, computes reading orders, detects comic vignettes/bubbles via RT-DETR, performs local OCR, and handles visual page annotations | `backend/documento/` | In-process Python processing pipelines |
| RAG & AI Subsystem | LiraRAG, ChromaDB, SQLite FTS5, LLMProviderFactory | Executes hybrid search (BM25 + vector similarity), manages context windows, and interfaces with local Ollama or cloud LLMs | `backend/ia/rag_module/nucleo.py:17-80`, `backend/ia/fts_store.py:65-120` | In-process AI reasoning modules |
| Extension Listener Server | Python `http.server.ThreadingHTTPServer` | Listens on `127.0.0.1:54321` to receive documents, web page captures, and audio synthesis requests from the companion browser extension | `backend/estudio/servidor_extension.py:17-55` | In-process daemon thread listening on loopback interface |
| Persistent Lexical Store | SQLite 3 FTS5, WAL journal mode | Stores raw document text chunks, metadata, and BM25 token statistics for offline lexical full-text search | `backend/ia/fts_store.py:65-110` | SQLite database file (`lira_db/fts_index.sqlite`) |
| Persistent Vector Store | ChromaDB (DuckDB / Parquet backend) | Stores dense embeddings for semantic document search and cross-document research queries | `backend/ia/rag_module/nucleo.py:27-40` | Directory on disk (`lira_db/`) |
| JSON Configuration & Data Store | Structured JSON files | Persists user reading preferences, bookmarks, library catalogs, custom prompt templates, and cloud API keys | `backend/core/gestor_archivos.py` | Local disk files (`ajustes_lectura.json`, `api_keys.json`, etc.) |

## Cross-Document References

- For high-level system context and external actors, see [System context (C4 level 1)](./c4-context.md).
- For binary generation and PyInstaller packaging, see [Deployment](./deployment.md).
- For performance requirements and resource limits, see [Non-functional requirements](./nfr.md).
- For configuration file schemas and variables, see [Configuration](../operations/config.md).
- For security boundaries and credential handling, see [Authentication and credentials](../security/auth.md).
- For error codes and logging behavior, see [Errors](../operations/errors.md).

## Open questions

- Should the SQLite FTS5 database and ChromaDB vector store be consolidated into a unified hybrid database (e.g. SQLite with `sqlite-vec` extension) to reduce disk footprint? (owner: TBD)
- Does the `ThreadingHTTPServer` listening on port `54321` require rate limiting or an authentication token to prevent unauthorized local loopback requests from non-browser processes? (owner: TBD)
- How should memory consumption be capped when users open massive PDF files (>1,000 pages) concurrently with ONNX model inference? (owner: TBD)
