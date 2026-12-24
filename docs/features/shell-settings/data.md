---
title: App Shell, Settings, Zen Mode & i18n — Data Model
owner: TBD
sources:
  - backend/core/gestor_archivos.py
  - backend/core/estado_global.py
  - web/src/store/appStore.ts
  - web/src/store/runtimeState.ts
  - web/src/types/bridge.d.ts
  - web/src/i18n/locales/index.ts
  - web/src/i18n/types.ts
  - design/system.md
  - web/css/01-core/variables.css
verified: ed42828
status: current
---

# Data Model

The App Shell and Settings subsystem combines persistent disk configuration files (`ajustes_lectura.json`, `atajos.json`), in-memory Python runtime state (`estado_app`), reactive browser stores (`$ajustes`, `$modoPrivacidad`, `$idiomaActual`), multi-locale i18n dictionaries, and numbered-tier CSS design tokens (`web/css/01-core/variables.css`, including `--ui-contraste`).

## Entity-Relationship Diagram

```mermaid
erDiagram
    CONFIG_FILE ||--|| APP_SETTINGS : persists
    SHORTCUTS_FILE ||--|{ SHORTCUT_ENTRY : persists
    GLOBAL_PYTHON_STATE ||--o{ APP_SETTINGS : mirrors
    APP_STORE ||--|| APP_SETTINGS : syncs_reactive
    I18N_BUNDLE ||--|{ TRANSLATION_KEY : contains
    THEME_SYSTEM ||--|{ CSS_TOKEN : defines

    CONFIG_FILE {
        string file_path PK "ajustes_lectura.json"
        string format "JSON utf-8"
    }

    APP_SETTINGS {
        float velocidad
        float tono
        int pausa
        int volumen
        string idioma
        string idioma_ui
        string color
        string colorGuia
        int padKaraoke
        int padGuia
        boolean modo_privacidad
        boolean tema_oscuro
        boolean modo_zen
        boolean etiquetas_zen
        boolean tutorial_completado
        json ia_cloud_keys
        json ia_cloud_modelos
        string ruta_carpeta_notas
    }

    SHORTCUTS_FILE {
        string file_path PK "atajos.json"
        string format "JSON utf-8"
    }

    SHORTCUT_ENTRY {
        string action_name PK
        string key_combination
    }

    GLOBAL_PYTHON_STATE {
        string ruta_pdf_actual
        int pagina_actual_global
        boolean streaming_active
        boolean modo_privacidad_estricta
        boolean exportacion_activa
        boolean ocr_alta_precision
        string ocr_idioma
    }

    APP_STORE {
        AjustesLectura $ajustes
        boolean $ajustesHidratados
        boolean $modoPrivacidad
        int $paginaActual
        int $totalPaginas
        string $rutaPDFActual
        boolean $leyendo
        string $idiomaActual
    }

    I18N_BUNDLE {
        string locale_code PK "es, en, fr, de, zh, pt, ru, ar, hi, bn"
        int string_count
    }

    TRANSLATION_KEY {
        string key PK
        string localized_text
    }

    THEME_SYSTEM {
        string mode PK "light | dark"
        string ratio "60-30-10"
    }

    CSS_TOKEN {
        string var_name PK
        string value
        string category "surface | ink | control | accent"
    }
```

## Data Dictionary

### 1. Reading Settings (`ajustes_lectura.json` & `AjustesLectura`)

Persisted on disk by `backend/core/gestor_archivos.py:guardar_ajustes_lectura` and mirrored reactively in frontend Nanostore `$ajustes` (`web/src/store/appStore.ts:18`).

| Entity.field | Type | Meaning | Valid values | Units / precision | Written by |
|---|---|---|---|---|---|
| `velocidad` | float | Narration playback speed multiplier | `0.1` to `4.0` | `0.1` increments | `ConfigAudioTab.tsx`, slider `rng-velocidad` |
| `tono` | float | Pitch shifting factor (1.0 = neutral) | `0.5` to `2.0` | `0.1` increments | `ConfigAudioTab.tsx`, slider `rng-tono` |
| `pausa` | integer | Inter-sentence silence duration | `50` to `2000` | milliseconds (ms) | `ConfigAudioTab.tsx`, slider `rng-pausa` |
| `volumen` | integer | Master synthesis audio volume | `0` to `100` | percent (%) | `ConfigAudioTab.tsx`, slider `rng-volumen` |
| `idioma` | string | Selected primary TTS voice language filter | Valid language label | — | UI voice selector combos |
| `idioma_ui` | string | Interface display locale | `'es'`, `'en'`, `'fr'`, `'de'`, `'zh'`, `'pt'`, `'ru'`, `'ar'`, `'hi'`, `'bn'` | ISO language code | `ConfigIdiomaTab.tsx`, `toggleIdiomaDrop()` |
| `color` | string | Background highlight color for karaoke word | Hex color string (e.g. `#ffff00`) | — | `ConfigEstiloKaraokeSubCard.tsx` |
| `colorGuia` | string | Border / outline color for active sentence guide | Hex color string (e.g. `#00b4ff`) | — | `ConfigEstiloKaraokeSubCard.tsx` |
| `padKaraoke` | integer | Word highlight padding box expansion | `0` to `10` | pixels (px) | `ConfigEstiloKaraokeSubCard.tsx` |
| `padGuia` | integer | Sentence guide padding box expansion | `0` to `10` | pixels (px) | `ConfigEstiloKaraokeSubCard.tsx` |
| `modo_privacidad` | boolean | Strict offline mode switch (prohibits remote network) | `true`, `false` | boolean | `ConfigPrivacidadStore.ts:setModoPrivacidad` |
| `tema_oscuro` | boolean | UI dark mode appearance toggle | `true`, `false` | boolean | `ConfigEstiloTemaZenCard.tsx` |
| `modo_zen` | boolean | Distraction-free full-screen reading canvas mode | `true`, `false` | boolean | `ConfigEstiloTemaZenCard.tsx`, `toggleModoZen()` |
| `etiquetas_zen` | boolean | Display text labels in floating Zen panel buttons | `true`, `false` | boolean | `ConfigEstiloTemaZenCard.tsx` |
| `tutorial_completado`| boolean | First-time tour onboarding completion flag | `true`, `false` | boolean | `TourGuia.tsx` |
| `ia_cloud_keys` | object | Encrypted/opaque user API keys for cloud providers | Map of string keys (`gemini`, `groq`, `openrouter`, `openai`, `deepseek`) | string | `configState.ts:actualizarApiKey` |
| `ia_cloud_modelos` | object | Chosen cloud models per provider | Map of model IDs | string | `configState.ts:actualizarModelo` |
| `ruta_carpeta_notas`| string | User-customized root path for Obsidian vault | Valid absolute path or `""` (default `lira_notas/`) | — | `ConfigModal.tsx` |

### 2. Keyboard Shortcuts (`atajos.json` & `AtajosMapa`)

Persisted on disk by `backend/core/gestor_archivos.py:guardar_atajos_en_python` and matched in `web/src/engines/herramientas/atajosEngine.ts`.

| Action Identifier | Default Key Combination | Description | Handled In |
|---|---|---|---|
| `play_pause` | `" "` (Space) | Toggle sentence narration playback | `atajosEngine.ts:ejecutarPlayPauseAtajo` |
| `add_limit` | `"control+ "` | Add custom vertical reading column boundary | `herramientasRuntime.ts:agregarCorteV` |
| `add_abbr` | `"control+i"` | Quick insert dictionary term from selection | `atajosEngine.ts:agregarTerminoRapido` |
| `open_pdf` | `"control+o"` | Launch native OS file picker for document | `buscadorPdf.ts:abrirBuscadorPDF` |
| `speed_up` | `"arrowup"` | Increase reading playback speed by 0.1x | `atajosEngine.ts:cambiarValorInput` |
| `speed_down` | `"arrowdown"` | Decrease reading playback speed by 0.1x | `atajosEngine.ts:cambiarValorInput` |
| `prev_page` | `"arrowleft"` | Navigate to previous document page | `visorEngine.ts:cambiarPagina(-1)` |
| `next_page` | `"arrowright"` | Navigate to next document page | `visorEngine.ts:cambiarPagina(1)` |
| `prev_sentence` | `"a"` | Jump to previous sentence in playback | `atajosEngine.ts:navegarOracion(-1)` |
| `next_sentence` | `"d"` | Jump to next sentence in playback | `atajosEngine.ts:navegarOracion(1)` |
| `cycle_voice` | `"v"` | Cycle through favorite installed voices | `atajosEngine.ts:ciclarVoz` |
| `toggle_dicc` | `"tab"` | Open or close pronunciation dictionary modal | `diccionario.ts:toggleDiccionario` |
| `toggle_highlighter`| `"h"` | Enable or disable highlighter pen tool | `subrayadorEngine.ts:toggleModoSubrayador` |
| `toggle_eraser` | `"e"` | Enable or disable eraser tool | `subrayadorEngine.ts:toggleModoBorrador` |
| `crear_nota` | `"alt+n"` | Open floating quick note scratchpad drawer | `notas.ts:togglePanelNotaRapida` |
| `toggle_notas` | `"n"` | Open full-screen study notes manager | `notas.ts:toggleModalNotas` |
| `capturar_recorte` | `"c"` | Launch visual rectangular screen crop tool | `capturaExtraccion.ts:toggleModoRecorte` |

### 3. Backend Global State (`estado_global.py:EstadoApp`)

Thread-safe memory singleton accessed across backend worker threads and exposed via PyWebView RPC.

| Field | Type | Description | Initial Value |
|---|---|---|---|
| `ruta_pdf_actual` | string | Absolute path to currently loaded book/PDF | `""` |
| `pagina_actual_global`| integer | Zero-based index of current document page | `0` |
| `streaming_active` | boolean | Flag indicating live TTS speech audio synthesis worker | `False` |
| `modo_privacidad_estricta`| boolean | Hardware/software firewall flag blocking external HTTP requests | `False` |
| `exportacion_activa` | boolean | Background batch MP3/PDF export in progress | `False` |
| `ocr_alta_precision` | boolean | Layout analysis toggle between fast and high-precision OCR | `False` |
| `ocr_idioma` | string | Active Tesseract / Surya recognition script profile | `"latin"` |
| `voces_cargadas` | dict | In-memory cache of deserialized Piper ONNX voice sessions | `{}` |

### 4. Internationalization Locale Bundles (`web/src/i18n/locales/`)

LiraLoud bundles 10 static locale definitions compiled into JavaScript modules:

| Locale Code | Language Name | Native Script Representation | Bundle Source |
|---|---|---|---|
| `es` | Spanish | Español (Default) | `web/src/i18n/locales/es.json` |
| `en` | English | English | `web/src/i18n/locales/en.json` |
| `fr` | French | Français | `web/src/i18n/locales/fr.json` |
| `de` | German | Deutsch | `web/src/i18n/locales/de.json` |
| `zh` | Chinese | 中文 (Simplified) | `web/src/i18n/locales/zh.json` |
| `pt` | Portuguese | Português | `web/src/i18n/locales/pt.json` |
| `ru` | Russian | Русский | `web/src/i18n/locales/ru.json` |
| `ar` | Arabic | العربية (RTL) | `web/src/i18n/locales/ar.json` |
| `hi` | Hindi | हिन्दी | `web/src/i18n/locales/hi.json` |
| `bn` | Bengali | বাংলা | `web/src/i18n/locales/bn.json` |

### 5. Design System Tokens (`design/system.md` & `web/css/core/variables.css`)

Adheres strictly to the **60–30–10 Warm Café** ratio:

- **60% Surfaces**: Warm Café tonal steps (`#fdf6e3` primary modal surface, `#fbf7f1` soft paper card, `#f3ebda` canvas backdrop, `#e6dfd0` elevated tabs) in Light Mode; 100% achromatic grayscale (`#161b22`, `#0d1117`, `#1f242c`) in Dark Mode (`body.ui-dark-mode`).
- **30% Typography & Controls**: Deep espresso ink (`#3a2d24`, `#2f231b`), secondary café ink (`#6b584b`), café controls (`#5c5a56`), and 3-layer SVGs (`.svg-main`, `.svg-sec`, `.svg-ter`).
- **10% Interactive / Functional**: Mint-sage hover (`#d1f2eb` / `#0f766e`), forest-emerald active (`#15803d`), and functional-mode purple (`#6c5ce7`, strictly reserved for Modo Teatro or IA headers).

## Retention

- **Configuration files (`ajustes_lectura.json`, `atajos.json`)**: Permanent file retention in application base directory. When corrupted, `validar_json()` automatically resets corrupt entries to built-in system defaults.
- **UI Language preference**: Dual-persisted in `ajustes_lectura.json` (`idioma_ui`) and browser `localStorage` (`liraloud_idioma_ui`) for immediate hydration before first paint.
- **Credits & License (`CREDITS.txt`)**: Bundled read-only plain text asset displayed dynamically in `CreditosModal.tsx` and never mutated by application runtime.

## Open questions

- `OQ-DATA-SHELL-01`: Should a schema migration version field (`schema_version: number`) be added to `ajustes_lectura.json` to handle future key renames? (owner: TBD)

## See also

- [Feature Overview](./README.md)
- [States](./states.md)
- [Flows](./flows.md)
- [Configuration Guide](../../operations/config.md)
- [Data Classification](../../security/data-classification.md)
