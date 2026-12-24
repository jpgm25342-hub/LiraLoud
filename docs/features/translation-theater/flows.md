---
title: Feature — Translation, Dictionary & Theater Mode Flows
owner: TBD
sources:
  - backend/ia/traductor.py
  - backend/estudio/servicios_rpc/traduccion_busqueda.py
  - backend/documento/traduccion_pdf/**
  - backend/documento/gestor_documento_traduccion_rpc.py
  - backend/documento/procesador_texto.py
  - web/src/components/traduccion/**
  - web/src/core/runtime/traduccionDocRuntime.ts
  - web/src/engines/audio/karaokeTraduccion.ts
  - web/src/components/config/configTraduccionStore.ts
  - web/src/components/diccionario/diccionarioStore.ts
  - web/src/components/teatro/teatroLibroEngine.ts
verified: ed42828
status: current
---

# Flows — Translation, Dictionary & Theater Mode

This document details sequence diagrams and control paths for key workflows: synchronized karaoke live translation (133-language selector with offline Argos / Strict Privacy filtering), in-place PDF & comic bubble translation (`traduccion_pdf/comic_motor.py`, `memoria.py`), acronym dictionary lookup, and Theater mode (`dos_puntos` cut handling, brush marking mode via `teatroMarcajeStore.ts`, live voice & obra switching).

---

## 1. Synchronized Karaoke Live Translation Flow

This flow illustrates live translation during sentence playback, covering client cache inspection, Eel RPC bridge invocation, backend cache check, cloud vs. offline Argos fallback cascading, and floating subtitle karaoke alignment.

```mermaid
sequenceDiagram
    autonumber
    actor User
    participant Player as Audio Player / Karaoke
    participant TradJS as karaokeTraduccion.ts
    participant UI as configTraduccionStore (Subtitles)
    participant RPC as traduccion_busqueda.py
    participant Gestor as GestorTraduccionHibrida
    participant Cache as traducciones_cache.json
    participant Cloud as Cloud APIs (Google/MyMemory)
    participant Argos as Argos Translate (Local)

    User->>Player: Play sentence (Dual or Translation mode)
    Player->>TradJS: reproducirModoAprendizajeDual() / reproducirModoSoloTraduccion()
    TradJS->>TradJS: Check in-flight promise & JS cache (cacheTraduccionesJS)
    alt Frontend Cache Hit
        TradJS-->>UI: mostrarSubtituloTraduccion(cachedText)
    else Frontend Cache Miss
        TradJS->>RPC: eel.traducir_texto_backend(texto, origen, destino, motor)
        RPC->>Gestor: traducir(texto, origen, destino, motor)
        Gestor->>Gestor: Compute MD5 key
        Gestor->>Cache: Check in-memory / disk cache
        alt Backend Cache Hit
            Cache-->>Gestor: Return cached translation
        else Backend Cache Miss
            alt Online / Hybrid Mode (Privacy OFF)
                Gestor->>Cloud: Request Google GTX / Dict API
                alt Cloud Success
                    Cloud-->>Gestor: 200 OK translated text
                else Cloud Failure (Timeout / 429)
                    Gestor->>Argos: Fallback to local Argos model
                    Argos-->>Gestor: Local translation result
                end
            else Offline Mode (Privacy ON)
                Gestor->>Argos: Execute local Argos translation directly
                Argos-->>Gestor: Local translation result
            end
            Gestor->>Cache: Store validated result & schedule disk write
        end
        Gestor-->>RPC: Return {traducido, origen, motor_usado, exito}
        RPC-->>TradJS: Resolve translation promise
        TradJS->>UI: mostrarSubtituloTraduccion(textoTraducido)
        UI->>UI: Render word spans & update active word highlighting
    end
    opt Dual Mode
        Player->>Player: Speak original sentence
        Player->>Player: Wait sentence pause (pAudio)
        Player->>Player: Speak translated sentence
    end
```

### Idempotency & Concurrency

- **Deduplication**: `karaokeTraduccion.ts:obtenerTraduccionOptimizada` stores active promises in `promesasTraduccionJS`. Multiple UI components requesting translation for the exact same sentence reuse the in-flight network request.
- **Debounced Persistence**: When new translations are cached, `_programar_guardado_cache` debounces disk writes by 1.5 seconds to prevent I/O thrashing during fast reading speeds or background pre-translation.

---

## 2. Dictionary Word Lookup & Expansion Flow

This flow illustrates how abbreviation dictionaries are maintained, auto-expanded into phonetically equivalent variants, and injected into text processing before TTS audio synthesis.

```mermaid
sequenceDiagram
    autonumber
    actor User
    participant Modal as DiccionarioModal & UI
    participant DiccStore as diccionarioStore.ts
    participant GestorArchivos as gestor_archivos.py
    participant DB as abreviaturas.json
    participant TextProc as procesador_texto.py
    participant AudioEngine as TTS Synthesis Engine

    User->>Modal: Add acronym (e.g. "Dr.") -> "Doctor"
    Modal->>DiccStore: agregarTermino("Dr.", "Doctor")
    DiccStore->>GestorArchivos: eel.guardar_diccionario(data)
    GestorArchivos->>GestorArchivos: Clean previous auto-generated entries
    GestorArchivos->>GestorArchivos: generar_variantes_sigla("Dr.")
    Note over GestorArchivos: Generates: "Dr", "Dr.", "dr", "DR", etc.
    GestorArchivos->>DB: Write JSON with manual + auto terms
    DB-->>GestorArchivos: Save successful
    GestorArchivos-->>DiccStore: Return true
    DiccStore-->>Modal: Update term list UI

    Note over TextProc: During Playback / Synthesis Pipeline:
    AudioEngine->>TextProc: aplicar_reemplazos(texto, dict_activo, filtros)
    TextProc->>TextProc: _combinar_diccionario_libro(diccionario_activo)
    TextProc->>TextProc: _compilar_patrones_abreviaturas(dict)
    TextProc->>TextProc: Regex replace acronyms with expanded values
    TextProc-->>AudioEngine: Return sanitized text for speech synthesis
```

---

## 3. Theater Mode Dialogue Parsing & Multi-Voice Playback Flow

This flow shows how theatrical character dialogues are parsed from document text, matched against cast rosters, and routed to specific TTS voices and acoustic profiles.

```mermaid
sequenceDiagram
    autonumber
    actor User
    participant Viewer as Document Viewer / Page Loader
    participant Engine as teatroLibroEngine.ts
    participant State as teatroState ($libroTeatro)
    participant Player as Audio Player / dspAudioPiper
    participant TextProc as procesador_texto.py
    participant Synth as motor_audio/sintesis.py

    User->>Viewer: Navigate to theatrical script page
    Viewer->>Engine: compilarLibroTeatroPagina(numPagina, oraciones)
    loop For each sentence
        Engine->>Engine: detectarPersonajeEnTextoTeatro(texto, reparto)
        Note over Engine: Regex matches prefix (e.g. "HAMLET: To be or not to be")
        alt Character Detected
            Engine->>Engine: Set current character = "HAMLET:"
            Engine->>Engine: Strip prefix -> clean text
        else Dialogue Continuation / No Prefix
            Engine->>Engine: Keep preceding character (or fallback "Narrador:")
        end
        Engine->>Engine: Resolve voice model & pitch/rate parameters
        Engine->>Engine: Append IntervencionLibroTeatro
    end
    Engine->>State: publicarEstadoTeatro(compilado)

    Note over Player: During Continuous Playback:
    Player->>TextProc: aplicar_reemplazos(texto, ..., modo_teatro=True)
    TextProc->>TextProc: _aplicar_teatro_a_texto(texto, obra_actual)
    alt Character cue matched in backend
        TextProc->>TextProc: Set estado_app.voz_teatro_persistente = actor.voz
        TextProc-->>Player: Return (texto_limpio, voz_detectada)
    else No cue
        TextProc-->>Player: Return (texto, None)
    end
    Player->>Synth: Synthesize sentence with character voice profile
```

### Fallback Behavior

- If a character has no configured voice in `teatro.json` or `libros_reglas.json`, the resolver defaults to `vozDefault` (narrator voice).
- If a custom voice is toggled off (`actor.on === false`), the actor's line is read using the default reader voice without stripping dialogue cues.

---

## 4. In-Place PDF Document Translation Flow

This flow illustrates in-place PDF translation for a single page or a batch of pages (range / all), using DocLayout-YOLO layout detection, two-phase atomic page mutation, and `edicion_pdf` reflow.

```mermaid
sequenceDiagram
    autonumber
    actor User
    participant UI as TraduccionDocumentoSeccion / Modals
    participant Store as traduccionDocStore.ts
    participant Runtime as traduccionDocRuntime.ts
    participant RPC as gestor_documento_traduccion_rpc.py
    participant Motor as traduccion_pdf/motor.py
    participant CtxGeo as contexto.py & geometria.py
    participant Editor as edicion_pdf & GestorTrad

    User->>UI: Click Page / Range (TraduccionRangoModal) / All Pages
    UI->>Store: traducirPaginaActualDoc() / confirmarRangoTraduccion() / iniciarTodasPaginasTraduccion()
    Store->>Runtime: Invoke Eel RPC
    alt Single Page
        Runtime->>RPC: eel.traducir_documento_pagina(pagina, origen, destino, motor)
        RPC->>RPC: _ejecutar_mutacion_con_snapshot() (undo snapshot + lock)
        RPC->>Motor: traducir_pagina_pdf()
    else Batch (Range / All)
        Runtime->>RPC: eel.iniciar_traduccion_documento_batch(modo, desde, hasta, origen, destino, motor)
        RPC->>RPC: Capture undo snapshot & spawn background thread
        RPC-->>Store: Return {exito: true} immediately
        loop For each page in range (unless cancelled)
            RPC->>Motor: traducir_pagina_pdf()
            RPC-->>Store: eel.actualizar_progreso_traduccion_doc(actual, total, eta, pagina)
        end
        RPC-->>Store: eel.finalizar_traduccion_documento(completado, paginas, error)
    end

    Note over Motor,Editor: Two-Phase Atomic Page Mutation:
    Motor->>CtxGeo: Phase A: preparar_bloques_traduccion_pagina() (YOLO layout + paragraph context)
    CtxGeo->>Editor: Translate full paragraphs via GestorTraduccionHibrida
    Motor->>CtxGeo: calcular_caja_segura_bloque() & calcular_tamano_fuente_adaptado()
    Motor->>Editor: Phase B1: Redact all original text blocks first
    Motor->>Editor: Phase B2: Inject all translated paragraphs preserving palette & typography
    Motor->>Editor: Update OCR cache & _guardar_documento_seguro()
```

### Cancellation & Undo

- **Cancellation**: Clicking cancel in `TraduccionProgresoModal` calls `cancelar_traduccion_documento()`, setting the cancellation flag checked between pages in `_traducir_paginas_batch`.
- **Undo**: Both single-page and batch flows capture a `historial_pdf` snapshot before mutating the PDF so the user can revert changes.
