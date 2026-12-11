# Feature: LiraLoud v3 — Item 3.6 Sistema de tutorial tipado
- Roadmap: `.agents/v3-roadmap.md` (Fase 3 · 3.6)
- Branch: `dev` (manual git commit by user; no auto-commit)

## Specs
- S1: "Migrar `js/tutorial/*.js` (motor, demos, pasos y datos) a `web/src/engines/tutorial/`, adaptado al ciclo de vida del DOM de Preact (`tour-guia.html` incluido)."
- S2: Respect `.agents/rules/v3-migration.md`: backend (`backend/`, `app_principal.pyw`) and `web/src/types/bridge.d.ts` frozen; zero `any` in `web/src/`; zero `preact` imports inside `web/src/engines/`; zero `window.<prop> =` outside `web/src/compat/tutorialBridge.ts`; files `<= 500` lines; new/modified functions `CC < 10` (max 9).
- S3: Effective Phase 3 legacy retirement: remove all 26 `<script src="js/tutorial/...">` tags, `<div data-componente="componentes/herramientas/tour-guia.html"></div>`, and inline `#tour-card` handlers (`onclick`) from `web/index.html`; remove `web/componentes/herramientas/tour-guia.html`; keep physical `web/js/tutorial/*.js` files on disk only until 3.7 because `tests/js/` still imports `tutorial_motor.js`.
- S4: Preserve all critical DOM IDs/selectors (`#tour-guia-overlay`, `#tour-card`, `#tour-step-badge`, `#btn-tour-repeat`, `#btn-tour-audio-toggle`, `#tour-btn-voz-texto`, `#btn-tour-skip`, `#tour-card-title`, `#tour-card-title-texto`, `#tour-card-body`, `#btn-tour-prev`, `#btn-tour-next`, `#btn-tour-next-texto`) and existing compatibility hooks consumed by `web/src/` and `tests/e2e/config-ui.spec.ts` (`abrirTutorial`, `asegurarModalConfigAbiertoEnTab`, `PASOS_HERR_OCR_CONFIG`, `tutorialActivo`, `tutorialCompletado`, etc.).
- S5: Pass verification harness: `check:cc:strict`, `typecheck`, `build` (`web/dist/assets/v3-main.js`), pure unit tests (`tests/test_tutorial_pure.mjs` + `node --test`), Playwright E2E (`tests/e2e/tutorial-motor.spec.ts` + full suite with zero console/page errors and zero 404s), `check:logs -- --last-session`, and `check:rules` (noting pre-existing dirty `backend/estudio/servidor_extension.py` untouched).
- S6: Double read-only clean-context validation (`auditor-v3` -> `APROBADO` and `revisor-cierre-v3` -> `APROBADO_CIERRE`), update `.agents/v3-roadmap.md` (`[x] 3.6`) and `.agents/v3-checkpoint.md` (`LISTO_PARA_COMMIT`).

## Tasks
- [x] T1 (S1, S2, S4): Core tutorial types, internal state, compat bridge, and typed data modules (`web/src/engines/tutorial/types.ts`, `datosTypes.ts`, `tutorialState.ts`, `tutorialHooks.ts`, `datos/*.json`, `datos/index.ts`, `tutorialDatos.ts`) | route: inline | commit: manual
- [x] T2 (S1, S2): Migrate tutorial audio and demo engines (`tutorialAudio.ts`, `demosTeatroDicc.ts`, `demosCanvasVisor.ts`, `demosExtraccion.ts`) | route: inline | commit: manual
- [x] T3 (S1, S2, S4): Migrate reading tutorial steps (`web/src/engines/tutorial/pasos/pasosLectura*.ts`) | route: inline | commit: manual
- [x] T4 (S1, S2, S4): Migrate tools tutorial steps and step registry (`web/src/engines/tutorial/pasos/pasosHerr*.ts`, `index.ts`) | route: inline | commit: manual
- [x] T5 (S1, S2, S4): Migrate tutorial motor, positioning, hints, language selector, lifecycle, rendering, cleanup, and navigation (`tutorialPosicionPure.ts`, `tutorialMotor.ts`, `tutorialHints.ts`, `tutorialSelectorIdioma.ts`, `tutorialCicloVida.ts`, `tutorialRender.ts`, `tutorialLimpieza.ts`, `tutorialNavegacion.ts`, `index.ts`) | route: inline | commit: manual
- [x] T6 (S1, S2, S3, S4): Create Preact `<TourGuia />` component (`web/src/components/tutorial/`), wire `web/src/main.tsx`, clean `web/index.html`, remove `web/componentes/herramientas/tour-guia.html` | route: inline | commit: manual
- [x] T7 (S5): Add `tests/test_tutorial_pure.mjs` and `tests/e2e/tutorial-motor.spec.ts`, update `tests/test_cableado_ui.mjs` and `tests/js/arranque_visor_edicion.test.mjs`, and run full verification harness (`check:cc:strict`, `typecheck`, `build`, 147/147 `node --test`, 110/110 Playwright E2E) | route: inline | commit: manual
- [x] T8 (S6): Independent read-only verification (`auditor-v3` -> `APROBADO`, `revisor-cierre-v3` -> `APROBADO_CIERRE`), `.agents/v3-roadmap.md` (`[x] 3.6`) & `.agents/v3-checkpoint.md` (`LISTO_PARA_COMMIT`) | route: verify | commit: manual

## Log
- L1: Quiero que termines la tarea pendiente (punto 3.6), guiate del roadmap y del "C:\Users\PC\PROYECTOS\LIRALOUD2\.agents\v3-checkpoint.md" para terminar el trabajo pendiente y checa las reglas dentro de la carpeta: "C:\Users\PC\PROYECTOS\LIRALOUD2\.agents\rules"
- L2: Pre-existing workspace state observed before edits: `M backend/estudio/servidor_extension.py` (64 insertions) and `?? web/componentes/modales/teatro.html` — untouched per frozen backend and scope rules. `gentle-ai-explore` subagent returned plain JSON text instead of invoking tools, so exploration proceeded inline.
- L4: User disabled clone-local RDD (`gentle-ai review mode disable --scope clone`). Independent clean-context read-only audits completed via `jd-judge-a` (`auditor-v3`: `APROBADO`) and `jd-judge-b` (`revisor-cierre-v3`: `APROBADO_CIERRE`). Marked `[x] 3.6` in `.agents/v3-roadmap.md` and `LISTO_PARA_COMMIT` in `.agents/v3-checkpoint.md`.
