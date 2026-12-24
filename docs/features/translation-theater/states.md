---
title: Feature — Translation, Dictionary & Theater Mode States
owner: TBD
sources:
  - backend/ia/traductor.py
  - backend/estudio/servicios_rpc/traduccion_busqueda.py
  - backend/documento/traduccion_pdf/**
  - backend/documento/gestor_documento_traduccion_rpc.py
  - web/src/components/config/configTraduccionStore.ts
  - web/src/components/teatro/teatroStore.ts
  - web/src/components/traduccion/traduccionDocStore.ts
  - web/src/engines/audio/karaokeTraduccion.ts
verified: ed42828
status: current
---

# States — Translation, Dictionary & Theater Mode

This document details the stateful lifecycles governing real-time translation cascading, Argos Translate offline model packaging, persistent PDF translation memory (`traduccion_doc_memoria.json`), Theater brush marking (`$modoMarcajeTeatroActivo`, `$herramientaMarcajeTeatro`), and Theater mode character-voice assignment and compilation.

---

## 1. Hybrid Translation Execution & Fallback Lifecycle

```mermaid
stateDiagram-v2
    [*] --> Idle: Request received (traducir)
    Idle --> CacheCheck: Normalize text & generate MD5 key
    CacheCheck --> CacheHit: Key found & valid translation
    CacheCheck --> RouteEngine: Key missing or invalid cache entry
    CacheHit --> [*]: Return cached text

    state RouteEngine {
        [*] --> CheckPrivacy
        CheckPrivacy --> OfflineArgos: Privacy mode ON
        CheckPrivacy --> OnlineCascade: Privacy mode OFF
    }

    state OnlineCascade {
        [*] --> GoogleGTX
        GoogleGTX --> OnlineSuccess: 200 OK & translated
        GoogleGTX --> GoogleDict: HTTP error or empty response
        GoogleDict --> OnlineSuccess: 200 OK & translated
        GoogleDict --> MyMemory: HTTP error or empty response
        MyMemory --> OnlineSuccess: 200 OK & translated
        MyMemory --> OfflineFallback: All cloud endpoints fail
        OfflineFallback --> OfflineArgos: Cooldown set (20s)
    }

    state OfflineArgos {
        [*] --> CheckLoadedModel: Check RAM models dictionary
        CheckLoadedModel --> TranslateLocal: Model ready
        CheckLoadedModel --> CheckPackage: Model not in RAM
        CheckPackage --> TranslateLocal: Package found in disk index
        CheckPackage --> DownloadPackage: Package missing & network allowed
        DownloadPackage --> TranslateLocal: Download & install success
        DownloadPackage --> TranslationFailed: Download error or privacy ON
        CheckPackage --> TranslationFailed: Package not found
        TranslateLocal --> OfflineSuccess: Local CTranslate2 completed
        TranslateLocal --> TranslationFailed: Engine exception
    }

    OnlineSuccess --> ValidateResult
    OfflineSuccess --> ValidateResult
    TranslationFailed --> ReturnOriginal: Output = original text

    state ValidateResult {
        [*] --> CheckLengthAndIdentity
        CheckLengthAndIdentity --> Validated: Result valid
        CheckLengthAndIdentity --> Invalid: Result identical to original
    }

    Validated --> StoreCache: Save in RAM & debounce disk save (1.5s)
    Invalid --> ReturnOriginal: Drop from cache
    StoreCache --> [*]: Return translated response
    ReturnOriginal --> [*]: Return response (exito: false)
```

| From | To | Trigger | Guard | Code |
|---|---|---|---|---|
| `Idle` | `CacheCheck` | `traducir(texto, sl, tl, motor)` invoked | Non-empty input string | `backend/ia/traductor.py:traducir` |
| `CacheCheck` | `CacheHit` | `key_cache in self.cache` | `_es_traduccion_valida(t_orig, t_trad)` is True | `backend/ia/traductor.py:traducir` |
| `RouteEngine` | `OfflineArgos` | Privacy flag set or `motor == 'offline'` | `modo_privacidad_offline == True` | `backend/ia/traductor.py:_ejecutar_cascada_traduccion` |
| `OnlineCascade` | `OfflineFallback` | All online providers fail (`GTX`, `Dict`, `MyMemory`) | Network failure or rate limit | `backend/ia/traductor.py:_traducir_online` |
| `CheckPackage` | `DownloadPackage` | Language pair missing from installed languages | Network available & cooldown expired | `backend/ia/traductor.py:_asegurar_paquete_argos` |
| `ValidateResult` | `StoreCache` | Clean translated string verified | `len(t_orig) <= 5` or `t_orig != t_trad` | `backend/ia/traductor.py:_es_traduccion_valida` |
| `StoreCache` | `Idle` | Debounced disk timer triggers | 1.5 seconds without new entries | `backend/ia/traductor.py:_programar_guardado_cache` |

---

## 2. Argos Package Acquisition Lifecycle

```mermaid
stateDiagram-v2
    [*] --> Uninstalled: Language pair requested
    Uninstalled --> InspectLocal: get_installed_languages()
    InspectLocal --> Installed: from_lang and to_lang available
    InspectLocal --> CheckingIndex: Missing language pair
    CheckingIndex --> UpdatingIndex: update_package_index()
    UpdatingIndex --> Downloading: Found matching package (.argosmodel)
    UpdatingIndex --> Unsupported: Pair not in available packages
    Downloading --> Installing: download() complete
    Downloading --> Failed: Network timeout or connection drop
    Installing --> Installed: install_from_path() succeeds
    Installing --> Failed: Corrupted package or unzip failure
    Installed --> ReadyInRAM: Loaded into _modelos_argos dict
    Failed --> [*]: Fallback to original text
    Unsupported --> [*]: Fallback to original text
    ReadyInRAM --> [*]: Reusable for offline translations
```

| From | To | Trigger | Guard | Code |
|---|---|---|---|---|
| `Uninstalled` | `InspectLocal` | `_asegurar_paquete_argos(from_code, to_code)` | Thread acquires `_argos_init_lock` | `backend/ia/traductor.py:_asegurar_paquete_argos` |
| `InspectLocal` | `Installed` | `from_lang.get_translation(to_lang)` exists | Model file present on disk | `backend/ia/traductor.py:_asegurar_paquete_argos` |
| `CheckingIndex` | `Downloading` | Target pair package in remote repository | Internet connection active | `backend/ia/traductor.py:_asegurar_paquete_argos` |
| `Downloading` | `Installing` | Download completed to temporary path | Valid `.argosmodel` archive | `backend/ia/traductor.py:_asegurar_paquete_argos` |
| `Installing` | `ReadyInRAM` | Stored in `self._modelos_argos[(from, to)]` | Argos initialization completed | `backend/ia/traductor.py:_obtener_traductor_argos` |

---

## 3. Theater Mode Compilation & Voice Assignment Lifecycle

```mermaid
stateDiagram-v2
    [*] --> Disabled: teatro_activo == false
    Disabled --> Enabled: User activates Theater Mode
    Enabled --> ParsingDocument: Page loaded or compiled
    ParsingDocument --> DetectCharacters: Regex scan for character cues (Name:)
    DetectCharacters --> MapVoices: Match against casting in teatro.json / Este Libro
    MapVoices --> AssignNarrator: Unmatched sentences fallback to Narrador:
    AssignNarrator --> InterventionsReady: Page interventions sorted by page & sentence index
    InterventionsReady --> Synthesizing: Playback sequence starts
    Synthesizing --> VoiceSwitch: Sentence character differs from active TTS voice
    VoiceSwitch --> Synthesizing: Engine switches voice profile / parameters
    Synthesizing --> Disabled: User disables Theater Mode / closes modal
```

| From | To | Trigger | Guard | Code |
|---|---|---|---|---|
| `Disabled` | `Enabled` | User checks theater mode in UI | Play/book selected | `web/src/components/teatro/teatroStore.ts:establecerTeatroActivoGlobal` |
| `Enabled` | `DetectCharacters` | `compilarLibroTeatroPagina` called for current page | Sentences array present | `web/src/components/teatro/teatroLibroEngine.ts:compilarPaginaEnLibro` |
| `DetectCharacters` | `MapVoices` | Match found in casting mapping | `actor.on === true` | `web/src/components/teatro/teatroLibroEngine.ts:detectarPersonajeEnTextoTeatro` |
| `DetectCharacters` | `AssignNarrator` | No character cue prefix detected | Keeps preceding character or defaults to `Narrador:` | `web/src/components/teatro/teatroLibroEngine.ts:construirIntervencionOracion` |
| `InterventionsReady` | `VoiceSwitch` | Audio runtime encounters sentence with new character voice | Sentence contains distinct voice ID | `backend/documento/procesador_texto.py:_aplicar_teatro_a_texto` |

---

## 4. In-Place PDF Document Translation Lifecycle

```mermaid
stateDiagram-v2
    [*] --> Idle: $traduccionDocState.enProceso == false
    Idle --> SelectingRange: abrirModalRangoTraduccion()
    SelectingRange --> Idle: cerrarModalRangoTraduccion()
    SelectingRange --> RunningBatch: confirmarRangoTraduccion()
    Idle --> RunningSingle: traducirPaginaActualDoc()
    Idle --> RunningBatch: iniciarTodasPaginasTraduccion()

    state RunningSingle {
        [*] --> SnapshotSingle: _ejecutar_mutacion_con_snapshot()
        SnapshotSingle --> PhaseA_Analyze: preparar_bloques_traduccion_pagina()
        PhaseA_Analyze --> PhaseB_Mutate: Redact all + Inject all via edicion_pdf
        PhaseB_Mutate --> [*]: Save & refresh page
    }

    state RunningBatch {
        [*] --> SnapshotBatch: Capture undo snapshot & spawn thread
        SnapshotBatch --> TranslatingPage: traducir_pagina_pdf()
        TranslatingPage --> EmitProgress: actualizar_progreso_traduccion_doc()
        EmitProgress --> TranslatingPage: Next page in range
        EmitProgress --> Cancelling: cancelar_traduccion_documento()
        TranslatingPage --> Finalizing: All pages done
        Cancelling --> Finalizing: Loop aborted
    }

    RunningSingle --> Idle: Translation complete or error
    RunningBatch --> Idle: finalizar_traduccion_documento()
```

| From | To | Trigger | Guard | Code |
|---|---|---|---|---|
| `Idle` | `SelectingRange` | User clicks range button | Document open | `web/src/components/traduccion/traduccionDocStore.ts:abrirModalRangoTraduccion` |
| `Idle` | `RunningSingle` | User clicks current page button | `enProceso == false` | `web/src/components/traduccion/traduccionDocStore.ts:traducirPaginaActualDoc` |
| `Idle` | `RunningBatch` | User confirms range or clicks all pages | `enProceso == false` | `backend/documento/gestor_documento_traduccion_rpc.py:iniciar_traduccion_documento_batch` |
| `EmitProgress` | `Cancelling` | User clicks cancel in `TraduccionProgresoModal` | Batch thread active | `backend/documento/gestor_documento_traduccion_rpc.py:cancelar_traduccion_documento` |
| `RunningBatch` | `Idle` | Batch finishes or is cancelled | `finalizar_traduccion_documento` received | `web/src/components/traduccion/traduccionDocStore.ts:finalizar_traduccion_documento` |

## Findings

- If an Argos language package download fails due to network termination, no partial file cleanup mechanism is explicitly triggered in `traductor.py:_asegurar_paquete_argos`, relying on system temp folder handling.
- The 20-second online cooldown timer (`_online_reintento_despues`) applies globally across all translation requests, preventing transient API errors on one sentence from blocking UI interaction.
