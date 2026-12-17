import { leerIdiomaUIGlobalLegacy } from '../../core/runtime/liraAIRuntime';
import { traducirTextoLegacy } from '../../core/runtime/uiRuntimeOps';
import { registrarSnippetCitaIA } from './liraAICitasNav';
import type { FuenteCitaIA } from './types';

interface FuenteIndiceEntry {
  pagina: number;
  paginaFin: number;
  texto: string;
}

const PREFIJOS_BLOQUE_HTML_MD = ['<h', '<li', '<div', '<blockquote', '<hr'];

export function escaparHTML(str: string): string {
  if (!str) return '';
  const mapa: Record<string, string> = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#039;',
  };
  return str.replace(/[&<>"']/g, (m) => mapa[m] || m);
}

export function escaparAttr(str: string): string {
  if (!str) return '';
  return str.replace(/['"\\]/g, ' ').replace(/\s+/g, ' ').trim();
}

export function construirHtmlCargandoIA(
  claveI18n: string,
  fallback: string
): string {
  const msg = traducirTextoLegacy(claveI18n, fallback);
  return `
    <div class="ia-loading-respuesta" role="status" aria-live="polite">
      <span class="ia-spinner ia-spinner-respuesta" aria-hidden="true"></span>
      <span class="ia-loading-texto" data-i18n="${escaparAttr(claveI18n)}">${escaparHTML(msg)}</span>
      <span class="ia-loading-dots" aria-hidden="true"><span></span><span></span><span></span></span>
    </div>
  `;
}

export function obtenerIdiomaUIActivoIA(): string {
  const globalLang = leerIdiomaUIGlobalLegacy();
  if (globalLang) return globalLang;
  const radio = document.querySelector('input[name="radio-idioma"]:checked');
  if (radio instanceof HTMLInputElement && radio.value) return radio.value;
  try {
    if (typeof localStorage !== 'undefined') {
      return localStorage.getItem('liraloud_idioma_ui') || 'es';
    }
  } catch {
    // Ignorar acceso bloqueado a localStorage
  }
  return 'es';
}

export function construirSvgAvatarIA(): string {
  return '<div class="ia-avatar"><svg viewBox="0 0 36 36" xmlns="http://www.w3.org/2000/svg" class="ia-avatar-svg" aria-hidden="true" role="img"><path fill="var(--ui-control-ink)" d="M34.347 16.893l-8.899-3.294l-3.323-10.891a1 1 0 0 0-1.912 0l-3.322 10.891l-8.9 3.294a1 1 0 0 0 0 1.876l8.895 3.293l3.324 11.223a1 1 0 0 0 1.918-.001l3.324-11.223l8.896-3.293a.998.998 0 0 0-.001-1.875z"></path><path fill="var(--ui-svg-ter)" d="M14.347 27.894l-2.314-.856l-.9-3.3a.998.998 0 0 0-1.929-.001l-.9 3.3l-2.313.856a1 1 0 0 0 0 1.876l2.301.853l.907 3.622a1 1 0 0 0 1.94-.001l.907-3.622l2.301-.853a.997.997 0 0 0 0-1.874zM10.009 6.231l-2.364-.875l-.876-2.365a.999.999 0 0 0-1.876 0l-.875 2.365l-2.365.875a1 1 0 0 0 0 1.876l2.365.875l.875 2.365a1 1 0 0 0 1.876 0l.875-2.365l2.365-.875a1 1 0 0 0 0-1.876z"></path></svg></div>';
}

function normalizarSnippetFuente(
  mapaPag: Record<string, string> | null,
  paginaKey: number,
  snipFull: string
): string {
  const val = mapaPag?.[String(paginaKey)];
  return val ? String(val).replace(/\s+/g, ' ').trim() : snipFull;
}

function registrarPaginasFuente(
  fuentesPorPagina: Record<number, string[]>,
  pIni: number,
  pFin: number,
  mapaPag: Record<string, string> | null,
  snipFull: string
): void {
  for (let p = pIni; p <= pFin; p++) {
    if (!fuentesPorPagina[p]) fuentesPorPagina[p] = [];
    const snipP = normalizarSnippetFuente(mapaPag, p, snipFull);
    if (snipP) fuentesPorPagina[p].push(snipP);
  }
}

function parsearEnteroConFallback(raw: unknown, fallback: number): number {
  const num = Number.parseInt(String(raw ?? fallback), 10);
  return Number.isNaN(num) ? fallback : num;
}

function procesarFuenteCita(
  f: FuenteCitaIA,
  i: number,
  fuentesPorPagina: Record<number, string[]>,
  fuentesPorIdx: Record<number, FuenteIndiceEntry>
): void {
  const pIni = parsearEnteroConFallback(f.pagina_inicio ?? f.pagina, 1);
  const pFin = parsearEnteroConFallback(f.pagina_fin, pIni);
  const mapaPag =
    f.texto_por_pagina && typeof f.texto_por_pagina === 'object'
      ? f.texto_por_pagina
      : null;
  const snipFull = String(f.texto_puro ?? f.texto ?? '')
    .replace(/\s+/g, ' ')
    .trim();
  const snipPagIni = normalizarSnippetFuente(mapaPag, pIni, snipFull);

  registrarPaginasFuente(fuentesPorPagina, pIni, pFin, mapaPag, snipFull);

  const fNum = parsearEnteroConFallback(f.fragmento_num, i + 1);
  const entry: FuenteIndiceEntry = {
    pagina: pIni,
    paginaFin: pFin,
    texto: snipPagIni || snipFull,
  };
  fuentesPorIdx[fNum] = entry;
  if (!fuentesPorIdx[i + 1]) fuentesPorIdx[i + 1] = entry;
}

function construirMapasFuentes(fuentes: FuenteCitaIA[]): {
  fuentesPorPagina: Record<number, string[]>;
  fuentesPorIdx: Record<number, FuenteIndiceEntry>;
} {
  const fuentesPorPagina: Record<number, string[]> = {};
  const fuentesPorIdx: Record<number, FuenteIndiceEntry> = {};
  if (!Array.isArray(fuentes)) return { fuentesPorPagina, fuentesPorIdx };

  fuentes.forEach((f, i) =>
    procesarFuenteCita(f, i, fuentesPorPagina, fuentesPorIdx)
  );
  return { fuentesPorPagina, fuentesPorIdx };
}

function renderizarCitaPagina(
  parte: string,
  fuentesPorPagina: Record<number, string[]>
): string {
  const mRango = parte.match(/^(\d+)(?:\s*-\s*(\d+))?$/);
  if (!mRango) return parte;
  const p1 = mRango[1];
  const p2 = mRango[2];
  const pag = Number.parseInt(p1, 10);
  const pagFinAttr = p2 ? ` data-ia-pag-fin="${Number.parseInt(p2, 10)}"` : '';
  const label = p2 ? `📄 Págs. ${p1}-${p2}` : `📄 Pág. ${p1}`;
  const textosPag = fuentesPorPagina[pag];
  const snipKey = textosPag?.length ? registrarSnippetCitaIA(textosPag.join('\n')) : '';
  return `<button type="button" class="ia-cite-badge" data-ia-action="navegar-fuente" data-ia-pag="${pag}" data-ia-snip="${escaparAttr(snipKey)}"${pagFinAttr} title="Saltar a página ${p1} y resaltar fragmento en el PDF">${label}</button>`;
}

function agregarIndiceUnico(indices: number[], n: number): void {
  if (!indices.includes(n)) indices.push(n);
}

function procesarParteIndiceFragmento(indices: number[], parte: string): void {
  const mRango = parte.match(/^F?\s*(\d+)\s*-\s*F?\s*(\d+)$/i);
  if (!mRango) {
    const mNum = parte.match(/^F?\s*(\d+)$/i);
    if (mNum) agregarIndiceUnico(indices, Number.parseInt(mNum[1], 10));
    return;
  }
  const a = Number.parseInt(mRango[1], 10);
  const b = Number.parseInt(mRango[2], 10);
  if (a <= b && b - a <= 20) {
    for (let n = a; n <= b; n++) agregarIndiceUnico(indices, n);
  } else {
    agregarIndiceUnico(indices, a);
    agregarIndiceUnico(indices, b);
  }
}

function parsearIndicesFragmento(cuerpo: string): number[] {
  const partes = String(cuerpo)
    .split(/[,;/]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  const indices: number[] = [];
  for (const parte of partes) procesarParteIndiceFragmento(indices, parte);
  return indices;
}

function renderizarBadgeFragmento(
  fData: FuenteIndiceEntry | undefined,
  label: string,
  title: string,
  fallbackTexto: string
): string {
  if (fData) {
    const snipKey = registrarSnippetCitaIA(fData.texto);
    const pagFinAttr = fData.paginaFin ? ` data-ia-pag-fin="${fData.paginaFin}"` : '';
    return `<button type="button" class="ia-cite-badge" data-ia-action="navegar-fuente" data-ia-pag="${fData.pagina}" data-ia-snip="${escaparAttr(snipKey)}"${pagFinAttr} title="${escaparAttr(title)}">${label}</button>`;
  }
  return `<span style="display:inline-flex; align-items:center; background:var(--ui-card); color:var(--ui-accent-warm); border:1px solid var(--ui-divider); border-radius:4px; padding:0 5px; font-size:11px; font-weight:600;">${fallbackTexto}</span>`;
}

function reemplazarCitasMarkdown(
  html: string,
  fuentesPorPagina: Record<number, string[]>,
  fuentesPorIdx: Record<number, FuenteIndiceEntry>
): string {
  let out = html.replace(
    /\[(?:P&aacute;g\.|P&aacute;gina|P&aacute;gs\.|P&Aacute;G\.|P&Aacute;GINA|P&Aacute;GS\.|Pag\.|Pagina|Pags\.|Pág\.|Página|Págs\.)\s*([0-9,\s-]+)\]/gi,
    (match, listaRaw) => {
      const partes = String(listaRaw).split(',').map((s) => s.trim()).filter(Boolean);
      return partes.length
        ? partes.map((p) => renderizarCitaPagina(p, fuentesPorPagina)).join(' ')
        : match;
    }
  );

  out = out.replace(
    /\[\s*F\s*(\d+(?:\s*(?:[-,;/])\s*F?\s*\d+)*)\s*\]/gi,
    (match, cuerpo) => {
      const indices = parsearIndicesFragmento(cuerpo);
      if (!indices.length) return match;
      return indices
        .map((idx) => {
          const fData = fuentesPorIdx[idx];
          const pag = fData ? String(fData.pagina) : '';
          return renderizarBadgeFragmento(
            fData,
            `📄 Pág. ${pag}`,
            `Saltar a fragmento F${idx} en Pág. ${pag} y resaltar en el PDF`,
            `[F${idx}]`
          );
        })
        .join(' ');
    }
  );

  return out.replace(
    /\[(?:Fragmento|Secci&oacute;n|Sección)\s*(\d+)(?:\s*\|\s*[^\]]*)?\]/gi,
    (_m, p1) => {
      const idx = Number.parseInt(p1, 10);
      const fData = fuentesPorIdx[idx];
      const pag = fData ? String(fData.pagina) : '';
      return renderizarBadgeFragmento(
        fData,
        `📑 Ref. ${idx} (Pág. ${pag})`,
        `Saltar a fragmento ${idx} en Pág. ${pag}`,
        `[Ref. ${p1}]`
      );
    }
  );
}

function envolverParrafosMarkdown(html: string): string {
  return html
    .split(/\n\n+/)
    .map((p) => {
      const pTrim = p.trim();
      if (!pTrim) return '';
      const esBloque = PREFIJOS_BLOQUE_HTML_MD.some((pref) =>
        pTrim.startsWith(pref)
      );
      const contenido = pTrim.replace(/\n/g, '<br>');
      return esBloque
        ? contenido
        : `<p class="ia-bloque-texto" title="🖱️ Clic para escuchar este párrafo">${contenido}</p>`;
    })
    .join('\n');
}

export function formatearMarkdown(
  texto: string,
  fuentes: FuenteCitaIA[] = []
): string {
  if (!texto) return '';
  const { fuentesPorPagina, fuentesPorIdx } = construirMapasFuentes(fuentes);
  let html = escaparHTML(texto);

  html = html.replace(
    /^### (.*$)/gim,
    '<h4 class="ia-bloque-texto" title="🖱️ Clic para escuchar este encabezado" style="color:var(--ui-ink); margin:14px 0 6px 0; font-size:14px; font-weight:700; border-bottom:1px solid var(--ui-divider); padding-bottom:3px;">$1</h4>'
  );
  html = html.replace(
    /^## (.*$)/gim,
    '<h3 class="ia-bloque-texto" title="🖱️ Clic para escuchar este encabezado" style="color:var(--ui-ink); margin:16px 0 8px 0; font-size:15px; font-weight:700;">$1</h3>'
  );
  html = html.replace(
    /^# (.*$)/gim,
    '<h2 class="ia-bloque-texto" title="🖱️ Clic para escuchar este título" style="color:var(--ui-ink); margin:18px 0 10px 0; font-size:16px; font-weight:800;">$1</h2>'
  );
  html = html.replace(/^\s*---+\s*$/gm, '<hr class="ia-hr">');
  html = html.replace(/^&gt;\s?(.*)$/gm, '<blockquote class="ia-blockquote">$1</blockquote>');
  html = html.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
  html = html.replace(/\*(.*?)\*/g, '<em>$1</em>');
  html = reemplazarCitasMarkdown(html, fuentesPorPagina, fuentesPorIdx);
  html = html.replace(
    /^\s*[-*]\s+(.*)$/gm,
    '<li class="ia-bloque-texto" title="🖱️ Clic para escuchar este punto" style="margin-bottom:4px; margin-left: 15px;">$1</li>'
  );

  return `<div style="line-height:1.6; font-size:13.5px; color:var(--ui-ink);">${envolverParrafosMarkdown(html)}</div>`;
}
