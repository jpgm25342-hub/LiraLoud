---
title: System context (C4 level 1)
owner: TBD
sources:
  - app_principal.pyw
  - backend/estudio/servidor_extension.py
  - backend/estudio/biblioteca_apis.py
  - backend/estudio/biblioteca_apis_extra.py
  - backend/ia/rag_module/nucleo.py
  - backend/ia/llm_providers/provider_factory.py
  - backend/audio/voice_downloader.py
  - backend/core/version.py
  - backend/core/actualizador.py
verified: cf3bf22
status: current
---

# System context

LiraLoud is an offline-first Windows desktop reading workstation and assistive studio (`app_principal.pyw:1-167`). It unifies text-to-speech audio synthesis with synchronized karaoke highlighting, high-precision PDF document parsing, full-text search, OCR, study notes management, offline neural translation, and an integrated RAG (Retrieval-Augmented Generation) research assistant. The application operates primarily offline on local hardware, while selectively interacting with external AI cloud providers and voice model repositories when configured by the user.

```mermaid
flowchart TB
    user(["Desktop Reader / Researcher<br/>[User]"])
    companionExt["Companion Browser Extension<br/>[External Chromium Extension]<br/>(liraloud-extension)"]

    subgraph localMachine["User Local Machine (Windows 10/11)"]
        system["<b>LiraLoud Desktop Application</b><br/>Assistive Reader & Research Studio<br/>(pywebview, Python 3.10+, Preact SPA)"]
        ollamaEngine["Ollama Server<br/>[Local Daemon]<br/>127.0.0.1:11434"]
        winMedia["Windows Media Subsystem<br/>[System Component]<br/>SMTC, pycaw, OneCore TTS"]
    end

    huggingFace["Hugging Face Hub<br/>[External Cloud Repository]<br/>huggingface.co"]
    githubReleases["GitHub Releases API<br/>[External Cloud Repository]<br/>api.github.com"]
    cloudLLMs["Cloud LLM Providers<br/>[External SaaS APIs]<br/>Gemini, Groq, OpenAI, DeepSeek, OpenRouter"]
    onlineLibs["Online Library APIs<br/>[External Read-Only Catalogs]<br/>Gutendex, Open Library, Internet Archive, MangaDex"]

    user -->|"Reads documents, listens to TTS, highlights text"| system
    companionExt -->|"Sends web articles and PDFs over HTTP (127.0.0.1:54321)"| system
    system -->|"Local LLM queries and embeddings (HTTP)"| ollamaEngine
    system -->|"Audio session ducking, system media controls, native TTS"| winMedia
    system -->|"Downloads neural voice models and ONNX checkpoints (HTTPS)"| huggingFace
    system -->|"Checks app releases & downloads SHA-256 verified installers (HTTPS)"| githubReleases
    system -->|"Streaming prompts and completions (HTTPS REST)"| cloudLLMs
    system -->|"Catalog search, covers & public-domain downloads (HTTPS)"| onlineLibs
```

## Actors and External Systems

| Actor or system | Role | Integration | Owner |
|---|---|---|---|
| Desktop Reader / Researcher | Primary end user operating the desktop workstation to read documents, listen to neural TTS, take notes, and interact with the AI assistant | Windows desktop GUI window powered by Edge WebView2 (`app_principal.pyw:95-104`) | — |
| Companion Browser Extension (`liraloud-extension`) | External Chromium / Edge companion extension that captures web articles and PDF URLs from the browser and dispatches them to LiraLoud | Loopback HTTP REST / POST requests on `http://127.0.0.1:54321` (`backend/estudio/servidor_extension.py:17-48`) | TBD |
| Local Ollama Server | Offline LLM and embedding engine running as an external daemon on the host machine | HTTP REST API on `http://127.0.0.1:11434` (`backend/ia/rag_module/nucleo.py:27-31`, `backend/ia/llm_providers/provider_factory.py:29-30`) | TBD |
| Windows Media & Audio Subsystem | Operating system media controls (System Media Transport Controls / SMTC), audio ducking via Windows Core Audio (WASAPI / `pycaw`), and native OneCore voices | Win32 / COM / WinSDK bindings (`app_principal.pyw:20-27`, `LiraLoud.spec:45-47`) | TBD |
| Hugging Face Hub | Cloud model repository providing downloadable neural voice weights (Kokoro, Piper ONNX, Pocket-TTS) and model metadata | HTTPS requests to `https://huggingface.co/` with optional user token (`backend/audio/voice_downloader.py:44-58`) | TBD |
| GitHub Releases API | External release distribution endpoint for in-app auto-update checks, release notes, `sha256sums.txt`, and Windows installer `.exe` downloads | HTTPS requests to `https://api.github.com/repos/jpgm25342-hub/LiraLoud/releases/latest` and whitelisted GitHub CDN hosts (`backend/core/version.py:1-3`, `backend/core/actualizador.py:13-20`) | TBD |
| Cloud LLM Providers | External AI service providers offering streaming inference for RAG analysis, document summarization, and chat | HTTPS REST APIs using user-supplied API keys for Google Gemini, Groq, OpenAI, DeepSeek, and OpenRouter (`backend/ia/rag_module/nucleo.py:41-59`, `backend/ia/llm_providers/provider_factory.py:25-36`) | TBD |
| Online Library APIs (Biblioteca) | External read-only public-domain book, comic, and manga catalogs | HTTPS REST requests to `gutendex.com`, `openlibrary.org`, `archive.org`, and `api.mangadex.org` (`backend/estudio/biblioteca_apis.py:17-20`, `backend/estudio/biblioteca_apis_extra.py:17-20`) | TBD |

## Cross-Document References

- For container-level decomposition and internal process topology, see [Containers (C4 level 2)](./c4-containers.md).
- For packaging, installation, and binary release pipeline, see [Deployment](./deployment.md).
- For reliability targets, performance limits, and system constraints, see [Non-functional requirements](./nfr.md).
- For local installation and developer environment setup, see [Local setup](../operations/local-setup.md).
- For configuration keys and credential storage, see [Configuration](../operations/config.md).
- For operational troubleshooting, see [Errors](../operations/errors.md).

## Open questions

- What is the long-term packaging and distribution strategy for the Companion Browser Extension (`liraloud-extension`) across Edge and Chrome Web Stores? (owner: TBD)
- Should local Ollama lifecycle management (auto-start, installation check) be bundled directly into LiraLoud or remain purely user-managed? (owner: TBD)
- What outbound network policies or proxy configurations should be officially supported for corporate / restricted offline networks? (owner: TBD)
