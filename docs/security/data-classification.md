---
title: Data classification
owner: TBD
sources:
  - backend/core/gestor_archivos.py
  - backend/audio/voice_downloader.py
  - backend/ia/rag_module/nucleo.py
  - backend/ia/fts_store.py
  - backend/documento/ocr_engine.py
  - backend/estudio/gestor_notas.py
  - backend/core/logger_config.py
  - .gitignore
verified: ed42828
status: current
---

# Data classification

This document classifies all data types handled, processed, and persisted by LiraLoud on the local Windows desktop system and across external network boundaries.

Because LiraLoud is an assistive reading and research tool, it processes user-owned documents, annotations, study notes, synthetic audio waveforms, search indices, and external API credentials. Data is classified according to four sensitivity tiers: **Public**, **Internal**, **Personal (PII)**, and **Restricted**.

## Classification Tiers

- **Public**: Data that carries no sensitivity or privacy risk; publicly downloadable models, phonetic abbreviation dictionaries, default settings, and application assets.
- **Internal**: Application-generated working state, document layout caches, full-text search indexes, reading telemetry, and diagnostic logs generated during execution.
- **Personal (PII)**: User-authored content, imported books/PDFs, highlighted study notes, exported audio files, and browsing context imported via the companion browser extension.
- **Restricted**: Sensitive secrets, credentials, API tokens, and private keys required to communicate with external AI and model hosting services.

## Data Inventory and Lifecycle

| Data Item | Classification | Storage Location | Accessible By | In Transit Protection | At Rest Protection | Retention Policy | Grounding |
|---|---|---|---|---|---|---|---|
| Cloud LLM API Keys (Gemini, Groq, OpenAI, DeepSeek, OpenRouter) | Restricted | `api_keys.json`, `ajustes_lectura.json` | Local OS user, Python backend | TLS 1.3 / HTTPS (outbound) | None (Plaintext JSON on local disk) | Retained until user modifies or deletes keys via UI | `backend/core/gestor_archivos.py:298-319`, `backend/ia/rag_module/proveedores.py:21-44` |
| Hugging Face Token | Restricted | `hf_token.json` | Local OS user, Python backend | TLS 1.3 / HTTPS (outbound) | None (Plaintext JSON on local disk) | Retained until user clears token (file deleted) | `backend/audio/voice_downloader.py:22-75` |
| Development / CI Tokens | Restricted | `.github_token`, `.hf_token`, `.env` | Local OS user | TLS 1.3 / HTTPS | None (Excluded from Git via `.gitignore`) | Managed by developer / operator | `.gitignore:5-11` |
| User Documents (PDF, EPUB, TXT) | Personal | User filesystem directories; imported copies in `temp_converted/` | Local OS user, PyMuPDF engine | N/A (Local file paths) or HTTPS if downloaded from web | None (Underlying filesystem permissions) | Persistent until user deletion; temp downloads persist in `temp_converted/` | `backend/estudio/servidor_extension.py:22-26`, `backend/documento/procesador_texto.py` |
| Study Notes & Extracted Quotes | Personal | `lira_notas/` (Markdown files with YAML front matter) | Local OS user, Python notes manager | N/A (Local storage) | None (Plaintext Markdown files) | Retained until user deletes notes or folders | `backend/estudio/gestor_notas.py:15-70` |
| Synthesized Audio Clips & Exported Files | Personal / Internal | Memory buffer (`AUDIO_STORE`), system temp directories, user exports | Local OS user, Media player | Loopback HTTP for extension audio preview (`/extension/karaoke/audio/<token>`) | None | Session-lived in memory; exported audio persisted on user selection | `backend/estudio/servidor_extension.py:435-455`, `backend/audio/motor_audio.py` |
| User Document Text Chunks & BM25 Index | Internal | `lira_db/fts_index.sqlite` (SQLite FTS5 + WAL) | Local OS user, SQLite driver | N/A (Local file) | None (Unencrypted SQLite database) | Retained indefinitely to accelerate document search | `backend/ia/fts_store.py:65-90` |
| Dense Vector Embeddings & Chat History | Internal | `lira_db/` (ChromaDB collections, `chat_history.json`, `token_stats.json`) | Local OS user, ChromaDB / DuckDB | Outbound HTTPS if cloud embedding is used | None (Unencrypted files on local disk) | Retained until user purges document vectors or chat history | `backend/ia/rag_module/nucleo.py:25-70` |
| OCR Word Boxes & Layout Caches | Internal | `lira_db/ocr_cache/` (JSON cache keyed by page MD5) | Local OS user, RapidOCR engine | N/A (Local file) | None (Plaintext JSON cache) | Retained indefinitely to avoid re-running OCR on identical pages | `backend/documento/ocr_engine.py:40-48` |
| Reading Library & History | Internal | `biblioteca.json`, `catalogo_biblioteca.json`, `cache_portadas/`, `favoritos.json` | Local OS user, Python runtime | N/A (Local file) | None (Plaintext JSON / image cache) | Retained across sessions until cleared by user | `backend/core/gestor_archivos.py:18-25`, `backend/estudio/gestor_biblioteca.py` |
| Translation Memory & Tutorial State | Internal | `traduccion_doc_memoria.json`, `tutorial_estado.json` | Local OS user, Python runtime | N/A (Local file) | None (Plaintext JSON) | Retained across sessions | `backend/documento/traduccion_pdf/memoria.py`, `backend/core/gestor_archivos.py:387-410` |
| Reading Preferences & Phonetic Rules | Public / Internal | `ajustes_lectura.json`, `abreviaturas.json`, `voz_default.json`, `teatro.json` | Local OS user, Extension sync | Loopback HTTP (`127.0.0.1:54321`) | None (Plaintext JSON) | Retained indefinitely | `backend/core/gestor_archivos.py:16-35`, `backend/estudio/servidor_extension.py:318-335` |
| Offline Voice & AI Models | Public | `piper_voices/`, `kokoro_models/`, `pocket_models/` | Local OS user, ONNX Runtime | HTTPS when downloading from Hugging Face | None (Pre-trained binary ONNX/PyTorch models) | Retained on disk until manually removed | `backend/audio/voice_downloader.py:100-150` |
| Diagnostic Application Logs | Internal | `app.log` (or `%LOCALAPPDATA%/LiraLoud/app.log`) | Local OS user, Python logger | N/A (Local file) | None (Rotating plaintext log file; API keys sanitized) | Retained via rotating handler (max 10 MB, 5 backups, `TBD (owner: TBD)`) | `backend/core/logger_config.py:45-75` |

## Data Flows and Boundaries

```mermaid
flowchart LR
    subgraph LocalHost["Local Desktop Workstation"]
        subgraph Storage["Persistent Filesystem"]
            keys["Restricted<br/>api_keys.json<br/>hf_token.json"]
            docs["Personal<br/>User Documents<br/>lira_notas/"]
            dbs["Internal<br/>lira_db/ (FTS5 & ChromaDB)<br/>ocr_cache/"]
            logs["Internal<br/>app.log (Sanitized)"]
        end

        subgraph Core["LiraLoud Runtime"]
            py["Python 3.10+ Backend"]
            wv["Preact SPA in WebView2"]
            server["Loopback Server<br/>127.0.0.1:54321"]
        end
    end

    subgraph External["External Network Boundaries"]
        ext["Companion Browser Extension"]
        hf["Hugging Face Hub (HTTPS)"]
        llm["Cloud LLMs (HTTPS)"]
    end

    keys -.->|"Reads credentials"| py
    docs <-->|"Reads/Writes"| py
    py <-->|"Maintains indices & caches"| dbs
    py -.->|"Writes sanitized logs"| logs
    py <-->|"In-process RPC"| wv

    ext -->|"POST /abrir (Personal/Public URLs)"| server
    server -->|"Dispatches to"| py

    py -->|"HTTPS + Bearer Token"| hf
    py -->|"HTTPS + API Key / Prompts"| llm
```

## Privacy Mode

LiraLoud supports a dedicated Privacy Mode (`backend/estudio/servidor_extension.py:537-555`):
- When Privacy Mode is active (`modo_privacidad = True`), cloud-based voice engines and cloud LLM dispatch are restricted.
- Document text is processed strictly with local offline components: Piper/Kokoro TTS models running on CPU/DirectML, local RapidOCR, and local Ollama inference (`127.0.0.1:11434`).
- No document text or prompts are dispatched across the internet to third-party cloud LLM APIs.

## Cross-Document References

- For authentication and secrets handling, see [Authentication and authorization](./auth.md).
- For threat analysis regarding data disclosure, see [Threat model](./threat-model.md).
- For system storage locations and container architecture, see [Containers (C4 level 2)](../architecture/c4-containers.md).
- For operational configuration file structures, see [Configuration](../operations/config.md).

## Open questions

- What exact log retention period and maximum disk size policy should be enforced for `app.log` in user installations? (owner: TBD)
- Should temporary converted documents in `temp_converted/` be automatically purged on application shutdown or after a fixed TTL? (owner: TBD)
- Does the project require an automated "Wipe all local user data" function (clearing `lira_db/`, `lira_notas/`, and all JSON config stores)? (owner: TBD)
