# LiraLoud

[![Ask DeepWiki](https://img.shields.io/badge/Ask_DeepWiki-LiraLoud-blue)](https://deepwiki.com/jpgm25342-hub/LiraLoud)


**LiraLoud** is a free, open-source, offline-first Windows desktop reader, PDF/comic editor, and study workbench built for people with dyslexia, visual fatigue, or anyone who learns and works better by listening.

https://github.com/user-attachments/assets/2e3792b2-20b3-4eb9-98fd-905b36ffb4c1

> **Architecture at a glance:** LiraLoud runs a **TypeScript + Preact 10 + Nanostores + Vite 6 SPA** (`liraloud-v3-spa`) inside **pywebview (Edge WebView2)**, backed by a modular **Python** runtime (`app_principal.pyw` + `backend/`). For full C4 diagrams and feature specs, see [`docs/README.md`](docs/README.md) and [`ESTRUCTURA_PROYECTO.md`](ESTRUCTURA_PROYECTO.md).

---

## Why This Exists

I have dyslexia.

For years, reading long PDFs, technical documentation, university papers, or dense books meant rereading the same paragraph three times, losing my place, and ending up exhausted. Screen readers felt robotic, cloud TTS tools charged per character or sent my private documents to remote servers, and PDF editors either cost a fortune or broke the layout.

So I built **LiraLoud** — a dignified, free, open-source, offline-first all-terrain tool that reads aloud with synchronized karaoke highlighting, lets you edit and translate documents in place, and keeps your files on your own machine.

---

## Screenshots

| Home Screen & Launcher | Synchronized Karaoke & Real-Time Translation |
| :---: | :---: |
| ![Home Screen and Launcher](<web/docs/Home Screen and Launcher.png>) | ![Synchronized Karaoke Reading and Real-Time Translation](<web/docs/Synchronized Karaoke Reading and Real-Time Translation.png>) |

| PDF Viewer, Highlighter & Built-In Search | Local Voice Panel & Live Controls |
| :---: | :---: |
| ![PDF Viewer, Highlighter, and Built-In Search](<web/docs/PDF Viewer, Highlighter, and Built-In Search.png>) | ![Local Voice Panel and Live Controls](<web/docs/Local Voice Panel and Live Controls.png>) |

| Markdown Notebook (Obsidian-Compatible) & Voice Dictation | Export to MP3 Studio |
| :---: | :---: |
| ![Markdown Notebook (Obsidian-Compatible) and Voice Dictation](<web/docs/Markdown Notebook (Obsidian-Compatible) and Voice Dictation.png>) | ![Export to MP3 Studio](<web/docs/Export to MP3 Studio.png>) |

---

## Key Features

- **Synchronized Karaoke Reading & Audio DSP**: Word/phrase-level karaoke highlighting synchronized with Web Audio API EQ/DSP, Windows SMTC media controls, and automatic audio ducking.
- **Multi-Engine Local & Cloud TTS**: Hardware-aware `hybrid_router` (`backend/audio/tts/`) with thread-safe `espeak_lock` across:
  - **Kokoro** (+ Voice Lab voice blending), **Pocket-TTS** (+ zero-shot voice cloning), **Piper** (Medium & High ONNX), **Kitten TTS 2** (Pico & Mini), **Coqui VITS**, **MMS-TTS**, **Windows OneCore**, and optional cloud **Edge TTS**.
- **Comic & Manga Mode**: RT-DETR INT8 ONNX vignette and speech-bubble detection (`comic_layout_engine.py`, `comic_deteccion.py`, `comic_ordenamiento.py`, `comic_escenas.py`), Right-to-Left (Manga) and Left-to-Right (Comic) reading order, interactive vignette editor (`EditorVinietasBar`), Comic sub-dock, and animated sequence playback with SFX.
- **In-Place PDF Translation & 133-Language Selector**: Context-aware PDF translation (`backend/documento/traduccion_pdf/`, including `comic_motor.py` for comic bubbles), persistent translation memory (`traduccion_doc_memoria.json`), and a searchable 133-language selector with offline Argos Translate catalog and Strict Privacy Mode filtering.
- **Online Library (*Biblioteca*)**: Netflix-style modal integrating **Gutendex**, **Open Library**, **Internet Archive** comics, and a **MangaDex** chapter PDF builder with offline fallback.
- **PDF Editor, Safe Save & Organizer**: In-place text editing with geometric reflow (`backend/documento/edicion_pdf/`), offline font catalog, shapes and images (`backend/documento/elementos_pdf/`), snapshot undo, **Shadow-Baseline Safe Save** (`guardado_seguro.py`), and **Organize PDF** (`organizarPdf`) for reordering and merging pages.
- **Hybrid AI & RAG (*LiraAI*)**: ChromaDB + SQLite FTS5 Reciprocal Rank Fusion (RRF), exact bounding-box citations back to PDF coordinates, adaptive document-type summaries, 10-language chip routing, and a local **Ollama** GGUF store alongside cloud providers (Gemini, Groq, OpenAI-compatible).
- **Theater Mode & Reading Filters**: Multi-voice dialogue casting, brush marking mode (`TeatroMarcajeBar`), and global + per-book abbreviation dictionaries.
- **Study Toolkit & Export Studio**: Obsidian-compatible Markdown notebook (`lira_notas/`), `faster-whisper` + Silero VAD voice dictation, screen region capture, Chrome/Edge companion extension (`liraloud-extension/` on `127.0.0.1:54321`), and MP3/WAV/section/text/PDF export.
- **Sifu Vertical Tutorial Hub & Multilingual UI**: 10 UI languages (`es`, `en`, `fr`, `de`, `pt`, `ru`, `zh`, `hi`, `ar`, `bn`), distraction-free Zen Mode, semantic CSS token themes (`--ui-contraste`, zero `!important`), and the **Sifu Vertical Tutorial Hub** with **9 interactive modules (M1–M9, 29 submodules)** including M8 Comic & Manga practice demos (`comicDemoPorIdioma.json`), audio-synced storyboard cues (`onCueChange`), dual progress persistence, and lazy loading.
- **In-App Auto-Updater (`v2.2.0`)**: Checks GitHub Releases (`api.github.com/repos/jpgm25342-hub/LiraLoud/releases/latest`, `backend/core/version.py`, `actualizador.py`), enforces a strict GitHub HTTPS host/redirect whitelist (`HOSTS_GITHUB_PERMITIDOS`, `_GitHubSafeRedirectHandler`) and filename traversal sanitization, streams installer downloads with mandatory `sha256sums.txt` SHA-256 verification before launching, respects **Strict Privacy Mode** (blocks all update checks/downloads), and supports startup check, manual check in the Config footer, and per-version skip (`liraloud_update_skipped_version`).
- **RAM-Aware TTS Preloading & Compute Budget**: `compute_budget.py` and `bootstrapRamNotice.ts` maintain a 1.5 GB free-RAM safety floor (`COLCHON_RAM_LIBRE_MB = 1536`), a dynamic `RamBudgetManager` (18% ceiling bounded 768 MB–2560 MB) with LRU Piper eviction (`LIMITE_VOCES_RAM = 3`), hardware-aware concurrency pools & ONNX thread scaling, and toast notifications when favorite voices defer to on-demand loading.
- **Credits & Open-Source SBOM Modal**: Built-in `CreditosModal.tsx` and `creditosCatalogo.ts` listing third-party libraries, AI/TTS models, licenses, and icon attributions.

---

## Quick Start

### Option 1: Windows Installer (Recommended)
1. Download `LiraLoud_Setup.exe` (and optionally `LiraLoud_Setup.exe.sigstore.json`) from the GitHub Releases page (current app version `2.2.0` in `backend/core/version.py`, built with **Inno Setup 6**, installer script version `2.1.0`).
2. *(Optional)* Verify installer integrity before running:
   - **SHA-256 (PowerShell):**
     ```powershell
     Get-FileHash .\LiraLoud_Setup.exe -Algorithm SHA256
     ```
   - **Sigstore (`cosign`):**
     ```powershell
     cosign verify-blob --bundle LiraLoud_Setup.exe.sigstore.json LiraLoud_Setup.exe
     ```
3. Run `LiraLoud_Setup.exe` (installs per-user to `%LOCALAPPDATA%\Programs\LiraLoud` with optional `.pdf` file association).
4. **Uninstall:** Use *Windows Settings → Installed apps → LiraLoud* or the uninstaller in the installation folder. To also remove local WebView2 profiles and caches, delete `%LOCALAPPDATA%\LiraLoudProfile`.

### Option 2: Run from Source (Development)

**Prerequisites:** Python 3.10+ (venv at `entorno_lira\`), Node.js 20+, and Microsoft Edge WebView2 Runtime (preinstalled on Windows 10/11).

```powershell
# 1. Install Python dependencies inside entorno_lira
entorno_lira\Scripts\python.exe -m pip install -r requirements.txt

# 2. Install frontend dependencies and build the Vite + TypeScript + Preact SPA
npm install
npm run build

# 3. Launch LiraLoud (or use iniciarlector_devtools.bat for WebView2 remote debugging on port 9222)
.\iniciarlector.bat
```

- For frontend hot-reload during UI development: `npm run dev`.
- *(Optional)* Install [Ollama](https://ollama.com/) or use the built-in **Ollama Store** modal for local GGUF models.

---

## TTS Engines

| Engine | Adapter (`backend/audio/tts/adapters/`) | Type | Highlights |
| :--- | :--- | :--- | :--- |
| **Kokoro** | `kokoro_adapter.py` | Local ONNX | High-quality neural voices + Voice Lab blending (`kokoro_blends.json`) |
| **Pocket-TTS** | `pocket_adapter.py` | Local | Zero-shot voice cloning from short audio samples (`pocket_clones.json`) |
| **Piper** | `piper_adapter.py` | Local ONNX | Medium & High tiers, fast CPU synthesis across 10+ languages |
| **Kitten TTS 2** | `kitten_adapter.py` | Local ONNX | Ultra-lightweight Pico & Mini models for low-RAM / legacy hardware |
| **Coqui VITS** | `vits_adapter.py` | Local ONNX | Multilingual VITS synthesis |
| **MMS-TTS** | `vits_adapter.py` / `multilingual_engines.py` | Local | Broad multilingual coverage (`mms_models/`) |
| **Windows OneCore** | `onecore_adapter.py` | OS Native | Built-in Windows voices, zero extra download |
| **Edge TTS** | `edge_adapter.py` | Cloud (Optional) | Online Microsoft Edge neural voices (disabled in Strict Privacy Mode) |

---

## Document Processing & Supported Formats

| Format | Capabilities |
| :--- | :--- |
| **PDF** | Native rendering, synchronized karaoke, in-place text/shape/image editing, Shadow-Baseline Safe Save, OCR (RapidOCR), DocLayout-YOLO, page organizer, in-place translation |
| **EPUB / FB2 / DOCX / DOC** | Automatic conversion and structured text extraction (`docx_engine.py`, `temp_converted/`) |
| **CBZ / CBR** | Comic/manga archive extraction + RT-DETR vignette/bubble detection and sequence playback |
| **PNG / JPG / WebP / BMP / TIFF** | Direct image loading, OCR, and comic/manga bubble reading |
| **Web Articles** | Built-in `web_reader.py` (Playwright worker) + Chrome/Edge companion extension (`127.0.0.1:54321`) |

---

## Configuration & Local Persistence

LiraLoud stores user data locally in the application directory (`backend/core/gestor_archivos.py`):

- **Databases & Notes**: `lira_db/` (ChromaDB + SQLite FTS5), `lira_notas/` (Obsidian-compatible Markdown notes), `lira_capturas/`.
- **Caches**: `temp_converted/`, `cache_tutorial_audio/`, `cache_portadas/`, `cache_layout/`.
- **State & Config JSONs**: `ajustes_lectura.json`, `abreviaturas.json`, `atajos.json`, `biblioteca.json`, `catalogo_biblioteca.json`, `traduccion_doc_memoria.json`, `tutorial_estado.json`, `teatro.json`, `teatro_marcas.json`, `voz_default.json`.
- **Logs**: `app.log` (rotating persistent log via `backend/core/logger_config.py`).

---

## Architecture & Repository Layout

- **Frontend (`web/src/`, `web/css/`)**: TypeScript + Preact 10 + Nanostores + Vite 6 SPA (`package.json` `3.0.0-alpha.0`). Uses `LazyModalSlot` for code-split modals (`components/actualizador/`, `CreditosModal.tsx`), typed `webviewBridge.ts` over `window.pywebview.api`, `bootstrapRamNotice.ts`, and semantic CSS tokens (`web/css/01-core/` through `04-funciones/`). Legacy `web/js/` and `window.eel` bridges have been retired.
- **Backend (`app_principal.pyw`, `backend/`)**: `LiraHttpServer` (`SO_EXCLUSIVEADDRUSE`) + modular packages:
  - `backend/core/`: global state, `webview_bridge.py`, `http_server.py`, `gestor_archivos.py`, `actualizador.py`, `actualizador_rpc.py`, `version.py`, logging.
  - `backend/audio/`: `motor_audio/` (streaming, prerender, synthesis, export), `tts/` (adapters, `hybrid_router.py`, `hardware_profiler.py`), Voice Lab, SMTC.
  - `backend/documento/`: `edicion_pdf/`, `elementos_pdf/`, `traduccion_pdf/`, `guardado_seguro.py`, `organizador_pdf.py`, comic detection & ordering, OCR & layout engines.
  - `backend/ia/`: `rag_module/`, `fts_store.py`, `ollama_store.py`, `llm_providers/`, `traductor.py`.
  - `backend/estudio/`: `servicios_rpc/`, `gestor_biblioteca.py`, `gestor_notas.py`, `gestor_extracciones.py`, `web_reader.py`, `servidor_extension.py`.
- **Packaging**: `LiraLoud.spec` (PyInstaller), `preparar_dist.ps1`, `construir_release.ps1`, `Instalador_LiraLoud.iss` (Inno Setup 6).

---

## Tests & Quality Gates

All quality gates are defined in `package.json`:

```powershell
npm run verify          # Full gate: rules + cyclomatic complexity + tsc + vite build + Playwright E2E
npm run verify:fast     # Fast refactor verification (MJS + fast Python)
npm run verify:changed  # Verify only changed surfaces
npm run typecheck       # TypeScript typecheck (tsc --noEmit)
npm run check:rules     # V3 architecture & CSS rules
npm run check:cc        # Cyclomatic complexity check
npm run test:mjs        # Node/MJS unit tests
npm run test:e2e        # Playwright E2E tests
npm run test:py:fast    # Fast Python unit tests
```

---

## Privacy & Network Usage

- **No Telemetry**: LiraLoud does not collect telemetry, analytics, or personal data.
- **Offline-First**: Local TTS (Kokoro, Piper, Pocket-TTS, Kitten, VITS, MMS, OneCore), RapidOCR, RT-DETR/DocLayout-YOLO, Argos Translate, ChromaDB/FTS5, and Ollama run 100% locally.
- **Strict Privacy Mode**: Disables cloud TTS (Edge TTS), online translation, cloud LLM providers, and all GitHub Releases auto-updater checks/downloads.
- **Optional Network Calls**: Only triggered when you explicitly use Edge TTS, cloud LLM providers, Online Library (*Biblioteca*) APIs, Hugging Face / Ollama model downloads, or the in-app GitHub Releases auto-updater.

---

## Current Limitations

- **Windows-only**: Relies on Edge WebView2, Win32 process/SMTC integration, and Windows OneCore TTS.
- **Hardware**: Heavy local models (Kokoro, Pocket-TTS, Ollama LLMs, RT-DETR) benefit from modern multi-core CPUs or GPUs; `hybrid_router.py` automatically falls back to lighter engines (such as Kitten TTS 2 Pico or Piper) on constrained hardware.

---

## Quick Internal Glossary

| Term | Meaning |
| :--- | :--- |
| **`estado_app`** | Global Python state singleton (`backend/core/estado_global.py`) |
| **`partitura`** | JSON array of word-level timestamps sent alongside audio to drive karaoke synchronization |
| **`horno` / `pastelería`** | Background audio pre-rendering and caching pipeline (`backend/audio/motor_audio/`) |
| **`cortesV` / `zonasExcluidas`** | Vertical column dividers and reading/OCR exclusion boxes on the canvas |
| **`snapshot`** | Restore checkpoint in `historial_pdf.py` for undoing PDF edits |
| **`modo teatro` / `elenco`** | Multi-voice reading engine assigning distinct voices per character, plus brush marking mode |
| **LiraAI** | Hybrid RAG assistant (ChromaDB + SQLite FTS5) with exact PDF bounding-box citations |
| **Tutorial** | Interactive vertical tutorial hub with audio-synced modular lessons |
| **Shadow-Baseline Safe Save** | `guardado_seguro.py` mechanism that validates and preserves PDF integrity on save |
| **Voice Lab** | Kokoro voice blending studio (`kokoro_blends.json`) |
| **SMTC** | Windows System Media Transport Controls integration |

---

## License

This project is licensed under the **GNU General Public License v3.0 (GPL-3.0)** — see [`LICENSE`](LICENSE) for details.
