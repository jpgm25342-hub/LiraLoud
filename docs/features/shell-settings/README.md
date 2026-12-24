---
title: Feature — App Shell, Settings, Zen Mode & i18n
owner: TBD
sources:
  - backend/core/gestor_archivos.py
  - backend/core/estado_global.py
  - backend/core/webview_bridge.py
  - backend/core/version.py
  - backend/core/actualizador.py
  - backend/core/actualizador_rpc.py
  - web/src/main.tsx
  - web/src/AppModals.tsx
  - web/src/inicializarModulosApp.ts
  - web/src/core/bootstrap/bootstrapOnload.ts
  - web/src/core/bootstrap/bootstrapRamNotice.ts
  - web/src/store/appStore.ts
  - web/src/store/ajustesSync.ts
  - web/src/store/runtimeState.ts
  - web/src/components/shell/**
  - web/src/components/config/**
  - web/src/components/actualizador/**
  - web/src/components/creditos/**
  - web/src/i18n/**
  - web/src/engines/herramientas/zenModeEngine.ts
  - web/src/engines/herramientas/zenModePure.ts
  - web/src/engines/herramientas/atajosEngine.ts
  - web/src/engines/herramientas/atajosPure.ts
  - design/system.md
  - web/css/**
verified: cf3bf22
status: current
---

# Feature — App Shell, Settings, Zen Mode & i18n

The App Shell, Settings, Zen Mode & i18n subsystem forms the foundational presentation and runtime framework of LiraLoud. It hosts the single-page application (SPA) layout (`AppModals.tsx` with `LazyModalSlot` on-demand modal loading), coordinates PyWebView/Eel remote procedure calls (RPC), manages centralized reading settings persistence (`ajustes_lectura.json`), handles configurable keyboard shortcuts (`atajos.json`), delivers multi-language UI translation across 10 locales, implements the distraction-free Zen Mode reading canvas (`zenModeEngine.ts`, with the legacy `zenRuntime` bridge retired), and enforces the numbered CSS tier architecture (`web/css/01-core/` through `04-funciones/`, `web/css/MAPA_CSS.txt`, `--ui-contraste` tokens, zero `!important`, and TS color-leak guard) alongside Comic top-bar/sub-dock controls (`IconoEditarVinietas`, `IconoSecuencia`, `SelectorModoLecturaPopover`).

## Purpose & Users

- **Readers & Students**: Experience a distraction-free, full-height reading environment via Zen Mode, quickly adjust reading cadence and display modes, switch interface languages seamlessly, and navigate books using customizable hotkeys.
- **Power Users & Customizers**: Fine-tune reading typography, audio ducking, equalizer presets, OCR parameters, AI credentials, and keyboard bindings from a multi-tab settings modal.
- **Global & Multilingual Users**: Interact with the application in their native language across 10 supported locales (`es`, `en`, `fr`, `de`, `zh`, `pt`, `ru`, `ar`, `hi`, `bn`) with instant DOM translation updates and persistence.
- **Open-Source Auditors**: Inspect open-source licenses, software attributions, SBOM catalog (`creditosCatalogo.ts`), and legal terms via the integrated `<CreditosModal />` (`CREDITS.txt`).
- **Desktop Users**: Receive automatic background update checks at startup (`bootstrapOnload.ts` → `verificarActualizacionApp`) or trigger manual checks from `ConfigFooter.tsx`, with SHA-256 verified installer downloads in `<ActualizadorModal />`.

## Components (C4 level 3)

```mermaid
flowchart TB
    subgraph UI["Frontend Presentation & Core (web/src)"]
        MainRoot["main.tsx & AppModals"]
        ShellUI["Shell Layout (BarraSuperior, CuerpoPrincipal, PantallaCarga)"]
        ZenEngine["ZenModeEngine (zenModeEngine.ts & zenModePure.ts)"]
        ConfigModal["ConfigModal & Tabs (ConfigModal.tsx)"]
        CreditosView["CreditosModal (creditosStore.ts)"]
        AtajosEngine["AtajosEngine (atajosEngine.ts & atajosPure.ts)"]
        I18nEngine["I18n Subsystem (i18nDom.ts & locales/)"]
        AppStores["Nanostores ($ajustes, $modoPrivacidad, $idiomaActual)"]
        AjustesSync["ajustesSync.ts & bootstrapAjustesUI.ts"]
        BridgeClient["webviewBridge.py client / Eel Proxy"]
    end

    subgraph BackendCore["Backend Python Core (backend/core)"]
        WebviewBridge["webview_bridge.py (PyWebView / Eel RPC Dispatcher)"]
        GestorArchivos["gestor_archivos.py (JSON Persistence)"]
        EstadoGlobal["estado_global.py (EstadoApp Singleton)"]
    end

    subgraph DiskStorage["Local Disk JSON & Assets"]
        AjustesJson["ajustes_lectura.json"]
        AtajosJson["atajos.json"]
        CreditsFile["CREDITS.txt"]
    end

    MainRoot --> ShellUI
    MainRoot --> AppStores
    ShellUI --> ZenEngine
    ShellUI --> ConfigModal
    ShellUI --> CreditosView
    ShellUI --> I18nEngine
    MainRoot --> AtajosEngine

    ConfigModal --> AjustesSync
    AjustesSync --> AppStores
    AjustesSync --> BridgeClient

    AtajosEngine --> BridgeClient
    CreditosView --> CreditsFile

    BridgeClient -->|"Eel WebSocket RPC / pywebview API"| WebviewBridge
    WebviewBridge --> GestorArchivos
    WebviewBridge --> EstadoGlobal

    GestorArchivos --> AjustesJson
    GestorArchivos --> AtajosJson
```

| Component | Responsibility | Source Path |
|---|---|---|
| `main.tsx` & `AppModals.tsx` | Mounts root DOM slots, initializes the PyWebView/Eel RPC bridge, orchestrates subsystem engines, and injects global modals. | `web/src/main.tsx:1`, `web/src/AppModals.tsx:1` |
| `BarraSuperior` & `CuerpoPrincipal` | Renders top navigation bar, document playback controls, reading filters, edition toggles, and viewer canvas slots. | `web/src/components/shell/barraSuperior/BarraSuperior.tsx`, `web/src/components/shell/CuerpoPrincipal.tsx` |
| `PantallaCarga` & `bootstrapOnload.ts` | Displays boot screen progress, executes watchdog deadlock timer (8000ms), and transitions to main shell once assets are ready. | `web/src/components/shell/PantallaCarga.tsx`, `web/src/core/bootstrap/bootstrapOnload.ts:47` |
| `zenModeEngine.ts` & `zenModePure.ts` | Controls minimalist reading DOM restructuring (`modo-minimalista`), reparents voice/filter widgets into floating Zen panels, and manages overlay dismissals. | `web/src/engines/herramientas/zenModeEngine.ts:38`, `web/src/engines/herramientas/zenModePure.ts:1` |
| `ConfigModal.tsx` & Tabs | Multi-tab configuration dialog managing Voice Lab, Audio/EQ/Ducking, PDF/Karaoke styles, Keyboard Shortcuts, Language, and Privacy. | `web/src/components/config/ConfigModal.tsx`, `web/src/components/config/` |
| `CreditosModal.tsx` | Renders software attributions, licenses, and legal notices loaded from `CREDITS.txt` with external browser launcher. | `web/src/components/creditos/CreditosModal.tsx:64`, `web/src/components/creditos/creditosStore.ts:18` |
| `atajosEngine.ts` & `atajosPure.ts` | Global `keydown` keyboard shortcut listener, key combo normalizer (`control+o`, `alt+n`), and action dispatcher ignoring active form fields. | `web/src/engines/herramientas/atajosEngine.ts:63`, `web/src/engines/herramientas/atajosPure.ts:1` |
| `i18n` subsystem | Internationalization engine managing 10 locale JSON bundles (`es`, `en`, `fr`, etc.), DOM `[data-i18n]` translation, and dynamic format interpolations. | `web/src/i18n/index.ts:1`, `web/src/i18n/i18nDom.ts:1`, `web/src/i18n/locales/index.ts:1` |
| `$ajustes` & `ajustesSync.ts` | Centralized Nanostores reactive state (`$ajustes`, `$modoPrivacidad`) with debounced JSON hydration and persistence via Eel. | `web/src/store/appStore.ts:18`, `web/src/store/ajustesSync.ts:11` |
| `webview_bridge.py` | PyWebView window lifecycle manager, Eel RPC function registration decorator (`@eel.expose`), and JavaScript bridge bridgehead. | `backend/core/webview_bridge.py` |
| `gestor_archivos.py` | Safe JSON disk persistence with corruption recovery (`validar_json`), subdictionary key merging, and default fallback generation. | `backend/core/gestor_archivos.py:27` |
| `estado_global.py` | Central Python singleton (`estado_app`) storing shared runtime flags, active document descriptors, layout caches, and audio work queues. | `backend/core/estado_global.py:7` |

## Depends on / used by

- **Uses**:
  - `backend/core/webview_bridge.py`: Dispatches all RPC calls between browser UI and Python backend.
  - `backend/core/gestor_archivos.py`: Persists configuration (`ajustes_lectura.json`), shortcut maps (`atajos.json`), and library state.
  - `backend/core/estado_global.py`: Shared runtime state for privacy mode, document paths, and worker thread cancellation.
  - `web/css/`: CSS custom properties token system adhering to the 60–30–10 Warm Café palette and Dark Mode grayscale rules (`design/system.md`).
- **Used by**:
  - [Audio & TTS Playback](../audio-tts/README.md): Consumes speed, pitch, volume, audio ducking, and equalizer settings.
  - [Document Viewer](../document-viewer/README.md): Embedded within `CuerpoPrincipal` and responsive to Zen Mode DOM mutations.
  - [PDF OCR & Search](../pdf-ocr-search/README.md): Consumes auto-OCR and OCR language preferences.
  - [PDF Editor](../pdf-editor/README.md): Toggled via BarraSuperior tools and keyboard shortcut dispatches.
  - [AI & RAG Workspace](../ai-rag/README.md): Persists API keys, cloud model choices, and Ollama configuration.
  - [Study Notes, Extractions & Screen Capture](../study-notes/README.md): Triggers notes modal, quick note drawer, and screen crop via global shortcuts.
  - [Translation Theater](../translation-theater/README.md): Synchronizes theater indicator and dual-voice toggle from Zen panel.

## Open questions

- `OQ-SHELL-01`: Should window geometry (width, height, maximized state) be persisted into `ajustes_lectura.json` across app launches? (owner: TBD)
- `OQ-SHELL-02`: Should custom user-created shortcut combinations undergo collision validation in `ConfigAtajosTab.tsx` before saving? (owner: TBD)

## See also

[Data](data.md) · [States](states.md) · [Flows](flows.md) · [Local Setup](../../operations/local-setup.md) · [Configuration](../../operations/config.md) · [Data Classification](../../security/data-classification.md) · [Threat Model](../../security/threat-model.md)
