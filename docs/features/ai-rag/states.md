---
title: Feature — AI Research & Hybrid RAG Lifecycles and States
owner: TBD
sources:
  - backend/ia/rag_module/nucleo.py
  - backend/ia/rag_module/ingesta.py
  - backend/ia/rag_module/consultas.py
  - backend/ia/ollama_store.py
  - web/src/components/liraAI/liraAIChatStore.ts
  - web/src/components/tiendaOllama/tiendaOllamaStore.ts
  - web/src/engines/liraAIAudioEngine.ts
verified: ed42828
status: current
---

# States — AI Research & Hybrid RAG

This document models the lifecycle states for document indexing, RAG query processing and streaming, Ollama model installation and local server daemon management, and spoken response karaoke audio playback.

## Document Indexing Lifecycle

```mermaid
stateDiagram-v2
    [*] --> Idle
    Idle --> ExtractingText: rag_indexar_documento_actual()
    ExtractingText --> SegmentingChunks: text extracted (native or OCR)
    ExtractingText --> Failed: no readable text found
    SegmentingChunks --> IndexingFTS5: elastic chunks formed (1200±300 chars)
    IndexingFTS5 --> CheckingVectorPrereqs: chunks saved to SQLite FTS5
    CheckingVectorPrereqs --> GeneratingEmbeddings: Ollama & ChromaDB available
    CheckingVectorPrereqs --> IndexedFTSOnly: Ollama inactive or model missing
    GeneratingEmbeddings --> IndexedHybrid: ChromaDB collection updated
    GeneratingEmbeddings --> IndexedFTSOnly: embedding generation failed (fallback)
    IndexedHybrid --> [*]
    IndexedFTSOnly --> [*]
    Failed --> [*]
```

| From | To | Trigger | Guard | Code |
|---|---|---|---|---|
| `Idle` | `ExtractingText` | UI trigger or auto-indexing on query | PDF open in `estado_app.doc` | `backend/estudio/servicios_rpc/rag_rpc.py:rag_indexar_documento_actual` |
| `ExtractingText` | `SegmentingChunks` | Text extracted from pages | Page text or OCR words present | `backend/estudio/servicios_rpc/rag_rpc.py:rag_indexar_documento_actual` |
| `ExtractingText` | `Failed` | Extraction returns empty | `not todas_paginas_crudas` | `backend/estudio/servicios_rpc/rag_rpc.py:rag_indexar_documento_actual` |
| `SegmentingChunks` | `IndexingFTS5` | Semantic grouping complete | Chunks list non-empty | `backend/ia/rag_module/ingesta.py:ingestar_documento` |
| `IndexingFTS5` | `CheckingVectorPrereqs` | FTS5 transaction committed | SQLite write succeeded | `backend/ia/fts_store.py:guardar_documento` |
| `CheckingVectorPrereqs` | `GeneratingEmbeddings` | Check Ollama and ChromaDB | Ollama reachable & embed model exists | `backend/ia/rag_module/ingesta.py:_indexar_vectores_chroma` |
| `CheckingVectorPrereqs` | `IndexedFTSOnly` | Prerequisite missing | Ollama not running or Chroma missing | `backend/ia/rag_module/ingesta.py:_indexar_vectores_chroma` |
| `GeneratingEmbeddings` | `IndexedHybrid` | Vectors added to Chroma | Embeddings created and stored | `backend/ia/rag_module/ingesta.py:_indexar_vectores_chroma` |
| `GeneratingEmbeddings` | `IndexedFTSOnly` | Embedding call throws exception | Fallback gracefully to BM25 | `backend/ia/rag_module/ingesta.py:_indexar_vectores_chroma` |

---

## RAG Query & Streaming Lifecycle

```mermaid
stateDiagram-v2
    [*] --> Standby
    Standby --> RoutingPhase0: enviarPreguntaLiraAI()
    RoutingPhase0 --> Via1Template: explicit template keyword matched
    RoutingPhase0 --> Via2Decomposition: complex query (>180 chars, multiple ?)
    RoutingPhase0 --> Via3DirectPass: short focused question (<=180 chars)
    Via1Template --> RetrievingContext: sub-questions expanded from template
    Via2Decomposition --> RetrievingContext: planner LLM emits sub-questions JSON
    Via3DirectPass --> CheckingBypass: inspect document size vs provider limit
    CheckingBypass --> FullDocBypass: doc chars <= provider bypass limit
    CheckingBypass --> RetrievingContext: doc chars > limit (hybrid retrieval)
    RetrievingContext --> LLMInference: RRF fusion + prompt assembled
    FullDocBypass --> LLMInference: full text injected directly
    LLMInference --> StreamingTokens: provider yields response chunks
    StreamingTokens --> FinalizingCitations: stream completes
    FinalizingCitations --> RemappingCitations: citations [F#] normalized & remapped
    RemappingCitations --> Completed: answer displayed, chat history saved
    LLMInference --> ErrorHandling: network timeout, quota exceeded, or privacy block
    StreamingTokens --> Aborted: user clicks cancel button
    ErrorHandling --> Standby: toast/alert shown
    Aborted --> Standby: partial text retained
    Completed --> Standby: ready for next query
```

| From | To | Trigger | Guard | Code |
|---|---|---|---|---|
| `Standby` | `RoutingPhase0` | User submits query in chat | Query non-empty & valid provider | `web/src/components/liraAI/liraAIChatStore.ts:enviarMensaje` |
| `RoutingPhase0` | `Via1Template` | Keyword rule or template flag | Matches `_REGLAS_PLANTILLA_KEYWORDS`; adaptive doc-type (`detectar_tipo_documento`) & 10-language localization (`localizar_plantilla_subpreguntas`) | `backend/ia/rag_module/consultas.py:_enrutar_consulta` |
| `RoutingPhase0` | `Via2Decomposition` | Length or multiple questions | `len(pregunta) > 180` or `? >= 2` | `backend/ia/rag_module/consultas.py:_enrutar_consulta` |
| `RoutingPhase0` | `Via3DirectPass` | Focused query | Default fallback | `backend/ia/rag_module/consultas.py:_enrutar_consulta` |
| `Via3DirectPass` | `FullDocBypass` | Small doc check | `len(texto_completo) <= limite_contexto` | `backend/ia/rag_module/consultas.py:_construir_contexto_via3` |
| `LLMInference` | `StreamingTokens` | Stream tokens arriving | Callback registered | `backend/ia/rag_module/consultas.py:_generar_respuesta_llm_async` |
| `StreamingTokens` | `FinalizingCitations` | Stream ends successfully | Completion tokens parsed | `backend/ia/rag_module/consultas.py:_generar_respuesta_llm_async` |
| `FinalizingCitations` | `RemappingCitations` | Normalize bracket citations | `_normalizar_citas_f` applied | `backend/ia/rag_module/consultas_subpreguntas.py:_normalizar_citas_f` |
| `RemappingCitations` | `Completed` | Save message to history | Chat history write succeeds | `backend/ia/rag_module/historial.py:agregar_mensaje_chat` |

---

## Ollama Model Download & Server Lifecycle

```mermaid
stateDiagram-v2
    [*] --> CheckingServer
    CheckingServer --> ServerActive: localhost:11434 responds 200
    CheckingServer --> SpawningServer: localhost:11434 unreachable & binary exists
    CheckingServer --> MissingOllama: binary not found in PATH
    SpawningServer --> ServerActive: `ollama serve` launched & healthcheck 200
    SpawningServer --> ServerFailed: healthcheck timeout after 6 retries
    ServerActive --> ModelBrowsing: user opens Tienda Ollama
    ModelBrowsing --> PullingModel: descargar_modelo_ollama(name)
    PullingModel --> DownloadingLayers: Ollama pull progress stream
    DownloadingLayers --> Paused: pausar_descarga_ollama()
    Paused --> PullingModel: resume download
    DownloadingLayers --> Cancelled: cancelar_descarga_ollama()
    DownloadingLayers --> InstalledReady: pull status 'success' (100%)
    InstalledReady --> ServerActive: model appears in installed list
    Cancelled --> ServerActive: partial download cleaned up
    MissingOllama --> [*]
    ServerFailed --> [*]
```

| From | To | Trigger | Guard | Code |
|---|---|---|---|---|
| `CheckingServer` | `ServerActive` | Healthcheck GET `/api/tags` | Status 200 | `backend/ia/ollama_store.py:iniciar_ollama_local` |
| `CheckingServer` | `SpawningServer` | Connection failed | `shutil.which('ollama') is not None` | `backend/ia/ollama_store.py:iniciar_ollama_local` |
| `CheckingServer` | `MissingOllama` | Connection failed | `shutil.which('ollama') is None` | `backend/ia/ollama_store.py:iniciar_ollama_local` |
| `SpawningServer` | `ServerActive` | Healthcheck loop | Responds within 3 seconds | `backend/ia/ollama_store.py:iniciar_ollama_local` |
| `ModelBrowsing` | `PullingModel` | User clicks Install on model card | Privacy mode inactive or allowed | `web/src/components/tiendaOllama/tiendaOllamaStore.ts:iniciarDescargaModelo` |
| `DownloadingLayers` | `Paused` | User clicks pause | Active thread accepts pause event | `backend/ia/ollama_store.py:pausar_descarga_ollama` |
| `DownloadingLayers` | `Cancelled` | User clicks cancel | Cancellation flag asserted | `backend/ia/ollama_store.py:cancelar_descarga_ollama` |
| `DownloadingLayers` | `InstalledReady` | Ollama stream emits success | Status == 'success' | `backend/ia/ollama_store.py:descargar_modelo_ollama` |

## Findings

- If privacy mode is toggled while an active streaming LLM query is in flight with a cloud provider, the in-flight request finishes unless aborted by the user. Subsequent queries are blocked synchronously.
- When an embedding model in Ollama fails mid-index, the document remains completely queryable through SQLite FTS5 (BM25 mode) without throwing a terminal error to the user interface.

## See also

[README](README.md) · [Data](data.md) · [Flows](flows.md) · [Errors](../../operations/errors.md)
