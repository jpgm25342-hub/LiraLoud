# Estructura del Proyecto LiraLoud

Este documento describe la arquitectura modular actual de **LiraLoud**, basada en un frontend **SPA (TypeScript + Preact 10 + Nanostores + Vite 6)** sobre **pywebview (Edge WebView2)** y un backend **Python** organizado por dominios.

---

## 📁 Estructura de Directorios

### 🐍 Backend (`app_principal.pyw` y `backend/`)
- **`app_principal.pyw`**: Lanzador principal. Configura logging, identidad de proceso Win32, certificados SSL, variables de entorno de WebView2, levanta `LiraHttpServer` e importa los módulos RPC de `backend/` para registrarlos en el puente nativo.
- **`backend/core/`**: Núcleo e infraestructura transversal.
  - `estado_global.py`: Contenedor singleton `estado_app` (documento activo, snapshots, colas de audio, locks y cachés).
  - `webview_bridge.py`: Puente bidireccional `puente_webview` sobre `window.pywebview.api`.
  - `http_server.py`: Servidor HTTP local `LiraHttpServer` con `SO_EXCLUSIVEADDRUSE`.
  - `logger_config.py`: Logging persistente rotativo en `app.log`.
  - `gestor_archivos.py`: Lectura y escritura de archivos `.json` de configuración, memoria y biblioteca.
  - `actualizador.py` y `actualizador_rpc.py`: Auto-actualizador in-app contra GitHub Releases con lista blanca de hosts/redirecciones, verificación SHA-256 (`sha256sums.txt`) y bloqueo en Modo Privacidad Estricta.
  - `version.py`: Constantes de versión de la aplicación (`APP_VERSION`) y repositorio GitHub.
  - `utils.py`: Utilidades puras compartidas.
- **`backend/audio/`**: Síntesis de voz, streaming, exportación y control multimedia.
  - `motor_audio/`: Paquete modular de síntesis (`comun.py`, `sintesis.py`, `streaming.py`, `prerender.py`, `exportacion_rpc.py`).
  - `tts/`: Arquitectura multi-motor con `model_catalog.py`, `catalog_extended.py`, `hybrid_router.py`, `hardware_profiler.py`, `circuit_breaker.py`, `compute_budget.py` (gestión de colchón de 1.5 GB de RAM libre y pools de concurrencia TTS), `elbow_solver.py`, `thread_band.py`, `multilingual_engines.py` y `adapters/` (`kokoro_adapter.py`, `pocket_adapter.py`, `piper_adapter.py`, `kitten_adapter.py`, `vits_adapter.py`, `onecore_adapter.py`, `edge_adapter.py`, `base_onnx.py`).
  - `espeak_lock.py`, `kokoro_engine.py`, `kokoro_catalogo.py`, `kokoro_fonemas.py`, `pocket_engine.py`, `voice_catalogue.py`, `voice_downloader.py`, `voice_lab_rpc.py`, `gestor_voces_rpc.py`, `exportador_audio.py`, `exportador_texto.py`, `pistas_exporter.py`, `media_control.py`, `motor_audio_tutorial.py`.
- **`backend/documento/`**: Procesamiento de PDF/Word/cómics, edición, traducción, OCR y layout.
  - Módulos RPC: `gestor_documento_rpc.py`, `gestor_documento_pagina_rpc.py`, `gestor_documento_edicion_rpc.py`, `gestor_documento_layout_rpc.py`, `gestor_documento_comic_rpc.py`, `gestor_documento_organizador_rpc.py`, `gestor_documento_traduccion_rpc.py`, `gestor_documento_export_rpc.py`, `gestor_documento_lectura.py`.
  - `edicion_pdf/`: Edición in-place y reflujo geométrico (`editor.py`, `fuentes.py`, `fuentes_render.py`, `geometria.py`, `geometria_caja.py`, `layout_subrayados.py`, `layout_texto.py`, `parrafos.py`, `subrayados.py`, `comun.py`).
  - `elementos_pdf/`: Anotaciones, capas, imágenes raster y tokenización de streams (`anotaciones.py`, `capas.py`, `imagenes.py`, `imagenes_raster.py`, `stream_tokenizer.py`, `stream_xobjects.py`, `comun.py`).
  - `traduccion_pdf/`: Traducción contextual de PDF y globos de cómic (`motor.py`, `comic_motor.py`, `contexto.py`, `geometria.py`, `memoria.py`).
  - Cómics y layout: `comic_layout_engine.py`, `comic_deteccion.py`, `comic_diagonales.py`, `comic_escenas.py`, `comic_ordenamiento.py`, `comic_overrides.py`, `comic_sfx.py`, `comic_yolo_diagonales.py`, `layout_engine.py`, `layout_cortes.py`.
  - Seguridad, OCR y utilidades: `guardado_seguro.py` (Shadow-Baseline Safe Save), `organizador_pdf.py`, `historial_pdf.py`, `gestor_fuentes.py`, `buscador_pdf.py`, `ocr_engine.py`, `ocr_layout.py`, `ocr_modelos.py`, `docx_engine.py`, `procesador_texto.py`, `procesador_columnas.py`, `procesador_segmentacion.py`, `procesador_texto_filtros.py`, `procesador_texto_marcas.py`.
- **`backend/ia/`**: Inteligencia Artificial, RAG híbrido y traducción.
  - `rag_module/`: `nucleo.py`, `ingesta.py`, `consultas.py`, `consultas_subpreguntas.py`, `historial.py`, `idioma_prompts.py`, `proveedores.py`, `comun.py`.
  - `fts_store.py` (SQLite FTS5), `ollama_store.py`, `traductor.py`.
  - `llm_providers/`: `base_provider.py`, `provider_factory.py`, `ollama_provider.py`, `gemini_provider.py`, `groq_provider.py`, `openai_compatible_provider.py`.
- **`backend/estudio/`**: Servicios RPC, biblioteca online, notas, extracciones y captura.
  - `servicios_rpc/`: `comun.py`, `dictado_rpc.py`, `ollama_rpc.py`, `rag_coordenadas.py`, `rag_rpc.py`, `sistema_media.py`, `traduccion_busqueda.py`.
  - `biblioteca_apis.py`, `biblioteca_apis_extra.py`, `biblioteca_apis_globales.py`, `gestor_biblioteca.py`, `gestor_notas.py`, `gestor_extracciones.py`, `captura_pantalla.py`, `web_reader.py`, `playwright_worker.py`, `servidor_extension.py`, `extension_mirror.py`.

---

### 🌐 Frontend (`web/src/` y `web/css/`)
- `web/index.html`: Punto de entrada de la SPA Vite (`vite.config.ts`, `tsconfig.json`, `package.json`).
- `web/src/`:
  - `core/`: `webviewBridge.ts`, `appServices.ts`, `estadoCore.ts`, `estadoCatalogos.ts`, `bootstrap/` (incluyendo `bootstrapRamNotice.ts`), `dialogos/`, `runtime/`.
  - `store/`: Estado reactivo con Nanostores.
  - `components/`: Componentes Preact organizados por dominio (`actualizador/`, `biblioteca/`, `buscadorPdf/`, `capturaExtraccion/`, `common/LazyModalSlot.tsx`, `config/`, `creditos/` con `creditosCatalogo.ts`, `diccionario/`, `editor/`, `editorHerramientas/`, `exportadorMP3/`, `figurasPdf/`, `lector/`, `liraAI/`, `notas/`, `ocr/`, `organizarPdf/`, `shell/`, `teatro/`, `tiendaOllama/`, `tiendaVoces/`, `traduccion/`, `tutorial/`, `zenPaneles/`).
  - `engines/`: Motores de renderizado, karaoke, `tutorial/` (Hub Sifu M1–M9 con demos de cómic M8 y storyboard sincronizado) y audio en cliente.
  - `i18n/`: Internacionalización en 10 idiomas (`es`, `en`, `fr`, `de`, `pt`, `ru`, `zh`, `hi`, `ar`, `bn`).
  - `types/`: Contratos TypeScript compartidos y declaraciones del puente RPC (`bridge.d.ts`).
- `web/css/`: Arquitectura de tokens semánticos sin `!important`:
  - `01-core/` (`variables.css`, `base.css`, `controles.css`, `animations.css`)
  - `02-generales/` (`barra-superior.css`, `menu-zen.css`, `overlays.css`)
  - `03-config/` (`audio.css`, `avanzado.css`, `estilo.css`, `idioma.css`, `shell.css`, `teclado.css`)
  - `04-funciones/` (`abreviaturas-teatro.css`, `actualizador.css`, `biblioteca.css`, `creditos.css`, `editor-vinietas.css`, `ia.css`, `lanzador.css`, `notas.css`, `ocr-editor.css`, `organizar-pdf.css`, `secuencia-vinietas.css`, `tiendas.css`, `tutorial.css`)

---

### 🧩 Extensión, Tests, Scripts, Documentación y Empaquetado
- `liraloud-extension/`: Extensión complementaria para Chrome/Edge (`src/content/`, `src/popup/`, `src/shared/`, `tests/`).
- `tests/`: Suites unitarias Python, MJS y E2E Playwright (`playwright.config.ts`).
- `scripts/`: Scripts de verificación (`verify-refactor.mjs`, `check-v3-rules.mjs`, `check-v3-cc.mjs`, `check-logs.mjs`, `verify-impact.mjs`) y benchmarks de cómics/OCR.
- `docs/`: Documentación de arquitectura C4, operaciones, seguridad y especificaciones por feature (`docs/README.md`).
- Empaquetado Windows: `LiraLoud.spec` (PyInstaller), `preparar_dist.ps1`, `construir_release.ps1`, `Instalador_LiraLoud.iss` (Inno Setup 6).
