---
title: Authentication and authorization
owner: TBD
sources:
  - app_principal.pyw
  - backend/core/http_server.py
  - backend/core/webview_bridge.py
  - backend/estudio/servidor_extension.py
  - backend/estudio/biblioteca_apis.py
  - backend/estudio/biblioteca_apis_extra.py
  - backend/core/gestor_archivos.py
  - backend/core/actualizador.py
  - backend/core/actualizador_rpc.py
  - backend/audio/voice_downloader.py
  - backend/ia/rag_module/proveedores.py
  - backend/ia/llm_providers/provider_factory.py
  - backend/core/logger_config.py
verified: cf3bf22
status: current
---

# Authentication and authorization

LiraLoud is an offline-first Windows desktop application executed as a single-user desktop process (`app_principal.pyw:1-167`). Because the software operates exclusively on the local workstation for a single logged-in Windows user, traditional web-oriented authentication schemes—such as user registration, password verification, session cookies, OAuth2/OIDC user logins, and Role-Based Access Control (RBAC)—are **not applicable** (N/A) to the desktop runtime.

Security boundaries within LiraLoud instead govern **inter-component communication** and **external API credentials**:
1. The bidirectional RPC bridge linking the Edge WebView2 frontend and Python backend runtime (`backend/core/webview_bridge.py:1-125`).
2. The companion browser extension loopback listener running on localhost `127.0.0.1:54321` (`backend/estudio/servidor_extension.py:465-620`).
3. Outbound authentication to external services, including Hugging Face Hub token authentication and third-party cloud LLM API keys (`backend/audio/voice_downloader.py:27-58`, `backend/ia/rag_module/proveedores.py:21-65`).

```mermaid
sequenceDiagram
    actor U as Windows User
    participant UI as Preact SPA (WebView2)
    participant Bridge as pywebview Bridge
    participant Py as Python Backend Runtime
    participant Ext as Companion Extension
    participant Cloud as External Cloud APIs (LLM / Hugging Face)

    U->>UI: Interact with desktop app
    UI->>Bridge: window.pywebview.api.<method>(args)
    Bridge->>Py: In-process direct dispatch
    Py-->>UI: Return typed JSON result

    Ext->>Py: POST http://127.0.0.1:54321/abrir (CORS *)
    Note over Ext,Py: Unauthenticated loopback interface

    UI->>Py: Request Cloud AI Query / Voice Download
    Py->>Py: Load API Key / HF Token from disk
    Py->>Cloud: HTTPS request with Bearer token or query param
    Cloud-->>Py: Streaming response or binary payload
    Py-->>UI: Render response in desktop UI
```

## Roles and Permissions

Because LiraLoud runs as a single-user desktop application bound to the local OS user session, discrete user authorization roles (such as `admin`, `operator`, or `customer`) do not exist. All capabilities within the application run under the ambient operating system permissions of the active Windows user account.

| Capability | Single User (Ambient Windows User) | Multi-User RBAC | Enforcement Location |
|---|---|---|---|
| Open & read local files | Allowed | N/A | Ambient OS file permissions via Python `open` / PyMuPDF |
| Edit & annotate documents | Allowed | N/A | `backend/documento/procesador_texto.py` |
| Execute local TTS & OCR | Allowed | N/A | Local worker threads (`backend/audio/motor_audio.py`, `backend/documento/ocr_engine.py`) |
| Manage study notes | Allowed | N/A | Local directory `lira_notas/` (`backend/estudio/gestor_notas.py:1-70`) |
| Store & update API keys | Allowed | N/A | `backend/core/gestor_archivos.py:298-319` |
| Trigger document load via extension | Allowed (Any local process) | N/A | `backend/estudio/servidor_extension.py:361-415` |
| Access external cloud LLMs | Allowed (Requires valid key) | N/A | Provider validation (`backend/ia/rag_module/proveedores.py:45-65`) |

## Trust Boundaries

### 1. WebView2 Frontend to Python RPC Bridge & `LiraHttpServer`

- **Mechanism**: Communication between the Preact SPA and the Python backend occurs via Edge WebView2's native host object binding (`window.pywebview.api`) (`web/src/core/webviewBridge.ts`, `backend/core/webview_bridge.py:35-80`). Static SPA assets are served over loopback by `LiraHttpServer` (`backend/core/http_server.py:72-120`), which sets `SO_EXCLUSIVEADDRUSE` on Windows to prevent port hijacking by another local process.
- **Trust Model**: In-process trusted execution. The frontend is served from local application assets (`web/index.html` or internal bundle directory `app_principal.pyw:95-104`). Remote web URLs are not loaded directly into the main application container window.
- **Controls**: Python exposes specific decorated functions via `@eel.expose` / `@puente_webview.expose`. JavaScript calls are validated by Python method arguments; however, no privilege separation exists inside the single OS process.

### 2. Companion Extension Loopback HTTP Server

- **Mechanism**: A multithreaded HTTP server (`ThreadingHTTPServer`) binds to `127.0.0.1:54321` (`backend/estudio/servidor_extension.py:601-615`).
- **Endpoints**:
  - `GET /ping`, `GET /estado`: Health checks returning application status (`backend/estudio/servidor_extension.py:314-317`).
  - `GET /extension/estado`, `/extension/diccionario`, `/extension/teatro`: Retrieves reading state, phonetic dictionary terms, and theater presets (`backend/estudio/servidor_extension.py:318-335`).
  - `GET /extension/karaoke/audio/<token>`: Streams synthesized audio clips (`backend/estudio/servidor_extension.py:336-339`).
  - `GET /privacy/status`: Reports whether privacy mode is active (`backend/estudio/servidor_extension.py:537-555`).
  - `POST /abrir`: Accepts URLs, Base64 PDFs, or raw text to load into the desktop reader (`backend/estudio/servidor_extension.py:361-415`).
  - `POST /extension/preferencias`, `/extension/diccionario`, `/extension/teatro`, `/extension/karaoke/sintetizar`: Syncs mirror preferences and dictionary entries (`backend/estudio/servidor_extension.py:465-495`).
- **Trust Model**: Semi-trusted local loopback. The server sets permissive CORS headers (`Access-Control-Allow-Origin: *`, `backend/estudio/servidor_extension.py:302-307`) to allow requests from Chromium and Edge browser extension background service workers.
- **Authentication**: **None**. Any process or web page executing on the local machine capable of issuing loopback requests to `127.0.0.1:54321` can invoke these endpoints. Payload size limits (`max_bytes` ranging from 64 KB to 2 MB) protect against memory exhaustion (`backend/estudio/servidor_extension.py:417-430`).

### 3. Outbound External API Authentication

- **Hugging Face Hub**:
  - Uses personal user access tokens for downloading voice checkpoints and querying user identity (`https://huggingface.co/api/whoami-v2`).
  - Transmitted via standard HTTP `Authorization: Bearer <token>` headers (`backend/audio/voice_downloader.py:48-52`).
- **Cloud LLM Providers**:
  - Google Gemini: Passed as an API key query parameter (`?key=...`) or bearer token (`backend/ia/llm_providers/gemini_provider.py`). Sensitive URL query keys are sanitized from logs via `RedactingApiKeyFilter` (`backend/core/logger_config.py:14-41`).
  - Groq, OpenAI, DeepSeek, OpenRouter: Transmitted via HTTP request headers (`Authorization: Bearer <api_key>`) over TLS (`backend/ia/llm_providers/openai_compatible_provider.py`, `backend/ia/rag_module/proveedores.py:45-65`).
- **Online Library APIs (Biblioteca)**:
  - Read-only unauthenticated HTTPS requests to `gutendex.com`, `openlibrary.org`, `archive.org`, and `api.mangadex.org` (`backend/estudio/biblioteca_apis.py`, `backend/estudio/biblioteca_apis_extra.py`), gated by Strict Privacy Mode when enabled.
- **In-App Auto-Updater (GitHub Releases)**:
  - Unauthenticated HTTPS requests to `api.github.com/repos/jpgm25342-hub/LiraLoud/releases/latest` and whitelisted GitHub release CDN hosts (`HOSTS_GITHUB_PERMITIDOS` in `backend/core/actualizador.py:13-20`).
  - Completely blocked when `estado_app.modo_privacidad_estricta == True` (returns `motivo: "privacidad"`), and all HTTP redirects are validated by `_GitHubSafeRedirectHandler` (`backend/core/actualizador.py:39-46`).

## Secrets Management

| Secret | Stored Location | Format | Access Control | Encryption at Rest | Rotation / Revocation |
|---|---|---|---|---|---|
| Cloud LLM API Keys (Gemini, Groq, OpenAI, DeepSeek, OpenRouter) | `api_keys.json` (also mirrored in `ajustes_lectura.json`) | Plaintext JSON | Current Windows user file permissions | None (plaintext on disk) | User re-enters key in Settings UI; overwrite via `guardar_api_keys_json` |
| Hugging Face Token | `hf_token.json` | Plaintext JSON | Current Windows user file permissions | None (plaintext on disk) | User clears or updates token via UI; file deleted if cleared (`backend/audio/voice_downloader.py:64-75`) |
| Development / CI Tokens | `.github_token`, `.hf_token`, `.env` | Plaintext files | Current Windows user file permissions | None (plaintext on disk) | Manual rotation; excluded from version control via `.gitignore:5-11` |

### Secret Masking in Logs

To prevent accidental disclosure of credentials in diagnosis files:
- All log output flowing through Python `logging` to `app.log` passes through `RedactingApiKeyFilter` (`backend/core/logger_config.py:22-41`).
- Query parameters matching `?key=`, `?api_key=`, `?apikey=`, or `?token=` are automatically scrubbed and replaced with `***REDACTED***` (`backend/core/logger_config.py:14-20`).

## Cross-Document References

- For threat modeling and boundary analysis, see [Threat model](./threat-model.md).
- For data sensitivity tiers and file handling, see [Data classification](./data-classification.md).
- For configuration file schema details, see [Configuration](../operations/config.md).
- For overall container structure, see [Containers (C4 level 2)](../architecture/c4-containers.md).

## Open questions

- Should loopback HTTP listener `127.0.0.1:54321` enforce a shared secret or origin validation token to prevent unauthorized local web pages from dispatching arbitrary URLs to LiraLoud? (owner: TBD)
- Should user API keys stored in `api_keys.json` and `hf_token.json` be encrypted at rest using Windows Data Protection API (DPAPI / `CryptProtectData`)? (owner: TBD)
- What policy governs API key revocation or expiration notifications within the client UI? (owner: TBD)
