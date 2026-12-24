# Auditoría Completa de Traducción (i18n) — Tutorial y UI de LiraLoud

Documento de control para garantizar cobertura **100% real en los 10 idiomas** (`es`, `en`, `fr`, `de`, `pt`, `zh`, `ru`, `ar`, `hi`, `bn`) sin textos fijos en español ni claves faltantes.

---

## Parte 1: Lista de TODO lo traducido y verificado

### Bloque A — Claves usadas por el tutorial que faltaban en `es.json` (y en los demás 9 idiomas)
- [x] `tour-sub-m1-que-es-titulo` («¿Qué es LiraLoud?» en el Hub, punto 1.1) — `tutorialModulos.ts`
- [x] `tour-sub-m1-que-es-desc` — `tutorialModulos.ts`
- [x] `tour-paso3-filtros-zen-menu` («Antes de continuar, veamos los Filtros de Lectura... Haz clic en el Menú iluminado en azul.») — `pasosLecturaReproduccion.ts`
- [x] `tour-paso3-filtros-zen-abrir` — `pasosLecturaReproduccion.ts`
- [x] `tour-paso-m4-brocha-badge-inicio` — `pasosLecturaTeatroBrocha.ts`
- [x] `tour-paso-m4-brocha-badge-fin` — `pasosLecturaTeatroBrocha.ts`
- [x] `tour-paso-m8-hint-tool-globo` («1. Haz clic aquí para activar la herramienta Globo») — `pasosModulos8Comic.ts`
- [x] Auditadas las claves existentes en `pt.json` (0 restos en español; cognados válidos en portugués preservados).

### Bloque B — Diálogos, ejemplos, hints y overlays en `web/src/engines/tutorial/`
- [x] **M3 (Límites en canvas — `demosCanvasVisor.ts` / `pasosLecturaLimites*.ts`)** extraídos a i18n y traducidos a los 10 idiomas.
- [x] **M4.1 (Diccionario — `pasosLecturaDiccionario*.ts`)** extraídos a i18n y traducidos a los 10 idiomas.
- [x] **M4.2 (Teatro — `pasosLecturaTeatro.ts`)** extraídos a i18n y traducidos a los 10 idiomas.
- [x] **M5.2 (Traducción en vivo — `pasosHerrTrad.ts`)** extraídos a i18n y traducidos a los 10 idiomas.
- [x] **M6.1 y M6.2 (Subrayado y recorte — `pasosHerrEdicion.ts`, `pasosHerrExtraccion.ts`, `capturaExtraccion`)** extraídos a i18n y traducidos a los 10 idiomas.
- [x] **M6.3 (Nota Rápida y Cuaderno — `pasosHerrNotas.ts`, `pasosHerrCuaderno.ts`)** extraídos a i18n y traducidos a los 10 idiomas.
- [x] **Prefijos de pasos heredados eliminados** en `datos/*.json` (`calibracion.json`, `traduccion.json`, `extraccionEsIt.json`, `extraccionZhBn.json`, `ia.json` — 190 prefijos limpiados) y en los títulos de `locales/*.json` (`fr`, `de`, `pt`, `zh`, `ru`, `ar`, `hi`, `bn` — 370 prefijos iniciales limpiados).

### Bloque C — Todas las animaciones storyboard (7 archivos)
- [x] `web/src/engines/tutorial/tutorialAnimaciones.ts` — extraído a `getTourText(...)` (sin voseo ni `de corrido`) y traducido a los 10 idiomas.
- [x] `web/src/engines/tutorial/animaciones/animacionesModulos3y4.ts` — extraído y traducido a los 10 idiomas.
- [x] `web/src/engines/tutorial/animaciones/animacionesModulo5.ts` — extraído y traducido a los 10 idiomas.
- [x] `web/src/engines/tutorial/animaciones/animacionesModulo6.ts` — extraído y traducido a los 10 idiomas.
- [x] `web/src/engines/tutorial/animaciones/animacionesModulo7Ocr.ts` — extraído y traducido a los 10 idiomas.
- [x] `web/src/engines/tutorial/animaciones/animacionesModulo8Comic.ts` — extraído y traducido a los 10 idiomas.
- [x] `web/src/engines/tutorial/animaciones/animacionesModulo9Estilo.ts` — extraído y traducido a los 10 idiomas.

### Bloque D — Explorador simulado de Paso 1 (`tutorialExploradorSimulado.ts`)
- [x] Todas las etiquetas, rutas, columnas, filtros y avisos migrados a `getTourText(...)` y traducidos a los 10 idiomas.

### Bloque E — Cómic demo de M8 (`web/src/engines/tutorial/datos/comicDemoPorIdioma.json`)
- [x] `zh` (Chino simplificado)
- [x] `ru` (Ruso)
- [x] `ar` (Árabe)
- [x] `hi` (Hindi)
- [x] `bn` (Bengalí)

### Bloque F — Componentes de UI de la app
- [x] **Popover de Modos de Lectura** (`SelectorModoLecturaPopover.tsx`) — traducido a los 10 idiomas.
- [x] **Barra del Editor de Viñetas (Cómic)** (`EditorVinietasBar.tsx`, `editorVinietasEngine.ts`) — traducido a los 10 idiomas.
- [x] **Configuración → Estilo (Paleta de Colores)** (`ConfigEstiloTemaZenCard.tsx`) — traducido a los 10 idiomas.
- [x] **Configuración → Audio (Dictado por Voz Local)** (`ConfigAudioDuckingCard.tsx`, `notasDictado.ts`) — traducido a los 10 idiomas.
- [x] **Modal Descarga / Exportar** (`ExportadorMP3Modal.tsx`, `ExportadorMP3TabPdf.tsx`) — traducido a los 10 idiomas.
- [x] **Lira AI y Tienda Ollama** (`LiraAIOllamaCard.tsx`, `liraAIOllamaTokensStore.ts`, `OllamaControlButtons.tsx`, `OllamaHardwareBanner.tsx`, `OllamaModelCard.tsx`, `TiendaOllamaModal.tsx`) — traducido a los 10 idiomas.

---

## Parte 2: Estado final verificado por idioma (1963 claves)

| Idioma | `locales/*.json` (1963 claves totales) | `datos/*.json` (sin prefijos de paso heredados) | `comicDemoPorIdioma.json` + `demosTeatroBrocha.ts` | Bloques A + B + D (claves faltantes, pasos, explorador) | Bloque C (7 archivos de animaciones) | Bloque F + QA UI (viñetas, modos, paleta, créditos, marcaje, notas, OCR, tooltips) |
| --- | :---: | :---: | :---: | :---: | :---: | :---: |
| **Español (`es`)** | ✅ 1963/1963 (sin voseo) | ✅ Completo | ✅ Completo | ✅ Completo | ✅ Completo | ✅ Completo |
| **Inglés (`en`)** | ✅ 1963/1963 | ✅ Completo | ✅ Completo | ✅ Completo | ✅ Completo | ✅ Completo |
| **Francés (`fr`)** | ✅ 1963/1963 | ✅ Completo | ✅ Completo | ✅ Completo | ✅ Completo | ✅ Completo |
| **Alemán (`de`)** | ✅ 1963/1963 | ✅ Completo | ✅ Completo | ✅ Completo | ✅ Completo | ✅ Completo |
| **Portugués (`pt`)** | ✅ 1963/1963 (auditado sin restos ES) | ✅ Completo | ✅ Completo | ✅ Completo | ✅ Completo | ✅ Completo |
| **Chino (`zh`)** | ✅ 1963/1963 | ✅ Completo (`zh-CN` en traductor) | ✅ Completo | ✅ Completo | ✅ Completo | ✅ Completo |
| **Ruso (`ru`)** | ✅ 1963/1963 | ✅ Completo | ✅ Completo | ✅ Completo | ✅ Completo | ✅ Completo |
| **Árabe (`ar`)** | ✅ 1963/1963 | ✅ Completo | ✅ Completo | ✅ Completo | ✅ Completo | ✅ Completo |
| **Hindi (`hi`)** | ✅ 1963/1963 | ✅ Completo | ✅ Completo | ✅ Completo | ✅ Completo | ✅ Completo |
| **Bengalí (`bn`)** | ✅ 1963/1963 | ✅ Completo | ✅ Completo | ✅ Completo | ✅ Completo | ✅ Completo |

---

## Parte 3: Evidencia de verificación

- **Paridad de claves (10 idiomas):** 1963/1963 claves en orden idéntico a `es.json`, 0 faltantes, 0 extras, 0 vacías inesperadas, 0 entidades HTML escapadas, 0 discrepancias en `{placeholders}`, 0 signos españoles (`¿`/`¡`) en idiomas extranjeros, 0 prefijos de paso heredados en `locales/*.json` y `datos/*.json`, 0 claves referenciadas en `web/src` (`t`, `getTourText`, `*Key`, `data-i18n*`) faltantes en `es.json`.
- **Ronda QA adicional (12 puntos):** paleta de colores, subtítulos de modos de lectura, pestaña/select `"Este Libro"` (sin alterar la clave interna), áreas base de Notas (`Todas las áreas`, `General`, `LiraAI`), Créditos localizados + modelos nuevos en `web/CREDITS.txt` (`faster-whisper`, `koharu-yolo26s-seg`, `Kitten TTS 2`, `Supertonic`, `Coqui VITS`, `Meta MMS-TTS`), Modo Marcaje + pills canvas `Inicio`/`Fin` + badge/botones, novela interactiva de `demosTeatroBrocha.ts` en los 10 idiomas, fix de destino `zh-CN` y sincronización en el ejercicio de traducción en vivo, tooltips (`Leer`, `Reglas exclusivas de este PDF`, `Lógica actual`, `Editar`, etc.) y selector de idiomas OCR (`#zen-sel-ocr-idioma`, `#sel-ocr-idioma`, `#sel-ocr-idioma-decision`).
- **Compilación y tests:** `npm run typecheck` (`tsc --noEmit`), `npm run test:mjs` (225/225 tests en 37 suites) y `npm run build` (`vite build`) en verde.
