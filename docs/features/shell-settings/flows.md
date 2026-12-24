---
title: App Shell, Settings, Zen Mode & i18n — Flows
owner: TBD
sources:
  - web/src/main.tsx
  - web/src/AppModals.tsx
  - web/src/core/webviewBridge.ts
  - web/src/core/bootstrap/bootstrapOnload.ts
  - web/src/core/bootstrap/bootstrapRamNotice.ts
  - web/src/components/actualizador/**
  - web/src/components/config/ConfigFooter.tsx
  - web/src/store/ajustesSync.ts
  - backend/core/gestor_archivos.py
  - web/src/i18n/index.ts
  - web/src/i18n/i18nDom.ts
  - web/src/engines/herramientas/zenModeEngine.ts
  - web/src/engines/herramientas/atajosEngine.ts
  - web/src/engines/herramientas/atajosPure.ts
verified: cf3bf22
status: current
---

# Flows

This document details the primary sequence flows for bootstrapping the SPA (including `LazyModalSlot` on-demand modal loading in `AppModals.tsx`) and initializing the PyWebView bridge, changing and persisting reading settings, dynamically switching the UI language, toggling Zen Mode with DOM reparenting (directly via `zenModeEngine.ts`, without the retired `zenRuntime` bridge), and dispatching global keyboard shortcuts.

## 1. SPA Bootstrap & RPC Bridge Readiness

```mermaid
sequenceDiagram
    autonumber
    actor User
    participant Browser as Web Browser (PyWebView)
    participant Main as main.tsx & Bootstrap
    participant Bridge as webviewBridge.ts
    participant Python as backend/core/gestor_archivos.py
    participant Disk as Disk Storage

    User->>Browser: Launches LiraLoud executable
    Browser->>Main: Loads web/index.html & executes main.tsx
    Main->>Main: Mounts PantallaCarga into v3-slot-pantalla-carga
    Main->>Bridge: inicializarWebviewBridge()
    Note over Bridge: Waits for window.pywebviewready or window.eel
    Browser->>Bridge: Dispatches pywebviewready event
    Bridge->>Bridge: Wraps window.pywebview.api in Proxy
    Main->>Main: inicializarBootstrap()
    Main->>Bridge: eel.cargar_ajustes_lectura()
    Bridge->>Python: Invokes cargar_ajustes_lectura()
    Python->>Disk: Reads ajustes_lectura.json
    Python-->>Bridge: Returns configuration dictionary
    Bridge-->>Main: Resolves settings promise
    Main->>Main: Hydrates Nanostores ($ajustes, $modoPrivacidad)
    Main->>Main: bootstrapOnload: finishes asset scans
    Main->>Main: bootstrapOnload: checks favorite-voice RAM preload (bootstrapRamNotice.ts) & triggers background verificarActualizacionApp()
    Main->>Main: PantallaCarga.retirarPantallaCarga() (fade out)
    Main-->>User: Main application shell visible and ready
```

### Edge cases and error handling:
- **Missing or Corrupted JSON**: If `ajustes_lectura.json` is corrupted or missing, `backend/core/gestor_archivos.py:validar_json` catches `JSONDecodeError` and returns built-in fallback defaults.
- **RPC Deadlock Watchdog**: If loading hangs beyond 8000ms, the watchdog timer in `bootstrapOnload.ts` triggers, logging a centinela alert and force-closing the loading screen to grant the user access to the shell.

---

## 2. Changing and Persisting a Setting

```mermaid
sequenceDiagram
    autonumber
    actor User
    participant ConfigUI as ConfigModal / Tab
    participant Sync as ajustesSync.ts
    participant Store as appStore.ts ($ajustes)
    participant Bridge as webviewBridge.ts
    participant Python as gestor_archivos.py
    participant Disk as ajustes_lectura.json

    User->>ConfigUI: Modifies setting (e.g. toggles modo_privacidad)
    ConfigUI->>Sync: guardarAjustesParciales({ modo_privacidad: true })
    Sync->>Store: Updates $ajustes map and $modoPrivacidad atom
    Sync->>Bridge: eel.guardar_ajustes_lectura(siguiente)
    Bridge->>Python: guardar_ajustes_lectura(data)
    Python->>Python: _fusionar_subdict_no_vacios (protects API keys)
    Python->>Disk: Writes JSON formatted with indent=4
    Python-->>Bridge: Returns True (boolean)
    Bridge-->>Sync: Resolves persistence promise
    Sync-->>ConfigUI: Updates save state indicator
```

### Edge cases and error handling:
- **API Key Protection**: When persisting partial patches, `_fusionar_subdict_no_vacios()` preserves existing non-empty `ia_cloud_keys` and `ia_cloud_modelos` entries so an accidental partial payload cannot erase sensitive cloud credentials.
- **Filesystem Permissions**: If disk write fails due to permissions or full storage, Python catches `OSError` and returns `False`; frontend logs the warning without throwing unhandled exceptions.

---

## 3. Switching UI Locale (i18n)

```mermaid
sequenceDiagram
    autonumber
    actor User
    participant Dropdown as ConfigIdiomaTab / UI
    participant I18n as i18n/index.ts
    participant DOM as i18nDom.ts
    participant Store as Nanostore $idiomaActual
    participant LocalStorage as Browser localStorage
    participant Backend as gestor_archivos.py

    User->>Dropdown: Selects new locale (e.g. "fr" / Français)
    Dropdown->>I18n: toggleIdiomaDrop("fr")
    I18n->>Store: $idiomaActual.set("fr")
    I18n->>LocalStorage: localStorage.setItem("liraloud_idioma_ui", "fr")
    I18n->>DOM: aplicarTraduccionesDOM(LOCALES_I18N, "fr", document)
    DOM->>DOM: Traverses elements with [data-i18n], updates text & titles
    I18n->>Dropdown: Dispatches CustomEvent "lira:idioma-cambiado"
    I18n->>Backend: Persists idioma_ui: "fr" into ajustes_lectura.json
    Dropdown-->>User: Entire UI updates dynamically without page reload
```

### Edge cases and error handling:
- **Unknown Language Code**: `esCodigoIdiomaValido()` validates incoming code against `IDIOMAS_SOPORTADOS`. Unrecognized codes are discarded and default to `'es'`.
- **Restricted Storage**: If `localStorage` access is blocked in sandbox environments, the catch handler ignores the storage exception and continues memory-only translation.

---

## 4. Toggling Zen Mode (DOM Reparenting)

```mermaid
sequenceDiagram
    autonumber
    actor User
    participant Bar as BarraSuperior
    participant ZenEngine as zenModeEngine.ts
    participant DOM as Document DOM Trees
    participant Store as appStore.ts

    User->>Bar: Clicks Zen Mode toggle button
    Bar->>ZenEngine: toggleModoZen(true)
    ZenEngine->>DOM: document.body.classList.add("modo-minimalista")
    ZenEngine->>DOM: Moves .fila-filtros into #zen-filtros-container
    ZenEngine->>DOM: Moves .box-columnas into #zen-limites-container
    ZenEngine->>DOM: Reparents speed/pitch/pause sliders into #zen-*-container
    ZenEngine->>Store: Updates $ajustes { modo_zen: true }
    Note over DOM: Full-height, clean distraction-free reading canvas
    
    User->>Bar: Clicks Exit Zen Mode button
    Bar->>ZenEngine: toggleModoZen(false)
    ZenEngine->>DOM: document.body.classList.remove("modo-minimalista")
    ZenEngine->>DOM: Restores .fila-filtros back to #banner-container
    ZenEngine->>DOM: Restores sliders back to .fila-ajustes before .fila-controles
    ZenEngine->>DOM: Hides #zen-panel-voz and #zen-panel-menu
    ZenEngine->>Store: Updates $ajustes { modo_zen: false }
```

---

## 5. Global Keyboard Shortcut Dispatch

```mermaid
sequenceDiagram
    autonumber
    actor User
    participant Window as window keydown event
    participant Atajos as atajosEngine.ts
    participant Pure as atajosPure.ts
    participant Target as Subsystem Handler (e.g. Visor / Audio)

    User->>Window: Presses shortcut (e.g. Space or "control+o")
    Window->>Atajos: onKeyDown(event)
    Atajos->>Pure: esElementoEditableTeclado(event.target)
    alt Focused in input, textarea, or contenteditable
        Pure-->>Atajos: Returns true
        Note over Atajos: Ignores hotkey to allow normal typing
    else Not an editable input
        Pure-->>Atajos: Returns false
        Atajos->>Pure: construirComboTeclado(event)
        Pure-->>Atajos: Returns normalized string (e.g. "control+o")
        Atajos->>Atajos: Matches combo against loaded atajos.json map
        Atajos->>Target: Executes registered action (e.g. abrirBuscadorPDF())
        Atajos->>Window: event.preventDefault()
    end
```

### Edge cases and error handling:
- **Escape Key Interception**: Pressing `Escape` calls `manejarEscapeGlobal()` which immediately closes any active PDF search bar, dismisses open dialog overlays, and cancels active vertical column layout drag operations.
- **Tutorial Guard**: If an interactive tutorial tour step is currently blocking spacebar input (`leerTutorialBloquearEspacioLegacy()`), the `play_pause` action is blocked until the step completes.

## Open questions

- `OQ-FLOW-SHELL-01`: Should shortcut conflicts or custom user remappings be broadcast through an event bus to update UI tooltips dynamically? (owner: TBD)

## See also

- [Feature Overview](./README.md)
- [Data Model](./data.md)
- [States](./states.md)
- [Configuration Guide](../../operations/config.md)
- [Threat Model](../../security/threat-model.md)
