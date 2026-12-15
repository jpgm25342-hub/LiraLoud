import {
  leerCapturaWindow,
  leerEelCapturaLegacy,
} from '../../core/runtime/capturaRuntime';
import type {
  CapturaExtraccionItem,
  SubrayadoExtraccionItem,
} from '../../core/runtime/capturaTypes';

const SVG_NS = 'http://www.w3.org/2000/svg';

export function dataUrlABlob(dataUrl: string): Blob | null {
  const idx = dataUrl.indexOf(',');
  if (!dataUrl.startsWith('data:') || idx < 0) return null;
  const meta = dataUrl.slice(5, idx);
  const mime = meta.split(';')[0] || 'image/png';
  const payload = dataUrl.slice(idx + 1);
  if (meta.includes(';base64')) {
    const bin = atob(payload);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i += 1) bytes[i] = bin.charCodeAt(i);
    return new Blob([bytes], { type: mime });
  }
  return new Blob([new TextEncoder().encode(decodeURIComponent(payload))], { type: mime });
}

export function renderizarCargandoExtracciones(container: HTMLElement): void {
  const wrap = document.createElement('div');
  Object.assign(wrap.style, { textAlign: 'center', padding: '30px 10px', color: 'var(--ui-ink-muted)', fontSize: '12px' });
  const spinner = document.createElement('div');
  Object.assign(spinner.style, {
    display: 'inline-block', width: '22px', height: '22px', border: '3px solid var(--ui-accent-warm)',
    borderTopColor: 'transparent', borderRadius: '50%', animation: 'spin 0.8s linear infinite',
  });
  const txt = document.createElement('div');
  txt.style.marginTop = '8px';
  txt.textContent = 'Cargando extracciones del libro...';
  wrap.append(spinner, txt);
  container.replaceChildren(wrap);
}

function crearIconoArchivoVacio(): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, 'svg');
  for (const [k, v] of [
    ['class', 'lira-svg-icon'], ['viewBox', '0 0 24 24'], ['width', '28'], ['height', '28'],
    ['fill', 'none'], ['stroke', 'currentColor'], ['stroke-width', '2'],
    ['stroke-linecap', 'round'], ['stroke-linejoin', 'round'], ['aria-hidden', 'true'],
  ]) svg.setAttribute(k, v);
  const p = document.createElementNS(SVG_NS, 'path');
  p.setAttribute('d', 'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z');
  const poly = document.createElementNS(SVG_NS, 'polyline');
  poly.setAttribute('points', '14 2 14 8 20 8');
  svg.append(p, poly);
  return svg;
}

export function renderizarVacioExtracciones(container: HTMLElement): void {
  const empty = document.createElement('div');
  empty.className = 'extraccion-empty-state';
  const icon = document.createElement('div');
  icon.className = 'extraccion-empty-icon';
  icon.appendChild(crearIconoArchivoVacio());
  const title = document.createElement('div');
  title.className = 'extraccion-empty-title';
  title.textContent = 'No hay extracciones en este libro';
  const sub = document.createElement('div');
  sub.className = 'extraccion-empty-sub';
  sub.textContent = 'Resalta textos con el subrayador o usa la herramienta de recorte (Alt+C) para guardar diagramas y algoritmos.';
  empty.append(icon, title, sub);
  container.replaceChildren(empty);
}

export function renderizarErrorExtracciones(container: HTMLElement, err: unknown): void {
  const errDiv = document.createElement('div');
  Object.assign(errDiv.style, { color: 'var(--ui-danger)', fontSize: '11px', padding: '15px' });
  errDiv.textContent = `Error al cargar extracciones: ${err instanceof Error ? err.message : String(err)}`;
  container.replaceChildren(errDiv);
}

async function fetchSubrayadosBackend(ruta: string): Promise<SubrayadoExtraccionItem[]> {
  const fn = leerEelCapturaLegacy()?.obtener_todos_subrayados;
  if (typeof fn !== 'function' || !ruta) return [];
  try {
    const res = await fn(ruta)() as { success?: boolean; subrayados?: SubrayadoExtraccionItem[] };
    return res?.success && Array.isArray(res.subrayados) ? res.subrayados : [];
  } catch { return []; }
}

async function fetchCapturasBackend(ruta: string): Promise<CapturaExtraccionItem[]> {
  const fn = leerEelCapturaLegacy()?.obtener_capturas_libro;
  if (typeof fn !== 'function') return [];
  try {
    const res = await fn(ruta)() as { success?: boolean; capturas?: CapturaExtraccionItem[] };
    return res?.success && Array.isArray(res.capturas) ? res.capturas : [];
  } catch { return []; }
}

export async function obtenerSubrayadosYCapturasBackend(ruta: string): Promise<{
  subrayados: SubrayadoExtraccionItem[];
  capturas: CapturaExtraccionItem[];
}> {
  const [subrayados, capturas] = await Promise.all([
    fetchSubrayadosBackend(ruta),
    fetchCapturasBackend(ruta),
  ]);
  return { subrayados, capturas };
}

export function inyectarDemosSiTutorial(
  subrayados: SubrayadoExtraccionItem[],
  capturas: CapturaExtraccionItem[]
): { subrayados: SubrayadoExtraccionItem[]; capturas: CapturaExtraccionItem[] } {
  const win = leerCapturaWindow();
  if (!win?.tutorialActivo) return { subrayados, capturas };
  const caps = capturas.filter((c) => !String(c.id).startsWith('cap_demo_'));
  const subs = subrayados.filter((s) => !String(s.id ?? '').startsWith('sub_demo_'));
  for (const dc of win.demoCapturasTutorial ?? []) {
    if ((!dc.data_url || !String(dc.data_url).startsWith('data:image')) && typeof win.generarMiniaturaDiagramaDemo === 'function') {
      dc.data_url = win.generarMiniaturaDiagramaDemo();
      dc.img_src = dc.data_url;
    }
    caps.unshift(dc);
  }
  for (const ds of win.demoSubrayadosTutorial ?? []) subs.unshift(ds);
  return { subrayados: subs, capturas: caps };
}

export function contarTarjetasEnDom(): { textos: number; capturas: number } {
  if (typeof document === 'undefined') return { textos: 0, capturas: 0 };
  let textos = 0;
  let capturas = 0;
  document.querySelectorAll('#extracted-texts .text-card, #extracted-texts .tarjeta-extraccion').forEach((node) => {
    const el = node as HTMLElement;
    const esCap = el.classList.contains('capture-card') || el.classList.contains('tarjeta-captura') || el.dataset.tipo === 'captura';
    if (esCap) capturas += 1;
    else textos += 1;
  });
  return { textos, capturas };
}
