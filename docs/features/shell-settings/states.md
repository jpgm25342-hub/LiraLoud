---
title: App Shell, Settings, Zen Mode & i18n — States
owner: TBD
sources:
  - web/src/core/bootstrap/bootstrapOnload.ts
  - web/src/core/bootstrap/bootstrapPantallaCarga.ts
  - web/src/core/bootstrap/bootstrapRamNotice.ts
  - web/src/inicializarModulosApp.ts
  - web/src/engines/herramientas/zenModeEngine.ts
  - web/src/store/appStore.ts
  - web/src/store/ajustesSync.ts
  - web/src/components/actualizador/**
  - web/src/components/creditos/creditosStore.ts
verified: cf3bf22
status: current
---

# States

The App Shell, Settings, and Zen Mode subsystems manage three core operational lifecycles:
1. **Application Bootstrap & Loading Lifecycle** (`PantallaCarga` & `bootstrapOnload.ts`, including startup RAM preload toast via `bootstrapRamNotice.ts` and background update check via `verificarActualizacionApp`).
2. **Zen Mode Layout & Floating Panel Lifecycle** (`zenModeEngine.ts`, replacing the retired `zenRuntime` bridge).
3. **Settings Synchronization & Persistence Lifecycle** (`$ajustesHidratados` & `ajustesSync.ts`), alongside `<ActualizadorModal />` (`$actualizadorModal`: `idle | disponible | descargando | listo_reiniciar | error`) and `<CreditosModal />` slots in `AppModals.tsx`.

## 1. Application Bootstrap Lifecycle

```mermaid
stateDiagram-v2
    [*] --> Mounting: DOMContentLoaded / main.tsx execution
    Mounting --> LoadingScreen: Render PantallaCarga & bind slots
    LoadingScreen --> BridgeConnecting: inicializarWebviewBridge()
    BridgeConnecting --> LoadingAssets: pywebview ready / Eel connected
    LoadingAssets --> HydratingSettings: load voice catalogs & favoritos
    HydratingSettings --> Ready: bootstrapOnload completes / retirarPantallaCarga()
    LoadingAssets --> DeadlockForced: Watchdog timer reaches 8000ms
    DeadlockForced --> Ready: Force fade out pantalla-carga
    Ready --> [*]: App termination
```

| From | To | Trigger | Guard | Code |
|---|---|---|---|---|
| `[*] ` | `Mounting` | `web/src/main.tsx` evaluation | Target slot DOM elements exist | `web/src/main.tsx:32` |
| `Mounting` | `LoadingScreen` | Preact `render(<PantallaCarga />, slot)` | First mounted element | `web/src/main.tsx:34` |
| `LoadingScreen` | `BridgeConnecting`| `inicializarWebviewBridge()` | PyWebView injection pending | `web/src/core/webviewBridge.ts:167` |
| `BridgeConnecting` | `LoadingAssets` | `window.pywebviewready` event fired | Bridge proxy initialized | `web/src/core/webviewBridge.ts:182` |
| `LoadingAssets` | `HydratingSettings`| `cargarPreferenciasVozYSelectores()` completes | Voices and favorites resolved | `web/src/core/bootstrap/bootstrapOnload.ts:88` |
| `HydratingSettings`| `Ready` | `retirarPantallaCarga()` invoked | Initial layout paint finished | `web/src/core/bootstrap/bootstrapPantallaCarga.ts:35` |
| `LoadingAssets` | `DeadlockForced` | Timer fires after 8000ms | Screen still visible | `web/src/core/bootstrap/bootstrapOnload.ts:47` |
| `DeadlockForced` | `Ready` | Watchdog opacity animation completes (500ms) | — | `web/src/core/bootstrap/bootstrapOnload.ts:54` |

## 2. Zen Mode Layout & Floating Panel Lifecycle

Zen Mode switches the DOM between standard multi-bar layout and a minimalist reading view (`body.modo-minimalista`), reparenting filter controls and audio sliders dynamically into floating drawer panels (`#zen-panel-voz`, `#zen-panel-menu`).

```mermaid
stateDiagram-v2
    [*] --> StandardMode: App boots with modo_zen = false
    StandardMode --> ZenActive: toggleModoZen(true)
    
    state ZenActive {
        [*] --> PanelsClosed: Body marked .modo-minimalista
        PanelsClosed --> VoicePanelOpen: toggleZenVoz()
        VoicePanelOpen --> PanelsClosed: Click outside / toggleZenVoz()
        
        PanelsClosed --> MenuPanelOpen: toggleZenMenu()
        MenuPanelOpen --> PanelsClosed: Click outside / toggleZenMenu()
        
        VoicePanelOpen --> MenuPanelOpen: toggleZenMenu() (closes voice panel)
        MenuPanelOpen --> VoicePanelOpen: toggleZenVoz() (closes menu panel)
    }

    ZenActive --> StandardMode: toggleModoZen(false)
```

| From | To | Trigger | Guard | Code |
|---|---|---|---|---|
| `StandardMode` | `ZenActive` | `toggleModoZen(true)` called | Document body available | `web/src/engines/herramientas/zenModeEngine.ts:38` |
| `ZenActive` | `StandardMode` | `toggleModoZen(false)` called | — | `web/src/engines/herramientas/zenModeEngine.ts:74` |
| `PanelsClosed` | `VoicePanelOpen` | User clicks Zen Voice icon (`btn-zen-voz`) | `#zen-panel-voz` exists | `web/src/engines/herramientas/zenModeEngine.ts:89` |
| `VoicePanelOpen`| `PanelsClosed` | Click document outside panel or re-click icon | Not inside panel | `web/src/engines/herramientas/zenModeEngine.ts:133` |
| `PanelsClosed` | `MenuPanelOpen` | User clicks Zen Hamburger menu (`btn-zen-menu`)| `#zen-panel-menu` exists | `web/src/engines/herramientas/zenModeEngine.ts:99` |
| `MenuPanelOpen` | `PanelsClosed` | Click document outside panel or re-click icon | Not inside panel | `web/src/engines/herramientas/zenModeEngine.ts:133` |
| `VoicePanelOpen`| `MenuPanelOpen` | User clicks Zen Hamburger menu | Closes voice panel first | `web/src/engines/herramientas/zenModeEngine.ts:98` |
| `MenuPanelOpen` | `VoicePanelOpen` | User clicks Zen Voice button | Closes menu panel first | `web/src/engines/herramientas/zenModeEngine.ts:88` |

## 3. Settings Synchronization & Persistence Lifecycle

Tracks state transitions when settings are modified in the UI and persisted to `ajustes_lectura.json`.

```mermaid
stateDiagram-v2
    [*] --> Unhydrated: Initial application script parse
    Unhydrated --> Hydrated: hidratarAjustesDesdeBackend() / bootstrap
    Hydrated --> Dirty: User changes setting (slider, toggle, input)
    Dirty --> Syncing: guardarAjustesParciales(patch)
    Syncing --> Hydrated: eel.guardar_ajustes_lectura returns True
    Syncing --> ErrorState: eel returns False / bridge error
    ErrorState --> Hydrated: User retries or defaults restored
```

| From | To | Trigger | Guard | Code |
|---|---|---|---|---|
| `Unhydrated` | `Hydrated` | `hidratarAjustesDesdeBackend()` resolves | Remote settings merged with defaults | `web/src/store/ajustesSync.ts:11` |
| `Hydrated` | `Dirty` | User alters setting in `ConfigModal` or toolbar | Value differs from store | `web/src/components/config/` |
| `Dirty` | `Syncing` | `guardarAjustesParciales(patch)` executed | Eel RPC callable | `web/src/store/ajustesSync.ts:38` |
| `Syncing` | `Hydrated` | Backend confirms JSON write (`True`) | Disk write succeeded | `backend/core/gestor_archivos.py:202` |
| `Syncing` | `ErrorState`| Disk write throws `OSError` or exception | `exito == False` | `backend/core/gestor_archivos.py:203` |

## Findings

- **DOM Reparenting Safety**: When switching into Zen Mode (`activarLayoutModoZen`), audio range sliders (`rng-velocidad`, `rng-pausa`, `rng-tono`) and comboboxes are physically reparented into Zen panel containers using `appendChild`. On returning to Normal Mode (`restaurarLayoutModoNormal`), they are precisely restored before `.fila-controles`. This preserves input values and attached event listeners without re-rendering the widgets.
- **Watchdog Recovery**: In the event that PyWebView fails to load local audio models or an ONNX thread blocks, `bootstrapOnload.ts` runs an 8000ms watchdog timer that forces `pantalla-carga` opacity to 0 and removes it, guaranteeing that the user is never trapped in a permanent black screen.

## Open questions

- `OQ-STATE-SHELL-01`: Should Zen Mode state persist per-document or remain a global application flag? (owner: TBD)

## See also

- [Feature Overview](./README.md)
- [Data Model](./data.md)
- [Flows](./flows.md)
- [Errors & Troubleshooting](../../operations/errors.md)
