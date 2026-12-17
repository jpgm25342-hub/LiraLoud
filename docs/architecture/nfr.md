---
title: Non-functional requirements
owner: TBD
sources:
  - app_principal.pyw
  - backend/core/webview_bridge.py
  - backend/estudio/servidor_extension.py
  - backend/ia/fts_store.py
  - backend/ia/rag_module/nucleo.py
  - backend/audio/tts/registry.py
  - Instalador_LiraLoud.iss
verified: 347c70e
status: current
---

# Non-functional requirements

Non-functional requirements for LiraLoud reflect its nature as a high-performance, offline-first Windows desktop reading and research application. The system operates directly on client hardware, emphasizing low audio synthesis latency, responsive document scrolling, deterministic lexical search without external network dependencies, and strict protection of private documents and credentials.

Every explicit metric in this specification is derived directly from code configurations, timeouts, and architectural constraints. Targets that are not formally governed by explicit contractual service-level agreements or automated benchmarks are tracked as `TBD (owner: TBD)` and summarized under [Open questions](#open-questions).

## Quality Attributes & Operational Targets

| Area | Target | Measured By | Source Reference | Current Status |
|---|---|---|---|---|
| OS Compatibility | Windows 10 (Build 17763+) and Windows 11 (64-bit `x64compatible`) | Inno Setup manifest check | `Instalador_LiraLoud.iss:35-37` | Verified in Inno Setup compiler rule |
| Startup Concurrency Backlog | TCP server queue depth of 256 connections | `TCPServer.request_queue_size = 256` | `backend/core/webview_bridge.py:19-20` | Implemented to prevent `net::ERR_CONNECTION_REFUSED` during startup |
| Single Instance Ping Latency | Sub-second loopback discovery (`timeout=0.4s`) | Python `requests.get` timeout on `127.0.0.1:54321/ping` | `app_principal.pyw:46-48` | Active in launcher instance check |
| Extension Document Handoff | 5.0 seconds maximum HTTP payload wait | Python `requests.post` timeout on `127.0.0.1:54321/abrir` | `app_principal.pyw:49-53` | Enforced on desktop launcher |
| Lexical Full-Text Search | Offline BM25 ranking via SQLite FTS5 with WAL mode and threading locks | SQLite query execution in `fts_index.sqlite` | `backend/ia/fts_store.py:65-72` | Implemented, thread-safe and offline |
| Audio Streaming & Worker Pre-bake | Multi-threaded background synthesis pipeline preventing UI freeze | Background worker thread pool | `app_principal.pyw:75-77`, `backend/audio/motor_audio.py` | Active in audio subsystem |
| Cloud LLM Token Tracking | Real-time session accounting per provider (e.g. 1M TPM for Gemini Free Tier, 6k TPM for Groq Free Tier, 8k Context for Ollama) | `token_stats.json` tracking | `backend/ia/rag_module/nucleo.py:62-75` | Tracked dynamically in `LiraRAG` |
| UI Minimum Resolution | 900 x 620 pixels minimum desktop window | Window creation parameters in `webview.create_window` | `app_principal.pyw:95-103` | Enforced by pywebview runtime |
| Installation Privilege Requirement | Standard user privileges without UAC elevation requirement | `PrivilegesRequired=lowest` | `Instalador_LiraLoud.iss:25` | Enforced in Inno Setup script |
| System Availability (SLO) | TBD (owner: TBD) | Crash-free desktop sessions percentage | TBD | TBD |
| Audio Synthesis Latency (TTFB) | TBD (owner: TBD) | Time from play request to first PCM audio buffer output | TBD | TBD |
| Memory Footprint Limit | TBD (owner: TBD) | Resident working set memory (RSS) in MB | TBD | TBD |
| Large PDF Rendering Budget | TBD (owner: TBD) | Page render latency for complex PDF documents (ms/page) | TBD | TBD |
| Local Data Retention Policy | TBD (owner: TBD) | Retention and cleanup rules for `temp_converted/` and `lira_db/` | TBD | TBD |
| Backup & Recovery (RPO / RTO) | TBD (owner: TBD) | Study notes and annotation export / restore mechanism | TBD | TBD |

## Cross-Document References

- For system context and external services, see [System context (C4 level 1)](./c4-context.md).
- For internal container breakdown, see [Containers (C4 level 2)](./c4-containers.md).
- For installer construction and system requirements, see [Deployment](./deployment.md).
- For credential storage and privacy boundaries, see [Authentication and credentials](../security/auth.md).
- For configuration flags and environment overrides, see [Configuration](../operations/config.md).
- For runtime error handling and failure recovery, see [Errors](../operations/errors.md).

## Open questions

- What is the target end-to-end latency budget (p95) for real-time streaming TTS across the Kokoro, Pocket, and Piper engines? (owner: TBD)
- What is the maximum acceptable memory limit (RAM working set) for LiraLoud when executing DocLayout-YOLO and RapidOCR concurrently on a low-spec PC (e.g. 8GB RAM)? (owner: TBD)
- What automatic cleanup or retention policy should apply to cached web captures and extracted PDF pages in `temp_converted/`? (owner: TBD)
- Should automated telemetry or crash reporting (opt-in) be defined to measure desktop session availability and crash-free rates? (owner: TBD)
