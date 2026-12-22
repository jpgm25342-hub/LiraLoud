# Catálogo de Tests de LiraLoud

Inventario completo de las suites de prueba en `tests/` (**161 archivos**, **886 casos explícitos** + 3 scripts de perfilado/benchmark/aserciones directas), agrupados por dominio funcional.

---

## Resumen por dominio

| Dominio | Archivos | Casos | Runners | Cobertura principal |
| :--- | :---: | :---: | :--- | :--- |
| [audio_tts](#audio_tts) | 21 | 168 | Python unittest, Node `.mjs` | Motores TTS, router híbrido, concurrencia eSpeak, DSP/EQ/Volumen, Ducking/Pausa inteligente, VoiceLab, Exportador MP3, Modo Teatro audio, robustez multi-motor/multi-idioma |
| [biblioteca](#biblioteca) | 2 | 59 | Python unittest, Node `.mjs` | Catálogo visual, Gutendex/OpenLibrary, deduplicación, filtros y carriles |
| [comics](#comics) | 12 | 92 | Python unittest, Node `.mjs` | Detección de viñetas/globos, orden RTL/LTR/Manhwa, overrides, Secuencia de Viñetas, Teatro en cómic, regresiones OCR/OOM |
| [core_ui](#core_ui) | 16 | 59 + 1 script | Node `.mjs`, Python unittest/script | Bootstrap, bridge pywebview, runtimeState, i18n, diálogos, filtros Unicode, Zen, Teatro marcaje |
| [documento_pdf](#documento_pdf) | 25 | 169 | Python unittest, Node `.mjs` | Editor de párrafos/texto, fuentes, Organizar PDF, Guardado Seguro, buscador, subrayador, DocLayout-YOLO, Teatro |
| [estudio](#estudio) | 8 | 54 | Python unittest, Node `.mjs` | Notas, dictado offline 10 idiomas, capturas/recortes, WebReader, atajos, servidor espejo de extensión, tutorial |
| [ocr](#ocr) | 4 | 19 + 1 script | Python unittest/script, Node `.mjs` | Auto-OCR, Forzar OCR híbrido, batch rango/completo, alta precisión, 9 idiomas y benchmark Dev/Holdout |
| [temas_paleta](#temas_paleta) | 16 | 62 | Node `.mjs` | Contratos CSS `--ui-*`, tema café/oscuro acromático, cero colores hardcodeados, ratchet de `!important` y fugas blancas |
| [traduccion](#traduccion) | 8 | 45 + 1 script | Python unittest, Node `.mjs` | Traducción in-place de PDF, RPC batch/cancelación, chunking >500, selector con buscador/Mostrar más y privacidad |
| [ia](#ia) | 1 | 8 | Python unittest | LiraAI RAG: chips multi-idioma, resumen adaptable por género, trazabilidad 1:1, reinicio de chat, solicitudes integradas, prompts JSON, aislamiento/mezcla de fuentes y prueba opcional con Ollama local (`qwen3:4b`) |
| [e2e](#e2e) | 48 | 151 | Playwright E2E | Integración end-to-end de la SPA Preact v3, modales, motores canvas/audio/PDF, extensión y temas |
| **Total** | **161** | **886 + 3 scripts** | — | — |

---

## Comandos rápidos

| Objetivo | Comando |
| :--- | :--- |
| Suite rápida completa (reglas + TS + `.mjs` + Python rápido) | `npm run verify:fast` |
| Verificación total (incluye build + E2E Playwright) | `npm run verify:full` |
| Solo tests unitarios Node `.mjs` | `npm run test:mjs` |
| Solo tests rápidos de Python (`unittest`) | `npm run test:py:fast` |
| Solo tests E2E (Playwright) | `npm run test:e2e` |
| Un test Python específico | `entorno_lira\Scripts\python.exe -m unittest tests/<dominio>/<archivo>.py` |
| Un test `.mjs` específico | `node --test tests/<dominio>/<archivo>.mjs` |

---

## audio_tts

| Archivo | Runner | Casos | Qué valida |
| :--- | :--- | :---: | :--- |
| [test_ajuste_voz_y_cache_horno.py](../../tests/audio_tts/test_ajuste_voz_y_cache_horno.py) | Python unittest | 7 | Persistencia real en disco de `favoritos.json`, `voz_default.json` y `ajustes_lectura.json`, invalidación por época de `limpiar_pasteleria`, claves por `(texto, voz, velocidad)`, vaciado de colas, ciclo pausa/reanudación por `sid` y verificación completa de todas las voces locales en privacidad/offline. |
| [test_audio_karaoke_pure.mjs](../../tests/audio_tts/test_audio_karaoke_pure.mjs) | Node `.mjs` | 6 | Decodificación Base64 a PCM Float32, solapamiento gapless/cola final en Piper y perfiles DSP (Kokoro, Piper, personalizado). |
| [test_ducking_voicelab_y_cache.py](../../tests/audio_tts/test_ducking_voicelab_y_cache.py) | Python unittest | 6 | Audio Ducking en niveles exactos `10%`/`50%`/`100%` y restauración de sesiones, pausa inteligente (`winsdk` ON/OFF), limpieza real de caché de traducciones (RAM y disco), VoiceLab Kokoro (mezclas y borrado `.bin`) y Pocket Clone (WAV Base64, prueba y eliminación), y persistencia en disco de ajustes avanzados. |
| [test_eq_perfiles_volumen_y_microfono.mjs](../../tests/audio_tts/test_eq_perfiles_volumen_y_microfono.mjs) | Node `.mjs` | 5 | Todos los perfiles del EQ Kokoro (`cristalino`, `radio`, `estudio`) y Piper (`anti_siseo`, `cristalino`, `radio`, `estudio`), perfil personalizado, escalado lineal de volumen `10%`/`50%`/`100%` y contrato de detección de micrófonos `audioinput` en `selectorMicrofono.ts`. |
| [test_espeak_concurrency_lock.py](../../tests/audio_tts/test_espeak_concurrency_lock.py) | Python unittest | 5 | Serialización bajo el lock global de eSpeak en Kokoro, Piper/síntesis, Exportador y Kitten, y sanitización de `\x00`/inyecciones de código para prevenir corrupción de `libespeak-ng`. |
| [test_exportador_audio_escenarios.py](../../tests/audio_tts/test_exportador_audio_escenarios.py) | Python unittest | 5 | Escenarios completos del Exportador de Audio: rango exacto, filtros, abreviaturas, velocidad `2.0x`, límites/layout, Teatro en 3 modos (`Nombre:`, `Marcaje`, `Globos`), traducción (`solo_traduccion`/`aprendizaje`), cortes (`unico`/`pagina`/`seccion`/`duracion`) y ZIP vs suelto. |
| [test_exportador_mp3_pure.mjs](../../tests/audio_tts/test_exportador_mp3_pure.mjs) | Node `.mjs` | 6 | Validación y normalización de rangos de páginas y construcción de payloads para exportación de audio MP3 y PDF. |
| [test_exportador_teatro_pure.mjs](../../tests/audio_tts/test_exportador_teatro_pure.mjs) | Node `.mjs` | 5 | Contrato de clases semánticas y ausencia de colores inline en botones de exportación (`ExportadorMP3Modal`, `TabAudio`, `TabPdf`, `diccionario-teatro.css`). |
| [test_filtros_y_precarga_horno.py](../../tests/audio_tts/test_filtros_y_precarga_horno.py) | Python unittest | 9 | Matriz individual ON vs OFF de los filtros de lectura (`()`, `[]`, `{}`, URLs, superíndices/referencias, subíndices, aislamiento) y hit real de precarga de chunks en `pasteleria_dict` evitando re-síntesis. |
| [test_lectura_teatro_logica.py](../../tests/audio_tts/test_lectura_teatro_logica.py) | Python unittest | 13 | Suite offline de enrutamiento TTS (Kokoro, Edge, Piper, OneCore), privacidad estricta, diccionario/abreviaturas, Modo Teatro, traductor, exportador, ducking y clonación. |
| [test_robustez_todos_motores_e_idiomas.py](../../tests/audio_tts/test_robustez_todos_motores_e_idiomas.py) | Python unittest | 4 | Contrato reusable para motores TTS actuales y nuevos (1 voz por motor/idioma en Coqui, Kitten Mini/Pico, Kokoro, MMS, Piper, Pocket, Supertonic y 12 idiomas Edge): filtros activos (`()`, `[]`, URLs), basura fuera de alfabeto (`★ 漢字 Ж 🚀`), inyección de código/bytes nulos `\x00` y lectura de dígitos `1..9` con verificación de duración mínima (`>= 1.5s`). |
| [test_teatro_marcas_audio.py](../../tests/audio_tts/test_teatro_marcas_audio.py) | Python unittest | 3 | Happy path de síntesis por brocha (`A → B → C`), exportación de audio con 3 voces distintas y prueba de 5 voces en una frase (activado vs. desactivado). |
| [test_tts_benchmarks_validation.py](../../tests/audio_tts/test_tts_benchmarks_validation.py) | Python unittest | 7 | Integridad de los 7 JSONs de benchmarks TTS, viabilidad en tiempo real de recomendaciones estáticas y topes de hilos (incl. Pocket-TTS). |
| [test_tts_compat_ui_pure.mjs](../../tests/audio_tts/test_tts_compat_ui_pure.mjs) | Node `.mjs` | 5 | Normalización de metadatos de compatibilidad de voces y resolución de badges visuales en UI. |
| [test_tts_hybrid_router.py](../../tests/audio_tts/test_tts_hybrid_router.py) | Python unittest | 10 | Registro unificado del catálogo TTS (Piper, Pocket con tope de 2 hilos, Edge bloqueado bajo privacidad estricta, VITS/Coqui). |
| [test_tts_live_integration.py](../../tests/audio_tts/test_tts_live_integration.py) | Python unittest | 9 | Integración en vivo de `backend/audio/tts` con `sintesis.py`, `streaming.py` y `gestor_voces_rpc.py`: singleton, hilos, slots pesados, métricas de buffer y compatibilidad. |
| [test_tts_new_adapters.py](../../tests/audio_tts/test_tts_new_adapters.py) | Python unittest | 19 | Conversión float a PCM16, sanitización C0/`\x00`, expansión multilingüe de dígitos a palabras (`num2words`), parseo de prefijos de voz, disponibilidad y síntesis en `KittenAdapter`, `VitsAdapter` y `LiveTTSBridge`. |
| [test_tts_profiles_core.py](../../tests/audio_tts/test_tts_profiles_core.py) | Python unittest | 11 | Catálogo completo local/híbrido, adaptador unificado de Piper por calidad, preservación de clonación en Pocket y heurística *shielded elbow*. |
| [test_tts_runtime_control.py](../../tests/audio_tts/test_tts_runtime_control.py) | Python unittest | 8 | Control adaptativo de hilos en tiempo de ejecución: backoff por lag/contención, histéresis según costo de recarga y congelación en recargas extremas. |
| [test_tts_store_catalog_downloader.py](../../tests/audio_tts/test_tts_store_catalog_downloader.py) | Python unittest | 13 | Catálogo monolingüe de la Tienda de Voces, descargas de Coqui/MMS/Piper, pausa/reanudación/cancelación con limpieza de `.tmp`, eliminación local de `.onnx`/`.json` y listado de instaladas. |
| [test_voces_combos_pure.mjs](../../tests/audio_tts/test_voces_combos_pure.mjs) | Node `.mjs` | 12 | Detección de voces online restringidas y clasificación de voces nube, Piper y motores locales extendidos bajo modo privacidad. |

---

## biblioteca

| Archivo | Runner | Casos | Qué valida |
| :--- | :--- | :---: | :--- |
| [test_biblioteca_backend.py](../../tests/biblioteca/test_biblioteca_backend.py) | Python unittest | 42 | Normalización de Gutendex (prioridad EPUB sobre PDF/TXT, exclusión de ZIP) y OpenLibrary, deduplicación, unificación de `biblioteca.json` y favoritos/historial. |
| [test_biblioteca_pure.mjs](../../tests/biblioteca/test_biblioteca_pure.mjs) | Node `.mjs` | 17 | Filtrado de libros (todos/leíbles/favoritos), omisión de carriles vacíos y separación de libros descargables en los carriles visuales. |

---

## comics

| Archivo | Runner | Casos | Qué valida |
| :--- | :--- | :---: | :--- |
| [test_comic_happy_path.py](../../tests/comics/test_comic_happy_path.py) | Python unittest | 2 | Cambio automático de modo manga → cómic → libro y lectura de manga real con un globo por oración en orden RTL. |
| [test_comic_layout_caracterizacion.py](../../tests/comics/test_comic_layout_caracterizacion.py) | Python unittest | 9 | Caracterización de re-exports/firmas, normalización de dirección, detección de categoría por ruta, orden de globos/viñetas (LTR/RTL/TTB) y espera de silencio. |
| [test_comic_layout_engine.py](../../tests/comics/test_comic_layout_engine.py) | Python unittest | 11 | Deduplicación de burbujas, ordenamiento de globos apilados sin saltar viñeta y árbol de viñetas asimétrico en RTL/LTR. |
| [test_comic_lectura_integracion.py](../../tests/comics/test_comic_lectura_integracion.py) | Python unittest | 3 | Normalización de `establecer_modo_lectura`, omisión de layout YOLO estándar en modo cómic y enrutamiento de `obtener_palabras` al motor cómic. |
| [test_comic_overrides.py](../../tests/comics/test_comic_overrides.py) | Python unittest | 21 | Densificación respetando orden manual de viñetas, asignación de globos a viñeta contenedora, manejo de huérfanos y descarte de cajas inválidas. |
| [test_comic_traduccion_visual.py](../../tests/comics/test_comic_traduccion_visual.py) | Python unittest | 4 | Muestreo de color de texto claro/oscuro, extracción de bloques traducibles con OCR y unión de guiones, enrutamiento exclusivo en modo cómic y E2E visual. |
| [test_editor_vinietas_comic.py](../../tests/comics/test_editor_vinietas_comic.py) | Python unittest | 4 | Normalización y persistencia en disco de overrides de layout, RPC `solo_globos` y sincronización en ajustes de lectura. |
| [test_editor_vinietas_pure.mjs](../../tests/comics/test_editor_vinietas_pure.mjs) | Node `.mjs` | 13 | Lógica pura del editor visual: agregar viñetas/globos, rechazar cajas diminutas, mover/redimensionar en `[0..1]` y generar badges (`1`, `1.1`, `2`). |
| [test_secuencia_vinietas.py](../../tests/comics/test_secuencia_vinietas.py) | Python unittest | 12 | Conservación de viñetas mudas con espera de 3–5 s, orden RTL (manga), vertical (manhwa) y fallback en páginas sin viñetas. |
| [test_secuencia_vinietas_random_captura.py](../../tests/comics/test_secuencia_vinietas_random_captura.py) | Python unittest | 1 | Prueba de extracción y audio aleatorio cubriendo Manga, Manhwa y Cómic. |
| [test_teatro_comic_globos.py](../../tests/comics/test_teatro_comic_globos.py) | Python unittest | 7 | Modo Teatro por globos en cómics: cambio de voz normal, inmunidad ante reordenamiento de viñetas o diálogos, limpieza al borrar personajes y fallback a narrador al desactivar. |

---

## core_ui

| Archivo | Runner | Casos | Qué valida |
| :--- | :--- | :---: | :--- |
| [test_arranque_perfil.py](../../tests/core_ui/test_arranque_perfil.py) | Python script | Script | Perfilado de arranque: mide en milisegundos cada `import backend.*` ejecutado por `app_principal.pyw` en un subproceso limpio. |
| [test_bootstrap_pure.mjs](../../tests/core_ui/test_bootstrap_pure.mjs) | Node `.mjs` | 5 | Clasificación de logs de carga, acotamiento seguro de precarga de hojas (`0..5`, fallback `2`) y migración de diccionarios legacy. |
| [test_cableado_ui.mjs](../../tests/core_ui/test_cableado_ui.mjs) | Node `.mjs` | 2 | Verifica que `web/js/` y `web/componentes/` no existen y que `index.html` solo carga el bundle SPA compilado sin handlers inline. |
| [test_core_bridge_estado_pure.mjs](../../tests/core_ui/test_core_bridge_estado_pure.mjs) | Node `.mjs` | 5 | Proxy `eel` (`()()`, thenable, callbacks, errores, `expose`), cola previa a `pywebviewready` y manejo de valores de retorno. |
| [test_creditos_pure.mjs](../../tests/core_ui/test_creditos_pure.mjs) | Node `.mjs` | 2 | Separación segura de URLs sin HTML crudo y parseo de `creditos.txt` (banner, encabezados, ítems y separadores). |
| [test_dialogos_pure.mjs](../../tests/core_ui/test_dialogos_pure.mjs) | Node `.mjs` | 5 | Integridad del catálogo SVG de diálogos, resolución de alias/emojis/fallback y sanitización anti-XSS de clases extra. |
| [test_filtros_lectura_unicode.mjs](../../tests/core_ui/test_filtros_lectura_unicode.mjs) | Node `.mjs` | 2 | Preservación de alfabetos no latinos (ruso, japonés, chino, coreano, árabe, hindi, bengalí) y filtrado de puntuación/paréntesis en `aplicarMascaraParentesisPure`. |
| [test_filtros_sololectura_pure.mjs](../../tests/core_ui/test_filtros_sololectura_pure.mjs) | Node `.mjs` | 7 | Máscara de bloques anidados/URLs/superíndices/subíndices/barras (incl. matriz individual ON vs OFF por filtro), normalización de volumen y orden de cierre ESC de modales. |
| [test_i18n_pure.mjs](../../tests/core_ui/test_i18n_pure.mjs) | Node `.mjs` | 5 | Integridad de los 10 diccionarios `locales/*.json` (incl. LiraAI y Modo Teatro), validación de códigos de idioma y resolución segura de claves. |
| [test_lectura_alfabetos_unicode.py](../../tests/core_ui/test_lectura_alfabetos_unicode.py) | Python unittest | 4 | Preservación de cirílico, japonés, chino y otros alfabetos en reemplazos, segmentación de oraciones, pesos de expansión y stream sin `idioma_filtro`. |
| [test_runtime_state_services_pure.mjs](../../tests/core_ui/test_runtime_state_services_pure.mjs) | Node `.mjs` | 4 | Sincronización de `runtimeState` y átomos Nano Stores sin `window`, registro/invocación en `appServices` y estado de motores. |
| [test_secuencia_vinietas_teatro.mjs](../../tests/core_ui/test_secuencia_vinietas_teatro.mjs) | Node `.mjs` | 1 | Extracción de voces Teatro por globo en Modo Secuencia y pre-horneado proactivo de globos futuros con su voz asignada. |
| [test_teatro_comic_marcaje.mjs](../../tests/core_ui/test_teatro_comic_marcaje.mjs) | Node `.mjs` | 4 | Aislamiento de modos Teatro: en cómic fuerza `globos` y bloquea `dos_puntos`/`marcaje`; fuera de cómic oculta `globos`; 1-clic, anti-solapamiento y borrado. |
| [test_teatro_marcaje_pure.mjs](../../tests/core_ui/test_teatro_marcaje_pure.mjs) | Node `.mjs` | 4 | Seguro anti-solapamiento (parcial/total/contenido), borrador transaccional (Guardar vs. Descartar) y resegmentación en vivo de página. |
| [test_ui_controles_pure.mjs](../../tests/core_ui/test_ui_controles_pure.mjs) | Node `.mjs` | 5 | Geometría de bboxes/centros, búsqueda de oración por coordenadas/respaldo y prioridad de `_palabrasOriginales`. |
| [test_zen_mode_pure.mjs](../../tests/core_ui/test_zen_mode_pure.mjs) | Node `.mjs` | 4 | Resolución de selects de traducción en Zen, reglas de cierre excluyente de paneles satélite y cálculo de zoom Zen. |

---

## documento_pdf

| Archivo | Runner | Casos | Qué valida |
| :--- | :--- | :---: | :--- |
| [test_apertura_formatos_y_texto_libre.py](../../tests/documento_pdf/test_apertura_formatos_y_texto_libre.py) | Python unittest | 5 | Apertura real de todos los formatos soportados (`.pdf`, `.docx`, `.epub`, `.fb2`, `.cbz`, `.png`, `.jpg`, `.webp`, `.bmp`), rechazo de corruptos/inexistentes y flujo completo de texto libre → `cargar_documento` → `obtener_pagina_data`. |
| [test_buscador_pdf_pure.mjs](../../tests/documento_pdf/test_buscador_pdf_pure.mjs) | Node `.mjs` | 6 | Extracción de rects principales, normalización de respuestas paginadas/legadas y generación de claves deterministas de coincidencia. |
| [test_contrato_documento_rpc.py](../../tests/documento_pdf/test_contrato_documento_rpc.py) | Python unittest | 3 | Registro completo de RPCs en `puente_webview`/`api_container`, re-exports/firmas de `gestor_documento_rpc` y respuestas seguras sin documento abierto. |
| [test_diccionario_abreviaturas_y_reglas_libro.py](../../tests/documento_pdf/test_diccionario_abreviaturas_y_reglas_libro.py) | Python unittest | 4 | Persistencia real en `abreviaturas.json` y `libros_reglas.json`, reemplazo ON vs OFF por término y sección, aislamiento de abreviaturas entre libros y roundtrip a `aplicar_reemplazos`. |
| [test_editor_herramientas_pure.mjs](../../tests/documento_pdf/test_editor_herramientas_pure.mjs) | Node `.mjs` | 3 | Cursores/handles de borde e interior, conversión RGB/Hex y config de FreeText, y validación del menú contextual de elementos. |
| [test_editor_parrafos_tortura.py](../../tests/documento_pdf/test_editor_parrafos_tortura.py) | Python unittest | 10 | Casos extremos del editor de párrafos: 2–3 columnas pegadas, listas/tablas densas, fondos coloreados/tarjetas, multispans, alineaciones y fallbacks. |
| [test_editor_texto_pure.mjs](../../tests/documento_pdf/test_editor_texto_pure.mjs) | Node `.mjs` | 14 | Conversión RGB/Hex, limpieza de familias tipográficas, fusión/partición de segmentos de texto y contraste adaptativo. |
| [test_exportador_pdf_real.py](../../tests/documento_pdf/test_exportador_pdf_real.py) | Python unittest | 4 | Integración real en disco de `exportar_pdf_configurado`: rango exacto, cancelación, incluir subrayados, aplanar anotaciones ON vs OFF, optimizar peso y cortes por página/sección en ZIP. |
| [test_extraccion_tipografia.py](../../tests/documento_pdf/test_extraccion_tipografia.py) | Python unittest | 8 | Clasificación sin colisiones, prioridad de fuentes embebidas completas sobre equivalencia métrica, subsets, `ToUnicode` y fallback Unicode. |
| [test_gestor_fuentes_dinamico.py](../../tests/documento_pdf/test_gestor_fuentes_dinamico.py) | Python unittest | 14 | Descriptores de fuente PDF, clasificación de familias (serif/sans/opacos) y detección dinámica de negrita/cursiva. |
| [test_guardado_seguro_pdf.py](../../tests/documento_pdf/test_guardado_seguro_pdf.py) | Python unittest | 8 | RPCs de Guardado Seguro, distinción Clase A vs. Clase B, descarte con restauración byte a byte/memoria y confirmación de guardado. |
| [test_guardado_seguro_pdf_pure.mjs](../../tests/documento_pdf/test_guardado_seguro_pdf_pure.mjs) | Node `.mjs` | 6 | Condiciones en las que `debePedirConfirmacionCambioPdf` dispara o evita el diálogo al cambiar/cerrar documento. |
| [test_layout_engine_yolo.py](../../tests/documento_pdf/test_layout_engine_yolo.py) | Python unittest | 4 | Inferencia real de `DocLayout-YOLO` (`analizar_layout_pagina`) detectando 2 columnas sin falsos positivos en 1 columna, filtrado de `figure`/`abandon` como zonas excluidas y error en página fuera de rango. |
| [test_mover_figuras_pure.mjs](../../tests/documento_pdf/test_mover_figuras_pure.mjs) | Node `.mjs` | 3 | Utilidades de edición (`clamp`, resize proporcional, snap de rotación), movimiento de elementos con `Ctrl+Z` y geometría de figuras/flechas. |
| [test_mover_reemplazar_elementos_pdf.py](../../tests/documento_pdf/test_mover_reemplazar_elementos_pdf.py) | Python unittest | 4 | Integración real en disco: mover/redimensionar figuras e imágenes (`mover_elemento_pdf`, `redimensionar_elemento_pdf`), reemplazar imagen conservando bbox (`reemplazar_imagen_pdf`), cambiar capas y crear figuras (`rect`, `circle`, `arrow`). |
| [test_organizador_pdf.py](../../tests/documento_pdf/test_organizador_pdf.py) | Python unittest | 13 | Reordenar/eliminar páginas, juntar múltiples PDFs en orden personalizado, miniaturas paginadas, parseo multiselect Win32, guardado seguro y estrés/rendimiento en PDF real de 2000 hojas. |
| [test_organizar_pdf_pure.mjs](../../tests/documento_pdf/test_organizar_pdf_pure.mjs) | Node `.mjs` | 11 | Movimiento por botones/drag-and-drop, bloqueo al intentar borrar la última página y detección de cambios en orden o cantidad. |
| [test_pdf_layout_pure.mjs](../../tests/documento_pdf/test_pdf_layout_pure.mjs) | Node `.mjs` | 4 | Proyección bidireccional PDF ↔ Canvas con zoom/recorte, detección de márgenes activos (`> 5 pts`) y clonado de layout/zonas excluidas. |
| [test_procesador_texto_caracterizacion.py](../../tests/documento_pdf/test_procesador_texto_caracterizacion.py) | Python unittest | 8 | Caracterización de `aplicar_reemplazos` (filtros, decimales, abreviaturas, Unicode, Teatro `:`), mapeo N:1 y carga de marcas por globo/página. |
| [test_pulido_editor_pdf.py](../../tests/documento_pdf/test_pulido_editor_pdf.py) | Python unittest | 7 | Regresiones de tipografía (`Times`/`Comic`/AdvPS), tamaños, colores, sangría francesa, primera línea multipárrafo y endurecimiento de negrita. |
| [test_subrayador_pdf.py](../../tests/documento_pdf/test_subrayador_pdf.py) | Python unittest | 4 | Integración real en disco del marcatextos: guardar `Highlight` y listar en `obtener_todos_subrayados`, borrar por punto, borrar por área y preservar intactos los de fuera. |
| [test_subrayador_pure.mjs](../../tests/documento_pdf/test_subrayador_pure.mjs) | Node `.mjs` | 5 | Sanitización hex anti-XSS, cursor SVG de subrayador y ordenamiento de palabras por línea (`deltaY <= 5`) y coordenada X. |
| [test_teatro_dos_puntos.py](../../tests/documento_pdf/test_teatro_dos_puntos.py) | Python unittest | 4 | Cortes en `Nombre:`, `Nombre :`, guiones y nombres compuestos, resolución de claves con `:` y aislamiento de caché al alternar `marcaje` ↔ `dos_puntos`. |
| [test_teatro_marcas.py](../../tests/documento_pdf/test_teatro_marcas.py) | Python unittest | 12 | Persistencia `teatro_marcas.json`, cortes intra-oración en 3 y 5 puntos, activado vs. desactivado, estabilidad de índices con filtros/abreviaturas y aislamiento de obra/borrador. |
| [test_visor_canvas_pure.mjs](../../tests/documento_pdf/test_visor_canvas_pure.mjs) | Node `.mjs` | 5 | Progreso fluido de karaoke, hit-testing de cortes verticales (cuerpo y manijas) y límites horizontales por columna. |

---

## estudio

| Archivo | Runner | Casos | Qué valida |
| :--- | :--- | :---: | :--- |
| [test_atajos_webreader_pure.mjs](../../tests/estudio/test_atajos_webreader_pure.mjs) | Node `.mjs` | 3 | Detección de elementos editables (`input`, `textarea`, `contenteditable`), normalización de combos y bloqueo selectivo de atajos durante cambio de página. |
| [test_captura_extraccion_pure.mjs](../../tests/estudio/test_captura_extraccion_pure.mjs) | Node `.mjs` | 5 | Cálculo de intersección/escalado de recortes en canvas (`>= 5px`), generación de SVG fallback y resolución de fuente de miniaturas. |
| [test_captura_regresion.py](../../tests/estudio/test_captura_regresion.py) | Python unittest | 11 | Descarte seguro de callbacks obsoletos en recargas de ventana, caché OCR en `estado_app.base_dir` y resolución de `index.html` desde bundle. |
| [test_documentos_estudio.py](../../tests/estudio/test_documentos_estudio.py) | Python unittest | 7 | Entrada de archivos/URL sanitizada/texto libre, lectura espacial, búsqueda paginada sin duplicados, ordenamiento OCR y CRUD completo de Notas. |
| [test_extension_mirror.py](../../tests/estudio/test_extension_mirror.py) | Python unittest | 14 | Servidor HTTP espejo de la extensión: estado/ping, bloqueo cloud bajo privacidad, síntesis karaoke WAV+timestamps y alineación saltando paréntesis filtrados. |
| [test_gestor_extracciones.py](../../tests/estudio/test_gestor_extracciones.py) | Python unittest | 4 | CRUD real en disco del Gestor de Extracciones: guardar PNG + `extracciones.json`, filtrar por libro, borrar archivo físico y entrada del índice, y manejo de IDs inexistentes. |
| [test_notas_dictado_multidioma.py](../../tests/estudio/test_notas_dictado_multidioma.py) | Python unittest | 5 | Dictado offline real con `faster-whisper` en 10 idiomas, validación de audio vacío/MIME, persistencia HTML y borrado físico en disco, cambio de carpeta (`vault_A` ↔ `vault_B`) y filtrado estricto por categoría. |
| [test_tutorial_pure.mjs](../../tests/estudio/test_tutorial_pure.mjs) | Node `.mjs` | 5 | Parseo/interpolación de atajos y plantillas en datos del tutorial y posicionamiento de modales del tour guiado. |

---

## ocr

| Archivo | Runner | Casos | Qué valida |
| :--- | :--- | :---: | :--- |
| [test_ocr_benchmark.py](../../tests/ocr/test_ocr_benchmark.py) | Python script | Script | Batería reproducible de evaluación OCR: genera fixtures Dev/Holdout en `tests/fixtures_ocr/` y mide precisión/tiempos de `procesar_ocr_pagina`. |
| [test_ocr_flujos_y_idiomas.py](../../tests/ocr/test_ocr_flujos_y_idiomas.py) | Python unittest | 4 | Forzar OCR real sobre página híbrida (texto nativo + imagen), escaneo batch por rango y documento completo, alta precisión (DPI + reconocimiento real) y los 9 idiomas OCR (`obtener_idiomas_ocr_rpc` + reconocimiento local). |
| [test_ocr_pure.mjs](../../tests/ocr/test_ocr_pure.mjs) | Node `.mjs` | 5 | Catálogo de 7 mensajes rotativos y 9 idiomas OCR, normalización con fallback `latin`, pasos de rango y formato de resumen. |
| [test_regresion_modularizacion_ocr.py](../../tests/ocr/test_regresion_modularizacion_ocr.py) | Python unittest | 10 | Análisis AST de ámbitos en `backend/` (cero `NameError` estáticos), notificaciones HUD de auto-OCR, cierre limpio ante salida vacía y respeto de flag desactivado. |

---

## temas_paleta

| Archivo | Runner | Casos | Qué valida |
| :--- | :--- | :---: | :--- |
| [test_components_palette_pure.mjs](../../tests/temas_paleta/test_components_palette_pure.mjs) | Node `.mjs` | 2 | Ausencia de estilos inline cromáticos o blancos fríos en 15 componentes objetivo y uso de tokens `var(--ui-*)`. |
| [test_config_tsx_palette_pure.mjs](../../tests/temas_paleta/test_config_tsx_palette_pure.mjs) | Node `.mjs` | 2 | Cero colores hex prohibidos en TSX/stores de Configuración y consistencia con tokens `var(--ui-*)`. |
| [test_core_ui_theme_pure.mjs](../../tests/temas_paleta/test_core_ui_theme_pure.mjs) | Node `.mjs` | 4 | Migración de `base.css`, `controls.css` y `toolbar-sidebar.css` a tokens `var(--ui-*)` sin fugas cromáticas en modo oscuro. |
| [test_features_palette_pure.mjs](../../tests/temas_paleta/test_features_palette_pure.mjs) | Node `.mjs` | 5 | Paleta semántica en `diccionario-teatro.css`, `ia-panel.css` y `notas.css` (sin contenedores blancos fríos ni colores hardcodeados fuera de acentos permitidos). |
| [test_lira_ai_palette_pure.mjs](../../tests/temas_paleta/test_lira_ai_palette_pure.mjs) | Node `.mjs` | 3 | Token `--ui-mode-ia` (Warm Café en claro, gris neutro en oscuro) y cero colores hardcodeados en `ia-panel.css` y TSX/TS de LiraAI. |
| [test_modals_base_palette_pure.mjs](../../tests/temas_paleta/test_modals_base_palette_pure.mjs) | Node `.mjs` | 5 | Paleta limpia en `config-modal.css`, `modals.css` y `tutorial.css` sin avisos/botones con colores fijos ni fondos blancos fríos. |
| [test_no_css_important_budget_pure.mjs](../../tests/temas_paleta/test_no_css_important_budget_pure.mjs) | Node `.mjs` | 2 | Guardián de `!important` en `web/css/**`: exige `0 !important` en los 24 archivos CSS de estilos (solo permite los 4 de accesibilidad `prefers-reduced-motion` en `01-core/variables.css`). |
| [test_no_hardcoded_css_colors_pure.mjs](../../tests/temas_paleta/test_no_hardcoded_css_colors_pure.mjs) | Node `.mjs` | 2 | Regla global activa en `verify:fast`: ningún CSS fuera de `web/css/01-core/variables.css` declara colores hardcodeados y todo `var(--ui-*)` existe en claro y oscuro. |
| [test_no_white_leak_pure.mjs](../../tests/temas_paleta/test_no_white_leak_pure.mjs) | Node `.mjs` | 4 | Cero fugas de blanco frío/grisáceo en `menus-overlays.css` y `modals.css`, usando tokens semánticos en barras flotantes. |
| [test_overlays_ocr_theme_pure.mjs](../../tests/temas_paleta/test_overlays_ocr_theme_pure.mjs) | Node `.mjs` | 4 | Consumo de `var(--ui-*)` en `tutorial.css`, `config-modal.css`, `pdf-editor-ocr.css` y `zen-mode.css`, eliminando fuentes `Arial` fijas. |
| [test_shell_zen_palette_pure.mjs](../../tests/temas_paleta/test_shell_zen_palette_pure.mjs) | Node `.mjs` | 5 | Eliminación de colores fijos y blancos fríos en `toolbar-sidebar.css`, `zen-mode.css` y `SidebarIzquierda`. |
| [test_stores_theme_pure.mjs](../../tests/temas_paleta/test_stores_theme_pure.mjs) | Node `.mjs` | 4 | Coherencia de `theme-dark.css`, `creditos-modal.css` y `modals.css` usando tokens `--ui-*` sin fugas cromáticas oscuras. |
| [test_studio_features_theme_pure.mjs](../../tests/temas_paleta/test_studio_features_theme_pure.mjs) | Node `.mjs` | 4 | Contratos de tema para hojas de estilo de funciones (`diccionario-teatro.css`, `ia-panel.css`, etc.). |
| [test_svg_hover_solo_lectura_pure.mjs](../../tests/temas_paleta/test_svg_hover_solo_lectura_pure.mjs) | Node `.mjs` | 9 | Cero fills/strokes cromáticos hardcodeados en `SidebarIconos`, `IconosBarraHerram` e `IconoKofi` y transiciones globales de hover en SVGs. |
| [test_theme_tokens_pure.mjs](../../tests/temas_paleta/test_theme_tokens_pure.mjs) | Node `.mjs` | 5 | Completitud de la capa `--ui-*` en `variables.css` para tema claro (`cafe`) y override 100% acromático (escala de grises) en modo oscuro. |
| [test_tienda_voces_palette_pure.mjs](../../tests/temas_paleta/test_tienda_voces_palette_pure.mjs) | Node `.mjs` | 2 | Uso exclusivo de tokens `var(--ui-*)` y hover global en botones, inputs e iconos de la Tienda de Voces. |

---

## traduccion

| Archivo | Runner | Casos | Qué valida |
| :--- | :--- | :---: | :--- |
| [test_traduccion_doc_pure.mjs](../../tests/traduccion/test_traduccion_doc_pure.mjs) | Node `.mjs` | 6 | Normalización de rangos de traducción, validación de parámetros (PDF abierto, en curso, idiomas iguales) y cálculo de porcentaje. |
| [test_traduccion_doc_ui_pure.mjs](../../tests/traduccion/test_traduccion_doc_ui_pure.mjs) | Node `.mjs` | Script | Contrato de cableado UI (`SidebarIzquierda`, `ZenMenuDesplegables`, `AppModals`, `CuerpoPrincipal`), reglas CSS, sincronización de `traduccionDocStore` y claves i18n sin emojis. |
| [test_traduccion_documento_pdf.py](../../tests/traduccion/test_traduccion_documento_pdf.py) | Python unittest | 14 | Unión de guiones/párrafos, preservación de listas, filtrado de bloques no traducibles/zonas excluidas y respeto de columnas YOLO/cortes V. |
| [test_traduccion_documento_rpc.py](../../tests/traduccion/test_traduccion_documento_rpc.py) | Python unittest | 7 | Formato de ETA, validación de errores, mutación in-place del PDF con registro de Undo, progreso por lotes y cancelación. |
| [test_traduccion_idiomas_pdf.py](../../tests/traduccion/test_traduccion_idiomas_pdf.py) | Python unittest | 3 | Cobertura 100% del catálogo de idiomas soportados, traducción in-place `A → B` y cambios secuenciales (`es → en/fr/de/ja → es`). |
| [test_traduccion_selector_y_modos.mjs](../../tests/traduccion/test_traduccion_selector_y_modos.mjs) | Node `.mjs` | 6 | Selector de idiomas con 13 base por defecto, botón *Mostrar más*, búsqueda por nombre/autónimo/código, filtro offline en privacidad estricta y contrato CSS `var(--ui-*)`. |
| [test_traductor_catalogo_y_privacidad.py](../../tests/traduccion/test_traductor_catalogo_y_privacidad.py) | Python unittest | 5 | Catálogo base + extendido (133 idiomas) sin duplicados, lectura dinámica de paquetes Argos instalados (`obtener_idiomas_offline_instalados`), filtrado estricto en privacidad/offline, chunking `> 500` chars en 10 idiomas base y bloqueo online. |
| [test_traductor_chunks_y_errores.py](../../tests/traduccion/test_traductor_chunks_y_errores.py) | Python unittest | 4 | División en chunks `< 500` caracteres sin romper palabras, manejo de error de límite en MyMemory y sanitización/purga de caché. |

---

## ia

| Archivo | Runner | Casos | Qué valida |
| :--- | :--- | :---: | :--- |
| [test_lira_ai_rag_y_fuentes.py](../../tests/ia/test_lira_ai_rag_y_fuentes.py) | Python unittest | 8 | Chips rápidos multi-idioma (`trata`, `puntos`, `metodo`), resumen adaptable por tipo de documento (narrativo/técnico/académico/general), trazabilidad 1:1 (`[F#]` + coordenadas PDF reales), reinicio de chat, solicitudes (`resumen`, `conclusiones`, `glosario`, `flashcards`), CRUD/ejecución de prompts personalizados en JSON, aislamiento/mezcla de fuentes (`PATO_DOC`/`PATO_GALACTICO`/`PATO_NOTA`) y smoke test opcional en vivo con Ollama `qwen3:4b`. |

---

## e2e

| Archivo | Runner | Casos | Qué valida |
| :--- | :--- | :---: | :--- |
| [audio-karaoke-engine.spec.ts](../../tests/e2e/audio-karaoke-engine.spec.ts) | Playwright E2E | 4 | Motor Audio DSP/Karaoke en TS: ciclo Play/Pausa/Reanudar desde la palabra pausada/Stop, bloqueo en Solo Lectura y procesamiento de chunks PCM Base64. |
| [biblioteca.spec.ts](../../tests/e2e/biblioteca.spec.ts) | Playwright E2E | 7 | Apertura desde Zen, carriles del catálogo, búsqueda, favoritos, descarga/apertura y aviso offline no bloqueante ante fallo de APIs. |
| [bootstrap-core.spec.ts](../../tests/e2e/bootstrap-core.spec.ts) | Playwright E2E | 1 | Arranque sin scripts legados, restauración de ajustes, exposición de callbacks `eel` y persistencia de `modo_privacidad`. |
| [buscador-ocr.spec.ts](../../tests/e2e/buscador-ocr.spec.ts) | Playwright E2E | 1 | Buscador PDF multipágina y flujo completo de modales OCR sin scripts/HTML legados. |
| [captura-extraccion.spec.ts](../../tests/e2e/captura-extraccion.spec.ts) | Playwright E2E | 1 | Recorte visual en canvas, modales de guardar/ver extracciones, pestañas y eliminación. |
| [config-estilo-ducking.spec.ts](../../tests/e2e/config-estilo-ducking.spec.ts) | Playwright E2E | 4 | Modo oscuro/zoom/márgenes, restablecer estilo sin recarga, sincronización de Ducking y controles/subtítulos anti-XSS de Traducción UI. |
| [config-privacidad-atajos.spec.ts](../../tests/e2e/config-privacidad-atajos.spec.ts) | Playwright E2E | 4 | Apertura de `#modalConfig` `< 1000ms`, navegación de 5 pestañas, bloqueo/restauración de Privacidad Estricta y renderizado de Atajos. |
| [config-tabs-ui.spec.ts](../../tests/e2e/config-tabs-ui.spec.ts) | Playwright E2E | 4 | Montaje de las 5 pestañas `[data-v3-tab]` sin IDs duplicados, EQ personalizado, segmentación manual y persistencia de rendimiento/idioma. |
| [config-ui.spec.ts](../../tests/e2e/config-ui.spec.ts) | Playwright E2E | 6 | Shell completo de `#modalConfig` en `#v3-spa-root`, estabilidad de `#tab-karaoke` tras re-renders y enlaces legales en `ConfigFooter`. |
| [config-voicelab.spec.ts](../../tests/e2e/config-voicelab.spec.ts) | Playwright E2E | 4 | Voice Lab Kokoro (Matiz C, Balance, mezclas, escape XSS, subida de WAV) y Clonación Pocket preservando `modo_privacidad`. |
| [core-bridge-estado.spec.ts](../../tests/e2e/core-bridge-estado.spec.ts) | Playwright E2E | 1 | Arranque del núcleo bridge/componentes/estado global en `< 1000ms` sin scripts legados. |
| [dialogos-core.spec.ts](../../tests/e2e/dialogos-core.spec.ts) | Playwright E2E | 1 | Sistema de diálogos (`alert`, `confirm`, `prompt`, reemplazo) y toasts seguros sin `core/dialogos.js`. |
| [diccionario.spec.ts](../../tests/e2e/diccionario.spec.ts) | Playwright E2E | 4 | Apertura `< 1000ms`, pestaña `Este Libro`, CRUD de secciones (menú contextual, toggle) y CRUD/búsqueda de términos. |
| [editor-herramientas.spec.ts](../../tests/e2e/editor-herramientas.spec.ts) | Playwright E2E | 1 | `LiraEditorCursores`, cuadro de texto flotante y menú contextual de elementos sin scripts/HTML legados. |
| [editor-texto-engine.spec.ts](../../tests/e2e/editor-texto-engine.spec.ts) | Playwright E2E | 5 | Activación del editor de texto PDF, render de bloques, popup de edición, guardado en `editar_texto_pdf`, bloqueo de fuentes en privacidad y aviso `#modal-guardar-cambios-pdf` al cambiar de PDF o cerrar. |
| [editor-vinietas.spec.ts](../../tests/e2e/editor-vinietas.spec.ts) | Playwright E2E | 5 | Visibilidad del editor solo en modo Cómic (normal y Zen), dibujar/guardar/restaurar viñetas, auto-ocultado en secuencia y filtro Solo Globos. |
| [extension_karaoke.spec.ts](../../tests/e2e/extension_karaoke.spec.ts) | Playwright E2E | 5 | Extensión Karaoke Mirror en Chromium: extracción DOM (blogs/noticias/selección), timestamps N:1, fallback CSP y restauración limpia del DOM. |
| [fase3-purga-zombis.spec.ts](../../tests/e2e/fase3-purga-zombis.spec.ts) | Playwright E2E | 1 | Arranque sin scripts zombis ni 404 ejercitando los módulos migrados a SPA v3. |
| [filtros-sololectura-engine.spec.ts](../../tests/e2e/filtros-sololectura-engine.spec.ts) | Playwright E2E | 1 | Volumen, máscara de paréntesis, snapshot, Solo Lectura rápida y cierre con `Escape` en TS puro. |
| [guardado-seguro-pdf.spec.ts](../../tests/e2e/guardado-seguro-pdf.spec.ts) | Playwright E2E | 1 | Aparición del modal de Guardado Seguro tras editar/crear figura con flujos cancelar, guardar, descartar y cerrar app. |
| [herramientas-base.spec.ts](../../tests/e2e/herramientas-base.spec.ts) | Playwright E2E | 3 | Modal de Créditos, lanzador WebReader (URL/texto y validación vacía) y despacho de atajos respetando inputs y edición activa. |
| [i18n-core.spec.ts](../../tests/e2e/i18n-core.spec.ts) | Playwright E2E | 1 | Cambio de idioma en vivo y neutralización XSS sin scripts legados. |
| [limites-auto-layout.spec.ts](../../tests/e2e/limites-auto-layout.spec.ts) | Playwright E2E | 4 | Barra de Límites: agregar (`+`) y quitar (`-`) cortes verticales, restablecer límites horizontales (`↕`), modo automático YOLO ON vs OFF al abrir/navegar y análisis bajo demanda con `#btn-auto-layout`. |
| [lira-ai-chat.spec.ts](../../tests/e2e/lira-ai-chat.spec.ts) | Playwright E2E | 3 | Historial con citas, chat RAG con streaming y reinicio, CRUD de prompts con escape XSS, importación a Notas y privacidad estricta. |
| [lira-ai-fuentes-audio.spec.ts](../../tests/e2e/lira-ai-fuentes-audio.spec.ts) | Playwright E2E | 4 | Filtrado de fuentes (color/rango/checkboxes), navegación con resaltado en visor y reproducción de bloques con motor de audio IA. |
| [lira-ai-proveedores.spec.ts](../../tests/e2e/lira-ai-proveedores.spec.ts) | Playwright E2E | 3 | Controles de proveedor/API key/test/tokens, forzado a Ollama bajo privacidad estricta e indexación de documentos. |
| [lira-ai-ui.spec.ts](../../tests/e2e/lira-ai-ui.spec.ts) | Playwright E2E | 4 | Montaje permanente de `#modal-ia`, 4 pestañas, input no controlado, manejo de IME (`isComposing`) y cierre con `Escape`. |
| [mover-figuras-pdf.spec.ts](../../tests/e2e/mover-figuras-pdf.spec.ts) | Playwright E2E | 1 | Flujos completos de Mover Elementos y Figuras PDF sin scripts legados. |
| [notas-dictado-ia.spec.ts](../../tests/e2e/notas-dictado-ia.spec.ts) | Playwright E2E | 3 | Dictado por voz con `MediaRecorder` y liberación de micrófono, acciones IA sobre notas, envío a `#ia-chat-input` y modo privacidad. |
| [notas-formato-completo.spec.ts](../../tests/e2e/notas-formato-completo.spec.ts) | Playwright E2E | 5 | Toggle poner/quitar en barra de Notas (negrita, cursiva, subrayado, tachado, `H1`–`H3`, listas `•`/`1.`, marcatextos, dictado, IA) y cambio de carpeta en Cuaderno actualizando ruta mostrada y filtrado por categoría. |
| [notas.spec.ts](../../tests/e2e/notas.spec.ts) | Playwright E2E | 7 | `NotaRapidaPanel` (página activa, clasificaciones, guardado, validación vacía) y `NotasModal` de 3 columnas. |
| [organizar-pdf.spec.ts](../../tests/e2e/organizar-pdf.spec.ts) | Playwright E2E | 4 | Apertura desde Zen, z-index/blur/SVGs, precarga del PDF actual, reordenamiento/fusión en Tab 1 y Tab 2 con Guardado Seguro. |
| [pdf-engine.spec.ts](../../tests/e2e/pdf-engine.spec.ts) | Playwright E2E | 5 | Apertura de PDF desde ruta limpiando editor con `replaceChildren()`, restauración de progreso `< 1000ms` y concurrencia de carga de páginas. |
| [secuencia-vinietas.spec.ts](../../tests/e2e/secuencia-vinietas.spec.ts) | Playwright E2E | 3 | Posición del botón *Reproducir secuencia* (con/sin Ko-fi) y captura secuencial con audio y pausas 3–5 s en Manga, Manhwa y Cómic. |
| [shell-barra-superior.spec.ts](../../tests/e2e/shell-barra-superior.spec.ts) | Playwright E2E | 1 | Montaje Preact de `BarraSuperior`, `PantallaCarga` y `DialogoOverlay` sin IDs duplicados ni HTML inline. |
| [shell-cuerpo-lanzador.spec.ts](../../tests/e2e/shell-cuerpo-lanzador.spec.ts) | Playwright E2E | 1 | Montaje Preact de Bienvenida, Lanzador y CuerpoPrincipal preservando geometría y flujos interactivos. |
| [smoke.spec.ts](../../tests/e2e/smoke.spec.ts) | Playwright E2E | 1 | Prueba de humo: carga la app contra el mock de `window.eel` con cero errores de consola. |
| [spa-cierre-sin-legado.spec.ts](../../tests/e2e/spa-cierre-sin-legado.spec.ts) | Playwright E2E | 2 | Cero peticiones a `/js/*` y `/componentes/*` y regresiones portadas (deduplicación de traducción, subtítulo flotante, anti-reentrada en captura). |
| [subrayador-engine.spec.ts](../../tests/e2e/subrayador-engine.spec.ts) | Playwright E2E | 5 | Exclusividad subrayador/borrador, cursor SVG sanitizado, trazado sobre canvas (`agregar_subrayados_lote`), borrado por clic (`eliminar_subrayado_punto`) y panel de subrayados. |
| [teatro.spec.ts](../../tests/e2e/teatro.spec.ts) | Playwright E2E | 5 | Motor `libroTeatro`, compilación de intervenciones, gestión de obras y `Este Libro` (excluido del JSON global) y persistencia de `obra_actual`. |
| [theme-system.spec.ts](../../tests/e2e/theme-system.spec.ts) | Playwright E2E | 3 | Tokens canónicos Warm Café por defecto, alternancia a `data-theme="oscuro"` 100% acromático y sobrescritura de tokens/tema. |
| [tienda-ollama.spec.ts](../../tests/e2e/tienda-ollama.spec.ts) | Playwright E2E | 5 | Detección de hardware, filtro `Q4_K_M`, persistencia de modelo instalado y ciclo completo de descarga con progreso. |
| [tienda-voces.spec.ts](../../tests/e2e/tienda-voces.spec.ts) | Playwright E2E | 5 | Catálogo y filtros `< 1000ms`, gestión de token Hugging Face y ciclo de descarga (progreso, pausa, reanudación, cancelación). |
| [tutorial-motor.spec.ts](../../tests/e2e/tutorial-motor.spec.ts) | Playwright E2E | 2 | Montaje Preact de `TourGuia`, flujo del tour y bloqueo de `sintetizar_audio_tutorial` bajo privacidad estricta. |
| [ui-controles-engine.spec.ts](../../tests/e2e/ui-controles-engine.spec.ts) | Playwright E2E | 1 | Sliders, voz live, sidebar, segmentación, buscador, controles multimedia, legal y geometría sin `ui.js`. |
| [visor-canvas-engine.spec.ts](../../tests/e2e/visor-canvas-engine.spec.ts) | Playwright E2E | 5 | Render en `#lienzo-pdf`, zoom sin corromper padding en pestaña Estilo, zonas excluidas (`Alt+drag` / `contextmenu`) y cortes. |
| [voces-combos-exportador.spec.ts](../../tests/e2e/voces-combos-exportador.spec.ts) | Playwright E2E | 3 | Modal `#modal-descarga` `< 1000ms`, previsualización/envío MP3/PDF, cierre por `Escape`/botón X con cancelación y combos de voces. |
| [zen-mode-paneles.spec.ts](../../tests/e2e/zen-mode-paneles.spec.ts) | Playwright E2E | 1 | Montaje de paneles satélite Preact y flujos interactivos del Modo Zen sin scripts/fragmentos legados. |
