import {
  cargarExtraccionesCompletasLegacy,
  cargarPaginaSubrayadoLegacy,
  leerContextoDocumentoSubrayadoLegacy,
  leerEstadoSubrayadorLegacy,
  obtenerTodosSubrayadosEel,
} from '../../compat/subrayadorLegacyHelpers';
import {
  coincideTarjetaExtraccionFiltros,
  sanitizarColorHexSubrayado,
} from './subrayadorPure';
import type { SubrayadorMountRefs } from './types';

export interface PanelSubrayadorController {
  appendExtractedText: (text: string, colorHex: string, id: string, pageNum?: number) => void;
  aplicarFiltrosSubrayados: () => void;
  limpiarFiltrosSubrayados: () => void;
  mostrarPanelSubrayados: () => void;
  cerrarPanelSubrayados: () => void;
  limpiarTimersPanel: () => void;
}

function leerStrSubrayado(val: unknown, fallback = ''): string {
  return typeof val === 'string' ? val : fallback;
}

function resolverEl<T extends HTMLElement>(ref: T | null, id: string): T | null {
  if (ref) return ref;
  if (typeof document === 'undefined') return null;
  return document.getElementById(id) as T | null;
}

function crearBotonExpandir(textDiv: HTMLDivElement): HTMLButtonElement {
  const expandBtn = document.createElement('button');
  expandBtn.className = 'text-card-expand-btn';
  expandBtn.textContent = '▼';
  expandBtn.title = 'Expandir/Contraer';
  expandBtn.onclick = (e: MouseEvent) => {
    e.stopPropagation();
    const contraido = textDiv.style.webkitLineClamp === '3';
    textDiv.style.webkitLineClamp = contraido ? 'unset' : '3';
    expandBtn.textContent = contraido ? '▲' : '▼';
  };
  return expandBtn;
}

function ejecutarCopiadoConFeedback(
  text: string,
  copyBtn: HTMLButtonElement,
  timersCopiado: Map<HTMLButtonElement, ReturnType<typeof setTimeout>>
): void {
  const clip = typeof navigator !== 'undefined' ? navigator.clipboard : undefined;
  if (!clip || typeof clip.writeText !== 'function') return;
  void clip.writeText(text).then(() => {
    copyBtn.textContent = '¡Copiado!';
    const prev = timersCopiado.get(copyBtn);
    if (prev !== undefined) clearTimeout(prev);
    const tid = setTimeout(() => {
      copyBtn.textContent = 'Copiar';
      timersCopiado.delete(copyBtn);
    }, 2000);
    timersCopiado.set(copyBtn, tid);
  }).catch(() => { /* ignorar fallo de portapapeles sin foco */ });
}

export function crearControladorPanelSubrayado(
  getRefs: () => SubrayadorMountRefs
): PanelSubrayadorController {
  let timerCerrarPanel: ReturnType<typeof setTimeout> | null = null;
  const timersCopiado = new Map<HTMLButtonElement, ReturnType<typeof setTimeout>>();
  let panelLoadToken = 0;

  function cancelarTimerCerrar(): void {
    if (timerCerrarPanel !== null) {
      clearTimeout(timerCerrarPanel);
      timerCerrarPanel = null;
    }
  }

  function limpiarTimersPanel(): void {
    panelLoadToken += 1;
    cancelarTimerCerrar();
    for (const tid of timersCopiado.values()) clearTimeout(tid);
    timersCopiado.clear();
  }

  function cerrarPanelSubrayados(): void {
    const refs = getRefs();
    const modal = resolverEl(refs.modalSubrayados, 'modal-subrayados');
    const panel = resolverEl(refs.panelSubrayados, 'panel-subrayados');
    if (!modal || !panel) return;
    cancelarTimerCerrar();
    panel.style.right = '-350px';
    timerCerrarPanel = setTimeout(() => {
      modal.style.display = 'none';
      timerCerrarPanel = null;
    }, 300);
  }

  function appendExtractedText(text: string, colorHex: string, id: string, pageNum?: number): void {
    const container = resolverEl(getRefs().extractedTexts, 'extracted-texts');
    if (!container) return;

    const colorSeguro = sanitizarColorHexSubrayado(colorHex);
    const card = document.createElement('div');
    card.id = id;
    card.className = 'text-card';
    card.style.borderColor = colorSeguro;
    card.style.cursor = 'pointer';
    card.title = 'Clic para ir a la página';
    card.dataset.page = pageNum !== undefined ? String(pageNum + 1) : '';
    card.dataset.color = colorSeguro.toUpperCase();
    card.onclick = () => {
      if (pageNum !== undefined) {
        cargarPaginaSubrayadoLegacy(pageNum);
        cerrarPanelSubrayados();
      }
    };

    const textDiv = document.createElement('div');
    textDiv.textContent = text;
    textDiv.style.display = '-webkit-box';
    textDiv.style.webkitBoxOrient = 'vertical';
    textDiv.style.webkitLineClamp = '3';
    textDiv.style.overflow = 'hidden';
    textDiv.style.transition = 'all 0.3s ease';

    const metaDiv = document.createElement('div');
    metaDiv.className = 'text-card-meta';
    const pageSpan = document.createElement('span');
    pageSpan.textContent = pageNum !== undefined ? `Página ${pageNum + 1}` : '';

    const actionDiv = document.createElement('div');
    actionDiv.className = 'text-card-actions';
    actionDiv.appendChild(crearBotonExpandir(textDiv));

    const copyBtn = document.createElement('button');
    copyBtn.className = 'text-card-copy-btn';
    copyBtn.textContent = 'Copiar';
    copyBtn.onclick = (e: MouseEvent) => {
      e.stopPropagation();
      ejecutarCopiadoConFeedback(text, copyBtn, timersCopiado);
    };
    actionDiv.appendChild(copyBtn);

    metaDiv.appendChild(pageSpan);
    metaDiv.appendChild(actionDiv);
    card.appendChild(textDiv);
    card.appendChild(metaDiv);
    container.prepend(card);
  }

  function aplicarFiltrosSubrayados(): void {
    if (typeof document === 'undefined') return;
    const colorEl = document.getElementById('filter-color') as HTMLSelectElement | null;
    const pageEl = document.getElementById('filter-page') as HTMLInputElement | null;
    const colorFilter = (colorEl?.value ?? '').toUpperCase();
    const pageFilter = pageEl?.value ?? '';
    const { tabExtraccionActual } = leerEstadoSubrayadorLegacy();

    document.querySelectorAll('#extracted-texts .text-card').forEach((node) => {
      const card = node as HTMLElement;
      const esCaptura = card.classList.contains('capture-card') || card.dataset.tipo === 'captura';
      const { visible } = coincideTarjetaExtraccionFiltros({
        esCaptura,
        colorDataset: card.dataset.color ?? '',
        pageDataset: card.dataset.page ?? '',
        tabActiva: tabExtraccionActual,
        colorFilter,
        pageFilter,
      });
      card.style.display = visible ? (esCaptura ? 'flex' : 'block') : 'none';
    });
  }

  function limpiarFiltrosSubrayados(): void {
    if (typeof document === 'undefined') return;
    const colorEl = document.getElementById('filter-color') as HTMLSelectElement | null;
    const pageEl = document.getElementById('filter-page') as HTMLInputElement | null;
    if (colorEl) colorEl.value = '';
    if (pageEl) pageEl.value = '';
    aplicarFiltrosSubrayados();
  }

  async function cargarSubrayadosFallbackEel(rutaPdf: string, token: number): Promise<void> {
    const res = await obtenerTodosSubrayadosEel(rutaPdf);
    if (token !== panelLoadToken || !res?.success || !Array.isArray(res.subrayados)) return;
    const container = resolverEl(getRefs().extractedTexts, 'extracted-texts');
    if (!container) return;
    container.replaceChildren();
    for (const item of [...res.subrayados].reverse()) {
      const pag = typeof item.pagina === 'number' ? item.pagina : undefined;
      appendExtractedText(
        leerStrSubrayado(item.texto),
        leerStrSubrayado(item.color, '#FFFF00'),
        leerStrSubrayado(item.id),
        pag
      );
    }
  }

  function mostrarPanelSubrayados(): void {
    const refs = getRefs();
    const modal = resolverEl(refs.modalSubrayados, 'modal-subrayados');
    const panel = resolverEl(refs.panelSubrayados, 'panel-subrayados');
    if (!modal || !panel) return;
    cancelarTimerCerrar();
    modal.style.display = 'block';
    void modal.offsetWidth;
    panel.style.right = '0px';

    if (cargarExtraccionesCompletasLegacy()) return;
    const { rutaPDFActual } = leerContextoDocumentoSubrayadoLegacy();
    if (!rutaPDFActual) return;
    panelLoadToken += 1;
    void cargarSubrayadosFallbackEel(rutaPDFActual, panelLoadToken);
  }

  return {
    appendExtractedText,
    aplicarFiltrosSubrayados,
    limpiarFiltrosSubrayados,
    mostrarPanelSubrayados,
    cerrarPanelSubrayados,
    limpiarTimersPanel,
  };
}
