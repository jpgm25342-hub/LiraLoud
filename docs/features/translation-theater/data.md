---
title: Feature — Translation, Dictionary & Theater Mode Data Model
owner: TBD
sources:
  - backend/ia/traductor.py
  - backend/core/gestor_archivos.py
  - backend/documento/traduccion_pdf/**
  - web/src/components/diccionario/types.ts
  - web/src/components/teatro/types.ts
  - web/src/components/traduccion/traduccionDocStore.ts
  - web/src/components/config/types.ts
verified: ed42828
status: current
---

# Data Model — Translation, Dictionary & Theater Mode

This document details the persistent storage schemas, in-memory structures, and relationships governing translation caching, multi-voice theater casting, and abbreviation substitution dictionaries.

- **In-Place PDF Translation Memory (`traduccion_doc_memoria.json`)**: Managed by `backend/documento/traduccion_pdf/memoria.py`, tracks already-translated page numbers per `(pdf_path, destino)` key using atomic writes (`_guardar_memoria_atomica`) and supports snapshot/restore (`obtener_snapshot_memoria_pdf`, `restaurar_snapshot_memoria_pdf`).

```mermaid
erDiagram
    TRADUCCION_CACHE ||--o{ TRADUCCION_ENTRY : contains
    TEATRO_DB ||--o{ OBRA_TEATRO : contains
    OBRA_TEATRO ||--o{ ACTOR_TEATRO : maps
    LIBRO_REGLAS ||--o| OBRA_TEATRO : overrides_teatro
    LIBRO_REGLAS ||--o| SECCION_DICCIONARIO : overrides_diccionario
    ABREVIATURAS_DB ||--o{ SECCION_DICCIONARIO : contains
    SECCION_DICCIONARIO ||--o{ TERMINO_DICCIONARIO : contains
    LIBRO_TEATRO_ESTADO ||--o{ INTERVENCION_TEATRO : tracks

    TRADUCCION_CACHE {
        string md5_key PK
        string translated_text
    }

    OBRA_TEATRO {
        string nombre_obra PK
        boolean active
    }

    ACTOR_TEATRO {
        string character_name PK
        string voz
        boolean on
        int order
    }

    SECCION_DICCIONARIO {
        string nombre_seccion PK
        boolean active
    }

    TERMINO_DICCIONARIO {
        string sigla PK
        string val
        boolean on
        boolean auto
    }

    LIBRO_REGLAS {
        string nombre_libro PK
        json diccionario
        json teatro
    }

    LIBRO_TEATRO_ESTADO {
        string rutaDoc
        string obra
    }

    INTERVENCION_TEATRO {
        string id PK
        int pagina
        int indiceOracion
        string personaje
        string texto
        string motor
        string voz
    }
```

## Data Dictionary

### 1. Translation Cache (`traducciones_cache.json`)

Stored at `RUTA_CACHE = os.path.join(estado_app.base_dir, "traducciones_cache.json")`. Managed by `GestorTraduccionHibrida` in `backend/ia/traductor.py`.

| Entity.field | Type | Meaning | Valid values | Units / precision | Written by |
|---|---|---|---|---|---|
| `key` | string (hash) | MD5 digest of `{sl}->{tl}::{clean_text}` | 32-char hex string | MD5 | `GestorTraduccionHibrida._generar_key` |
| `value` | string | Sanitized translated sentence text | Non-empty string | Clean text | `GestorTraduccionHibrida._guardar_cache` |

### 2. Theater Mode Casting (`teatro.json` & `libros_reglas.json`)

Stored at `TEATRO_JSON = os.path.join(BASE_DIR, "teatro.json")` and `libros_reglas.json`. Managed by `backend/core/gestor_archivos.py:cargar_diccionario_teatro`.

| Entity.field | Type | Meaning | Valid values | Units / precision | Written by |
|---|---|---|---|---|---|
| `obra.active` | boolean | Whether multi-voice parsing is enabled for the play | `true`, `false` | Boolean flag | `web/src/components/teatro/teatroStore.ts` |
| `obra.actors` | map | Dictionary of character names mapping to voice assignments | Keyed by character name | Key-value mapping | `guardar_diccionario_teatro` |
| `actors[actor].voz` | string | Voice ID identifier passed to TTS synthesis | Engine voice identifier (e.g. `es_ES-davefx-medium.onnx`, `af_heart`) | Identifier string | `TeatroActores.tsx` |
| `actors[actor].on` | boolean | Whether this character's custom voice override is active | `true`, `false` | Boolean flag | `TeatroActores.tsx` |
| `actors[actor].order` | integer | UI sorting order in casting list | `>= 0` | Integer index | `reordenarActoresPorOrden` |
| `libros_reglas[libro].teatro` | map | Book-specific casting overrides for "Este Libro" | Matching `obra` schema | JSON object | `guardar_reglas_libro` |

### 3. Abbreviation Dictionary (`abreviaturas.json` & `libros_reglas.json`)

Stored at `DB_FILE = os.path.join(BASE_DIR, "abreviaturas.json")`. Managed by `backend/core/gestor_archivos.py:guardar_diccionario`.

| Entity.field | Type | Meaning | Valid values | Units / precision | Written by |
|---|---|---|---|---|---|
| `seccion.active` | boolean | Whether acronym expansion is enabled for this category tab | `true`, `false` | Boolean flag | `diccionarioSecciones.ts:toggleSeccionDiccionario` |
| `seccion.terms[sigla]` | object \| string | Replacement mapping for acronym / term | Object with `{val, on, auto}` or string | Term record | `diccionarioStore.ts:guardarDiccionarioSinEsteLibro` |
| `term.val` | string | Spoken / expanded textual replacement | Non-empty string | Text | `DiccionarioTerminos.tsx` |
| `term.on` | boolean | Toggle flag for individual term replacement | `true`, `false` | Boolean flag | `DiccionarioTerminos.tsx` |
| `term.auto` | boolean | Whether term was automatically generated as an abbreviation variant (dots, accents, uppercase) | `true`, `false` | Boolean flag | `backend/core/gestor_archivos.py:guardar_diccionario` |
| `libros_reglas[libro].diccionario` | map | Book-specific abbreviation overrides for "Este Libro" | Matching dictionary map schema | JSON object | `guardar_reglas_libro` |

### 4. Client-side Theatrical Compilation State (`LibroTeatroEstado`)

In-memory state managed by `teatroLibroEngine.ts` and `$libroTeatro` nanostore.

| Entity.field | Type | Meaning | Valid values | Units / precision | Written by |
|---|---|---|---|---|---|
| `LibroTeatroEstado.rutaDoc` | string | Absolute path to active open document | File path or empty | Normalized path | `teatroLibroEngine.ts:crearLibroTeatroVacio` |
| `LibroTeatroEstado.obra` | string \| null | Selected play configuration name | Name key or null | String identifier | `teatroStore.ts:reiniciarLibroTeatro` |
| `intervencion.id` | string | Sentence-level unique intervention key | `p{page}_o{sentenceIndex}` | Formatted string | `teatroLibroEngine.ts:construirIntervencionOracion` |
| `intervencion.personaje` | string | Detected character speaking the line | Character name (e.g. `Narrador:`, `Romeo:`) | String token | `detectarPersonajeEnTextoTeatro` |
| `intervencion.motor` | string | TTS voice engine classification | `kokoro`, `pocket`, `piper`, `edge`, `navegador` | Enum | `detectarMotorVozTeatro` |
| `intervencion.voz` | string | Resolved voice model ID | Voice name | String identifier | `resolverVozParaActor` |

### 5. In-Place PDF Document Translation State (`EstadoTraduccionDoc`)

In-memory client state managed by `$traduccionDocState` in `web/src/components/traduccion/traduccionDocStore.ts` and pure helpers in `traduccionDocPure.ts`.

| Entity.field | Type | Meaning | Valid values | Units / precision | Written by |
|---|---|---|---|---|---|
| `EstadoTraduccionDoc.enProceso` | boolean | Whether a single-page or batch PDF translation is active | `true`, `false` | Boolean flag | `traduccionDocStore.ts` |
| `EstadoTraduccionDoc.modo` | string \| null | Active translation mode | `'pagina'`, `'rango'`, `'todas'`, `null` | Enum | `traduccionDocStore.ts` |
| `EstadoTraduccionDoc.modalRangoAbierto` | boolean | Visibility of `TraduccionRangoModal` | `true`, `false` | Boolean flag | `abrirModalRangoTraduccion` |
| `EstadoTraduccionDoc.modalProgresoAbierto` | boolean | Visibility of `TraduccionProgresoModal` | `true`, `false` | Boolean flag | `iniciarTodasPaginasTraduccion` |
| `EstadoTraduccionDoc.progresoActual` | number | Pages translated so far in batch | `>= 0` | Integer count | `actualizar_progreso_traduccion_doc` |
| `EstadoTraduccionDoc.progresoTotal` | number | Total pages scheduled in batch | `>= 0` | Integer count | `actualizar_progreso_traduccion_doc` |
| `EstadoTraduccionDoc.etaTexto` | string | Formatted remaining time estimate | e.g. `"~12s"` | Display string | `formatear_eta_traduccion` |

## Retention & Privacy

- `traducciones_cache.json`: Stored permanently in local user data directory. Can be purged in its entirety on user demand via `limpiar_cache_traducciones()` RPC (`backend/ia/traductor.py:limpiar_cache`), clearing both active RAM and disk JSON.
- `abreviaturas.json` & `teatro.json`: Persist until deleted or modified by user via UI.
- Strict Privacy Mode: When `modo_privacidad_estricta` is set in global state (`estado_app`), all online HTTP requests (Google GTX, Google Dict, MyMemory) are blocked. The hybrid translation cascade forces `offline` mode directly to local Argos Translate models.

## Open questions

- `TBD (owner: TBD)`: Maximum entry size or LRU eviction policy for `traducciones_cache.json` if large libraries are translated over extended use.
