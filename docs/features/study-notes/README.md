---
title: Study Notes, Extractions & Screen Capture — Feature
owner: TBD
sources:
  - backend/estudio/gestor_notas.py
  - backend/estudio/gestor_extracciones.py
  - backend/estudio/captura_pantalla.py
  - backend/estudio/servicios_rpc/dictado_rpc.py
  - backend/estudio/servicios_rpc/sistema_media.py
  - web/src/components/notas/**
  - web/src/components/capturaExtraccion/**
  - web/src/core/runtime/capturaRuntime.ts
  - web/src/components/zenPaneles/SubrayadorExtraccionesModal.tsx
verified: ed42828
status: current
---

# Study Notes, Extractions & Screen Capture

A personal knowledge management, visual extraction, and note-taking subsystem in LIRALOUD2. It provides an Obsidian-compatible Markdown notebook with frontmatter metadata, local voice dictation powered by `faster-whisper`, PDF visual snippet extractions saved to disk with metadata indexing, and multi-monitor desktop screen capture overlay that exports snips as printable/readable PDFs.

## Purpose & Users

- **Target users**: Students, researchers, and self-learners reading PDFs or studying across multiple applications who need to take notes, capture visual excerpts, extract highlights, and transcribe thoughts hands-free.
- **Main use cases**:
  - Authoring structured Markdown notes with YAML frontmatter, categorized by book title and topic tag (`backend/estudio/gestor_notas.py:notas_guardar`), with `NotasModal` loaded on-demand via `LazyModalSlot` in `web/src/AppModals.tsx`.
  - Quick note modal docked to current document reading position (`web/src/components/notas/NotaRapidaPanel.tsx:abrirPanelNotaRapida`).
  - Offline microphone voice dictation transcribing speech to text directly into notes (`backend/estudio/servicios_rpc/dictado_rpc.py:transcribir_dictado_voz`).
  - Extracting visual rectangular clippings from PDF pages into `lira_capturas/` with persistent JSON catalog (`backend/estudio/gestor_extracciones.py:guardar_captura_extraccion`).
  - Multi-monitor desktop screen snip overlay generating temporary PDF documents (`backend/estudio/captura_pantalla.py:iniciar_captura_pantalla`).
  - Browsing, filtering, and jumping to highlighted text and visual extractions (`web/src/components/zenPaneles/SubrayadorExtraccionesModal.tsx`).

## Components (C4 level 3)

```mermaid
flowchart TB
    subgraph Frontend["Web Frontend (React + TypeScript)"]
        NotasUI["NotasModal & NotasList\nMarkdown Note Management"]
        QuickNoteUI["NotaRapidaPanel\nFloating Quick Note Drawer"]
        DictadoUI["notasDictado.ts\nWeb Audio / MediaRecorder"]
        RecorteUI["capturaOverlayEngine.ts\nPDF Canvas Snippet Overlay"]
        ExtraccionesUI["SubrayadorExtraccionesModal\nHighlights & Captures Gallery"]
    end

    subgraph Backend["Python Backend (Eel RPC Bridge)"]
        NotasMgr["gestor_notas.py\nMarkdown & Vault Hierarchy"]
        DictadoRPC["dictado_rpc.py\nfaster-whisper Lazy Engine"]
        ExtraccionesMgr["gestor_extracciones.py\nJSON Index & PNG Storage"]
        ScreenCap["captura_pantalla.py\nMultiMonitorSnipper (Tkinter + Win32)"]
    end

    subgraph Storage["Filesystem Storage"]
        VaultDir["Obsidian-compatible Vault\nlira_notas/{book}/{tag}/*.md"]
        CapturasDir["Captures Directory\nlira_capturas/*.png & extracciones.json"]
        TempPdf["Temporary PDF Storage\ntemp_converted/captura_*.pdf"]
    end

    NotasUI -->|"Eel RPC (notas_*)"| NotasMgr
    QuickNoteUI -->|"Eel RPC (notas_guardar)"| NotasMgr
    DictadoUI -->|"Eel RPC (transcribir_dictado_voz)"| DictadoRPC
    RecorteUI -->|"Eel RPC (guardar_captura_extraccion)"| ExtraccionesMgr
    ExtraccionesUI -->|"Eel RPC (obtener_capturas_libro)"| ExtraccionesMgr

    NotasMgr -->|"Read / Write .md"| VaultDir
    ExtraccionesMgr -->|"Read / Write .png & JSON"| CapturasDir
    ScreenCap -->|"Generate PDF"| TempPdf
```

| Component | Responsibility | Code |
|---|---|---|
| `gestor_notas.py` | Manages markdown files, parses YAML frontmatter, creates directory hierarchies, and executes text search filters | `backend/estudio/gestor_notas.py` |
| `gestor_extracciones.py` | Saves cropped PNG clippings and manages the JSON index (`extracciones.json`) per book | `backend/estudio/gestor_extracciones.py` |
| `captura_pantalla.py` | Win32 multi-monitor screen snip tool using Tkinter canvas overlays and PIL ImageGrab | `backend/estudio/captura_pantalla.py` |
| `dictado_rpc.py` | Lazy-loads `faster-whisper` (`tiny` model) in INT8 on CPU to transcribe Base64 audio blobs | `backend/estudio/servicios_rpc/dictado_rpc.py` |
| `NotaRapidaPanel.tsx` | Minimal quick note input anchored to the currently active PDF document and page | `web/src/components/notas/NotaRapidaPanel.tsx` |
| `NotasModal.tsx` / `NotasList.tsx` | Full-screen notebook modal for searching, editing, filtering, and organizing notes | `web/src/components/notas/NotasModal.tsx` |
| `capturaOverlayEngine.ts` | In-browser visual selection overlay on top of the rendered PDF canvas | `web/src/components/capturaExtraccion/capturaOverlayEngine.ts` |
| `SubrayadorExtraccionesModal.tsx` | Dual gallery for reviewing text highlights and visual image extractions | `web/src/components/zenPaneles/SubrayadorExtraccionesModal.tsx` |

## Depends on / used by

- **Uses**:
  - [Document Viewer](../document-viewer/README.md) — reads current PDF document path and page context to tag notes and extractions.
  - [PDF Interactive Editor & Shapes](../pdf-editor/README.md) — coordinates with visual overlays and selection modes.
  - Shell & Settings — reads dictation language preferences and strict offline privacy mode.
- **Used by**:
  - AI RAG & Ollama Engine — notes can be processed via AI actions (e.g. improve, summarize, expand).
  - Export Studio — notes and extractions can be exported alongside study sessions.

## Open questions

- `OQ-STUDY-01`: Should notes storage support cloud syncing or remote git backends in addition to the local Obsidian-compatible folder? (owner: TBD)
- `OQ-STUDY-02`: Should screen captures from `captura_pantalla.py` be directly indexed into `extracciones.json` instead of only producing temporary standalone PDFs? (owner: TBD)

## See also

- [Data Model](./data.md)
- [States](./states.md)
- [Flows](./flows.md)
- [System Architecture](../../architecture/c4-containers.md)
- [Data Classification](../../security/data-classification.md)
