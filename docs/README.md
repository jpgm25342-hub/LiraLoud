# LiraLoud — Architecture Documentation

LiraLoud is a local-first Windows desktop reader, PDF editor, and AI study studio combining a Python backend, an Edge WebView2 Preact SPA, local neural TTS/OCR engines, and hybrid offline-plus-cloud RAG. Every document below is grounded directly in the codebase and lists the exact source files it describes.

## Start here

- [Project README](../README.md) — High-level overview, screenshots, and quick start.
- [Local setup](operations/local-setup.md) — Install prerequisites, run the Python + Vite stack, and execute checks locally.
- [Glossary](glossary.md) — Canonical definitions for domain terms used across code and docs.
- [System context (C4 Level 1)](architecture/c4-context.md) → [Containers (C4 Level 2)](architecture/c4-containers.md) — High-level boundaries, runtime containers, storage engines, and external systems.
- [Deployment](architecture/deployment.md) — PyInstaller packaging, Inno Setup Windows installer, and release build pipeline.
- [Non-functional requirements](architecture/nfr.md) — Grounded runtime constraints, concurrency bounds, and open SLO/capacity questions.

## Features

| Feature | What it does | Detailed docs |
|---|---|---|
| [audio-tts](features/audio-tts/README.md) | Local neural & Windows TTS playback (Kokoro, Pocket-TTS, Piper, Kitten TTS 2, Coqui VITS, MMS-TTS, OneCore), RAM-aware preloading & `ComputeBudget`, audio pre-baking, Karaoke sync, voice downloads, and Windows SMTC. | [Data](features/audio-tts/data.md) · [States](features/audio-tts/states.md) · [Flows](features/audio-tts/flows.md) |
| [document-viewer](features/document-viewer/README.md) | Multi-format PDF/DOCX/EPUB/FB2/CBZ/CBR/web loading, Comic & Manga Mode, Online Library (Biblioteca), two-phase progressive page rendering, and spatial canvas zones. | [Data](features/document-viewer/data.md) · [States](features/document-viewer/states.md) · [Flows](features/document-viewer/flows.md) |
| [pdf-ocr-search](features/pdf-ocr-search/README.md) | DocLayout-YOLO layout segmentation, raycasting column cuts, RapidOCR scanned-page extraction/caching, and paginated in-document search. | [Data](features/pdf-ocr-search/data.md) · [States](features/pdf-ocr-search/states.md) · [Flows](features/pdf-ocr-search/flows.md) |
| [pdf-editor](features/pdf-editor/README.md) | Interactive PDF text editing, FreeText boxes, vector shapes/figures, element dragging/resizing, incremental saves, and snapshot undo/redo. | [Data](features/pdf-editor/data.md) · [States](features/pdf-editor/states.md) · [Flows](features/pdf-editor/flows.md) |
| [ai-rag](features/ai-rag/README.md) | LiraAI research assistant, hybrid RAG (SQLite FTS5 BM25 + ChromaDB RRF), cloud LLM providers, local Ollama store, and spoken AI responses. | [Data](features/ai-rag/data.md) · [States](features/ai-rag/states.md) · [Flows](features/ai-rag/flows.md) |
| [study-notes](features/study-notes/README.md) | Obsidian-compatible Markdown notes (`lira_notas/`), PDF highlight extractions, Win32 multi-monitor screen capture, and local voice dictation. | [Data](features/study-notes/data.md) · [States](features/study-notes/states.md) · [Flows](features/study-notes/flows.md) |
| [translation-theater](features/translation-theater/README.md) | Hybrid live translation, In-Place PDF Translation with 133-language selector & translation memory, abbreviation dictionary, and multi-voice Theater Mode dialogue reading. | [Data](features/translation-theater/data.md) · [States](features/translation-theater/states.md) · [Flows](features/translation-theater/flows.md) |
| [export-studio](features/export-studio/README.md) | Batch MP3/WAV audiobook synthesis with FFmpeg resampling, track slicing, plain-text export, and baked/sliced PDF export. | [Data](features/export-studio/data.md) · [States](features/export-studio/states.md) · [Flows](features/export-studio/flows.md) |
| [tutorial](features/tutorial/README.md) | Sifu Vertical Tutorial Hub (M1–M9, 29 submodules, M8 comic demos), `onCueChange` storyboard sync, dual persistence, and 10-language i18n. | [Data](features/tutorial/data.md) · [States](features/tutorial/states.md) · [Flows](features/tutorial/flows.md) |
| [shell-settings](features/shell-settings/README.md) | App Shell bootstrap, In-App Auto-Updater, Credits SBOM modal, RAM preload notice, Nanostores settings sync, Zen Mode DOM reparenting, 10-language i18n, global keyboard shortcuts, and Warm Café theme tokens. | [Data](features/shell-settings/data.md) · [States](features/shell-settings/states.md) · [Flows](features/shell-settings/flows.md) |

## Decisions

No ADRs have been recorded yet. Create the first decision record under `docs/adr/0001-<title>.md` using `/skill:architecture-docs adr <title>`.

## Operations and security

- **Operations**: [Local setup](operations/local-setup.md) · [Test catalog](operations/test-catalog.md) · [Deploy and rollback](operations/deploy-and-rollback.md) · [Configuration](operations/config.md) · [Errors](operations/errors.md)
- **Security**: [Authentication & trust model](security/auth.md) · [Data classification](security/data-classification.md) · [Threat model (STRIDE)](security/threat-model.md)
- **Architecture**: [C4 Context](architecture/c4-context.md) · [C4 Containers](architecture/c4-containers.md) · [Deployment](architecture/deployment.md) · [NFRs](architecture/nfr.md)

> Note: `docs/api/` is intentionally skipped for now (no OpenAPI/Swagger generator exists; WebView2 RPC signatures live in `web/src/types/bridge.d.ts` and localhost companion HTTP routes in `backend/estudio/servidor_extension.py`). The companion browser extension (`liraloud-extension/`) lives in a separate gitignored repository and is documented as an external client.

## Keeping this current

Every document lists the code it describes (`sources`) and the commit it was last checked at (`verified`). Run `/skill:architecture-docs check` to detect stale docs, broken links, or invalid Mermaid blocks, and `/skill:architecture-docs update` to bring affected docs back in line with code changes.
