---
title: Local setup
owner: TBD
sources:
  - package.json
  - requirements.txt
  - vite.config.ts
  - tsconfig.json
  - playwright.config.ts
  - app_principal.pyw
verified: ed42828
status: current
---

# Running it locally

Target: from a fresh clone to a working app in under 15 minutes.

LiraLoud is a hybrid desktop application combining a Preact + TypeScript Single Page Application (SPA) frontend and a Python 3.10+ desktop backend communicating through a Win32 pywebview Edge WebView2 bridge and a local HTTP extension server.

## Prerequisites

- **OS**: Windows 10 (version 1809 / build 17763 or newer) or Windows 11 (64-bit x64 recommended).
- **Python**: Python 3.10 or 3.11 (64-bit). Verify with `python --version`.
- **Node.js**: Node.js 20+ LTS and npm 10+. Verify with `node -v` and `npm -v`.
- **Microsoft Edge WebView2 Runtime**: Evergreen Runtime installed (standard on modern Windows 10/11 installations; verified in `app_principal.pyw:154`).
- **C++ Build Tools / Windows SDK**: Optional for source wheels, recommended for packages like `winsdk` and `pythonnet` (`requirements.txt:27-28,103`).
- **Git & Git LFS**: Git 2.30+ with Git LFS installed (required for models and test fixtures under `tests/fixtures_ocr/`).

## Steps

```bash
# 1. Clone the repository
git clone https://github.com/ismaelosuna7824/LiraLoud.git
cd LiraLoud

# 2. Set up Python virtual environment
python -m venv venv
# On Windows PowerShell:
.\venv\Scripts\Activate.ps1
# Or on Windows cmd.exe:
venv\Scripts\activate.bat

# 3. Install Python dependencies
python -m pip install --upgrade pip
pip install -r requirements.txt

# 4. Install Node.js dependencies
npm install

# 5. Build frontend web assets (Vite compiles web/src to web/)
npm run build

# 6. Launch the desktop application
python app_principal.pyw
```

## Verify

How to know it works:

1. **Frontend compilation**: `npm run build` runs `vite build` without errors and outputs bundled assets into `web/` (`package.json:8`).
2. **Typecheck & quality gates**: `npm run typecheck` (`tsc --noEmit`), `npm run check:rules`, `npm run check:cc`, and `npm run check:logs` pass cleanly; use `npm run verify:fast`, `npm run verify:changed`, `npm run verify:full`, or `npm run verify` for combined checks (`package.json:10-20`). See [Test catalog](./test-catalog.md) for the full suite breakdown.
3. **App launch**: `python app_principal.pyw` opens a native window titled `LiraLoud` at `1350x950` with an embedded Edge WebView2 canvas (`app_principal.pyw:100-108`).
4. **Log file generation**: Inspect `app.log` in repository root (or `%LOCALAPPDATA%\LiraLoud\app.log` if root lacks write permissions). You should see log lines indicating `[INFO]` for workforce startup and `[EXTENSIÓN] Servidor receptor concurrente iniciado en http://127.0.0.1:54321` (`backend/estudio/servidor_extension.py:603`).
5. **Extension endpoint ping**: In another terminal or browser tab, test `http://127.0.0.1:54321/ping` or `http://127.0.0.1:54321/privacy/status` (`backend/estudio/servidor_extension.py:532`). Both return JSON `{ "ok": true }`.
6. **Unit & E2E suites**: Run `npm run test:mjs`, `npm run test:py:fast`, or `npm run test:e2e` (Playwright specs) (`package.json:10-12`).

## Common problems

| Symptom | Cause | Fix |
|---|---|---|
| `ModuleNotFoundError: No module named 'webview'` | Python dependencies missing or running in wrong environment | Ensure the virtual environment is activated (`.\venv\Scripts\Activate.ps1`) and run `pip install -r requirements.txt`. |
| `WebView2 loader failed` or blank window | Edge WebView2 Runtime missing or damaged | Install or repair Microsoft Edge WebView2 Evergreen Runtime from Microsoft's official installer. |
| Port `54321` already in use error on startup | Another LiraLoud instance or stale process is running | Check Task Manager for running `python.exe` or `LiraLoud.exe` processes and terminate them. If opening a second file, LiraLoud automatically routes the file to the existing instance over HTTP (`app_principal.pyw:40-52`). |
| `npm run build` fails with missing modules | `node_modules` not installed or out of sync | Run `npm install` clean, then retry `npm run build`. |
| HuggingFace download throttling or model download errors | Missing HF Token for rate-limited endpoints | Set `HF_TOKEN` in your environment or enter it via the Voice Lab UI, which saves it locally to `hf_token.json` (`backend/audio/voice_downloader.py:30-45`). |
| Audio playback silent or mixer initialization failure | Audio device disconnected or muted | Verify default Windows playback audio device; check `app.log` for audio backend initialization traces (`backend/audio/motor_audio/`). |

## Open questions

- `TBD (owner: TBD)`: Is there an official batch script or PowerShell wrapper planned to replace `iniciarlector.bat` (which was removed or renamed in v3)?
- `TBD (owner: TBD)`: What are the minimum and recommended GPU VRAM requirements for local OCR (`DocLayout-YOLO` / `RapidOCR`) and local neural TTS models (`Kokoro` / `Pocket`)?
