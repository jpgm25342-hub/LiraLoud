---
title: Tutorial & Onboarding Guide — Feature
owner: TBD
sources:
  - backend/audio/motor_audio_tutorial.py
  - backend/core/gestor_archivos.py
  - web/src/components/tutorial/TourGuia.tsx
  - web/src/engines/tutorial/**
verified: cf3bf22
status: current
---

# Tutorial & Onboarding Guide

An interactive, multilingual, Sifu-style modular training hub and onboarding guide for LIRALOUD2. It organizes learning into 9 Big Modules (`M1`–`M9`) and 29 Submodules (`tutorialModulos.ts`) rendered as a clean vertical accordion list (one expanded module panel at a time, bottom **Ver tutorial completo** / **Saltar tutorial** actions, and no technical format pills), with dual progress persistence (`localStorage` key `liraloud_tutorial_progreso_v1` + backend `tutorial_estado.json`), smart end-of-block transition screens, automatic submodule context bootstrap (`tutorialBootstrap.ts`), and multi-slide lessons combining interactive practice with pure SVG/CSS micro-animations (`tutorialAnimaciones.ts` and `animaciones/*.ts`), audio-synced storyboard cues (`tutorialStoryboard.ts` with `onCueChange` live UI spotlighting), a safe simulated PDF explorer for Step 1 (`tutorialExploradorSimulado.ts`), `--ui-contraste` DOM spotlights, click/hotkey hints, and 10-language i18n coverage (`tour-mod-*`, `tour-sub-*`, `tour-paso-*`, and localized demo JSONs in `datos/`).

## Module Curriculum (`M1`–`M9`, 29 Submodules)

- **M1 — Primeros pasos y Lectura** (4 submodules): What LiraLoud is, opening a first document, reading/pausing/filters, and switching between Book, No-Read, and Comic modes.
- **M2 — Voces, Motores y Tienda** (3 submodules): Cloud vs. local TTS engines, live language/voice/speed switching, and Voice Store / VoiceLab / Cloning / Ducking & EQ.
- **M3 — Control de Página y Márgenes** (3 submodules): Reading boundaries, multi-column auto-layout, and automatic margins.
- **M4 — Pronunciación y Modo Teatro + Brocha** (3 submodules): Abbreviations & dictionary, Theatre mode casting, and Theatre brush marking (`demosTeatroBrocha.ts`).
- **M5 — Lira AI y Traducción** (2 submodules): Lira AI assistant & sources, and in-place document/UI translation.
- **M6 — Subrayados, Recortes y Notas** (3 submodules): Highlights, drag-and-drop clippings (`demosExtraccion.ts`), and quick notes / notebook.
- **M7 — OCR y Exportación Audio/PDF** (2 submodules): OCR scanning modes and Audio/PDF export.
- **M8 — Modo Cómic y Manga** (5 submodules): Comic/Manga reading rationale, L→R vs. R→L direction, vignette/bubble editor exercises (`pasosModulos8Comic.ts`, `demosComic.ts`, `animaciones/animacionesModulo8Comic.ts`, `datos/comicDemoPorIdioma.json`), and Comic Theatre mode.
- **M9 — Estilo, Modo Zen y Preferencias** (4 submodules): Themes & `--ui-contraste` tokens, word highlighting, Zen mode, and style preferences.

## Purpose & Users

- **Target users**: First-time users opening the desktop app, as well as existing users exploring advanced features (Zen layout controls, Theatre Mode, Extraction studio) or switching interface languages.
- **Main use cases**:
  - Automatically displaying an initial language selector modal on first launch before starting the tour (`web/src/engines/tutorial/tutorialCicloVida.ts:abrirTutorial`).
  - Highlighting application DOM elements and panels with responsive SVG spotlights and floating guidance cards (`web/src/engines/tutorial/tutorialMotor.ts:sincronizarSpotlightPaso1`).
  - Guiding users through simulated reading actions using keyboard shortcuts, left-click, and right-click hints (`web/src/engines/tutorial/tutorialHints.ts:posicionarMouseHintEnCoordenadas`).
  - Playing spoken audio narration for each tutorial step via cached MP3 files, Edge-TTS synthesis, or Web Speech API fallback (`backend/audio/motor_audio_tutorial.py:sintetizar_audio_tutorial`, `web/src/engines/tutorial/tutorialAudio.ts:narrarPasoTutorial`).
  - Cleaning up temporary tour mutations (demo highlights, sample dictionary abbreviations, demo theatre roles) and persisting completion state (`backend/core/gestor_archivos.py:guardar_estado_tutorial`, `web/src/engines/tutorial/tutorialCicloVida.ts:cerrarTutorial`).

## Components (C4 level 3)

```mermaid
flowchart TB
    subgraph Frontend["Web Frontend (Preact 10 + TypeScript)"]
        TourView["TourGuia.tsx\nOverlay & Card View"]
        LazyLoader["tutorialLazy.ts\nDynamic import('./index')"]
        SelectorUI["tutorialSelectorIdioma.ts\nFirst-Launch Language Modal"]
        LifeCycle["tutorialCicloVida.ts\nInit, Reset & Teardown"]
        TourEngine["tutorialMotor.ts & tutorialNavegacion.ts\nStep Sequencer & DOM Spotlight"]
        Storyboard["tutorialStoryboard.ts\nAudio-Synced Cues & onCueChange"]
        HintsMgr["tutorialHints.ts\nMouse Ripple & Key Hints"]
        AudioClient["tutorialAudio.ts\nEdge-TTS / Web Speech Dispatcher"]
        StepsDef["pasos/ & datos/\nStep Catalog & 10-Lang Mock Data"]
    end

    subgraph Backend["Python Backend (pywebview / Eel RPC Bridge)"]
        TutorialAudioRPC["motor_audio_tutorial.py\nEdge-TTS Cache & Synthesizer"]
        StateRPC["gestor_archivos.py\nAtomic State Persistence"]
    end

    subgraph Storage["Filesystem Storage"]
        StateJson["tutorial_estado.json\nPersistent Completed & Module Flags"]
        AudioCache["cache_tutorial_audio/{lang}/*.mp3\nPre-synthesized Spoken Clips"]
    end

    TourView -->|"Lazy Stubs"| LazyLoader
    LazyLoader -->|"Step Advance / Audio Toggle"| TourEngine
    TourEngine --> LifeCycle
    TourEngine --> Storyboard
    LifeCycle --> SelectorUI
    TourEngine --> HintsMgr
    TourEngine --> AudioClient
    TourEngine --> StepsDef

    AudioClient -->|"Eel RPC sintetizar_audio_tutorial"| TutorialAudioRPC
    LifeCycle -->|"Eel RPC guardar_estado_tutorial"| StateRPC

    TutorialAudioRPC -->|"Read / Write Cached MP3"| AudioCache
    StateRPC -->|"Atomic JSON Read / Write"| StateJson
```

| Component | Responsibility | Code |
|---|---|---|
| `TourGuia.tsx` | Declarative DOM markup for tour overlay, `#btn-tour-hub` menu button, floating step card, audio repeat/toggle buttons, and skip button | `web/src/components/tutorial/TourGuia.tsx:TourGuia` |
| `tutorialLazy.ts` | Lazy-loads `./index` via dynamic `import('./index')` (`cargarMotorTutorial`) and registers app service stubs (`inicializarMotorTutorialLazy`) | `web/src/engines/tutorial/tutorialLazy.ts` |
| `tutorialHub.ts` | Sifu-style Modular Hub (`#tour-hub-overlay`) with 9 Big Modules (`M1`–`M9`), 29 Submodules, progress bar, dual persistence, and `#tour-cierre-overlay` transition card | `web/src/engines/tutorial/tutorialHub.ts` |
| `tutorialModulos.ts` | Curriculum registry defining `M1`–`M9`, 29 submodules, and pedagogy formats (`practica`, `animacion`, `mixto`) | `web/src/engines/tutorial/tutorialModulos.ts` |
| `tutorialStoryboard.ts` | Audio-synced storyboard cue engine (`calcularProgresoPalabraPure`, `resolverCuesActivosPure`, `.tour-anim-scene[data-scene-cues]` / `.scene-active`, `onCueChange` live UI spotlighting) | `web/src/engines/tutorial/tutorialStoryboard.ts` |
| `tutorialAnimaciones.ts` | Pure SVG/CSS micro-animation dispatcher using `--ui-contraste` and semantic tokens, backed by `animaciones/*.ts` | `web/src/engines/tutorial/tutorialAnimaciones.ts` |
| `demosComic.ts` | Interactive Comic & Manga demo layout generator and exercise evaluator (`crearLayoutDemoComicPure`, `evaluarEjercicioComicPure`) | `web/src/engines/tutorial/demosComic.ts` |
| `tutorialBootstrap.ts` | Automatic submodule context bootstrap (loads demo PDF, closes unrelated modals, opens target panels/tabs) | `web/src/engines/tutorial/tutorialBootstrap.ts` |
| `tutorialSelectorIdioma.ts` | Language picker modal injected on first app launch (`#lira-modal-idioma-inicial`) | `web/src/engines/tutorial/tutorialSelectorIdioma.ts:mostrarSelectorIdiomaInicial` |
| `tutorialCicloVida.ts` | Tutorial lifecycle controller (start, pause, skip, completion cleanup, demo data teardown, reload) | `web/src/engines/tutorial/tutorialCicloVida.ts:abrirTutorial`, `cerrarTutorial` |
| `tutorialMotor.ts` | Spotlight coordinates calculation, responsive card placement, and DOM panel manipulation | `web/src/engines/tutorial/tutorialMotor.ts:sincronizarSpotlightPaso1` |
| `tutorialNavegacion.ts` | Multi-phase sub-step transitions, keyboard interception, and conditional step advancement | `web/src/engines/tutorial/tutorialNavegacion.ts:avanzarPasoPorIndiceTour` |
| `tutorialHints.ts` | Animated cursor badges, click ripples, and hotkey indicator overlays | `web/src/engines/tutorial/tutorialHints.ts:asegurarMouseHintDOM` |
| `tutorialAudio.ts` | Dual-mode speech playback pipeline (backend Edge-TTS MP3 with Web Speech API fallback) | `web/src/engines/tutorial/tutorialAudio.ts:narrarPasoTutorial` |
| `pasos/` | Modular step definitions categorized into reading workflow and tool inspection modules | `web/src/engines/tutorial/pasos/index.ts:PASOS_TOUR_GUI` |
| `motor_audio_tutorial.py` | Python backend caching and Edge-TTS synthesis endpoint returning Base64 MP3 audio | `backend/audio/motor_audio_tutorial.py:sintetizar_audio_tutorial` |
| `gestor_archivos.py` | File manager exposing atomic read/write operations for `tutorial_estado.json` | `backend/core/gestor_archivos.py:cargar_estado_tutorial`, `guardar_estado_tutorial` |

## Depends on / used by

- **Uses**:
  - `docs/features/audio-tts/README.md`: Shares voice configuration conventions and audio playback controls.
  - `docs/features/document-viewer/README.md`: Targets viewer DOM canvases, page boundaries, and reading cursors during spotlight steps.
  - `docs/features/translation-theater/README.md`: Simulates theatre mode actor attribution and translation subtitles during demo steps.
  - `docs/features/study-notes/README.md`: Simulates note taking, highlight extraction, and quick-note drawer navigation.
  - `docs/features/shell-settings/README.md`: Accesses settings modal tabs and persistence state.
- **Used by**:
  - Application launch sequence in main shell (`web/src/app.tsx` / `web/src/main.tsx`) on first execution or explicit manual trigger from settings.

## See also

[Data](data.md) · [States](states.md) · [Flows](flows.md)
