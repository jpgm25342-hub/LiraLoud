---
title: Error catalog
owner: TBD
sources:
  - backend/estudio/servidor_extension.py
  - backend/estudio/extension_mirror.py
  - backend/ia/llm_providers/provider_factory.py
  - backend/audio/voice_downloader.py
  - backend/core/logger_config.py
  - scripts/check-logs.mjs
verified: ed42828
status: current
---

# Error catalog

This catalog documents the operational error codes, HTTP status codes, causes, and recovery strategies observed across LiraLoud's local services, RPC bridges, and companion extension endpoints.

## HTTP Companion Server & Extension Mirror Errors

These errors are returned over the companion HTTP server (`127.0.0.1:54321`) handled by `backend/estudio/servidor_extension.py` and `backend/estudio/extension_mirror.py`.

| Code | HTTP | Cause | What the user sees | Retryable | Raised in |
|---|---|---|---|---|---|
| `INVALID_PAYLOAD` | 400 | Missing required JSON fields, malformed payload, or invalid numeric ranges (e.g. speed, pitch, pause) | "El payload debe ser un objeto JSON" / validation error | No | `backend/estudio/extension_mirror.py:738,892,1005,1099` |
| `VOICE_UNAVAILABLE` | 400 | Requested TTS voice ID is missing, empty, or not loaded in engine catalogue | "No hay voz configurada en LiraLoud" | Yes (select voice) | `backend/estudio/extension_mirror.py:746,1121` |
| `PRIVACY_CLOUD_BLOCKED` | 400 | Strict privacy mode is enabled (`modo_privacidad_estricta: True`), blocking remote cloud voices (e.g. Edge TTS) | "Modo privacidad activado - voces en la nube bloqueadas" | No (unless privacy mode disabled) | `backend/estudio/extension_mirror.py:751,1067,1127` |
| `NOT_FOUND` | 404 | Abbreviation acronym or theatre actor character not found in target category or work | "Sigla '<sigla>' no encontrada" / "Actor '<actor>' no encontrado" | No | `backend/estudio/extension_mirror.py:926,943,1054,1083` |
| `EMPTY_TEXT` | 400 | Submitted text segment contains no pronounceable text after applying filters and substitutions | "Sin texto pronunciable tras filtros" | No | `backend/estudio/extension_mirror.py:1109,1137` |
| `SYNTHESIS_ERROR` | 502 | Speech synthesis engine failed during inference or returned empty audio buffer | "Error de síntesis: <error details>" | Yes | `backend/estudio/extension_mirror.py:1152,1157` |
| `AUDIO_EXPIRED` | 404 | Ephemeral audio token for karaoke playback was purged from `AUDIO_STORE` after TTL (180s) or LRU eviction | "Clip de audio no encontrado o expirado" | Yes (re-request synthesis) | `backend/estudio/servidor_extension.py:421` |
| `DOWNLOAD_FAILED` | 200 / 500 | PDF or web document URL could not be retrieved from source server | "Fallo al descargar PDF: <details>" | Yes | `backend/estudio/servidor_extension.py:186-193` |
| `BLOB_URL_UNSUPPORTED` | 200 | Extension forwarded a temporary `blob:` URL without supplying inline HTML fallback | "Este PDF usa una URL temporal (blob:) protegida por el sitio. Descárgalo primero o ábrelo como archivo local." | No (requires local file download) | `backend/estudio/servidor_extension.py:228-232` |

## TTS Voice Downloader & Model Download Errors

Handled by `backend/audio/voice_downloader.py`:

| Code / Exception | Context | Cause | User notification / Effect | Retryable | Raised in |
|---|---|---|---|---|---|
| `__CANCELADA__` | Model download | User clicked cancel on an in-progress voice model download | Download aborted, partial `.part` file cleaned up | Yes | `backend/audio/voice_downloader.py:83-91` |
| `HTTPError 401 / 403` | Hugging Face download | Gated model accessed without a valid Hugging Face authentication token | Notification indicating Hugging Face authentication required | Yes (add HF token) | `backend/audio/voice_downloader.py:126-150` |
| `URLError / ConnectionReset` | Voice download | Internet connectivity dropped or CDN timeout during multi-megabyte model download | Download marked paused or failed with retry option | Yes | `backend/audio/voice_downloader.py:130-170` |

## LLM Provider & AI Assistant Errors

Handled by `backend/ia/llm_providers/`:

| Code / Exception | Context | Cause | User notification / Effect | Retryable | Raised in |
|---|---|---|---|---|---|
| `OLLAMA_UNAVAILABLE` | Local LLM | Ollama service is not running locally on port `11434` | Chat displays connection warning with instructions to start Ollama | Yes (launch Ollama) | `backend/ia/llm_providers/ollama_provider.py` |
| `MISSING_API_KEY` | Cloud LLM (Gemini, Groq, OpenAI, DeepSeek) | Cloud provider selected in settings, but API key is empty in `api_keys.json` | Prompt to configure provider credentials in Settings modal | No (requires key input) | `backend/ia/llm_providers/base_provider.py` |
| `RATE_LIMIT_EXCEEDED` | Cloud LLM (HTTP 429) | Cloud provider quota or RPM limit exceeded | Notification to retry in a few seconds or switch models | Yes (after backoff) | `backend/ia/llm_providers/groq_provider.py` |

## Critical Error Patterns Monitored by Automated Checks

The automated health scanner `scripts/check-logs.mjs` continuously monitors `app.log` for the following critical error signatures (`scripts/check-logs.mjs:9-44`):

| Check Rule ID | Regex Pattern | Description |
|---|---|---|
| `MODULE_MIME` | `Failed to load module script\|Strict MIME type checking\|\bMIME type\b` | Frontend asset failed to load in WebView2 due to incorrect HTTP Content-Type |
| `PY_CRITICAL` | `\[CRITICAL\]\|\[CRASH\]\|EXCEPCI[OÓ]N NO CONTROLADA` | Unhandled Python exceptions or fatal runtime process crash |
| `PY_ERROR` | `\[ERROR\]` | Unhandled error level log entry in backend workforce |
| `TRACEBACK` | `Traceback \(most recent call last\):` | Python stack trace logged to console or `app.log` |
| `UNCAUGHT_EXCEPTION` | `\b(?:Uncaught\|Unhandled)\b.*(?:Error\|Exception\|Rejection)` | Unhandled JavaScript exception thrown in Preact SPA runtime |
| `JS_EXCEPTION` | `\b(?:TypeError\|ReferenceError\|SyntaxError\|...):` | Standard JavaScript runtime exception in WebView2 |
| `PY_EXCEPTION` | `\b(?:ModuleNotFoundError\|ImportError\|AttributeError\|...):` | Standard Python runtime exceptions |
| `LOAD_FAILURE` | `\b(?:ChunkLoadError\|ERR_FILE_NOT_FOUND\|ERR_CONNECTION_REFUSED)\b\|Failed to fetch` | Network or local file load failure |

## Open questions

- `TBD (owner: TBD)`: Is an automated crash-reporting telemetry service (such as Sentry or local minidumps) planned for unhandled native crashes in production builds?
- `TBD (owner: TBD)`: Should HTTP status codes for `DOWNLOAD_FAILED` and `BLOB_URL_UNSUPPORTED` in `servidor_extension.py` return HTTP 422/502 instead of HTTP 200 with `{ "ok": false }`?
