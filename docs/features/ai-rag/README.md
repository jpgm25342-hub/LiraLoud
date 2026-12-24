---
title: Feature — AI Research & Hybrid RAG (LiraAI & Ollama)
owner: TBD
sources:
  - backend/ia/**
  - backend/estudio/servicios_rpc/rag_rpc.py
  - backend/estudio/servicios_rpc/rag_coordenadas.py
  - backend/estudio/servicios_rpc/ollama_rpc.py
  - web/src/components/liraAI/**
  - web/src/components/tiendaOllama/**
  - web/src/core/runtime/liraAIRuntime.ts
  - web/src/engines/liraAIAudioEngine.ts
  - web/src/engines/liraAIAudioText.ts
  - web/src/engines/liraAIAudioEventos.ts
verified: ed42828
status: current
---

# Feature — AI Research & Hybrid RAG (LiraAI & Ollama)

The AI Research & Hybrid RAG subsystem (`LiraAI`) provides an offline-first research assistant, multi-stage document comprehension pipeline, hybrid semantic retrieval engine, and local model store (`Tienda Ollama`). It fuses lexical BM25 search (SQLite FTS5) with dense vector retrieval (ChromaDB + Ollama embeddings), delivers citations linked to exact PDF highlight bounding boxes, streams LLM completions across local and cloud providers, and routes spoken answers into the text-to-speech engine.

## Purpose & Users

- **Students & Academic Researchers**: Ask exploratory or targeted questions about open scientific papers and textbooks, receiving cited answers (`[F1]`, `[F2]`) with single-click navigation and yellow visual bounding-box highlights on document pages.
- **Privacy-Conscious Readers**: Run 100% offline document analysis, chunking, and generative Q&A through locally hosted Ollama models (`gemma4`, `llama3.1`, `nomic-embed-text`) without data leaving the machine.
- **Power Readers & Multi-Model Users**: Connect cloud provider keys (Gemini, Groq, OpenAI, DeepSeek, OpenRouter) with token consumption telemetry, switch between pre-built academic templates (synthesis, conclusions, glossaries, critical analysis) or dynamic sub-question decomposition, and listen to synthesized speech responses with sentence/word synchronization.
- **Self-Hosters**: Discover, evaluate hardware compatibility (VRAM/RAM tiers), download, pause, resume, and manage local GGUF models from Hugging Face Hub through the integrated `Tienda Ollama` interface.

## Components (C4 level 3)

```mermaid
flowchart TB
    subgraph UI["Frontend UI & State (web/src)"]
        LiraAIChat["liraAIChatStore & LiraAI Modal"]
        PromptsStore["liraAIPromptsStore"]
        TiendaOllama["TiendaOllamaModal & tiendaOllamaStore"]
        CitationNav["liraAICitasNav"]
        LiraAIEngine["liraAIAudioEngine & Events"]
    end

    subgraph RpcBridge["Eel RPC Bridge (backend/estudio/servicios_rpc)"]
        RagRpc["rag_rpc.py"]
        RagCoords["rag_coordenadas.py"]
        OllamaRpc["ollama_rpc.py"]
    end

    subgraph RagCore["RAG & LLM Engine (backend/ia)"]
        LiraRAGCore["rag_module/nucleo.py (LiraRAG)"]
        RAGIngesta["rag_module/ingesta.py"]
        RAGConsultas["rag_module/consultas.py & subpreguntas.py"]
        RAGHistorial["rag_module/historial.py"]
        RAGProveedores["rag_module/proveedores.py"]
        FTSStore["fts_store.py (LiraFTSStore)"]
        OllamaStore["ollama_store.py"]
        LLMFactory["llm_providers/provider_factory.py"]
    end

    subgraph LocalStores["Local Storage & Database"]
        FTSDb["lira_db/fts_index.sqlite (FTS5)"]
        ChromaStore["lira_db/ (ChromaDB Vector Store)"]
        HistoryJson["lira_db/chat_history.json"]
        TokenStats["lira_db/token_stats.json"]
        PromptsJson["prompts_personalizados.json"]
    end

    subgraph Providers["Execution Providers & External"]
        OllamaDaemon["Ollama Daemon (localhost:11434)"]
        CloudLLMs["Cloud APIs (Gemini, Groq, OpenAI, DeepSeek, OpenRouter)"]
        TTSFeature["audio-tts (Speech Synthesis)"]
        DocViewer["document-viewer (PDF Text & Canvas)"]
    end

    LiraAIChat -->|"Eel RPC"| RagRpc
    PromptsStore -->|"Eel RPC"| RagRpc
    CitationNav -->|"Eel RPC"| RagCoords
    TiendaOllama -->|"Eel RPC"| OllamaRpc
    LiraAIEngine --> TTSFeature

    RagRpc --> LiraRAGCore
    RagCoords --> DocViewer
    OllamaRpc --> OllamaStore

    LiraRAGCore --> RAGIngesta
    LiraRAGCore --> RAGConsultas
    LiraRAGCore --> RAGHistorial
    LiraRAGCore --> RAGProveedores

    RAGIngesta --> FTSStore
    RAGIngesta --> ChromaStore
    FTSStore --> FTSDb
    RAGConsultas --> FTSStore
    RAGConsultas --> LLMFactory
    RAGHistorial --> HistoryJson
    RAGProveedores --> TokenStats
    PromptsStore --> PromptsJson

    LLMFactory --> OllamaDaemon
    LLMFactory --> CloudLLMs
    OllamaStore --> OllamaDaemon
```

| Component | Responsibility | Source Path |
|---|---|---|
| `liraAIChatStore` | Controls UI chat state, active conversation thread, streaming response buffer aggregation, source isolation (`ignorarPdf`), and cancellation triggers. | `web/src/components/liraAI/liraAIChatStore.ts` |
| `LiraAI` Preact Tabs | Modular Preact UI tabs (`LiraAIChatTab`, `LiraAIFuentesTab`, `LiraAIConfigTab`, `LiraAISolicitudesTab`) for chat, source selection, provider config, and request telemetry. | `web/src/components/liraAI/LiraAIChatTab.tsx` |
| `TiendaOllamaModal` | On-demand model store modal loaded via `LazyModalSlot` in `AppModals.tsx`. | `web/src/components/tiendaOllama/TiendaOllamaModal.tsx` |
| `liraAICitasNav` | Parses citation tokens (`[F1]`, `[F2]`), calls backend coordinate resolution, requests page navigation in Document Viewer, and paints transient visual highlights. | `web/src/components/liraAI/liraAICitasNav.ts` |
| `liraAIAudioEngine` | Manages karaoke-aligned spoken playback of AI responses, extracting clean reading text from Markdown structures and dispatching chunks to TTS audio hooks. | `web/src/engines/liraAIAudioEngine.ts` |
| `tiendaOllamaStore` | Coordinates hardware capability checks, Hugging Face Hub GGUF catalog searches, model download/pause/cancellation RPC calls, and privacy mode restrictions. | `web/src/components/tiendaOllama/tiendaOllamaStore.ts` |
| `rag_rpc.py` | Exposes Eel endpoints for indexing current PDF, verifying engine readiness, streaming Q&A execution, and loading prompt templates. | `backend/estudio/servicios_rpc/rag_rpc.py` |
| `rag_coordenadas.py` | Resolves text citation fragments to exact PDF page bounding rectangles using PyMuPDF (`fitz`) word streams and OCR word caches. | `backend/estudio/servicios_rpc/rag_coordenadas.py` |
| `ollama_rpc.py` | Exposes Eel endpoints for querying Hugging Face GGUF catalog, launching background `ollama serve`, and streaming download progress. | `backend/estudio/servicios_rpc/ollama_rpc.py` |
| `LiraRAG` | Core controller orchestrating vector memory (`ChromaDB`), persistent lexical index (`LiraFTSStore`), provider settings, prompt templates, and chat sessions. | `backend/ia/rag_module/nucleo.py` |
| `RAGIngestaMixin` | Performs sentence segmentation respecting scientific/medical abbreviations, elastic sliding-window chunking (1200±300 characters), and hybrid indexing. | `backend/ia/rag_module/ingesta.py` |
| `RAGConsultasMixin` | Implements Phase 0 query routing (Via 1: Adaptive document-type Templates, Via 2: Structured Decomposition, Via 3: Direct Pass/RRF), source isolation (`ignorar_pdf`), citation remapping, and streaming. | `backend/ia/rag_module/consultas.py` |
| `idioma_prompts` | Localizes LLM system prompts and template section titles across 10 UI languages (`MAPA_IDIOMAS_UI`: `es`, `en`, `fr`, `de`, `pt`, `ar`, `bn`, `hi`, `ru`, `zh`). | `backend/ia/rag_module/idioma_prompts.py` |
| `LiraFTSStore` | Thread-safe persistent SQLite FTS5 store configured with unicode61 diacritic removal, BM25 scoring, and chunk metadata tables. | `backend/ia/fts_store.py` |
| `LLMProviderFactory` | Factory producing unified provider adapters (`BaseLLMProvider`) for Ollama, Gemini, Groq, OpenAI, DeepSeek, and OpenRouter with SSL pooling. | `backend/ia/llm_providers/provider_factory.py` |
| `ollama_store.py` | Evaluates hardware profiles (VRAM/RAM tiers), queries Hugging Face API, spawns local Ollama daemon, and coordinates model pulls. | `backend/ia/ollama_store.py` |

## Depends on / used by

- **Uses**:
  - `backend/core/estado_global.py`: Accesses loaded PyMuPDF document handle (`estado_app.doc`), base project paths, and application lifecycle states.
  - `backend/documento/ocr_engine.py`: Uses cached word bounding boxes (`obtener_palabras_cache_ocr`) when resolving citation coordinates on scanned pages.
  - [Audio & TTS Playback](../audio-tts/README.md): Receives segmented plain-text sentences from `liraAIAudioEngine` for spoken audio playback.
  - [Document Viewer](../document-viewer/README.md): Receives page navigation requests and paints bounding-box highlight overlays when citations are clicked.
- **Used by**:
  - [Study Notes](../study-notes/README.md): Injects user notes and highlights into RAG context (`contexto_extra`) or restricts query scope via `ignorar_pdf=True`.
  - Shell Settings: Edits provider API keys, default models, and strict offline privacy mode flags.

## Open questions

- `TBD (owner: TBD)`: Automatic background re-indexing strategy when annotations or document text edit operations mutate PDF page text.
- `TBD (owner: TBD)`: Maximum context limit scaling policy for local Ollama models with context windows extending beyond 32k tokens.

## See also

[Data](data.md) · [States](states.md) · [Flows](flows.md) · [Audio TTS](../audio-tts/README.md) · [Document Viewer](../document-viewer/README.md) · [Study Notes](../study-notes/README.md) · [Threat Model](../../security/threat-model.md) · [Errors](../../operations/errors.md)
