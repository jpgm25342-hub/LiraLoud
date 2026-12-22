import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

export const DOMINIOS_VALIDOS = [
  'audio_tts',
  'biblioteca',
  'comics',
  'core_ui',
  'documento_pdf',
  'estudio',
  'ia',
  'ocr',
  'temas_paleta',
  'traduccion',
];

const ARCHIVOS_TRANSVERSALES = new Set([
  'backend/core/estado_global.py',
  'backend/core/gestor_archivos.py',
  'backend/core/webview_bridge.py',
  'web/src/core/estadoCore.ts',
  'web/src/core/types.ts',
]);

function normalizarRuta(ruta) {
  return String(ruta || '').replace(/\\/g, '/').replace(/^\.\//, '').trim();
}

export function mapearRutaADominios(rutaRaw) {
  const r = normalizarRuta(rutaRaw).toLowerCase();
  if (!r) return [];
  if (ARCHIVOS_TRANSVERSALES.has(r)) return [...DOMINIOS_VALIDOS];

  const mTest = r.match(/^tests\/([^/]+)\//);
  if (mTest && DOMINIOS_VALIDOS.includes(mTest[1])) return [mTest[1]];

  const doms = new Set();
  if (r.includes('traduc')) doms.add('traduccion');
  if (r.includes('comic') || r.includes('vinieta') || r.includes('secuencia')) doms.add('comics');
  if (r.includes('ocr')) doms.add('ocr');
  if (r.includes('biblioteca')) doms.add('biblioteca');
  if (r.includes('rag_') || r.includes('rag_module') || r.includes('liraai') || r.includes('ollama')) doms.add('ia');
  if (r.startsWith('backend/audio/') || r.includes('audio') || r.includes('voicelab') || r.includes('teatro') || r.includes('exportadormp3')) doms.add('audio_tts');
  if (r.startsWith('backend/documento/') || r.includes('engines/pdf/') || r.includes('engines/visor/') || r.includes('subrayad') || r.includes('organizar')) doms.add('documento_pdf');
  if (r.startsWith('backend/estudio/') || r.includes('notas') || r.includes('dictado') || r.includes('webreader') || r.includes('extraccion')) doms.add('estudio');
  if (r.startsWith('web/css/') || r.includes('tema') || r.includes('palette')) doms.add('temas_paleta');
  if (r.startsWith('backend/core/') || r.startsWith('web/src/core/') || r.includes('zen') || r.includes('i18n') || r.includes('config')) doms.add('core_ui');

  return [...doms];
}

export function obtenerArchivosModificadosGit(repoRoot) {
  const res = spawnSync('git', ['status', '--porcelain'], {
    cwd: repoRoot,
    encoding: 'utf8',
    shell: false,
  });
  if (res.status !== 0 || !res.stdout) return [];
  const archivos = new Set();
  for (const linea of res.stdout.split(/\r?\n/)) {
    if (!linea || linea.length < 4) continue;
    const raw = linea.slice(3).trim();
    const destino = raw.includes(' -> ') ? raw.split(' -> ').pop().trim() : raw;
    if (destino) archivos.add(normalizarRuta(destino));
  }
  return [...archivos];
}

export function expandirConGraphify(repoRoot, archivosBase) {
  const graphPath = path.join(repoRoot, 'graphify-out', 'graph.json');
  if (!fs.existsSync(graphPath) || archivosBase.length === 0) {
    return { archivosExpandidos: [...archivosBase], usadosGraphify: 0 };
  }

  try {
    const graph = JSON.parse(fs.readFileSync(graphPath, 'utf8'));
    const nodoAArchivo = new Map();
    for (const n of graph.nodes || []) {
      if (n?.id && n?.source_file) {
        nodoAArchivo.set(n.id, normalizarRuta(n.source_file));
      }
    }

    // Construir mapa inverso: archivo -> archivos que dependen/llaman símbolos de él
    const dependientesPorArchivo = new Map();
    for (const link of graph.links || []) {
      const fSrc = nodoAArchivo.get(link.source);
      const fTgt = nodoAArchivo.get(link.target);
      if (!fSrc || !fTgt || fSrc === fTgt) continue;
      if (!dependientesPorArchivo.has(fTgt)) dependientesPorArchivo.set(fTgt, new Set());
      dependientesPorArchivo.get(fTgt).add(fSrc);
    }

    const expandidos = new Set(archivosBase.map(normalizarRuta));
    let agregados = 0;
    for (const archivo of archivosBase) {
      const norm = normalizarRuta(archivo);
      const deps = dependientesPorArchivo.get(norm);
      if (!deps) continue;
      for (const dep of deps) {
        if (!expandidos.has(dep)) {
          expandidos.add(dep);
          agregados += 1;
        }
      }
    }
    return { archivosExpandidos: [...expandidos], usadosGraphify: agregados };
  } catch {
    return { archivosExpandidos: [...archivosBase], usadosGraphify: 0 };
  }
}

export function resolverDominiosAfectados(repoRoot) {
  const modificados = obtenerArchivosModificadosGit(repoRoot);
  if (modificados.length === 0) {
    return { modificados: [], dependientesGraphify: 0, dominios: [] };
  }
  const { archivosExpandidos, usadosGraphify } = expandirConGraphify(repoRoot, modificados);
  const dominios = new Set();
  for (const archivo of archivosExpandidos) {
    for (const d of mapearRutaADominios(archivo)) {
      dominios.add(d);
    }
  }
  return {
    modificados,
    dependientesGraphify: usadosGraphify,
    dominios: [...dominios].sort(),
  };
}
