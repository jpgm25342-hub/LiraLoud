import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..');

const CRITICAL_RULES = [
  {
    id: 'MODULE_MIME',
    regex: /Failed to load module script|Strict MIME type checking|\bMIME type\b/i,
  },
  {
    id: 'PY_CRITICAL',
    regex: /\[CRITICAL\]|\[CRASH\]|EXCEPCI[OÓ]N NO CONTROLADA/i,
  },
  {
    id: 'PY_ERROR',
    regex: /\[ERROR\]/,
  },
  {
    id: 'TRACEBACK',
    regex: /Traceback \(most recent call last\):/,
  },
  {
    id: 'UNCAUGHT_EXCEPTION',
    regex: /\b(?:Uncaught|Unhandled)\b.*(?:Error|Exception|Rejection)/i,
  },
  {
    id: 'JS_EXCEPTION',
    regex: /\b(?:TypeError|ReferenceError|SyntaxError|RangeError|URIError|EvalError|AggregateError):/,
  },
  {
    id: 'PY_EXCEPTION',
    regex: /\b(?:ModuleNotFoundError|ImportError|AttributeError|KeyError|ValueError|RuntimeError|OSError|PermissionError|FileNotFoundError|ZeroDivisionError|IndexError|MemoryError):/,
  },
  {
    id: 'LOAD_FAILURE',
    regex: /\b(?:ChunkLoadError|ERR_FILE_NOT_FOUND|ERR_CONNECTION_REFUSED)\b|Failed to fetch/,
  },
];

const WARNING_REGEX = /\[WARNING\]/;

const BENIGN_STDERR_INFO_REGEX =
  /\[ERROR\] \[[^\]]+\] (?:\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2},\d+ )?\[(?:INFO|DEBUG)\]/;

const BENIGN_BOTTLE_ACCESS_REGEX =
  /\[ERROR\] \[[^\]]+\] (?:Bottle v[\d.]+ server starting up|Listening on http:\/\/|Hit Ctrl-C to quit\.|127\.0\.0\.1 - - \[[^\]]+\] "(?:GET|POST|HEAD|OPTIONS) [^"]+" (?:2\d\d|3\d\d)\b)/;

function parsePositiveInt(raw, fallback) {
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) && parsed >= 1 ? parsed : fallback;
}

function parseCliArgs(argv) {
  const opts = {
    lastSession: false,
    includeWarnings: false,
    maxFindings: 50,
    patterns: [],
  };

  for (const arg of argv) {
    if (arg === '--last-session') {
      opts.lastSession = true;
    } else if (arg === '--include-warnings') {
      opts.includeWarnings = true;
    } else if (arg.startsWith('--max-findings=')) {
      opts.maxFindings = parsePositiveInt(
        arg.slice('--max-findings='.length),
        opts.maxFindings
      );
    } else if (!arg.startsWith('-')) {
      opts.patterns.push(arg);
    }
  }

  return opts;
}

function wildcardToRegex(patternName) {
  const escaped = patternName
    .replace(/[.+?^${}()|[\]\\]/g, '\\$&')
    .replace(/\*/g, '.*');
  return new RegExp(`^${escaped}$`, 'i');
}

function expandPattern(pattern) {
  const resolved = path.isAbsolute(pattern)
    ? pattern
    : path.resolve(REPO_ROOT, pattern);

  if (!pattern.includes('*')) {
    if (fs.existsSync(resolved) && fs.statSync(resolved).isFile()) {
      return [resolved];
    }
    return [];
  }

  const dir = path.dirname(resolved);
  if (!fs.existsSync(dir)) return [];
  const matcher = wildcardToRegex(path.basename(resolved));
  const matches = [];

  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.isFile() && matcher.test(entry.name)) {
      matches.push(path.join(dir, entry.name));
    }
  }
  return matches.sort();
}

function findDefaultLogFiles() {
  const repoLogs = expandPattern(path.join(REPO_ROOT, 'app.log*'));
  if (repoLogs.length > 0) return repoLogs;

  const localAppData = process.env.LOCALAPPDATA;
  if (!localAppData) return [];
  return expandPattern(path.join(localAppData, 'LiraLoud', 'app.log*'));
}

function resolveLogFiles(patterns) {
  if (patterns.length === 0) {
    return { files: findDefaultLogFiles(), missing: null };
  }

  const resolved = [];
  for (const pattern of patterns) {
    const matches = expandPattern(pattern);
    if (matches.length === 0) {
      return { files: [], missing: pattern };
    }
    resolved.push(...matches);
  }
  return { files: [...new Set(resolved)], missing: null };
}

function findLastSessionStart(lines) {
  for (let i = lines.length - 1; i >= 0; i -= 1) {
    if (lines[i].includes('LiraLoud iniciado')) {
      return i;
    }
  }
  return 0;
}

function isBenignPyErrorLine(line) {
  return (
    BENIGN_STDERR_INFO_REGEX.test(line) ||
    BENIGN_BOTTLE_ACCESS_REGEX.test(line)
  );
}

function matchCriticalRule(line) {
  for (const rule of CRITICAL_RULES) {
    if (!rule.regex.test(line)) continue;
    if (rule.id === 'PY_ERROR' && isBenignPyErrorLine(line)) {
      return null;
    }
    return rule.id;
  }
  return null;
}

function truncateLine(text, maxLen = 220) {
  const clean = text.trim();
  if (clean.length <= maxLen) return clean;
  return `${clean.slice(0, maxLen - 3)}...`;
}

function formatDisplayPath(absPath) {
  const rel = path.relative(REPO_ROOT, absPath);
  if (rel && !rel.startsWith('..') && !path.isAbsolute(rel)) {
    return rel.replace(/\\/g, '/');
  }
  return absPath;
}

function scanLogFile(absPath, opts) {
  const content = fs.readFileSync(absPath, 'utf8');
  const lines = content.split(/\r?\n/);
  const startIdx = opts.lastSession ? findLastSessionStart(lines) : 0;
  const displayFile = formatDisplayPath(absPath);

  const critical = [];
  const warnings = [];

  for (let i = startIdx; i < lines.length; i += 1) {
    const lineText = lines[i];
    if (!lineText) continue;

    const ruleId = matchCriticalRule(lineText);
    if (ruleId) {
      critical.push({
        file: displayFile,
        line: i + 1,
        rule: ruleId,
        text: truncateLine(lineText),
      });
    } else if (opts.includeWarnings && WARNING_REGEX.test(lineText)) {
      warnings.push({
        file: displayFile,
        line: i + 1,
        rule: 'WARNING',
        text: truncateLine(lineText),
      });
    }
  }

  return { displayFile, critical, warnings };
}

function printWarningsSection(warnings, maxFindings) {
  if (warnings.length === 0) return;
  console.log(`\n[check-logs] AVISOS (${warnings.length} [WARNING]):`);
  for (const item of warnings.slice(0, maxFindings)) {
    console.log(`  - ${item.file}:${item.line} [${item.rule}] ${item.text}`);
  }
  if (warnings.length > maxFindings) {
    console.log(`  ... y ${warnings.length - maxFindings} aviso(s) más.`);
  }
}

function printResults(fileResults, opts) {
  const critical = fileResults.flatMap((r) => r.critical);
  const warnings = fileResults.flatMap((r) => r.warnings);
  const filesWithErrors = fileResults.filter((r) => r.critical.length > 0).length;

  if (critical.length === 0) {
    const names = fileResults.map((r) => r.displayFile).join(', ');
    console.log(
      `[check-logs] OK — Sin hallazgos críticos (${fileResults.length} archivo(s) revisado(s): ${names}).`
    );
    printWarningsSection(warnings, opts.maxFindings);
    return 0;
  }

  console.error(
    `\n[check-logs] FALLO — Se detectaron ${critical.length} hallazgo(s) crítico(s) en ${filesWithErrors} archivo(s):`
  );
  for (const item of critical.slice(0, opts.maxFindings)) {
    console.error(`  - ${item.file}:${item.line} [${item.rule}] ${item.text}`);
  }
  if (critical.length > opts.maxFindings) {
    console.error(`  ... y ${critical.length - opts.maxFindings} hallazgo(s) más.`);
  }
  printWarningsSection(warnings, opts.maxFindings);
  console.error('');
  return 1;
}

function main() {
  const opts = parseCliArgs(process.argv.slice(2));
  const { files, missing } = resolveLogFiles(opts.patterns);

  if (missing !== null) {
    console.error(`[check-logs] ERROR — Archivo de log no encontrado: ${missing}`);
    process.exit(2);
  }

  if (files.length === 0) {
    console.log('[check-logs] OK — No se encontraron archivos app.log* para revisar.');
    return;
  }

  const results = files.map((filePath) => scanLogFile(filePath, opts));
  const exitCode = printResults(results, opts);
  if (exitCode !== 0) {
    process.exit(exitCode);
  }
}

main();
