# Feature: LiraLoud v3 — Item 3.7 Cierre SPA
- Roadmap: `.agents/v3-roadmap.md` (Fase 3 · 3.7)
- Branch: `dev` (two manual commit blocks by user: Block 1 = T1+T2; Block 2 = T3-T6 + T7/T8)

## Specs
- S1: "Portar las aserciones de `tests/js/*.test.mjs` a `tests/test_*_pure.mjs` y `tests/e2e/*.spec.ts`, eliminar `web/js/` y `web/src/compat/`, limpiar la copia de estáticos obsoletos en Vite/build y cerrar con `/thermos`."
- S2: Block 1 (T1 + T2) ports unique assertions from `tests/js/*.test.mjs`, `tests/test_captura_frontend.mjs`, and `tests/test_karaoke_ui_estado.mjs`, removes disk reads to `web/js/` from pure tests (`test_dialogos_pure.mjs`, `test_i18n_pure.mjs`, `test_core_bridge_estado_pure.mjs`), removes `tests/js/`, `web/js/`, `web/componentes/`, `copyLegacyWebAssetsPlugin()` in `vite.config.ts`, and `web/src/core/componentesLoader.ts` (`cargarComponentesHTML`), WITHOUT deleting `web/src/compat/` yet.
- S3: Block 2 (T3–T6) replaces `web/src/compat/` across the 78 consumers in `web/src/` with typed stores/services in `web/src/store/` and `web/src/core/`, preserves Python↔JS `window.eel` + `eel.expose` callbacks intact, adapts `tests/e2e/*.spec.ts` (prioritizing real UI/DOM interactions plus a single bounded typed test hook only where low-level canvas/audio engine inspection is required), deletes `web/src/compat/`, and tightens `scripts/check-v3-rules.mjs`.
- S4: Respect `.agents/rules/v3-migration.md`: `backend/`, `app_principal.pyw`, and `web/src/types/bridge.d.ts` frozen; zero `any`; zero `preact` imports in `web/src/engines/`, `web/src/core/`, `web/src/i18n/`; files `<= 500` lines; new/modified functions `CC < 10`; 0 HTTP requests to `/js/*` or `/componentes/*` and 0 `js/` or `componentes/` folders in `web/dist/`.
- S5: Full verification harness (`npm run verify`, `check:cc:strict`, `node --test`, `check:logs`) + independent read-only audits (`auditor-v3`, `revisor-cierre-v3`, `gentle-ai-verify`) and `/thermos` at final closure.

## Tasks
- [x] T1 (S1, S2, S4): Audit & port unique assertions from `tests/js/*.test.mjs`, `tests/test_captura_frontend.mjs`, and `tests/test_karaoke_ui_estado.mjs`; detach pure tests from `web/js/`; update `tests/run_js_tests.bat`; remove `tests/js/` and obsolete VM tests | route: inline | commit: manual (Block 1)
- [x] T2 (S1, S2, S4): Delete `web/js/` and `web/componentes/`, remove `copyLegacyWebAssetsPlugin()` from `vite.config.ts`, remove `web/src/core/componentesLoader.ts` and `cargarComponentesHTML` from `web/src/main.tsx`/`core/index.ts`, update `tests/test_cableado_ui.mjs`, add E2E assertion for 0 `/js/*` & `/componentes/*` requests + clean `web/dist/`, and verify Block 1 | route: inline | commit: manual (Block 1)
- [ ] T3 (S1, S3, S4): Design typed internal state/service registry in `web/src/store/` and `web/src/core/` to replace `web/src/compat/` | route: inline | commit: manual (Block 2)
- [ ] T4 (S1, S3, S4): Migrate `web/src/compat/` consumers in `core/`, `i18n/`, and `engines/` (30 files) | route: inline | commit: manual (Block 2)
- [ ] T5 (S1, S3, S4): Migrate `web/src/compat/` consumers in `components/` (47 files) and retire `web/src/bootstrapPuentes.ts` | route: inline | commit: manual (Block 2)
- [ ] T6 (S1, S3, S4): Adapt `tests/e2e/*.spec.ts` (DOM/UI + bounded typed test hook where needed), delete `web/src/compat/`, tighten `scripts/check-v3-rules.mjs` | route: inline | commit: manual (Block 2)
- [ ] T7 (S4, S5): Run full verification harness (`npm run verify`, `check:cc:strict`, `node --test`, `check:logs`) and `graphify update .` | route: inline | commit: manual (Block 2)
- [ ] T8 (S5): Run `auditor-v3`, `revisor-cierre-v3`, `gentle-ai-verify`, and `/thermos`; mark `[x] 3.7` in `.agents/v3-roadmap.md` and `LISTO_PARA_COMMIT` in `.agents/v3-checkpoint.md` | route: verify | commit: manual (Block 2)

## Log
- L1: Arranquemos el ítem 3.7 del roadmap de LIRALOUD2 (con 3.6 ya comprometido en git): ...
- L2: User confirmed two-block split: Block 1 = T1 + T2 (keep `web/src/compat/` intact for Block 1); Block 2 = T3-T6 + T7/T8; E2E strategy = prioritize real DOM/UI interactions + single bounded typed test hook (`window.__liraTest` / `__liraApp`) only for low-level engine inspection/triggers.
- L3: Block 1 (T1 + T2) completed and verified: `npm run verify` exit 0 (`check:rules` OK, `check:cc:strict` max CC=2, `tsc --noEmit` 0 errors, `vite build` clean without `dist/js` or `dist/componentes`, `112/112` Playwright E2E pass), `103/103` `node --test` pass, `graphify update .` refreshed (`7,204` nodes). `web/src/compat/` preserved for Block 2.
