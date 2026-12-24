---
title: Tutorial & Onboarding Guide — States
owner: TBD
sources:
  - backend/core/gestor_archivos.py
  - web/src/engines/tutorial/tutorialCicloVida.ts
  - web/src/engines/tutorial/tutorialSelectorIdioma.ts
  - web/src/engines/tutorial/tutorialState.ts
  - web/src/engines/tutorial/tutorialAudio.ts
  - web/src/engines/tutorial/tutorialHints.ts
verified: cf3bf22
status: current
---

# States

## Tutorial Lifecycle State Machine

The tutorial subsystem transitions through first-launch language detection, step navigation, waiting for DOM interactions or conditional events, audio narration playback, and state cleanup.

```mermaid
stateDiagram-v2
    [*] --> Inactive

    Inactive --> LanguageSelection: abrirTutorial(auto=true, completado=false)
    Inactive --> HubOpen: abrirTutorial(auto=false) or LanguageSelected

    LanguageSelection --> HubOpen: onConfirmLanguage(code)
    LanguageSelection --> Inactive: modal cancelled / closed

    HubOpen --> StepNavigation: select Module (modoEjecucion='modulo') or Submodule ('submodulo')
    HubOpen --> Inactive: close Hub

    state StepNavigation {
        [*] --> RenderingStep
        RenderingStep --> SpotlightAndHints: DOM element resolved / SVG micro-animation
        SpotlightAndHints --> AudioNarration: narration triggered
        SpotlightAndHints --> WaitingInteraction: step has conditional action
        AudioNarration --> WaitingInteraction: audio playing / finished
        WaitingInteraction --> StepAdvancing: condition met / next clicked
        StepAdvancing --> RenderingStep: has next step in block
    }

    StepNavigation --> EndOfBlockCard: end of module/submodule (#tour-cierre-overlay)
    EndOfBlockCard --> StepNavigation: Next module/submodule or Repeat
    EndOfBlockCard --> HubOpen: Back to Hub
    StepNavigation --> HubOpen: #btn-tour-hub clicked

    StepNavigation --> Cleanup: saltarTutorial() [user skips]
    StepNavigation --> Cleanup: cerrarTutorial(completado=true) [lineal finished]

    state Cleanup {
        [*] --> StoppingAudio
        StoppingAudio --> RemovingDomHints
        RemovingDomHints --> RevertingDemoData
        RevertingDemoData --> PersistingState
        PersistingState --> ReloadingApp
    }

    Cleanup --> Inactive: window.location.reload()
```

## State Transitions

| From | To | Trigger | Guard | Code |
|---|---|---|---|---|
| `Inactive` | `LanguageSelection` | Shell initialization checks `cargar_estado_tutorial` | `auto === true && !completado && !desdeSelectorIdioma` | `tutorialCicloVida.ts:abrirTutorial` |
| `LanguageSelection` | `StepNavigation` | User confirms selected language (`btn-continuar`) | Selected code is valid | `tutorialSelectorIdioma.ts:mostrarSelectorIdiomaInicial` |
| `Inactive` | `StepNavigation` | User launches tutorial manually from settings / menu | — | `tutorialCicloVida.ts:abrirTutorial(0)` |
| `RenderingStep` | `SpotlightAndHints` | Step definition loaded, card positioned | Target element found or coordinate fallback active | `tutorialMotor.ts:sincronizarSpotlightPaso1`, `tutorialHints.ts` |
| `SpotlightAndHints` | `AudioNarration` | Step rendered and audio not muted | `!audioMuteado && Boolean(locucion)` | `tutorialAudio.ts:narrarPasoTutorial` |
| `AudioNarration` | `WaitingInteraction` | TTS synthesis finishes or plays in background | Step requires user action (e.g. key combo or click) | `tutorialNavegacion.ts:avanzarPasoPorIndiceTour` |
| `WaitingInteraction` | `StepAdvancing` | Required DOM action fired or "Next" button clicked | Sub-stages complete or manual override allowed | `tutorialNavegacion.ts:avanzarPasoTour` |
| `StepNavigation` | `Cleanup` | User clicks skip button (`btn-tour-skip`) | `liraConfirm()` accepted | `tutorialCicloVida.ts:saltarTutorial` |
| `StepNavigation` | `Cleanup` | Final step completed or `cerrarTutorial()` invoked | — | `tutorialCicloVida.ts:cerrarTutorial` |
| `Cleanup` | `Inactive` | State persisted to disk and UI reloaded | `window.location.reload()` executed | `tutorialCicloVida.ts:cerrarTutorial` |

## Findings

- **Full window reload on exit**: `cerrarTutorial` calls `window.location.reload()` after 120ms (`web/src/engines/tutorial/tutorialCicloVida.ts:200`) to guarantee that all patched DOM elements, mock dictionaries, and temporary layout guidelines reset cleanly.
- **Strict privacy mode block**: When `estado_app.modo_privacidad_estricta` is set to `True`, the backend TTS synthesis immediately aborts with `Modo privacidad activo` (`backend/audio/motor_audio_tutorial.py:68`), which safely triggers the frontend fallback to the browser's local `speechSynthesis` API without crashing.
- **Extended backward-compatible state**: `tutorial_estado.json` persists `completado`, `modulos_completados`, and `submodulos_completados`, while remaining compatible with legacy `{"completado": true/false}` payloads.
- **Asynchronous state sync**: Frontend persists progress to `localStorage` (`liraloud_tutorial_progreso_v1` and `liraloud_tutorial_completado`) in addition to calling the asynchronous RPC `guardar_estado_tutorial(...)` (`web/src/engines/tutorial/tutorialCicloVida.ts` / `tutorialHub.ts`) to provide resilience in webview environments where RPC callbacks might be interrupted by reloads.
