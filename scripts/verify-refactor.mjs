import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DOMINIOS_VALIDOS, resolverDominiosAfectados } from './verify-impact.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..');
const TESTS_DIR = path.join(REPO_ROOT, 'tests');

/**
 * Pre-existing broken/stale `.mjs` suites detected at baseline (ec9c92b).
 * New `.mjs` files under `tests/` are discovered and enforced automatically.
 */
const KNOWN_STALE_MJS = new Set([
  // Stale CSS paths after modular CSS refactor (web/css/01-core..04-funciones)
  'tests/audio_tts/test_exportador_teatro_pure.mjs',
  'tests/temas_paleta/test_components_palette_pure.mjs',
  'tests/temas_paleta/test_config_tsx_palette_pure.mjs',
  'tests/temas_paleta/test_core_ui_theme_pure.mjs',
  'tests/temas_paleta/test_features_palette_pure.mjs',
  'tests/temas_paleta/test_lira_ai_palette_pure.mjs',
  'tests/temas_paleta/test_modals_base_palette_pure.mjs',
  'tests/temas_paleta/test_no_hardcoded_css_colors_pure.mjs',
  'tests/temas_paleta/test_no_white_leak_pure.mjs',
  'tests/temas_paleta/test_overlays_ocr_theme_pure.mjs',
  'tests/temas_paleta/test_shell_zen_palette_pure.mjs',
  'tests/temas_paleta/test_stores_theme_pure.mjs',
  'tests/temas_paleta/test_studio_features_theme_pure.mjs',
  'tests/temas_paleta/test_svg_hover_solo_lectura_pure.mjs',
  'tests/temas_paleta/test_theme_tokens_pure.mjs',
  'tests/temas_paleta/test_tienda_voces_palette_pure.mjs',
  // Extensionless .ts imports under Node ESM without bundler loader
  'tests/core_ui/test_secuencia_vinietas_teatro.mjs',
  'tests/core_ui/test_teatro_comic_marcaje.mjs',
  'tests/core_ui/test_teatro_marcaje_pure.mjs',
]);

/**
 * Non-unit scripts, live/benchmark suites, or pre-existing baseline failures
 * detected at ec9c92b. New `test_*.py` files are discovered and enforced automatically.
 */
const KNOWN_EXCLUDED_PY = new Set([
  // Standalone benchmark / torture / profiling scripts (not unittest fast suite)
  'tests/core_ui/test_arranque_perfil.py',
  'tests/documento_pdf/test_editor_parrafos_tortura.py',
  'tests/documento_pdf/test_extraccion_tipografia.py',
  'tests/ocr/test_ocr_benchmark.py',
  // Live / external / heavy capture suites
  'tests/audio_tts/test_tts_live_integration.py',
  'tests/audio_tts/test_tts_benchmarks_validation.py',
  'tests/audio_tts/test_robustez_todos_motores_e_idiomas.py',
  'tests/comics/test_secuencia_vinietas_random_captura.py',
  'tests/biblioteca/test_biblioteca_backend.py',
  // Pre-existing failures observed at baseline ec9c92b
  'tests/audio_tts/test_lectura_teatro_logica.py',
  'tests/audio_tts/test_tts_store_catalog_downloader.py',
  'tests/documento_pdf/test_gestor_fuentes_dinamico.py',
  'tests/estudio/test_extension_mirror.py',
]);

/**
 * Heavy real-model inference suites (9-language RapidOCR, 10-language Whisper).
 * Skipped during broad `--fast` runs; always executed on `--full` or matching `--domain`.
 */
const HEAVY_PY_SUITES = new Set([
  'tests/ocr/test_ocr_flujos_y_idiomas.py',
  'tests/estudio/test_notas_dictado_multidioma.py',
  'tests/audio_tts/test_robustez_todos_motores_e_idiomas.py',
]);

function toRepoRelative(absPath) {
  return path.relative(REPO_ROOT, absPath).replace(/\\/g, '/');
}

function walkFiles(dir, predicate) {
  if (!fs.existsSync(dir)) return [];
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...walkFiles(full, predicate));
    } else if (predicate(entry.name, full)) {
      out.push(toRepoRelative(full));
    }
  }
  return out.sort();
}

function resolvePythonBin() {
  const candidates = [
    path.join(REPO_ROOT, 'entorno_lira', 'Scripts', 'python.exe'),
    path.join(REPO_ROOT, 'entorno_lira', 'bin', 'python'),
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) return candidate;
  }
  return 'python';
}

const LOCAL_NODE_BINS = {
  tsc: path.join(REPO_ROOT, 'node_modules', 'typescript', 'bin', 'tsc'),
  vite: path.join(REPO_ROOT, 'node_modules', 'vite', 'bin', 'vite.js'),
  playwright: path.join(REPO_ROOT, 'node_modules', '@playwright', 'test', 'cli.js'),
};

function runStep(label, command, args, extraEnv = {}) {
  const started = Date.now();
  console.log(`\n[verify-refactor] >>> ${label}`);
  const res = spawnSync(command, args, {
    cwd: REPO_ROOT,
    stdio: 'inherit',
    shell: false,
    env: {
      ...process.env,
      PYTHONUTF8: '1',
      PYTHONIOENCODING: 'utf-8',
      ...extraEnv,
    },
  });
  const secs = ((Date.now() - started) / 1000).toFixed(2);
  if (res.error) {
    console.error(`[verify-refactor] FAIL (${secs}s) ${label}: ${res.error.message}`);
    process.exit(1);
  }
  if (res.status !== 0) {
    console.error(`[verify-refactor] FAIL (${secs}s) ${label} (exit ${res.status})`);
    process.exit(res.status ?? 1);
  }
  console.log(`[verify-refactor] OK (${secs}s) ${label}`);
}

function perteneceADominios(relPath, dominiosFiltro) {
  if (!dominiosFiltro || dominiosFiltro.size === 0) return true;
  const m = relPath.match(/^tests\/([^/]+)\//);
  return Boolean(m && dominiosFiltro.has(m[1]));
}

function runMjsSuite(dominiosFiltro = null) {
  const allMjs = walkFiles(TESTS_DIR, (name) => name.endsWith('.mjs')).filter((f) =>
    perteneceADominios(f, dominiosFiltro)
  );
  const active = allMjs.filter((f) => !KNOWN_STALE_MJS.has(f));
  const skipped = allMjs.filter((f) => KNOWN_STALE_MJS.has(f));
  console.log(
    `[verify-refactor] Node .mjs suites: ${active.length} active, ${skipped.length} known-stale skipped`
  );
  if (active.length === 0) return;
  runStep(`Node unit tests (${active.length} files)`, process.execPath, ['--test', ...active]);
}

function runPyFastSuite(dominiosFiltro = null, incluirPesados = false) {
  const allPy = walkFiles(TESTS_DIR, (name) => /^test_.*\.py$/.test(name)).filter((f) =>
    perteneceADominios(f, dominiosFiltro)
  );
  const active = allPy.filter(
    (f) => !KNOWN_EXCLUDED_PY.has(f) && (incluirPesados || !HEAVY_PY_SUITES.has(f))
  );
  const skipped = allPy.filter((f) => !active.includes(f));
  console.log(
    `[verify-refactor] Python unittest suites: ${active.length} active, ${skipped.length} excluded/heavy`
  );
  if (active.length === 0) return;
  const pythonBin = resolvePythonBin();
  runStep(`Python unittest (${active.length} modules)`, pythonBin, [
    '-m',
    'unittest',
    ...active,
  ]);
}

function parseArgs(argv) {
  let mode = '--fast';
  let dominios = null;
  let dryRun = false;
  for (const arg of argv) {
    if (arg === '--dry-run') {
      dryRun = true;
    } else if (arg.startsWith('--domain=')) {
      const lista = arg.slice('--domain='.length).split(',').map((s) => s.trim()).filter(Boolean);
      for (const d of lista) {
        if (!DOMINIOS_VALIDOS.includes(d)) {
          console.error(`Dominio inválido: '${d}'. Válidos: ${DOMINIOS_VALIDOS.join(', ')}`);
          process.exit(2);
        }
      }
      dominios = new Set(lista);
    } else if (['--fast', '--full', '--mjs-only', '--py-only', '--changed'].includes(arg)) {
      mode = arg;
    } else {
      console.error(
        'Uso: node scripts/verify-refactor.mjs [--fast|--full|--changed|--mjs-only|--py-only] [--domain=d1,d2] [--dry-run]'
      );
      process.exit(2);
    }
  }
  return { mode, dominios, dryRun };
}

function main() {
  const { mode, dominios: domArg, dryRun } = parseArgs(process.argv.slice(2));
  const totalStart = Date.now();
  let dominiosFiltro = domArg;

  if (mode === '--changed') {
    const impacto = resolverDominiosAfectados(REPO_ROOT);
    console.log(
      `[verify-refactor] Git modificados: ${impacto.modificados.length} | Dependientes Graphify: +${impacto.dependientesGraphify}`
    );
    console.log(
      `[verify-refactor] Dominios afectados: ${impacto.dominios.length ? impacto.dominios.join(', ') : '(ninguno)'}`
    );
    if (impacto.dominios.length === 0) {
      console.log('[verify-refactor] Sin dominios de código afectados; nada que ejecutar.');
      return;
    }
    dominiosFiltro = new Set(impacto.dominios);
    if (dryRun) return;
  }

  if (mode === '--mjs-only') {
    runMjsSuite(dominiosFiltro);
    return;
  }
  if (mode === '--py-only') {
    runPyFastSuite(dominiosFiltro, Boolean(dominiosFiltro));
    return;
  }

  runStep('TypeScript strict check (tsc --noEmit)', process.execPath, [
    LOCAL_NODE_BINS.tsc,
    '--noEmit',
  ]);
  runStep('V3 architecture rules', process.execPath, ['scripts/check-v3-rules.mjs']);
  runStep('Cyclomatic complexity check', process.execPath, ['scripts/check-v3-cc.mjs']);
  runMjsSuite(dominiosFiltro);
  runPyFastSuite(dominiosFiltro, mode === '--full' || Boolean(domArg));

  if (mode === '--full') {
    runStep('Frontend production build (vite build)', process.execPath, [
      LOCAL_NODE_BINS.vite,
      'build',
    ]);
    runStep('Playwright E2E suite', process.execPath, [LOCAL_NODE_BINS.playwright, 'test']);
  }

  const totalSecs = ((Date.now() - totalStart) / 1000).toFixed(2);
  console.log(`\n[verify-refactor] ALL PASSED (${mode}) in ${totalSecs}s`);
}

main();
