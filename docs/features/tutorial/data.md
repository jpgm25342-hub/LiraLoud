---
title: Tutorial & Onboarding Guide — Data Model
owner: TBD
sources:
  - backend/audio/motor_audio_tutorial.py
  - backend/core/gestor_archivos.py
  - web/src/engines/tutorial/types.ts
  - web/src/engines/tutorial/datosTypes.ts
  - web/src/engines/tutorial/tutorialState.ts
  - web/src/engines/tutorial/datos/
verified: 347c70e
status: current
---

# Data Model

The tutorial subsystem manages state across three distinct persistence layers:
1. An isolated JSON file on disk (`tutorial_estado.json`) tracking overall completion status.
2. In-memory runtime state (`tutorialState.ts`) controlling active step indices, sub-stage counters, spotlight coordinates, and mock demo items.
3. Pre-cached and dynamically synthesized MP3 audio assets stored on the filesystem (`cache_tutorial_audio/`).

## Entity-Relationship Diagram

```mermaid
erDiagram
    TUTORIAL_STATE_FILE ||--|| TUTORIAL_RUNTIME_STATE : "hydrates / persists"
    TUTORIAL_RUNTIME_STATE ||--|{ TOUR_STEP : "sequences"
    TOUR_STEP ||--o| LOCALIZED_MOCK_DATA : "references"
    TOUR_STEP ||--o| AUDIO_CACHE_FILE : "plays locucion"
    LANGUAGE_SELECTOR_STATE ||--|| TUTORIAL_RUNTIME_STATE : "configures initial lang"

    TUTORIAL_STATE_FILE {
        boolean completado
    }

    TUTORIAL_RUNTIME_STATE {
        boolean activo
        boolean completado
        int pasoActual
        boolean audioMuteado
        int renderToken
        boolean soloLecturaPrevio
        string prevIdiomaVal
        string prevVozVal
        int subEtapaPaso2
        int subEtapaPaso3
        int subEtapaPaso4a
        int subEtapaZenLimites
    }

    TOUR_STEP {
        string id PK
        string titulo
        string instruccion
        string detalleExtra
        string locucion
        string targetSelector
        string posicion
        boolean sinSpotlightAnim
        boolean autoAvanzarTrasLectura
    }

    AUDIO_CACHE_FILE {
        string hash_sha1 PK
        string lang_iso
        string voz_edge
        string audio_b64
        string mime
        boolean cached
    }

    LOCALIZED_MOCK_DATA {
        string lang_iso PK
        string tituloLibroDemo
        string autorDemo
        string textoLecturaDemo
        string actorDemo
        string siglaDemo
    }

    LANGUAGE_SELECTOR_STATE {
        string selectedCode PK
        string label
    }
```

## Data Dictionary

### Persistent Tutorial State (`tutorial_estado.json`)

Stored in `BASE_DIR/tutorial_estado.json` (`backend/core/gestor_archivos.py:ARCHIVO_TUTORIAL`).

| Field | Type | Meaning | Valid values | Units / precision | Written by |
|---|---|---|---|---|---|
| `completado` | boolean | Indicates whether the user has finished or dismissed the tutorial guide | `true`, `false` | Boolean flag | `gestor_archivos.py:guardar_estado_tutorial` |

### Tutorial Audio Cache (`cache_tutorial_audio/{lang}/{sha1}.mp3`)

Managed by `backend/audio/motor_audio_tutorial.py:_obtener_dir_cache_tutorial`. The file key is the SHA-1 digest of `{voz_edge}|{texto_limpio}`.

| Attribute | Type | Meaning | Valid values | Units / precision | Written by |
|---|---|---|---|---|---|
| `lang_dir` | string | Sanitized ISO language subdirectory name | 2–5 lowercase alpha chars (e.g., `es`, `en`, `fr`, `zh`) | — | `motor_audio_tutorial.py:sintetizar_audio_tutorial` |
| `clave_sha1` | string | SHA-1 hash of voice identifier + clean spoken text | 40-character hex string | — | `motor_audio_tutorial.py:sintetizar_audio_tutorial` |
| `audio_bytes` | binary | Encoded audio payload | MP3 audio stream | `audio/mpeg` | `motor_audio_tutorial.py:sintetizar_audio_tutorial` |

### Step Definition Object (`PasoTour`)

Defined in `web/src/engines/tutorial/types.ts:PasoTour`.

| Field | Type | Meaning | Valid values | Units / precision | Written by |
|---|---|---|---|---|---|
| `id` | string | Unique programmatic step identifier | Alphanumeric step ID (e.g. `paso_1_bienvenida`, `paso_3_leer_y_pausar`) | — | Declared in `pasos/*.ts` |
| `titulo` / `getTitulo` | string / fn | Heading displayed on the floating tour card | Localized string | — | Declared in `pasos/*.ts` |
| `instruccion` / `getInstruccion` | string / fn | Primary instructional prompt guiding user action | Localized HTML/plain string | — | Declared in `pasos/*.ts` |
| `detalleExtra` / `getDetalleExtra` | string / fn | Additional contextual notes or shortcut hints | Localized HTML string | — | Declared in `pasos/*.ts` |
| `locucion` / `getLocucion` | string / fn | Speech script passed to Edge-TTS / Web Speech synthesizer | Plain text string (sanitized of emojis/HTML) | — | Declared in `pasos/*.ts` |
| `targetSelector` / `getTargets` | string / fn | CSS selector or DOM elements highlighted with spotlight | Valid DOM query selector or element getter | — | Declared in `pasos/*.ts` |
| `posicion` | string / fn | Position strategy for floating card relative to spotlight target | `top-left`, `top-right`, `bottom-center`, `center`, `right-panel`, `adaptable-paso-1`, etc. | — | Declared in `pasos/*.ts` |
| `sinSpotlightAnim` | boolean / fn | Disables pulsing box shadow animation on spotlight box | `true`, `false` | — | Declared in `pasos/*.ts` |
| `autoAvanzarTrasLectura` | boolean / fn | Advances to the next step once TTS narration finishes | `true`, `false` | — | Declared in `pasos/*.ts` |
| `accionCondicional` | function | Callback attached to listen for required user interaction before next step unlocks | `(siguiente: () => void) => void` | — | Declared in `pasos/*.ts` |

### In-Memory Runtime State (`tutorialState`)

Defined in `web/src/engines/tutorial/tutorialState.ts:TutorialRuntimeState`.

| Field | Type | Meaning | Valid values | Written by |
|---|---|---|---|---|
| `activo` | boolean | Whether the tour guide overlay is currently visible and active | `true`, `false` | `tutorialState.ts:setTutorialActivo` |
| `completado` | boolean | In-memory mirror of completed state | `true`, `false` | `tutorialState.ts:setTutorialCompletado` |
| `pasoActual` | number | 0-based index of current step in `PASOS_TOUR_GUI` array | `0` to `PASOS_TOUR_GUI.length - 1` | `tutorialState.ts:setTutorialPasoActual` |
| `audioMuteado` | boolean | Audio narration mute toggle | `true`, `false` | `tutorialState.ts:setTutorialAudioMuteado` |
| `renderToken` | number | Cancellation token incremented on each step change to invalidate stale callbacks | Monotonically increasing integer | `tutorialRender.ts:renderizarPasoTour` |
| `soloLecturaPrevio` | boolean | Captured pre-tour state of read-only mode to restore upon exit | `true`, `false` | `tutorialCicloVida.ts:abrirTutorial` |
| `subEtapa*` | number | Fine-grained internal sub-step counters for multi-part demonstrations | `>= 0` integer | `tutorialNavegacion.ts` |
