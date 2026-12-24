import { getServicioApp, invocarServicioApp } from '../../core/appServices';
import { getRuntimeField } from '../../store/runtimeState';
import { obtenerReglasCierreParaExcepto, resolverIdSelectTraduccionZen } from './zenModePure';

const SLIDERS_ZEN: ReadonlyArray<readonly [string, string]> = [
  ['rng-velocidad', 'zen-velocidad-container'],
  ['rng-pausa', 'zen-pausa-container'],
  ['rng-tono', 'zen-tono-container'],
];
let zenAbortController: AbortController | null = null;

function obtenerContenedorCercano(inputId: string, selector: string): HTMLElement | null {
  const cercano = document.getElementById(inputId)?.closest(selector);
  return cercano instanceof HTMLElement ? cercano : null;
}

function moverComboVozAZen(zenVozCont: HTMLElement, inputId: string, marginBottom?: string): void {
  const combo = obtenerContenedorCercano(inputId, '.combo-contenedor');
  if (!combo) return;
  zenVozCont.appendChild(combo);
  combo.style.width = '100%';
  if (marginBottom) combo.style.marginBottom = marginBottom;
}

function moverSlidersAZen(): void {
  for (const [inputId, targetId] of SLIDERS_ZEN) {
    const cont = obtenerContenedorCercano(inputId, '.box-columnas');
    const target = document.getElementById(targetId);
    if (!cont || !target) continue;
    target.appendChild(cont);
    cont.style.width = '100%';
    cont.style.justifyContent = 'space-between';
  }
}

function activarLayoutModoZen(): void {
  document.body.classList.add('modo-minimalista');
  const filaFiltros = document.querySelector('.fila-filtros');
  const zenFiltros = document.getElementById('zen-filtros-container');
  if (filaFiltros instanceof HTMLElement && zenFiltros) {
    zenFiltros.appendChild(filaFiltros);
    filaFiltros.style.flexDirection = 'column';
    filaFiltros.style.display = 'flex';
  }
  const boxColumnas = document.querySelector('.fila-top .box-columnas');
  const zenLimites = document.getElementById('zen-limites-container');
  if (boxColumnas && zenLimites) zenLimites.appendChild(boxColumnas);
  const zenVozCont = document.getElementById('zen-voz-select-container');
  if (zenVozCont) {
    moverComboVozAZen(zenVozCont, 'busqueda-idioma-live', '5px');
    moverComboVozAZen(zenVozCont, 'busqueda-voz-live');
  }
  moverSlidersAZen();
}

function restaurarComboVoz(filaAjustes: Element, filaControles: Element, inputId: string, width: string, marginBottom?: string): void {
  const combo = obtenerContenedorCercano(inputId, '.combo-contenedor');
  if (!combo) return;
  combo.style.width = width;
  if (marginBottom) combo.style.marginBottom = marginBottom;
  filaAjustes.insertBefore(combo, filaControles);
}

function restaurarControlesVozDesdeZen(): void {
  const filaAjustes = document.querySelector('.fila-ajustes');
  const filaControles = document.querySelector('.fila-controles');
  if (!filaAjustes || !filaControles) return;
  restaurarComboVoz(filaAjustes, filaControles, 'busqueda-idioma-live', '140px', '0');
  restaurarComboVoz(filaAjustes, filaControles, 'busqueda-voz-live', '250px');
  for (const inputId of ['rng-velocidad', 'rng-tono', 'rng-pausa']) {
    const cont = obtenerContenedorCercano(inputId, '.box-columnas');
    if (!cont) continue;
    cont.style.width = 'auto';
    cont.style.justifyContent = 'center';
    filaAjustes.insertBefore(cont, filaControles);
  }
}

function cerrarDetallesAbiertosEn(raiz: Element): boolean {
  const abiertos = raiz.querySelectorAll('details[open]');
  abiertos.forEach((d) => { (d as HTMLDetailsElement).open = false; });
  return abiertos.length > 0;
}

function ocultarPanelZen(id: string, cerrarDetalles = false): void {
  const panel = document.getElementById(id);
  if (!panel) return;
  if (cerrarDetalles) cerrarDetallesAbiertosEn(panel);
  panel.classList.remove('zen-active');
  panel.style.display = 'none';
}

function restaurarLayoutModoNormal(): void {
  document.body.classList.remove('modo-minimalista');
  const filaFiltros = document.querySelector('.fila-filtros');
  const bannerContainer = document.getElementById('banner-container');
  if (filaFiltros instanceof HTMLElement && bannerContainer) {
    filaFiltros.style.flexDirection = 'row';
    bannerContainer.appendChild(filaFiltros);
  }
  const boxColumnas = document.getElementById('zen-limites-container')?.querySelector('.box-columnas');
  const filaTop = document.querySelector('.fila-top');
  const paginacion = document.querySelector('.paginacion-container');
  if (boxColumnas && filaTop && paginacion) filaTop.insertBefore(boxColumnas, paginacion.nextSibling);
  restaurarControlesVozDesdeZen();
  ocultarPanelZen('zen-panel-voz');
  ocultarPanelZen('zen-panel-menu');
}

export function toggleModoZen(isActive: boolean): void {
  if (typeof document === 'undefined') return;
  if (isActive) activarLayoutModoZen();
  else restaurarLayoutModoNormal();
}

function cerrarDetailsEdicionBar(): void {
  const d = document.getElementById('zen-details-edicion-bar');
  if (d instanceof HTMLDetailsElement) d.open = false;
}

export function toggleZenVoz(): void {
  if (typeof document === 'undefined') return;
  cerrarDetailsEdicionBar();
  ocultarPanelZen('zen-panel-menu');
  const pVoz = document.getElementById('zen-panel-voz');
  if (!pVoz) return;
  const abrir = pVoz.style.display === 'none';
  pVoz.style.display = abrir ? 'block' : 'none';
  pVoz.classList.toggle('zen-active', abrir);
}

export function toggleZenMenu(forceClose = false): void {
  if (typeof document === 'undefined') return;
  cerrarDetailsEdicionBar();
  ocultarPanelZen('zen-panel-voz');
  const pMenu = document.getElementById('zen-panel-menu');
  if (!pMenu) return;
  if (forceClose || pMenu.style.display === 'block') ocultarPanelZen('zen-panel-menu', true);
  else { pMenu.style.display = 'block'; pMenu.classList.add('zen-active'); }
}

export function sincronizarTraduccionDesdeZen(checked: boolean): void {
  const safeCheck = getServicioApp<(id: string, val: boolean) => void>('safeCheck');
  if (typeof safeCheck === 'function') {
    safeCheck('chk-traduccion-activa', checked);
    if (typeof document !== 'undefined') {
      document.getElementById('chk-traduccion-activa')?.dispatchEvent(new Event('change'));
    }
  }
  invocarServicioApp('actualizarVisibilidadBtnTraduccion');
}

export function sincronizarSelectTraduccion(tipo: string, valor: string): void {
  const id = resolverIdSelectTraduccionZen(tipo);
  if (id) invocarServicioApp('safeUI', id, valor);
}

function cerrarDetailsSiAbierto(detailsId: string): void {
  const el = document.getElementById(detailsId);
  if (el instanceof HTMLDetailsElement && el.open) el.open = false;
}

function cerrarModalSiVisible(modalId: string, nombreFnCerrar: string | null): void {
  if (typeof document === 'undefined') return;
  const el = document.getElementById(modalId);
  if (!el || (el.style.display !== 'flex' && el.style.display !== 'block')) return;
  const fn = nombreFnCerrar ? getServicioApp<() => void>(nombreFnCerrar) : undefined;
  if (typeof fn === 'function') fn();
  else el.style.display = 'none';
}

export function cerrarOtrasFuncionesPrincipales(excepto = ''): void {
  for (const regla of obtenerReglasCierreParaExcepto(excepto)) {
    regla.details?.forEach(cerrarDetailsSiAbierto);
    regla.modales?.forEach(([id, fn]) => cerrarModalSiVisible(id, fn));
  }
}

export function toggleEtiquetasZen(mostrar: boolean): void {
  if (typeof document === 'undefined') return;
  document.getElementById('zen-panel-menu')?.classList.toggle('zen-sin-etiquetas', !mostrar);
}

export function toggleUnirSoloLecturaZen(unir: boolean): void {
  if (typeof document === 'undefined') return;
  document.body.classList.toggle('zen-unir-solo-lectura', Boolean(unir));
  invocarServicioApp('sincronizarIndicadorTeatroZen');
}

function manejarClickPanelZen(panelId: string, btnId: string, target: Node): void {
  const panel = document.getElementById(panelId);
  if (!panel || panel.style.display !== 'block') return;
  const btn = document.getElementById(btnId);
  if (!panel.contains(target) && (!btn || !btn.contains(target))) {
    if (!cerrarDetallesAbiertosEn(panel)) ocultarPanelZen(panelId);
  } else if (panelId === 'zen-panel-menu' && panel.contains(target)) {
    panel.querySelectorAll('details[open]').forEach((d) => {
      if (!d.contains(target)) (d as HTMLDetailsElement).open = false;
    });
  }
}

function manejarClickDocumentoZen(event: MouseEvent): void {
  if (!document.body.classList.contains('modo-minimalista')) return;
  const target = event.target instanceof Node ? event.target : null;
  if (!target) return;
  const dEdicion = document.getElementById('zen-details-edicion-bar');
  if (dEdicion instanceof HTMLDetailsElement && dEdicion.open && !dEdicion.contains(target)) dEdicion.open = false;
  manejarClickPanelZen('zen-panel-voz', 'btn-zen-voz', target);
  manejarClickPanelZen('zen-panel-menu', 'btn-zen-menu', target);
}

export function inicializarZenModeListeners(): void {
  if (typeof document === 'undefined') return;
  destruirZenModeListeners();
  zenAbortController = new AbortController();
  const { signal } = zenAbortController;
  document.getElementById('zen-panel-menu')?.querySelectorAll('details').forEach((detail) => {
    detail.addEventListener('toggle', () => {
      if (!detail.open) return;
      const tipo = detail.id.replace('zen-details-', '');
      if (tipo === 'limites' && getRuntimeField<boolean>('modoMoverElementosActivo')) {
        invocarServicioApp('toggleModoMoverElementos', false);
      }
      cerrarOtrasFuncionesPrincipales(tipo);
    }, { signal });
  });
  document.addEventListener('click', manejarClickDocumentoZen, { signal });
}

export function destruirZenModeListeners(): void {
  zenAbortController?.abort();
  zenAbortController = null;
}
