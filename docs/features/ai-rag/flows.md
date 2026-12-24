---
title: Feature — AI Research & Hybrid RAG Flows
owner: TBD
sources:
  - backend/ia/rag_module/consultas.py
  - backend/ia/rag_module/consultas_subpreguntas.py
  - backend/ia/rag_module/ingesta.py
  - backend/estudio/servicios_rpc/rag_rpc.py
  - backend/estudio/servicios_rpc/rag_coordenadas.py
  - backend/ia/ollama_store.py
  - web/src/components/liraAI/liraAIChatStore.ts
  - web/src/components/liraAI/liraAICitasNav.ts
  - web/src/engines/liraAIAudioEngine.ts
verified: ed42828
status: current
---

# Flows — AI Research & Hybrid RAG

This document details sequence flows for hybrid retrieval and LLM chat execution, document indexing into ChromaDB and SQLite FTS5, Ollama model installation from Hugging Face Hub, spoken answer playback, and provider fallback with privacy mode enforcement.

## Hybrid Retrieval & LLM Chat (BM25 + Vector Fusion + Citation Coordinates)

```mermaid
sequenceDiagram
    autonumber
    actor User
    participant UI as LiraAI Chat UI
    participant Bridge as Eel RPC Bridge
    participant RAG as LiraRAG (consultas.py)
    participant FTS as LiraFTSStore (SQLite FTS5)
    participant Chroma as ChromaDB Vector Store
    participant LLM as LLM Provider (Ollama or Cloud)
    participant DocView as Document Viewer

    User->>UI: Enters query & clicks Send
    UI->>Bridge: rag_preguntar_stream_asistente(pregunta, doc_id)
    Bridge->>RAG: preguntar_stream_async()
    RAG->>RAG: Phase 0 Routing (Via 1 Adaptive / Via 2 / Via 3) & 10-Lang UI Prompt Localization

    par Parallel Search
        RAG->>FTS: buscar_lexico(query, top_k=15)
        FTS-->>RAG: Lexical BM25 Hits
    and
        RAG->>Chroma: collection.query(query_texts=[query], n_results=15)
        Chroma-->>RAG: Dense Vector Hits
    end

    RAG->>RAG: Reciprocal Rank Fusion (RRF: score = 1/(60+rank))
    RAG->>RAG: Assemble context prompt with numbered sources [F1]...[Fn]
    RAG->>LLM: Stream completion (system_prompt + context + history)

    loop Token Streaming
        LLM-->>RAG: Chunk token text
        RAG-->>Bridge: stream_callback(token)
        Bridge-->>UI: eel.recibirTokenLiraAI(token)
        UI-->>User: Renders incremental Markdown
    end

    RAG->>RAG: Normalize citations (_normalizar_citas_f)
    RAG->>RAG: Remap sources to active [F1]...[Fk]
    RAG-->>Bridge: Final payload (texto, fuentes, stats)
    Bridge-->>UI: Finalizes message & displays citation chips

    opt User clicks citation badge [F1]
        User->>UI: Clicks [F1] chip
        UI->>Bridge: rag_obtener_coordenadas_fuente(doc_path, texto, pag_ini, pag_fin)
        Bridge->>Bridge: rag_coordenadas.py (PyMuPDF & OCR word match)
        Bridge-->>UI: Bounding box rects & target page
        UI->>DocView: Navigate to page & draw transient yellow highlight
    end
```

---

## Indexing a Document into ChromaDB + SQLite FTS5

```mermaid
sequenceDiagram
    autonumber
    actor User
    participant UI as Document Viewer / LiraAI
    participant Bridge as rag_rpc.py
    participant RAG as LiraRAG (ingesta.py)
    participant FTS as LiraFTSStore (fts_store.py)
    participant Ollama as Ollama Embeddings
    participant Chroma as ChromaDB (lira_documentos)

    User->>UI: Loads PDF document
    UI->>Bridge: rag_indexar_documento_actual()
    Bridge->>Bridge: Extract raw text per page (native fitz + OCR cache fallback)
    Bridge->>RAG: ingestar_documento(doc_id, paginas, limite_chars=1200)

    RAG->>RAG: _agrupar_oraciones (elastic window 1200±300 chars + overlap)
    RAG->>FTS: guardar_documento(doc_id, chunks, total_paginas)
    FTS->>FTS: Insert into `chunks` table & `chunks_fts` virtual table
    FTS-->>RAG: FTS5 commit successful

    alt Ollama & ChromaDB available
        loop For each chunk
            RAG->>Ollama: embeddings(model="nomic-embed-text", prompt=chunk.text)
            Ollama-->>RAG: 768-dim float vector
        end
        RAG->>Chroma: collection.add(ids, embeddings, documents, metadatas)
        Chroma-->>RAG: Vector collection updated
        RAG-->>Bridge: mode = "hibrido_fts_chroma"
    else Ollama unreachable or model missing
        RAG-->>Bridge: mode = "fts_bm25" (graceful fallback)
    end

    Bridge-->>UI: Indexing completed notification
```

---

## Installing and Pulling an Ollama Model (Tienda Ollama)

```mermaid
sequenceDiagram
    autonumber
    actor User
    participant UI as Tienda Ollama Modal
    participant Store as tiendaOllamaStore.ts
    participant RPC as ollama_rpc.py
    participant OS as ollama_store.py
    participant HF as Hugging Face Hub API
    participant Daemon as Ollama Daemon

    User->>UI: Opens Tienda Ollama
    UI->>Store: abrirTiendaOllama()
    Store->>RPC: obtener_info_hardware_ollama()
    RPC->>OS: Evaluates VRAM, RAM, CPU cores
    OS->>Daemon: GET /api/tags
    alt Daemon not active
        OS->>OS: Subprocess spawn `ollama serve`
        OS->>Daemon: Healthcheck poll until 200 OK
    end
    OS-->>RPC-->>Store: Hardware spec & recommended tier

    User->>UI: Searches models or selects recommended GGUF
    Store->>RPC: buscar_modelos_hf_gguf(query, limit=15)
    RPC->>OS: HTTP query to Hugging Face API
    OS->>HF: GET https://huggingface.co/api/models?filter=gguf&sort=downloads
    HF-->>OS: GGUF model metadata list
    OS-->>RPC-->>Store: Normalized model cards

    User->>UI: Clicks "Download / Install"
    Store->>RPC: descargar_modelo_ollama(model_name)
    RPC->>OS: Pull model in background thread
    loop Ollama Pull Progress
        OS->>Daemon: POST /api/pull
        Daemon-->>OS: Stream JSON (completed, total, status)
        OS-->>RPC: Progress callback
        RPC-->>Store: actualizarProgresoOllama(pct, status)
        Store-->>UI: Updates progress bar in model card
    end
    OS-->>RPC-->>Store: Download completed (status="success")
    Store-->>UI: Refresh installed models list
```

---

## LiraAI Spoken Response Playback (Audio & TTS Integration)

```mermaid
sequenceDiagram
    autonumber
    actor User
    participant UI as LiraAI Response Bubble
    participant AudioEng as liraAIAudioEngine.ts
    participant TextUtil as liraAIAudioText.ts
    participant TTS as audioRuntime & TTS Subsystem

    User->>UI: Clicks "Listen" button on answer bubble
    UI->>AudioEng: liraIniciarLecturaSecuencial(contenedor, btnId)
    AudioEng->>TextUtil: extraerTextoLimpioParaLectura(markdown)
    TextUtil->>TextUtil: Strip code blocks, Markdown headers, and citations [F#]
    TextUtil->>TextUtil: segmentarTextoEnOracionesIA(cleanText)
    AudioEng->>AudioEng: Wrap visual words in DOM karaoke spans (`.ia-k-palabra`)

    loop For each readable sentence
        AudioEng->>TTS: hablarTexto(sentence, onSentenceEnd)
        TTS->>TTS: Kokoro / Piper / Pocket synthesis & playback
        loop Word alignment callback
            TTS-->>AudioEng: Current word index timestamp
            AudioEng->>UI: Highlights active word (`ia-k-activa`)
        end
        TTS-->>AudioEng: Sentence finished
        AudioEng->>AudioEng: Advance cursor to next sentence
    end

    AudioEng->>UI: Clear karaoke highlights & restore button state
```

---

## Provider Fallback & Privacy-Mode Failure Paths

```mermaid
sequenceDiagram
    autonumber
    actor User
    participant UI as LiraAI Interface
    participant Store as liraAIChatStore.ts
    participant Bridge as rag_rpc.py
    participant RAG as LiraRAG (proveedores.py)
    participant Cloud as Cloud LLM Provider (Gemini / Groq / OpenAI)
    participant Local as Ollama Local Provider

    User->>UI: Submits query with Cloud Provider selected
    UI->>Store: enviarMensaje()

    alt Privacy Mode is Active (Strict Offline)
        Store->>Store: estaModoPrivacidadActivo() == true
        alt Cloud Provider was chosen
            Store->>UI: Show Toast: "Modo privacidad activo: función en línea bloqueada"
            Store->>Store: Auto-switch active provider to "ollama" (Local)
        end
    end

    Store->>Bridge: rag_preguntar_stream_asistente()
    Bridge->>RAG: preguntar_stream_async()

    alt Outbound Cloud Call Fails (Timeout / 401 / Quota Exceeded)
        RAG->>Cloud: HTTP request via httpx
        Cloud-->>RAG: HTTP 429 Rate Limit or Connection Timeout
        RAG->>RAG: Log warning & check fallback configuration
        RAG-->>Bridge: {"exito": false, "error": "Quota exceeded (429). Switch to local Ollama."}
        Bridge-->>UI: Display error alert with suggested switch
        opt User switches to Ollama
            User->>UI: Selects Ollama provider
            UI->>Bridge: rag_configurar_proveedor("ollama")
            UI->>Bridge: Re-sends query to local Ollama
            Bridge->>Local: Executes inference offline on localhost:11434
            Local-->>Bridge-->>UI: Streaming success
        end
    end
```

## Idempotency and Resiliency

- **Atomic File Writing**: Chat history (`lira_db/chat_history.json`) and token statistics (`lira_db/token_stats.json`) use temporary files (`.tmp`) followed by atomic rename (`os.replace`) to prevent corruption during unexpected shutdowns.
- **Lexical BM25 Redundancy**: If Ollama crashes or embedding models are missing, document ingestion and search degrade gracefully to SQLite FTS5 BM25 search without throwing unhandled exceptions.
- **Cancellation Safety**: In-flight LLM token streaming requests can be halted at any moment by the user without leaving orphaned background threads in the Eel bridge.

## See also

[README](README.md) · [Data](data.md) · [States](states.md) · [Threat Model](../../security/threat-model.md) · [Errors](../../operations/errors.md)
