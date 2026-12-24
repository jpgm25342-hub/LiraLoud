---
title: Threat model (STRIDE)
owner: TBD
sources:
  - app_principal.pyw
  - backend/core/http_server.py
  - backend/core/webview_bridge.py
  - backend/estudio/servidor_extension.py
  - backend/core/gestor_archivos.py
  - backend/core/actualizador.py
  - backend/core/actualizador_rpc.py
  - backend/audio/voice_downloader.py
  - backend/ia/rag_module/proveedores.py
  - backend/core/logger_config.py
verified: cf3bf22
status: current
---

# Threat model

This document details the threat model for LiraLoud following the **STRIDE** methodology (Spoofing, Tampering, Repudiation, Information Disclosure, Denial of Service, Elevation of Privilege).

Because LiraLoud is a single-user Windows desktop application, the primary threat landscape focuses on local system boundaries, inter-process communication, local HTTP listener exposure, file storage of user secrets, and outbound network communication with cloud AI services.

```mermaid
flowchart TD
    subgraph BrowserProcess["Browser Environment"]
        Ext["Companion Browser Extension"]
        WebPage["Untrusted Local / Web Page"]
    end

    subgraph DesktopHost["Windows Desktop Host"]
        subgraph LiraProcess["LiraLoud Application Process"]
            UI["WebView2 Frontend (Preact)"]
            Bridge["RPC Bridge (pywebview)"]
            Backend["Python Core Backend"]
            Listener["Loopback Server (127.0.0.1:54321)"]
        end

        subgraph LocalDisk["Local Filesystem"]
            SecretFiles["Plaintext Credentials (api_keys.json, hf_token.json)"]
            UserData["Documents, DBs, Notes (lira_db, lira_notas)"]
            Logs["Application Logs (app.log)"]
        end

        Ollama["Local Ollama Daemon (127.0.0.1:11434)"]
    end

    subgraph CloudAPIs["External SaaS & Cloud"]
        HF["Hugging Face Hub"]
        LLM["Cloud LLM Providers (OpenAI, Gemini, Groq, etc.)"]
    end

    Ext -->|Boundary 1: HTTP Loopback| Listener
    WebPage -.->|Boundary 1: Malicious Loopback Attempt| Listener
    UI <-->|Boundary 2: In-Process RPC Bridge| Bridge
    Bridge <--> Backend
    Listener --> Backend
    Backend <-->|Boundary 3: Local Filesystem Read/Write| LocalDisk
    Backend <-->|Boundary 4: Local HTTP Daemon| Ollama
    Backend -->|Boundary 5: Outbound TLS REST| CloudAPIs
```

## Trust Boundaries

1. **Boundary 1: Browser Extension / Local Network → Extension HTTP Server (`127.0.0.1:54321`)**
   - *Description*: The unauthenticated HTTP listener in `backend/estudio/servidor_extension.py` receives document opening commands, text selections, audio requests, and preference synchronizations.
   - *Actors*: Companion browser extension, local processes, or malicious browser tabs issuing cross-origin requests to `http://127.0.0.1:54321`.

2. **Boundary 2: Edge WebView2 Frontend ↔ Python Backend Runtime**
   - *Description*: Bidirectional RPC channel implemented via `window.pywebview.api` and `evaluate_js` (`backend/core/webview_bridge.py`).
   - *Actors*: Embedded Preact SPA and Python backend methods.

3. **Boundary 3: Python Backend Runtime ↔ Local Filesystem Persistence**
   - *Description*: Read and write operations for configuration files, API keys, document text, SQLite FTS5 index, ChromaDB vector collections, and diagnostic logs.
   - *Actors*: LiraLoud process, ambient Windows operating system user account, and third-party local software.

4. **Boundary 4: Python Backend Runtime ↔ Local Ollama Server (`127.0.0.1:11434`)**
   - *Description*: Local loopback HTTP communication between the RAG module and the independently installed Ollama daemon for embeddings and local LLM generation.
   - *Actors*: Python backend RAG engine and Ollama daemon.

5. **Boundary 5: Python Backend Runtime → External Cloud APIs (HTTPS)**
   - *Description*: Outbound network traffic across the public internet to Hugging Face Hub (voice downloads) and third-party AI APIs (Google Gemini, Groq, OpenAI, DeepSeek, OpenRouter).
   - *Actors*: Python backend HTTP clients and external cloud service endpoints.

## STRIDE Threat Matrix

| Boundary | STRIDE Category | Threat Description | Example Scenario | Existing Mitigation in Code | Identified Gap / Action |
|---|---|---|---|---|---|
| **Boundary 1** (Browser → `127.0.0.1:54321` / `LiraHttpServer`) | **Spoofing** | Untrusted origin invokes loopback server endpoints pretending to be the companion extension, or another local process hijacks the loopback asset port on Windows. | A malicious website executes `fetch('http://127.0.0.1:54321/abrir', ...)` or a local process binds the same loopback port. | `LiraHttpServer` enforces `SO_EXCLUSIVEADDRUSE` on Windows (`backend/core/http_server.py:72-90`); extension server verifies payload structure (`_leer_payload_post_abrir`, `backend/estudio/servidor_extension.py:348-359`). | Missing origin verification or shared secret token between extension and desktop app. Permissive CORS (`Access-Control-Allow-Origin: *`) allows any web origin to post. |
| **Boundary 1** (Browser → `127.0.0.1:54321`) | **Tampering** | Malicious payload modifies global phonetic rules or reading preferences. | A malicious script on the host sends `POST /extension/diccionario` or `POST /extension/teatro` with corrupt data to pollute reading pronunciation. | Request bodies are restricted by maximum size (`max_bytes=256*1024`, `backend/estudio/servidor_extension.py:465-495`) and JSON parsing errors return HTTP 400. | No validation of individual dictionary schema or semantic sanity checks beyond JSON deserialization. |
| **Boundary 1** (Browser → `127.0.0.1:54321`) | **Denial of Service** | Resource exhaustion via excessive synthesis or file download requests. | Rapidly repeated `POST /abrir` calls pointing to very large remote files exhaust disk space or block worker threads. | Direct downloads enforce timeouts (`timeout=60`, `backend/estudio/servidor_extension.py:165-175`), and processing runs in daemon threads. | No rate limiting per minute or maximum concurrent download limit on the extension HTTP server. |
| **Boundary 1** (Browser → `127.0.0.1:54321`) | **Information Disclosure** | Local web page queries reading status or extracts study notes. | A local script queries `GET /extension/estado` or `GET /extension/diccionario` to harvest what document or vocabulary the user is currently reading. | None; endpoints respond with 200 OK and JSON state to any localhost request (`backend/estudio/servidor_extension.py:314-335`). | Add local authentication token requirement or strict Origin header check (e.g., `chrome-extension://...`). |
| **Boundary 2** (WebView2 ↔ Python Bridge) | **Tampering / Injection** | Cross-Site Scripting (XSS) or prototype pollution in frontend triggering unintended Python calls. | User opens a document containing hostile HTML/JS payloads that escape web rendering and invoke sensitive exposed methods via `window.pywebview.api`. | Document text is parsed via PyMuPDF text layer / RapidOCR, not rendered as raw unescaped HTML; UI is built with Preact components escaping markup. | Audit any raw `dangerouslySetInnerHTML` or dynamic DOM insertions in web UI components. |
| **Boundary 2** (WebView2 ↔ Python Bridge) | **Elevation of Privilege** | Arbitrary code execution via dynamic JavaScript evaluation. | Backend invokes `ventana.evaluate_js(codigo_js)` with unsanitized strings injected into JavaScript functions. | String arguments are safely JSON-encoded using `json.dumps(..., ensure_ascii=False)` before interpolation (`backend/core/webview_bridge.py:82-105`). | Bridge evaluation is protected against stale callbacks (`_evaluate_js_seguro`, `backend/core/webview_bridge.py:53-75`). |
| **Boundary 3** (Backend ↔ Local Filesystem) | **Information Disclosure** | Unencrypted credentials read by other software running under the same user session. | Plaintext `api_keys.json` or `hf_token.json` read by malware or shared desktop users. | Secrets are written to dedicated JSON files (`backend/core/gestor_archivos.py:298-319`, `backend/audio/voice_downloader.py:64-75`) and strictly excluded from Git (`.gitignore:5-11`). | Plaintext on disk; recommend implementing Windows DPAPI encryption at rest (`CryptProtectData`). |
| **Boundary 3** (Backend ↔ Local Filesystem) | **Information Disclosure** | API keys or tokens leaked into log files. | Diagnostic logging writes out full HTTP requests containing API keys in URLs. | `RedactingApiKeyFilter` intercepts log records and redacts query parameters matching sensitive keys (`backend/core/logger_config.py:14-41`). | HTTP client logging (e.g., `httpx`, `httpcore`) is suppressed to `WARNING` level (`backend/core/logger_config.py:43-46`). |
| **Boundary 3** (Backend ↔ Local Filesystem) | **Tampering** | Path traversal when opening or saving user notes. | Note folder names or document titles containing `../` escape the intended `lira_notas/` directory. | Folder names are sanitized via `limpiar_nombre_carpeta` stripping `[\\/*?:"<>|]` (`backend/estudio/gestor_notas.py:18-24`). | Validate that relative paths resolve strictly inside `lira_notas/` base directory. |
| **Boundary 4** (Backend → Local Ollama `127.0.0.1:11434`) | **Denial of Service / Failure** | Unresponsive local daemon blocks backend workers. | Ollama server is crashed or hangs on a large prompt, stalling Python threads. | Requests to Ollama are executed asynchronously in thread pool executors (`concurrent.futures.ThreadPoolExecutor`, `backend/ia/rag_module/proveedores.py:100-150`). | Set explicit connect and read timeouts on Ollama HTTP client requests. |
| **Boundary 5** (Backend → Cloud APIs) | **Information Disclosure** | User document excerpts leaked to external cloud providers when privacy is desired. | User assumes RAG is 100% offline but has a cloud provider configured, sending document context across the internet. | Privacy Mode toggle blocks cloud voices and restricts execution to local offline models (`backend/estudio/servidor_extension.py:537-555`). | Clearly indicate in the UI whether the active AI provider is local (Ollama) or external cloud (Gemini, Groq, OpenAI). |
| **Boundary 5** (Backend → Cloud APIs) | **Spoofing / Man-in-the-Middle** | Interception of outbound API keys or prompt text over untrusted networks. | Public Wi-Fi attacker intercepts API calls to Hugging Face or OpenAI. | All outbound requests enforce HTTPS and default TLS certificate verification via `certifi` (`app_principal.pyw:30-36`). | Mitigated by standard TLS 1.2+ certificate pinning and verification. |
| **Boundary 5** (Backend → GitHub Releases) | **Tampering / Spoofing / Path Traversal** | Malicious redirect, corrupted/trojanized installer binary, or path traversal in release asset filename during in-app auto-update. | Compromised DNS/redirect points installer download to a non-GitHub host, or asset name contains `../`. | `HOSTS_GITHUB_PERMITIDOS` HTTPS-only whitelist, `_GitHubSafeRedirectHandler` blocking non-GitHub redirects (`redirect_no_permitido`), `sanitizar_nombre_instalador` (`^[A-Za-z0-9._-]+\.exe$`, rejecting `/`, `\`, `..`), mandatory `sha256sums.txt` SHA-256 verification before atomic `os.replace` and detached `subprocess.Popen`, and full block when `modo_privacidad_estricta == True` (`backend/core/actualizador.py`). | Mitigated by code; if `sha256_url` is absent on a release, verification is skipped (`sha256_verificado = False`). |

## Cross-Document References

- For credential and authentication details, see [Authentication and authorization](./auth.md).
- For data sensitivity classifications, see [Data classification](./data-classification.md).
- For overall component boundaries, see [Containers (C4 level 2)](../architecture/c4-containers.md).
- For system deployment boundaries, see [Deployment](../architecture/deployment.md).

## Open questions

- Should the companion extension listener (`backend/estudio/servidor_extension.py`) generate an ephemeral session token stored in memory and shared with the browser extension via an explicit pairing flow? (owner: TBD)
- Should Windows DPAPI (`CryptProtectData` / `CryptUnprotectData`) be introduced to encrypt `api_keys.json` and `hf_token.json` transparently for the local Windows user? (owner: TBD)
- Should an automated outbound network firewall or telemetry blocker be implemented when Privacy Mode is activated? (owner: TBD)
