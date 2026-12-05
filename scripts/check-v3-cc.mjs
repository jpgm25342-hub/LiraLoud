import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..');
const DEFAULT_TARGET_DIR = path.join(REPO_ROOT, 'web', 'src');

const TS_EXTENSIONS = ['.ts', '.tsx', '.mts', '.cts'];
const JS_EXTENSIONS = ['.js', '.jsx', '.mjs', '.cjs'];
const DEFAULT_STRICT_MAX_CC = 9;
const DEFAULT_LEGACY_MAX_CC = 15;

const DECISION_KINDS = new Set([
  ts.SyntaxKind.IfStatement,
  ts.SyntaxKind.ForStatement,
  ts.SyntaxKind.ForInStatement,
  ts.SyntaxKind.ForOfStatement,
  ts.SyntaxKind.WhileStatement,
  ts.SyntaxKind.DoStatement,
  ts.SyntaxKind.CaseClause,
  ts.SyntaxKind.CatchClause,
  ts.SyntaxKind.ConditionalExpression,
]);

const LOGICAL_OPERATORS = new Set([
  ts.SyntaxKind.AmpersandAmpersandToken,
  ts.SyntaxKind.BarBarToken,
  ts.SyntaxKind.QuestionQuestionToken,
  ts.SyntaxKind.AmpersandAmpersandEqualsToken,
  ts.SyntaxKind.BarBarEqualsToken,
  ts.SyntaxKind.QuestionQuestionEqualsToken,
]);

function toRepoRelative(absPath) {
  return path.relative(REPO_ROOT, absPath).replace(/\\/g, '/');
}

function parsePositiveFlag(arg, prefix, fallback) {
  const parsed = Number.parseInt(arg.slice(prefix.length), 10);
  return Number.isFinite(parsed) && parsed >= 1 ? parsed : fallback;
}

function resolveEffectiveMax(opts) {
  if (opts.explicitMax !== null) {
    return {
      maxCC: opts.explicitMax,
      label: `CC < ${opts.explicitMax + 1} (máx. ${opts.explicitMax})`,
    };
  }
  if (opts.strict || opts.changedOnly) {
    return {
      maxCC: DEFAULT_STRICT_MAX_CC,
      label: `CC < ${DEFAULT_STRICT_MAX_CC + 1} (máx. ${DEFAULT_STRICT_MAX_CC})`,
    };
  }
  return {
    maxCC: opts.legacyMaxCC,
    label: `CC <= ${opts.legacyMaxCC} (tolerancia legado)`,
  };
}

function parseCliArgs(argv) {
  const opts = {
    explicitMax: null,
    legacyMaxCC: DEFAULT_LEGACY_MAX_CC,
    strict: false,
    changedOnly: false,
    targets: [],
  };

  for (const arg of argv) {
    if (arg === '--strict') {
      opts.strict = true;
    } else if (arg === '--changed') {
      opts.changedOnly = true;
    } else if (arg.startsWith('--max=')) {
      opts.explicitMax = parsePositiveFlag(arg, '--max=', DEFAULT_STRICT_MAX_CC);
    } else if (arg.startsWith('--legacy-max=')) {
      opts.legacyMaxCC = parsePositiveFlag(arg, '--legacy-max=', DEFAULT_LEGACY_MAX_CC);
    } else if (!arg.startsWith('-')) {
      opts.targets.push(arg);
    }
  }

  const effective = resolveEffectiveMax(opts);
  return { ...opts, maxCC: effective.maxCC, limitLabel: effective.label };
}

function isSupportedSourceFile(filePath, includeJs) {
  if (filePath.endsWith('.d.ts')) return false;
  const exts = includeJs ? [...TS_EXTENSIONS, ...JS_EXTENSIONS] : TS_EXTENSIONS;
  return exts.some((ext) => filePath.endsWith(ext));
}

function getScriptKind(filePath) {
  if (filePath.endsWith('.tsx')) return ts.ScriptKind.TSX;
  if (filePath.endsWith('.jsx')) return ts.ScriptKind.JSX;
  if (JS_EXTENSIONS.some((ext) => filePath.endsWith(ext))) {
    return ts.ScriptKind.JS;
  }
  return ts.ScriptKind.TS;
}

function walkSourceFiles(dir, includeJs) {
  if (!fs.existsSync(dir)) return [];
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === 'dist') continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...walkSourceFiles(full, includeJs));
    } else if (isSupportedSourceFile(full, includeJs)) {
      out.push(full);
    }
  }
  return out;
}

function extractGitStatusPath(line) {
  const rawPath = line.slice(3).trim();
  const arrowIdx = rawPath.indexOf(' -> ');
  return arrowIdx >= 0 ? rawPath.slice(arrowIdx + 4).trim() : rawPath;
}

function collectChangedWebSrcFiles() {
  const stdout = execFileSync(
    'git',
    ['status', '--porcelain', '--', 'web/src'],
    {
      cwd: REPO_ROOT,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    }
  );

  const files = [];
  for (const rawLine of stdout.split(/\r?\n/)) {
    const line = rawLine.trimEnd();
    if (!line || line.slice(0, 2).includes('D')) continue;
    const absPath = path.resolve(REPO_ROOT, extractGitStatusPath(line));
    if (fs.existsSync(absPath) && isSupportedSourceFile(absPath, false)) {
      files.push(absPath);
    }
  }
  return files;
}

function resolveTargetFiles(opts) {
  if (opts.changedOnly) {
    return collectChangedWebSrcFiles();
  }
  if (opts.targets.length === 0) {
    return walkSourceFiles(DEFAULT_TARGET_DIR, false);
  }

  const collected = [];
  for (const target of opts.targets) {
    const abs = path.resolve(REPO_ROOT, target);
    if (!fs.existsSync(abs)) continue;
    const stat = fs.statSync(abs);
    if (stat.isDirectory()) {
      collected.push(...walkSourceFiles(abs, true));
    } else if (isSupportedSourceFile(abs, true)) {
      collected.push(abs);
    }
  }
  return [...new Set(collected)];
}

function isFunctionLikeNode(node) {
  return (
    ts.isFunctionDeclaration(node) ||
    ts.isFunctionExpression(node) ||
    ts.isArrowFunction(node) ||
    ts.isMethodDeclaration(node) ||
    ts.isGetAccessorDeclaration(node) ||
    ts.isSetAccessorDeclaration(node) ||
    ts.isConstructorDeclaration(node)
  );
}

function isDecisionNode(node) {
  if (DECISION_KINDS.has(node.kind)) return true;
  return (
    ts.isBinaryExpression(node) &&
    LOGICAL_OPERATORS.has(node.operatorToken.kind)
  );
}

function computeFunctionCC(fnNode) {
  let cc = 1;
  function visit(node) {
    if (node !== fnNode && isFunctionLikeNode(node)) {
      return;
    }
    if (isDecisionNode(node)) {
      cc += 1;
    }
    ts.forEachChild(node, visit);
  }
  ts.forEachChild(fnNode, visit);
  return cc;
}

function getFunctionName(fnNode, sourceFile) {
  if (ts.isConstructorDeclaration(fnNode)) return 'constructor';
  if ('name' in fnNode && fnNode.name) {
    return fnNode.name.getText(sourceFile);
  }
  if (ts.isVariableDeclaration(fnNode.parent)) {
    return fnNode.parent.name.getText(sourceFile);
  }
  if (ts.isPropertyAssignment(fnNode.parent)) {
    return fnNode.parent.name.getText(sourceFile);
  }
  return '<anon>';
}

function analyzeFile(absPath) {
  const content = fs.readFileSync(absPath, 'utf8');
  const sourceFile = ts.createSourceFile(
    absPath,
    content,
    ts.ScriptTarget.Latest,
    true,
    getScriptKind(absPath)
  );
  const relPath = toRepoRelative(absPath);
  const results = [];

  function scan(node) {
    if (isFunctionLikeNode(node)) {
      const pos = sourceFile.getLineAndCharacterOfPosition(node.getStart(sourceFile));
      results.push({
        file: relPath,
        line: pos.line + 1,
        name: getFunctionName(node, sourceFile),
        cc: computeFunctionCC(node),
      });
    }
    ts.forEachChild(node, scan);
  }

  scan(sourceFile);
  return results;
}

function printViolations(violations, opts) {
  const sorted = [...violations].sort((a, b) => b.cc - a.cc);
  const header = opts.strict
    ? `[check-v3-cc] FALLO — ${sorted.length} función(es) superan ${opts.limitLabel}:`
    : `[check-v3-cc] AVISO — ${sorted.length} función(es) superan ${opts.limitLabel} (modo diagnóstico):`;

  console.log(`\n${header}`);
  for (const item of sorted) {
    console.log(`  - ${item.file}:${item.line} [CC=${item.cc}] ${item.name} (límite: ${opts.limitLabel})`);
  }
  console.log('');
}

function main() {
  const opts = parseCliArgs(process.argv.slice(2));
  const files = resolveTargetFiles(opts);

  if (files.length === 0) {
    const emptyMsg = opts.changedOnly
      ? '[check-v3-cc] OK — Sin archivos modificados en web/src/.'
      : '[check-v3-cc] OK — Sin archivos fuente para analizar.';
    console.log(emptyMsg);
    return;
  }

  const allFunctions = files.flatMap(analyzeFile);
  const maxObserved = allFunctions.reduce((max, fn) => Math.max(max, fn.cc), 0);
  const violations = allFunctions.filter((fn) => fn.cc > opts.maxCC);

  if (violations.length === 0) {
    console.log(
      `[check-v3-cc] OK — Todas las funciones inspeccionadas cumplen ${opts.limitLabel} (${files.length} archivo(s), ${allFunctions.length} función(es), max CC = ${maxObserved}).`
    );
    return;
  }

  printViolations(violations, opts);
  if (opts.strict) {
    process.exit(1);
  }
}

main();
