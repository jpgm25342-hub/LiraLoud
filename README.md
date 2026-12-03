#  LiraLoud v2.0

An **offline-first**, open-source desktop document reader and editor for Windows (PDF, EPUB, DOCX, scanned images, and web articles). It combines multi-engine Text-to-Speech (TTS) with synchronized word-by-word highlighting (*karaoke*), local OCR and layout analysis, in-place PDF editing, real-time translation, a local AI/RAG assistant powered by Ollama, and Obsidian-compatible study tools.


https://github.com/user-attachments/assets/2e3792b2-20b3-4eb9-98fd-905b36ffb4c1

---

## Why This Exists

LiraLoud was born out of a personal need: I am dyslexic and was looking for a dignified, comfortable, free, and open-source tool to read dense texts without getting exhausted or losing my place. Traditional read-aloud tools usually treat a page as an undifferentiated blob, break reading order on two-column layouts, read headers or figure captions mid-sentence, do not let you start reading from the exact spot that feels most comfortable, or require uploading private documents to paid cloud services.

This application is designed to be an **all-terrain** tool: it keeps your documents on your machine, handles difficult formats with both automatic and manual layout controls (column cuts, limits, and excluded zones), lets you take notes and query an AI choosing fast or heavier models depending on your computer's power, removes the language barrier with real-time translation, lets you download your audio for listening later, and even lets you edit your PDFs directly when you need to.

---
## Screenshots

### Home Screen and Launcher
![Home Screen and Launcher](<web/docs/Home Screen and Launcher.png>)

### Synchronized Karaoke Reading and Real-Time Translation
![Synchronized Karaoke Reading and Real-Time Translation](<web/docs/Synchronized Karaoke Reading and Real-Time Translation.png>)

### PDF Viewer, Highlighter, and Built-In Search
![PDF Viewer, Highlighter, and Built-In Search](<web/docs/PDF Viewer, Highlighter, and Built-In Search.png>)

### Local Voice Panel and Live Controls
![Local Voice Panel and Live Controls](<web/docs/Local Voice Panel and Live Controls.png>)

### Markdown Notebook (Obsidian-Compatible) and Voice Dictation
![Markdown Notebook (Obsidian-Compatible) and Voice Dictation](<web/docs/Markdown Notebook (Obsidian-Compatible) and Voice Dictation.png>)

### Export to MP3 Studio, Translation, and PDF
![Export to MP3 Studio](<web/docs/Export to MP3 Studio.png>)


## Features

- **Synchronized word-by-word playback (*karaoke*):** Real-time highlighting driven by word timestamps (`partitura`), active sentence visual guide, gapless Web Audio API playback with DSP/EQ profiles, and automatic system audio ducking.  
- **Comfortable click-to-seek reading:** Click any word or point in the document to start reading from there, or switch to the lightweight Edge-style **Read-Only Mode** with a native selectable text layer (`Ctrl+C`).  
- **Full control over difficult layouts:** Automatic analysis with **DocLayout-YOLO** (`ONNX`) and **RapidOCR** combined with manual viewer tools (vertical column cuts, per-column horizontal limits, and interactive excluded zones via `Alt + Click`).  
- **Swappable TTS engines:** **Kokoro**, **Piper**, **Pocket** (100% local) and **Edge TTS** (cloud, optional), alongside **Voice Lab** for Kokoro voice blending, local Pocket voice cloning, and a built-in voice store.  
- **Pre-rendering pipeline (*horno / pastelería*):** Synthesizes upcoming chunks in background threads and streams them to the browser to eliminate awkward pauses between sentences.  
- **Reading filters, custom dictionary, and Theater Mode:** Configurable skipping of parentheses, brackets, braces, URLs, and superscripts; decimal protection; global or per-book abbreviation dictionaries; and **Theater Mode** to cast distinct voices per character.  
- **Real-time translation & Strict Privacy Mode:** Floating subtitles with word-by-word tracking and block pre-translation (offline, online, or hybrid engines), plus a **Strict Privacy Mode** toggle that blocks all external connections and enforces 100% local execution.  
- **Hardware-scalable AI / Hybrid RAG assistant:** Local indexing combining vector search (**ChromaDB**) and full-text search (**SQLite FTS**), linking AI citations back to exact page coordinates (`bbox`). Compatible with local **Ollama** (with a GGUF model store and RAM/VRAM analyzer) and optional cloud providers (Gemini, Groq, OpenAI, DeepSeek, OpenRouter).  
- **Built-in PDF editor:** In-place text editing with geometric reflow and an offline font catalog, text boxes, vector shapes, image moving/resizing/rotation/replacement, highlighter, eraser, and snapshot-based undo history.  
- **Study toolkit and export:** Quick notes and an Obsidian-compatible Markdown notebook, offline voice dictation via **faster-whisper** (+ Silero VAD), screen region captures, a Chrome/Edge browser extension, and export to MP3, chapterized tracks, or split/packaged PDFs.  
- **Multilingual UI & interactive guide:** 10 built-in languages (`es`, `en`, `fr`, `de`, `pt`, `ru`, `zh`, `hi`, `ar`, `bn`), distraction-free Zen Mode, and a narrated interactive tutorial.

---

## Quick Start

### Option 1: Windows Installer (recommended)

1. Download `LiraLoud_Setup.exe` (and optionally `LiraLoud_Setup.exe.sigstore.json`) from the GitHub Releases page.  
2. **(Optional) Verify installer integrity before running:**  
   - **SHA-256 (PowerShell):**

```
Get-FileHash .\LiraLoud_Setup.exe -Algorithm SHA256
```

     Compare the resulting hash with the checksum published in the release notes.

     

   - **Sigstore (`cosign`):**

```
cosign verify-blob --bundle LiraLoud_Setup.exe.sigstore.json LiraLoud_Setup.exe
```

3. Run `LiraLoud_Setup.exe` and follow the Inno Setup wizard.  
4. **Uninstall:** You can cleanly uninstall LiraLoud via *Windows Settings → Installed apps → LiraLoud* or by running the uninstaller in the installation directory. If you also want to remove local profiles and caches, delete `%LOCALAPPDATA%\LiraLoudProfile`.

### Option 2: Run from source (development)

Requires **Windows**, **Python 3.11**, and the **Microsoft Edge WebView2 Runtime** (pre-installed on Windows 10/11).

#### Automated setup (recommended)

1. Clone or download the repository.
2. Double-click **`create_environment.bat`** (or run it from the terminal) to automatically create the virtual environment and install all dependencies from `requirements.txt`.
3. Launch LiraLoud anytime by double-clicking **`abrir_liraloud.bat`**.

#### Manual setup

```powershell
python -m venv .venv
.venv\Scripts\Activate.ps1
pip install -r requirements.txt
python app_principal.pyw
```
### Optional: Full Local AI & RAG Features (Ollama)

LiraLoud works out of the box for reading, TTS, OCR, PDF editing, translation, and notes without installing any external AI runtime.

To unlock the **100% offline AI Assistant & Hybrid RAG** features:
1. Download and install **[Ollama](https://ollama.com/download)**.
2. Open LiraLoud and go to the built-in **Ollama Store** inside the Lira AI panel to inspect your RAM/VRAM and download a GGUF model suited to your PC.

*(Alternatively, you can skip Ollama and connect optional cloud LLM providers—Gemini, Groq, OpenAI, DeepSeek, or OpenRouter—from the AI settings tab.)*
---

## Configuration

User preferences, dictionaries, keyboard shortcuts, per-book rules, and the default voice are persisted and validated in JSON files via `backend/core/gestor_archivos.py`. Local caches and profiles are stored in:

| Directory / Path | Purpose |
| :---- | :---- |
| `%LOCALAPPDATA%\LiraLoudProfile` | Persistent storage for `pywebview` (localStorage and cookies). |
| `lira_db/ocr_cache/` | Cached RapidOCR results per document, hash, and page. |
| `lira_db/chroma.sqlite3` & `fts_index.sqlite` | Local indices for the hybrid RAG engine (vector \+ full-text). |
| `lira_notas/` | Study notes in Obsidian-compatible Markdown format. |
| `temp_converted/` | Temporary PDFs generated when converting `.docx`, web articles, or captures. |
| `cache_tutorial_audio/` | Pre-synthesized audio clips for the interactive tutorial. |
| `app.log` (or `%LOCALAPPDATA%\LiraLoud\app.log`) | Windows file-lock-safe rotating log with automatic secret redaction. |

### Live Settings Behavior

| Setting | When it takes effect |
| :---- | :---- |
| **TTS voice / engine, speed, pitch, and pauses** | Live. Switching voices halts current audio playback, clears the pre-render cache (`limpiar_pasteleria`), increments the session token, and resumes immediately. |
| **Vertical cuts, horizontal limits, and excluded zones** | Live. Recalculates the reading order for the current page and updates the canvas without restarting. |
| **Strict Privacy Mode** | Immediate. Switches the active voice to a verified local model, forces translation to `offline`, locks AI to local **Ollama**, and restricts `faster-whisper` to local files (`local_files_only`). |

---

## TTS Engines

| Engine | Execution | Highlighting | Notes |
| :---- | :---- | :---- | :---- |
| **Kokoro** (`kokoro_onnx`) | Local (CPU / ONNX) | Word / segment | 100% offline after a one-time model download. Supports voice blending (*Voice Lab*) and DSP profiles (`estudio`, `cristalino`, `radio`). |
| **Piper** | Local (CPU / ONNX) | Word / segment | 100% offline with `espeak-ng`. Downloadable voices via the built-in store (Hugging Face). |
| **Pocket** | Local (CPU) | Word / segment | Lightweight engine optimized for low CPU latency with local voice cloning support (`.pt`). |
| **Edge TTS** | Microsoft Cloud | Word-level | Optional. Fast and natural, requires internet; automatically blocked when Strict Privacy Mode is enabled. |

---

## Document Processing and Formats

| Engine / Pipeline | Dependencies | Model | Notes |
| :---- | :---- | :---- | :---- |
| **PyMuPDF (`fitz`)** | Lightweight | None | Fast native text and geometry extraction, page rendering, search, and direct PDF/EPUB editing. |
| **DOCX Engine** (`docx_engine.py`) | Lightweight (`python-docx` / XML) | None | Converts `.docx` files into A4-formatted PDFs in `temp_converted/` for full karaoke and editing compatibility. |
| **RapidOCR** (`ocr_engine.py`) | ONNX Runtime | Local (`lira_db/ocr_models/`) | OCR for scanned documents and images in fast mode (165 DPI) or high-precision mode (220 DPI), with lazy loading and disk caching. |
| **DocLayout-YOLO** (`layout_engine.py`) | ONNX Runtime | Local (`layout_models/`) | Detects semantic blocks (titles, text, tables, figures) to auto-segment columns and generate excluded zones. |
| **Web Reader & Extension** (`web_reader.py`, `servidor_extension.py`) | Playwright / local HTTP | None | Imports web articles and PDFs from Chrome/Edge (port `127.0.0.1:54321`), converting them into clean PDFs. |

---

## Packaging and Distribution (PyInstaller)

```
pyinstaller LiraLoud.spec
```

`LiraLoud.spec` builds a standalone `onedir` distribution under `dist\LiraLoud\` with `console=False`, the `LiraLoud.ico` icon, `web/` assets, layout models (`layout_models/`), local fonts (`recursos/fuentes/`), internal assets for `faster_whisper` (`silero_vad_v6.onnx`) and `piper` (`espeak-ng-data`), and the isolated Playwright worker.

---

## How It Works (Architecture Deep Dive)

LiraLoud uses a hybrid desktop architecture separating the **Python** processing core from an SPA web interface rendered via **pywebview** on top of **Edge WebView2**.

```
PDF / EPUB / DOCX / Web ──▶ PyMuPDF / RapidOCR / DocLayout-YOLO ──▶ Segmentation & Filters
                                                                           │
  WebView2 UI (Canvas + DOM) ◀══════ PuenteWebview (RPC) ══════════════════┤
        │                                                                  ▼
        └── Karaoke + DSP (Web Audio API) ◀── PCM Stream + partitura ── TTS Engine
```

### 1\. Startup, Logging, and RPC Bridge (`app_principal.pyw`, `webview_bridge.py`, `webview_bridge.js`)

- `app_principal.pyw` initializes global log capture (`logger_config.py`), assigns the Windows `AppUserModelID`, patches the SSL context with `certifi`, enforces single-instance handoff via `127.0.0.1:54321/ping`, and creates the `pywebview` window.  
- `PuenteWebview` replaces legacy Eel transport while preserving full `@eel.expose` and `window.eel` compatibility. It expands the TCP socket backlog (`request_queue_size = 256`) to prevent connection refusals during concurrent component loading and wraps `evaluate_js` (`_evaluate_js_seguro`) to ignore stale callbacks after DOM reloads.  
- Global backend state lives in the `estado_app` singleton (`backend/core/estado_global.py`), protected by `threading.RLock` (`lock_edicion_pdf`) and synchronized with client state in `web/js/core/estado.js`.

### 2\. Document Pipeline, OCR, and Segmentation (`backend/documento/`)

- **Column ordering (`procesador_columnas.py`):** Groups words into lines by evaluating relative vertical overlap and sorts them top-down within each strip defined by vertical cuts (`cortesV`) and horizontal limits (`limitesH`).  
- **Pre-tokenization and segmentation (`procesador_segmentacion.py`):** Splits fused punctuation proportionally across bounding boxes while protecting decimals and abbreviations, and detects isolated headings or editorial breaks.  
- **Replacements, filters, and Theater Mode (`procesador_texto.py` \+ `filtrosLectura.js`):** Merges global dictionaries with per-book rules (`libros_reglas.json`), applies structural filters (parentheses, brackets, URLs, superscripts), and casts per-character voices in Theater Mode.

### 3\. Canvas Viewer and PDF Editor (`web/js/visor/`, `web/js/navegacion/`, `edicion_pdf/`, `elementos_pdf/`)

- **Rendering and events (`canvasRenderer.js`, `canvasEventos.js`, `zonasExcluidas.js`):** Projects coordinates between browser pixels and PDF point space, drawing the page, sentence guide, karaoke highlight, cuts, and excluded zones.  
- **Fast Read-Only Mode (`soloLecturaRapida.js`):** Generates transparent `<span>` overlays aligned to each word for fast native selection, automatically disabling interactivity when editing tools are active.  
- **In-place editing and elements (`editorTexto.js`, `figurasPdf.js`, `moverElementos.js`, `geometria.py`, `layout_texto.py`, `imagenes.py`):** Supports text block editing with neighbor-aware reflow, atomic font downloading and validation (`gestor_fuentes.py`), vector shape drawing, image moving/rotation/replacement, and undo via `historial_pdf.py`.

### 4\. Audio Engine, Karaoke, DSP, and Export (`backend/audio/`, `web/js/motorAudio/`, `web/js/graficos/karaoke.js`)

- The backend pre-renders chunks in the background (*horno/pastelería*) and streams PCM audio packets alongside `partitura` (word timestamps).  
- On the frontend, `dspAudio.js` and `karaoke.js` consume packets in an `AudioContext`, apply DSP equalization/compression, and synchronize highlighting on both the `<canvas>` and floating translated subtitles (`traduccionUI.js`).  
- `exportador_audio.py`, `pistas_exporter.py`, and `gestor_documento_export_rpc.py` export ranges to MP3, chapterized audio tracks, or split/ZIP-packaged PDFs.

### 5\. AI, Hybrid RAG, Translation, and Study Tools (`backend/ia/`, `backend/estudio/`, `web/js/ia/`)

- **LLM providers (`base_provider.py`, `gemini_provider.py`, `groq_provider.py`, `openai_compatible_provider.py`):** Unified abstract layer with real-time token and quota telemetry.  
- **Hybrid RAG (`rag_module/`, `rag_rpc.py`, `rag_coordenadas.py`):** Ingests raw text (or OCR cache) into ChromaDB \+ SQLite FTS and maps LLM citations back to exact page `bbox` coordinates.  
- **Notes, dictation, and extension (`notas.js`, `notasEditor.js`, `notasDictado.js`, `dictado_rpc.py`, `servidor_extension.py`):** Quick notes and Markdown notebook, local transcription via `faster-whisper` (`int8` on CPU), and a local HTTP server for the Chrome/Edge extension.

### Repository Layout

| Path | Responsibility |
| :---- | :---- |
| `app_principal.pyw` | Entry point: global logging, single-instance handoff, RPC registration, and `pywebview` window. |
| `backend/core/` | Global state (`estado_global.py`), RPC bridge (`webview_bridge.py`), JSON persistence, Win32 dialogs, and safe logger. |
| `backend/documento/` | Load/export RPCs, DOCX conversion, RapidOCR, DocLayout-YOLO, segmentation, search, history (`historial_pdf.py`), `edicion_pdf/`, and `elementos_pdf/`. |
| `backend/audio/` | Synthesis and streaming orchestrator (`motor_audio/`), Kokoro & Pocket engines, ducking, voice catalog/downloader, and MP3/track exporters. |
| `backend/ia/` | LLM providers, local Ollama store (GGUF), and hybrid RAG module (`rag_module/`). |
| `backend/estudio/` | RPC services (RAG, citation coordinates, `faster-whisper` dictation), Web Reader \+ Playwright, extension server, and notes/extraction managers. |
| `web/` | SPA shell (`index.html`), dynamic fragments (`componentes/`), styles (`css/`), JS controllers (`js/`), tutorial, and 10 `i18n/` dictionaries. |
| `liraloud-extension/` | Chrome/Edge browser extension connected to local port `54321`. |
| `recursos/fuentes/` | Local font families (Caladea and Liberation) for offline editing. |
| `tests/` | Python and JavaScript (`*.test.mjs`) unit and regression test suites. |

---

## Tests

```
# Backend tests (Python)
pytest tests/

# Frontend tests (JavaScript)
tests\run_js_tests.bat
```

---

## Privacy and Network Usage

- **Local-first design:** Your documents, notes (`lira_notas/`), OCR caches (`lira_db/ocr_cache/`), and RAG indices (`chroma.sqlite3`, `fts_index.sqlite`) stay on your machine.  
- **Local-only IPC server:** The browser extension and single-instance server binds strictly to `127.0.0.1:54321` (never exposed to the LAN or internet).  
- **Optional third-party services:**  
  - **Edge TTS:** If you select an Edge TTS voice, each spoken sentence is sent to Microsoft's cloud synthesis service.  
  - **Cloud AI providers and online translation:** Only used if explicitly enabled and configured by the user. API keys are automatically redacted in `app.log`.  
  - **Model and font downloads:** Hugging Face (voices), Ollama (GGUF), and Google Fonts only connect when explicitly triggered by the user.  
- **Strict Privacy Mode:** Guarantees 100% local execution by blocking online voices, online translation, cloud AI providers, and remote Whisper downloads.

---

## Code Signing Policy

Free code signing for Windows binaries of this project is provided by [SignPath.io](https://signpath.io/), with a certificate by [SignPath Foundation](https://signpath.org/).

- **Team roles:**  
  - *Committers and reviewers:* Maintainers of `jpgm25342-hub/LiraLoud`.  
  - *Release approvers:* Project owner (`jpgm25342-hub`).  
- **Privacy statement:** This program does not collect telemetry or transmit personal data to any server operated by the author. All network access corresponds solely to optional third-party services activated by the user, all of which can be disabled via Strict Privacy Mode.

---

## Current Limitations

- **Windows-focused:** While the Python \+ web core is portable in principle, several integrations are coupled to Windows (WebView2, native Win32 file/focus dialogs, `pycaw`/`winsdk`, and `.pyw`/Inno Setup packaging).  
- **Hardware-dependent performance:** Local models (Kokoro, Piper, RapidOCR, DocLayout-YOLO, `faster-whisper`, and Ollama) run on your own hardware; speed scales with available CPU, RAM, and VRAM.  
- **One-time model downloads:** Additional local voices, OCR language packs, and Ollama GGUF models require a one-time download before running 100% offline.

---

## Quick Internal Glossary

- **`estado_app`:** Global Python state singleton (`backend/core/estado_global.py`).  
- **`partitura`:** JSON array of word-level timestamps sent alongside audio to drive karaoke synchronization.  
- **`horno` / `pastelería`:** Background audio pre-rendering and caching pipeline (`motor_audio/`).  
- **`cortesV` / `zonasExcluidas`:** Vertical column dividers and reading/OCR exclusion boxes on the canvas.  
- **`snapshot`:** Restore checkpoint in `historial_pdf.py` for undoing PDF edits.  
- **`modo teatro` / `elenco`:** Multi-voice reading engine that assigns distinct voices per character.

---

## License

Licensed under the **GPL-3.0**. See `LICENSE` for details.
