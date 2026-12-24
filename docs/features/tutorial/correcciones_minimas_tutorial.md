# Apuntes de Correcciones Mínimas del Tutorial — LiraLoud

Checklist completa de las correcciones solicitadas sobre el tutorial interactivo, su causa raíz y el archivo donde se aplica cada cambio.

---

## Lista de Correcciones

- [x] **0. Quitar prefijos y contadores de pasos arriba para evitar problemas de orden**
  - **Problema:** En el badge superior (`#tour-step-badge`) y en varios títulos heredados (`Paso 1:`, `Paso 2:`, `Paso 3.1:`, `Paso 3.2:`, `Paso 3.3:`, `Paso 10.1:`..`10.6:`) aparecen números de paso que chocan con el orden modular del Hub.
  - **Solución:**
    - En `web/src/engines/tutorial/tutorialRender.ts`: mostrar en `#tour-step-badge` únicamente el código del módulo/submódulo (`M1 · 1.1`) sin el contador `1/7` ni `Paso X de Y` (en modo lineal mostrar `Tutorial`).
    - Quitar los prefijos `Paso 1:`, `Paso 2:`, `Paso 3.1:`, `Paso 3.2:`, `Paso 3.3:`, `Paso 10.1:`–`10.6:` en `web/src/i18n/locales/es.json`, `web/src/i18n/locales/en.json` y sus fallbacks en `web/src/engines/tutorial/pasos/`.

- [x] **1. Arreglar «Ver tutorial completo» (mostraba `Paso 35 de 87` en el primer paso)**
  - **Causa raíz:** En `web/src/engines/tutorial/tutorialRender.ts`, `esModoModular` solo evaluaba `modoEjecucion === 'modulo' || modoEjecucion === 'submodulo'` y omitía `'completo'`, por lo que al lanzar el tutorial completo caía en el índice global de `PASOS_TOUR_GUI` (`35 de 87`) y además dejaba visible el botón `< Anterior` en el primer paso.
  - **Solución:** Incluir `tutorialState.modoEjecucion === 'completo'` en `esModoModular` tanto en el badge como en `renderizarBotonesNavPasoTour`.

- [x] **2. Paso 1: Explorador simulado «Abrir» sin fondo oscuro encima, a pantalla completa y sin permitir abrir otro documento real**
  - **Causa raíz:**
    1. `.tour-exp-overlay` tenía `z-index: 10020`, por debajo de `#tour-guia-overlay` (`90000`), `.tour-spotlight-active` (`99999`) y `#tour-card` (`100010`). Eso hacía que el velo oscuro tapara el diálogo y que `#btn-pdf` siguiera clickeable arriba.
    2. En `web/src/engines/tutorial/pasos/pasosLecturaInicio.ts`, `captureListenerPaso1` retornaba antes de `e.preventDefault()` si `#tour-explorador-simulado` ya existía, dejando pasar el clic al selector nativo del SO.
  - **Solución:**
    - Subir `.tour-exp-overlay` a `z-index: 120000`, quitar padding exterior y expandir `.tour-exp-dialog` al 100% del viewport (`width: 100%; height: 100%; max-width: none; border-radius: 0; border: none;`) con fondo opaco `var(--ui-panel)`.
    - En `pasosLecturaInicio.ts`, interceptar y frenar el evento (`preventDefault` + `stopImmediatePropagation`) siempre que se haga clic en `SELECTOR_PDF_PASO1` incluso si `#tour-explorador-simulado` ya está abierto.

- [x] **3 y 6. Quitar el cuadrado azul extra sobre los íconos en botones circulares resaltados (`Menú`, `Límite`, `Nota`, `Cuaderno`, etc.)**
  - **Causa raíz:** En `web/css/04-funciones/tutorial.css` (líneas 448–475), los selectores `#btn-zen-menu.tour-spotlight-active svg`, `#btn-zen-summary-limites.tour-spotlight-active svg`, `#btn-zen-crear-nota.tour-spotlight-active svg`, `#btn-zen-gestor-notas.tour-spotlight-active svg` (y sus hijos `svg *`) estaban agrupados junto con `.zen-color-swatch.tour-spotlight-active` aplicándoles `outline: 3px solid var(--ui-contraste); box-shadow: var(--ui-focus-ring); transform: scale(1.2);`, dibujando un cuadrado azul alrededor del SVG dentro del círculo.
  - **Solución:** Separar la regla: dejar el `outline`/`box-shadow` únicamente para `.zen-color-swatch.tour-spotlight-active, .color-option.tour-spotlight-active` y aplicar solo `color/fill/stroke: var(--ui-control-ink)` a los SVG internos de los botones circulares.

- [x] **4. Quitar modismos argentinos (voseo) y cambiar «escuchar un libro de corrido» por «aprovechar la audiolectura»**
  - **Archivo:** `web/src/i18n/locales/es.json` (`tour-paso-modos-esc-inst`) y `web/src/engines/tutorial/pasos/pasosModulosNuevos.ts`.
  - **Cambio:**
    - `¿Solo quieres dar una <b>ojeada</b> o subrayar en silencio sin que nadie te hable? ¿O quieres leer un <b>cómic</b> o manga viñeta por viñeta? ¿O prefieres <b>aprovechar la audiolectura</b> sin tocar nada? Cada momento necesita herramientas distintas: para eso existen los 3 <b>modos</b> de LiraLoud.`
  - Además, limpiar todo el voseo restante en el tutorial (`podés`→`puedes`, `querés`→`quieres`, `preferís`→`prefieres`, `tenés`→`tienes`, `elegí`→`elige`, `elegís`→`eliges`, `abrí`→`abre`, `conocés`→`conoces`, `presioná`→`presiona`, `hacé`→`haz`, `recordá`→`recuerda`, `ajustás`→`ajustas`, `estudiás`→`estudias`, `activás`→`activas`, `dominás`→`dominas`, `leés`→`lees`, `guardás`→`guardas`, `acá`→`aquí`) en `es.json` y los fallbacks `.ts`.

- [x] **5. Cambiar «querés» por «quieres» en M2 · 2.1 · 1/6 («Qué es un motor de voz: nube vs. local»)**
  - **Archivo:** `web/src/i18n/locales/es.json` (`tour-paso-modelos-intro-inst`) y `web/src/engines/tutorial/pasos/pasosModulosNuevos.ts`.

- [x] **7. Reescribir M5 · 5.1 · 3/14 (Chat con PDF y Trazabilidad)**
  - **Archivo:** `web/src/i18n/locales/es.json` (`tour-paso7-2-instruccion`) y `en.json` para paridad.
  - **Cambio:** Quitar «¿Qué pasa si tienes una duda puntual mientras estudias...?» y dejar:
    - `Para los casos donde quieras resolver una pregunta puntual de tu PDF, puedes usar la función de <b>Chat con PDF</b> para responder tus preguntas. Arriba puedes elegir entre <b>Trazabilidad 1:1</b>, ideal cuando necesitas respuestas pegadas al texto con citas de página verificables, o <b>Prosa</b>, si prefieres una explicación más fluida tipo resumen.`

- [x] **8. Reescribir M5 · 5.2 · 10/14, 11/14 y 12/14 (Traductor: Idioma de origen, Idioma de destino y Modos de lectura) para texto más claro y fácil de traducir**
  - **Archivos:** `web/src/i18n/locales/es.json`, `web/src/i18n/locales/en.json`, `web/src/engines/tutorial/datos/traduccion.json`.
  - **Cambios:**
    - `tour-traductor-origen-inst` (5.2 · 10/14): `En la primera sección remarcada se encuentra el <b>idioma de origen</b>. En este apartado tienes que colocar el idioma en el cual se encuentra tu documento, por ejemplo, inglés.`
    - `tour-traductor-destino-inst` (5.2 · 11/14, seleccionando/resaltando idioma de destino): `Y en el apartado de <b>idioma de destino</b> tienes que elegir el idioma al cual deseas que se traduzca.`
    - `tour-traductor-modos-inst` (5.2 · 12/14): `Para cuando desees escuchar la lectura de la traducción, escuchar ambos idiomas o solo ver los subtítulos de la traducción, puedes modificar entre esas 3 opciones en <b>modo de lectura</b>.`

- [x] **9. Fijar tamaño de la animación de tecla `<kbd class="tour-kbd-btn">` en M6 · 6.3 · 10/10 (y 9/10) para que el cuadro del tutorial no «baile»**
  - **Causa raíz:** En `web/css/04-funciones/tutorial.css`, `@keyframes tourKeycapPress` animaba `border-bottom-width: 3px -> 1px`, alterando la altura del layout en cada ciclo y haciendo vibrar todo `#tour-card`.
  - **Solución:** Mantener altura/borde constantes (usando `box-shadow` para el relieve inferior de la tecla y animando únicamente `transform: translateY(...)` + `box-shadow`, sin tocar `border-bottom-width` ni `padding`, y con `line-height: 1; vertical-align: middle;`).

- [x] **10. Evitar corte anticipado en la última viñeta («¡Corramos a casa!») de M8 · Secuencia**
  - **Causa raíz:** Al dispararse `estado === 'fin'` en `$secuenciaVinietas`, `calcularDelayFinFrasePiper` había adelantado el callback ~280 ms antes de que terminara de reproducirse el buffer de WebAudio (`nextScheduleTime > ctx.currentTime`), y `paso_m8_practica_secuencia` llamaba inmediatamente a `cerrarSecuenciaVinietas()` (que ejecuta `detenerLectura(true)`), cortando el final de la frase.
  - **Solución:** En `web/src/engines/tutorial/pasos/pasosModulos8Comic.ts`, antes de llamar a `cerrarSecuenciaVinietas()` y `avanzarPasoTutorial()`, esperar el tiempo restante real del `AudioContext` (`(nextScheduleTime - ctx.currentTime) * 1000 + 180 ms`) para que termine de hablar completo antes de cerrar y pasar al siguiente módulo.

- [x] **11. Variar la redacción de todos los módulos para eliminar la repetición de «¿Qué pasa si...?»**
  - **Solución:** Pasada completa por M1–M9 en `web/src/i18n/locales/es.json` y `web/src/engines/tutorial/pasos/*.ts`, reemplazando las ~23 apariciones repetitivas de «¿Qué pasa si...?» por entradas variadas («Cuando...», «En los casos en que...», «Para esta situación...», «Si prefieres...», «Si buscas...») conservando el mismo mensaje y todas las palabras clave de `storyboardCues`.

- [x] **12. Menú de bienvenida de LiraLoud detrás de M1 · 1.1 («¿Qué es LiraLoud?») y quitar «texto plano»**
  - **Solución:** `m1_que_es.bootstrap = 'lanzador'` en `tutorialModulos.ts`, mostrar `#lira-bienvenida` en `paso_1a_que_es_liraloud` desde `tutorialRender.ts`, y simplificar «texto plano TXT» a «TXT».

- [x] **13. Agregar botón de Pausa / Reanudar al tutorial (`#btn-tour-pause`)**
  - **Solución:** Nuevo estado `tutorialState.pausado`, `togglePausaTutorial()` + `actualizarBotonPausaTour()` en `tutorialAudio.ts`, `pausarStoryboardPaso()` / `reanudarStoryboardPaso()` en `tutorialStoryboard.ts`, wiring en `tutorialLazy.ts`, `index.ts` y `TourGuia.tsx`.

- [x] **14. Evitar que «Funciones Principales» desplace los íconos a la derecha en `#zen-panel-menu`**
  - **Solución:** `flex-direction: column` en `#zen-panel-menu` dentro de `web/css/02-generales/menu-zen.css` para que el título siempre quede arriba aun cuando un paso aplique `display: flex`.

- [x] **15. Completar traducciones i18n faltantes en todos los idiomas (`ar`, `bn`, `de`, `fr`, `hi`, `pt`, `ru`, `zh`)**
  - **Solución:** Traducidas y fusionadas las 273–306 claves faltantes por idioma en `web/src/i18n/locales/*.json` (1498/1498 claves completas en los 10 idiomas, 0 faltantes).

---

## Verificación Planificada
- [x] `npm run build`
- [x] `npm run typecheck`
- [x] `node scripts/check-v3-cc.mjs` (0 violaciones, max CC = 15)
- [x] `node tests/estudio/test_tutorial_pure.mjs` (26/26 OK)
- [x] `node tests/temas_paleta/test_no_hardcoded_css_colors_pure.mjs` (2/2 OK)
- [x] `node tests/temas_paleta/test_no_ts_hardcoded_ui_styles_pure.mjs` (2/2 OK)
- [x] `npx playwright test tests/e2e/tutorial-motor.spec.ts --reporter=list` (16/16 OK)
