import {
  buscarFuentesEditorEel,
  esPrivacidadActivaEditorLegacy,
  notificarBloqueoPrivacidadEditorLegacy,
} from '../../core/runtime/editorRuntime';
import { t } from '../../i18n';
import type { EditorPopupContext } from './types';

export interface ResultadoFuenteModal {
  familia: string;
  instalada: boolean;
  descargable?: boolean;
  categoria?: string;
}

function crearSvgIconoModal(pathD: string): SVGSVGElement {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('width', '14');
  svg.setAttribute('height', '14');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '2');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');
  svg.classList.add('lira-font-modal-icon');

  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  path.setAttribute('d', pathD);
  svg.appendChild(path);
  return svg;
}

function crearHeaderModal(onClose: () => void): HTMLElement {
  const header = document.createElement('div');
  header.className = 'lira-font-search-header';

  const titleWrap = document.createElement('div');
  titleWrap.className = 'lira-font-search-title-wrap';

  const h3 = document.createElement('h3');
  h3.className = 'lira-font-search-title';
  h3.textContent = t('editor-pdf-buscador-titulo', 'Buscar tipografías');

  const sub = document.createElement('p');
  sub.className = 'lira-font-search-subtitle';
  sub.textContent = t(
    'editor-pdf-buscador-ayuda',
    'Busca y descarga tipografías de Google Fonts para usarlas en el editor.'
  );

  titleWrap.appendChild(h3);
  titleWrap.appendChild(sub);

  const btnCerrar = document.createElement('button');
  btnCerrar.type = 'button';
  btnCerrar.className = 'lira-font-search-close-btn';
  btnCerrar.setAttribute('aria-label', t('editor-pdf-buscador-cerrar', 'Cerrar'));
  btnCerrar.appendChild(crearSvgIconoModal('M18 6L6 18M6 6l12 12'));
  btnCerrar.addEventListener('click', onClose);

  header.appendChild(titleWrap);
  header.appendChild(btnCerrar);
  return header;
}

function crearFilaResultado(
  res: ResultadoFuenteModal,
  onElegir: (f: ResultadoFuenteModal) => void
): HTMLElement {
  const item = document.createElement('div');
  item.className = 'lira-font-search-item';
  item.setAttribute('role', 'option');

  const infoWrap = document.createElement('div');
  infoWrap.className = 'lira-font-search-item-info';

  const nameSpan = document.createElement('span');
  nameSpan.className = 'lira-font-search-item-name';
  nameSpan.textContent = res.familia;
  infoWrap.appendChild(nameSpan);

  if (res.categoria) {
    const catBadge = document.createElement('span');
    catBadge.className = 'lira-font-search-badge cat';
    catBadge.textContent = res.categoria;
    infoWrap.appendChild(catBadge);
  }

  const btnAccion = document.createElement('button');
  btnAccion.type = 'button';
  btnAccion.className = `lira-font-search-item-btn ${res.instalada ? 'usar' : 'descargar'}`;

  const svgD = res.instalada
    ? 'M20 6L9 17l-5-5'
    : 'M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3';
  btnAccion.appendChild(crearSvgIconoModal(svgD));

  const txtAccion = document.createElement('span');
  txtAccion.textContent = res.instalada
    ? t('editor-pdf-fuente-usar', 'Usar')
    : t('editor-pdf-fuente-descargar', 'Descargar');
  btnAccion.appendChild(txtAccion);

  btnAccion.addEventListener('click', (e) => {
    e.stopPropagation();
    onElegir(res);
  });

  item.appendChild(infoWrap);
  item.appendChild(btnAccion);
  return item;
}

function renderizarListaResultados(
  container: HTMLElement,
  lista: ResultadoFuenteModal[],
  onElegir: (f: ResultadoFuenteModal) => void
): void {
  container.replaceChildren();
  if (lista.length === 0) {
    const vacio = document.createElement('div');
    vacio.className = 'lira-font-search-empty';
    vacio.textContent = t('editor-pdf-buscador-sin-resultados', 'No se encontraron tipografías.');
    container.appendChild(vacio);
    return;
  }
  for (const item of lista) {
    container.appendChild(crearFilaResultado(item, onElegir));
  }
}

function crearFormularioBusqueda(
  input: HTMLInputElement,
  btnBuscar: HTMLButtonElement,
  onBuscar: () => void
): HTMLElement {
  const form = document.createElement('form');
  form.className = 'lira-font-search-form';
  form.onsubmit = (e) => {
    e.preventDefault();
    onBuscar();
  };

  input.type = 'search';
  input.className = 'lira-font-search-input';
  input.placeholder = t('editor-pdf-buscador-placeholder', 'Ej. Inter, Crimson Pro, Fira Sans...');
  input.autocomplete = 'off';
  input.spellcheck = false;

  btnBuscar.type = 'submit';
  btnBuscar.className = 'lira-font-search-submit';
  btnBuscar.appendChild(crearSvgIconoModal('M21 21l-6-6m2-5a7 7 0 1 1-14 0 7 7 0 0 1 14 0z'));
  const btnTxt = document.createElement('span');
  btnTxt.textContent = t('editor-pdf-buscador-btn-buscar', 'Buscar');
  btnBuscar.appendChild(btnTxt);

  form.appendChild(input);
  form.appendChild(btnBuscar);
  return form;
}

export function abrirModalBuscadorFuentes(
  _ctx: EditorPopupContext,
  onAplicar: (elegida: ResultadoFuenteModal) => Promise<void>
): void {
  if (esPrivacidadActivaEditorLegacy()) {
    notificarBloqueoPrivacidadEditorLegacy('búsqueda de tipografías');
    return;
  }

  const anterior = document.getElementById('lira-font-search-modal');
  if (anterior) anterior.remove();

  const overlay = document.createElement('div');
  overlay.id = 'lira-font-search-modal';
  overlay.className = 'modal-overlay lira-font-search-overlay';

  const card = document.createElement('div');
  card.className = 'modal-content lira-font-search-card';

  const input = document.createElement('input');
  const btnBuscar = document.createElement('button');
  const resultsWrap = document.createElement('div');
  resultsWrap.className = 'lira-font-search-results';
  resultsWrap.setAttribute('role', 'listbox');

  const cerrarModal = (): void => {
    overlay.remove();
  };

  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) cerrarModal();
  });

  const onKeyDown = (e: KeyboardEvent): void => {
    if (e.key === 'Escape') {
      e.preventDefault();
      cerrarModal();
    }
  };
  window.addEventListener('keydown', onKeyDown, { once: true });

  const ejecutarBusqueda = async (): Promise<void> => {
    const q = input.value.trim();
    if (!q) return;
    btnBuscar.disabled = true;
    resultsWrap.replaceChildren();
    const spinner = document.createElement('div');
    spinner.className = 'lira-font-search-loading';
    const spinIcon = document.createElement('span');
    spinIcon.className = 'editor-btn-spinner';
    spinIcon.setAttribute('aria-hidden', 'true');
    const spTxt = document.createElement('span');
    spTxt.textContent = t('editor-pdf-buscador-cargando', 'Buscando tipografías...');
    spinner.appendChild(spinIcon);
    spinner.appendChild(spTxt);
    resultsWrap.appendChild(spinner);

    try {
      const res = await buscarFuentesEditorEel(q, 15);
      const lista = (res?.success && Array.isArray(res.resultados))
        ? (res.resultados as ResultadoFuenteModal[])
        : [];
      renderizarListaResultados(resultsWrap, lista, async (elegida) => {
        cerrarModal();
        await onAplicar(elegida);
      });
    } catch {
      resultsWrap.replaceChildren();
      const err = document.createElement('div');
      err.className = 'lira-font-search-empty error';
      err.textContent = t('editor-pdf-buscador-error', 'Error al buscar tipografías.');
      resultsWrap.appendChild(err);
    } finally {
      btnBuscar.disabled = false;
    }
  };

  const header = crearHeaderModal(cerrarModal);
  const form = crearFormularioBusqueda(input, btnBuscar, () => void ejecutarBusqueda());

  card.appendChild(header);
  card.appendChild(form);
  card.appendChild(resultsWrap);
  overlay.appendChild(card);
  document.body.appendChild(overlay);

  setTimeout(() => input.focus(), 30);
}
