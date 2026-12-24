---
title: Configuration
owner: TBD
sources:
  - backend/core/gestor_archivos.py
  - backend/core/logger_config.py
  - backend/core/version.py
  - backend/core/actualizador.py
  - backend/audio/tts/compute_budget.py
  - backend/audio/gestor_voces_rpc.py
  - backend/audio/voice_downloader.py
  - backend/audio/kokoro_engine.py
  - backend/audio/kokoro_fonemas.py
  - backend/audio/tts/adapters/vits_adapter.py
  - backend/audio/tts/adapters/kitten_adapter.py
  - backend/audio/exportador_audio.py
  - backend/documento/edicion_pdf/fuentes.py
  - backend/estudio/servidor_extension.py
  - app_principal.pyw
verified: cf3bf22
status: current
---

# Configuration

LiraLoud manages its configuration through two primary layers:
1. **Operating system environment variables**: Used for system-level directory overrides, runtime thread allocation, Hugging Face credentials, and Edge WebView2 command-line switches.
2. **Local JSON configuration files**: Used for persisting user reading settings, cloud LLM credentials, pronunciation dictionaries, shortcuts, and library state.

## Environment Variables

| Variable / flag | Default | Effect | Required in | Secret? | Read in |
|---|---|---|---|---|---|
| `HF_TOKEN` | Empty string (`""`) | Hugging Face authentication token for downloading protected or rate-limited TTS voice models | Voice downloading | Yes | `backend/audio/voice_downloader.py:39` |
| `LOCALAPPDATA` | System default (`%LOCALAPPDATA%`) | Determines base user directory for application logs (`%LOCALAPPDATA%\LiraLoud\app.log`) and WebView2 user data profile (`%LOCALAPPDATA%\LiraLoudProfile`) | All Windows environments | No | `backend/core/logger_config.py:73`, `app_principal.pyw:153`, `backend/documento/edicion_pdf/fuentes.py:57` |
| `WINDIR` | `C:\Windows` | Windows installation directory used to locate system TrueType/OpenType fonts | PDF text editing & font scanning | No | `backend/documento/edicion_pdf/fuentes.py:55` |
| `ESPEAK_DATA_PATH` | `<bundle_dir>\piper\espeak-ng-data` (frozen) or `piper_voices\espeak-ng-data` | Path to `espeak-ng-data` phonetic dictionary directory for Kokoro and Piper phonemizers | Kokoro & Piper TTS synthesis | No | `app_principal.pyw:58`, `backend/audio/kokoro_fonemas.py:26` |
| `WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS` | (Configured at launch) | Command-line flags passed to Edge WebView2 instance (`--autoplay-policy=no-user-gesture-required`, `--disable-background-timer-throttling`, etc.) | Desktop GUI runtime | No | `app_principal.pyw:85-91` |
| `HF_HUB_DISABLE_SYMLINKS_WARNING` | `"1"` | Suppresses Windows symlink permission warnings in `huggingface_hub` | Kokoro engine initialization | No | `backend/audio/kokoro_engine.py:42` |
| `SUPERTONIC_CACHE_DIR` | `<target_dir>` | Cache directory for Supertonic / VITS neural voice models | VITS TTS adapter | No | `backend/audio/tts/adapters/vits_adapter.py:143` |
| `SUPERTONIC_INTRA_OP_THREADS` | Hardware thread budget | Number of intra-operator compute threads for ONNX runtime inference | VITS TTS adapter | No | `backend/audio/tts/adapters/vits_adapter.py:144` |
| `SUPERTONIC_INTER_OP_THREADS` | `"1"` | Number of inter-operator compute threads for ONNX runtime inference | VITS TTS adapter | No | `backend/audio/tts/adapters/vits_adapter.py:145` |
| `OMP_NUM_THREADS` | Hardware thread budget | OpenMP thread limit for Kitten TTS adapter inference | Kitten TTS adapter | No | `backend/audio/tts/adapters/kitten_adapter.py:38` |
| `PATH` | System `PATH` | Dynamically prepends `BASE_DIR` to locate local binary dependencies (e.g. `ffmpeg.exe`) | Audio exporter | No | `backend/audio/exportador_audio.py:70-71` |

## JSON Configuration Files

Application state is persisted in JSON files located either in the application root directory (development) or alongside the installed executable in `%LOCALAPPDATA%\Programs\LiraLoud\` (production):

| File | Structure / Default Schema | Description | Read/Write Source |
|---|---|---|---|
| `ajustes_lectura.json` | Key-value dictionary containing speed, pitch, volume, translation, AI provider, reading filters, and theme settings | Master configuration for reading settings and UI state | `backend/core/gestor_archivos.py:140-200` |
| `api_keys.json` | `{"gemini": "", "groq": "", "openrouter": "", "openai": "", "deepseek": ""}` | Dedicated credentials store for external cloud LLM providers | `backend/core/gestor_archivos.py:315-333` |
| `hf_token.json` | `{"hf_token": "...", "usuario": "..."}` | Stored Hugging Face user token and verified username | `backend/audio/voice_downloader.py:27-58` |
| `voz_default.json` | `{"voz": "<voice_id>"}` | Persisted default TTS voice identifier | `backend/core/gestor_archivos.py:246-258` |
| `favoritos.json` | List of strings `["<voice_id>", ...]` | Bookmarked favorite voice models | `backend/core/gestor_archivos.py:260-272` |
| `abreviaturas.json` | Hierarchical category map with regex rules and pronunciation replacements | Global phonetic abbreviation and pronunciation substitutions | `backend/core/gestor_archivos.py:48-120` |
| `teatro.json` | Character-to-voice casting dictionary `{"<Work>": {"active": bool, "actors": {...}}}` | Multi-character voice assignment for theatrical reading | `backend/core/gestor_archivos.py:274-288` |
| `atajos.json` | Mapping of keyboard shortcuts (`{"play_pause": " ", "open_pdf": "control+o", ...}`) | Custom global hotkey mappings | `backend/core/gestor_archivos.py:122-138` |
| `biblioteca.json` | Map of document paths to last read page and layout segmentations | Reading history and per-book layout caches | `backend/core/gestor_archivos.py:228-244` |
| `libros_reglas.json` | Per-document pronunciation dictionary and theater overrides | Book-specific rule overrides | `backend/core/gestor_archivos.py:335-360` |
| `prompts_personalizados.json` | Array of custom LLM prompt templates | User-defined RAG and AI assistant prompts | `backend/core/gestor_archivos.py:362-385` |
| `tutorial_estado.json` | `{"completado": bool}` | Isolated flag tracking whether onboarding tutorial was finished | `backend/core/gestor_archivos.py:387-410` |
| `traduccion_doc_memoria.json` | Per-document translation memory cache (`source -> target`) | Persistent translation memory for In-Place PDF Translation | `backend/documento/traduccion_pdf/memoria.py` |
| `catalogo_biblioteca.json` | Cached online library catalog metadata | Local cache for Biblioteca (Gutendex, Open Library, Internet Archive, MangaDex) | `backend/estudio/gestor_biblioteca.py` |
| `kokoro_blends.json` | List of custom multi-voice blend weight configurations | User-created custom Kokoro voice blend profiles | `backend/core/gestor_archivos.py:290-305` |

## Logging Configuration

Logging is configured through `backend/core/logger_config.py:70-120`:
- **Destination**: `app.log` in repository root (or `%LOCALAPPDATA%\LiraLoud\app.log` as fallback).
- **Format**: `[%(asctime)s] [%(levelname)s] [%(threadName)s] %(message)s`.
- **Rotation**: `SafeRotatingFileHandler` with 10 MB per file, keeping up to 3 backup archives (`maxBytes=10*1024*1024`, `backupCount=3`).
- **Sensitive Data Redaction**: An automated filter `RedactingApiKeyFilter` redacts query parameter secrets (`key=`, `api_key=`, `token=`) with `***REDACTED***` in both console output and log files (`backend/core/logger_config.py:19-48`).

## Network and Port Configuration

- **Extension HTTP Companion Server**: Listens on `http://127.0.0.1:54321` (`backend/estudio/servidor_extension.py:44`).
- **Ollama Local LLM Endpoint**: Defaults to `http://127.0.0.1:11434` (`backend/ia/llm_providers/provider_factory.py:33`).
- **In-App Auto-Updater**: Uses `APP_VERSION` and `GITHUB_RELEASES_API_URL` (`backend/core/version.py`), persists skipped update tags in browser `localStorage` (`liraloud_update_skipped_version` in `web/src/components/actualizador/actualizadorStore.ts`), and stages downloaded installers in `{tempdir}/liraloud_update/` (`backend/core/actualizador.py`).
- **RAM-Aware TTS Preloading**: Reserves `COLCHON_RAM_LIBRE_MB = 1536` (1.5 GB free RAM cushion) in `backend/audio/tts/compute_budget.py` and enforces `LIMITE_VOCES_RAM = 3` for LRU Piper voice eviction in `backend/audio/gestor_voces_rpc.py`.

## Open questions

- `TBD (owner: TBD)`: Is there a requirement to support non-standard ports for the extension server (`54321`) via command-line arguments or config file in case of port collision?
- `TBD (owner: TBD)`: Should API keys stored in `api_keys.json` be encrypted at rest using Windows DPAPI (`CryptProtectData`) instead of plain JSON?
