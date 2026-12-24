---
title: Tutorial & Onboarding Guide — Flows
owner: TBD
sources:
  - backend/audio/motor_audio_tutorial.py
  - backend/core/gestor_archivos.py
  - web/src/engines/tutorial/tutorialCicloVida.ts
  - web/src/engines/tutorial/tutorialMotor.ts
  - web/src/engines/tutorial/tutorialNavegacion.ts
  - web/src/engines/tutorial/tutorialAudio.ts
verified: cf3bf22
status: current
---

# Flows

## 1. First-Launch Onboarding & Sifu Hub Startup

Shows the initial language selection modal on first boot, then opens the Sifu-style Modular Hub (`#tour-hub-overlay`) rendered as a clean vertical accordion list (only one module expanded at a time, with bottom **Ver tutorial completo** `#btn-tour-hub-completo` and **Saltar tutorial** `#btn-tour-hub-saltar` buttons, and no format pills) where users can launch a full Big Module (`modoEjecucion: 'modulo'`), a single Submodule (`modoEjecucion: 'submodulo'`), the full sequential tour (`modoEjecucion: 'completo'`), or a direct step (`modoEjecucion: 'lineal'`). `tutorialBootstrap.ts` automatically prepares required preconditions (e.g. demo PDF, target panels) before rendering the first step.

```mermaid
sequenceDiagram
    autonumber
    actor User
    participant Shell as App Shell (main.tsx)
    participant Lifecycle as tutorialCicloVida.ts
    participant Selector as tutorialSelectorIdioma.ts
    participant Hub as tutorialHub.ts
    participant Bootstrap as tutorialBootstrap.ts
    participant Archivos as gestor_archivos.py (Eel RPC)
    participant DOM as Browser DOM / Overlay

    Shell->>Archivos: cargar_estado_tutorial()
    Archivos-->>Shell: {"completado": false, "modulos_completados": [], "submodulos_completados": []}
    Shell->>Lifecycle: abrirTutorial(0, {auto: true}) [via tutorialLazy.ts]
    Lifecycle->>Selector: mostrarSelectorIdiomaInicial(abrirTutorial)
    Selector->>DOM: Render #lira-modal-idioma-inicial
    User->>Selector: Selects language & clicks Continue
    Selector->>Shell: sincronizarVozConIdiomaUI(lang)
    Selector->>Hub: abrirHubTutorial()
    Hub->>DOM: Render #tour-hub-overlay (M1–M9, 29 submodules)
    User->>Hub: Selects Module or Submodule
    Hub->>Bootstrap: prepararContextoSubmodulo(submoduloId)
    Hub->>Lifecycle: abrirTutorial(pasoInicial, {modoEjecucion})
    Lifecycle->>DOM: Add class "tour-guia-activo" & display #tour-guia-overlay
```

## 2. Step Advance, DOM Spotlight & Localized Audio Narration

Advances through tour steps, calculates target DOM element coordinates, positions spotlight boxes, and narrates step instructions using cached or synthesized MP3 speech.

```mermaid
sequenceDiagram
    autonumber
    actor User
    participant Engine as tutorialMotor.ts
    participant Nav as tutorialNavegacion.ts
    participant Hints as tutorialHints.ts
    participant Audio as tutorialAudio.ts
    participant Backend as motor_audio_tutorial.py (Eel RPC)
    participant Disk as cache_tutorial_audio/

    User->>Nav: Clicks "Siguiente" or performs action
    Nav->>Engine: avanzarPasoTour()
    Engine->>Engine: Resolve step targets (DOM bounding rect)
    Engine->>Hints: Update spotlight rect (--ui-contraste) & animated click hints
    Engine->>Audio: narrarPasoTutorial(locucion, autoAvanzar) [syncs tutorialStoryboard.ts onCueChange]
    
    alt Edge-TTS Available & Online
        Audio->>Backend: sintetizar_audio_tutorial(texto, voz, lang)
        Backend->>Disk: Check cache_tutorial_audio/{lang}/{sha1}.mp3
        alt Cache Hit
            Disk-->>Backend: Return cached MP3 bytes
            Backend-->>Audio: {"ok": true, "audio_b64": "...", "cached": true}
        else Cache Miss
            Backend->>Backend: edge_tts.Communicate.stream()
            Backend->>Disk: Write new .mp3 to cache dir
            Backend-->>Audio: {"ok": true, "audio_b64": "...", "cached": false}
        end
        Audio->>Audio: HTMLAudioElement.play(data:audio/mpeg;base64)
    else Privacy Mode Active or Edge-TTS Fails
        Audio->>Audio: window.speechSynthesis.speak(utterance)
    end

    alt autoAvanzarTrasLectura is True
        Audio->>Nav: audio.onended -> avanzarPasoTutorial()
    end
```

## 3. Early Exit, Skip Confirmation & Teardown Cleanup

Handles user cancellation via the skip button or final step completion, removing demo items, persisting completed status to disk, and restarting the window cleanly.

```mermaid
sequenceDiagram
    autonumber
    actor User
    participant TourCard as TourGuia.tsx
    participant Lifecycle as tutorialCicloVida.ts
    participant Hooks as tutorialHooks.ts
    participant Archivos as gestor_archivos.py (Eel RPC)
    participant Audio as motor_audio_tutorial.py

    User->>TourCard: Clicks "Saltar Guía"
    TourCard->>Lifecycle: saltarTutorial()
    Lifecycle->>User: liraConfirm("¿Deseas salir del tour guiado?")
    User-->>Lifecycle: Confirmed
    Lifecycle->>Hooks: detenerAudioTutorial()
    Lifecycle->>Hooks: Remove hints & spotlight classes
    Lifecycle->>Hooks: Clean sample abbreviations from dbDiccionario
    Lifecycle->>Hooks: Clean sample roles from dbTeatro
    Lifecycle->>Archivos: guardar_estado_tutorial(completado=true)
    Archivos->>Archivos: Write BASE_DIR/tutorial_estado.json
    Archivos-->>Lifecycle: {"ok": true, "completado": true}
    Lifecycle->>Lifecycle: localStorage.setItem("liraloud_tutorial_progreso_v1", ...) & "liraloud_tutorial_completado"
    Lifecycle->>Lifecycle: setTimeout(reload, 120ms)
    Lifecycle->>User: window.location.reload()
```
