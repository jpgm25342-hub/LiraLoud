import { obtenerIconoDialogoSVG, sanitizarClaseSvg } from './dialogosPure';
import type { ClaveIconoDialogo, ConfigDialogoModal } from './types';

const SVG_NS = 'http://www.w3.org/2000/svg';
const cleanupsPorOverlay = new WeakMap<HTMLElement, () => void>();
const timersActivos = new Set<ReturnType<typeof setTimeout>>();

const SVG_ATTRS: ReadonlyArray<readonly [string, string]> = [
  ['viewBox', '0 0 24 24'],
  ['width', '22'],
  ['height', '22'],
  ['fill', 'none'],
  ['stroke', 'currentColor'],
  ['stroke-width', '2'],
  ['stroke-linecap', 'round'],
  ['stroke-linejoin', 'round'],
  ['aria-hidden', 'true'],
];

function crearSvgFallback(extraClass?: string): SVGElement {
  const fallback = document.createElementNS(SVG_NS, 'svg');
  const clsLimpia = sanitizarClaseSvg(extraClass);
  fallback.setAttribute('class', clsLimpia ? `lira-svg-icon ${clsLimpia}` : 'lira-svg-icon');
  for (const [k, v] of SVG_ATTRS) fallback.setAttribute(k, v);
  return fallback;
}

export function crearNodoIconoSVG(
  clave: ClaveIconoDialogo | string,
  extraClass?: string
): SVGElement {
  if (typeof DOMParser === 'undefined') return crearSvgFallback(extraClass);
  const svgMarkup = obtenerIconoDialogoSVG(clave, extraClass);
  const xmlMarkup = svgMarkup.replace(/^<svg\b/, `<svg xmlns="${SVG_NS}"`);
  const parsed = new DOMParser().parseFromString(xmlMarkup, 'image/svg+xml');
  const root = parsed.documentElement;
  const hayError = parsed.getElementsByTagName('parsererror').length > 0;
  if (!hayError && root && root.tagName.toLowerCase() === 'svg') {
    return document.importNode(root, true) as unknown as SVGElement;
  }
  return crearSvgFallback(extraClass);
}

export function obtenerOverlayDialogo(): HTMLElement {
  let overlay = document.getElementById('lira-dialog-overlay');
  if (!overlay) {
    overlay = document.createElement('div');
    overlay.id = 'lira-dialog-overlay';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-labelledby', 'lira-dialog-msg');
    document.body.appendChild(overlay);
  }
  const prevCleanup = cleanupsPorOverlay.get(overlay);
  if (prevCleanup) prevCleanup();
  return overlay;
}

export function restaurarFoco(elementoPrevio: Element | null): void {
  if (!elementoPrevio || !document.contains(elementoPrevio)) return;
  const enfocable = elementoPrevio as Partial<HTMLElement>;
  if (typeof enfocable.focus !== 'function') return;
  try {
    enfocable.focus({ preventScroll: true });
  } catch {
    // Ignorar si el elemento ya no es enfocable
  }
}

export function crearBotonDialogo(id: string, cls: string, texto: string): HTMLButtonElement {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = cls;
  btn.id = id;
  btn.textContent = texto;
  return btn;
}

function construirCajaDialogo<T>(cfg: ConfigDialogoModal<T>): HTMLDivElement {
  const box = document.createElement('div');
  box.className = 'lira-dialog-box';

  const iconWrap = document.createElement('div');
  iconWrap.className = `lira-dialog-icon lira-icon-${cfg.clave}`;
  iconWrap.appendChild(crearNodoIconoSVG(cfg.clave));
  box.appendChild(iconWrap);

  const msgEl = document.createElement('div');
  msgEl.className = 'lira-dialog-msg';
  msgEl.id = 'lira-dialog-msg';
  msgEl.textContent = cfg.texto;
  box.appendChild(msgEl);

  if (cfg.extraNode) box.appendChild(cfg.extraNode);

  const btnsEl = document.createElement('div');
  btnsEl.className = 'lira-dialog-btns';
  if (cfg.btnCancel) btnsEl.appendChild(cfg.btnCancel);
  btnsEl.appendChild(cfg.btnOk);
  box.appendChild(btnsEl);
  return box;
}

function registrarListenersDialogo<T>(
  overlay: HTMLElement,
  cfg: ConfigDialogoModal<T>,
  controller: AbortController,
  close: (result: T) => void
): void {
  const { signal } = controller;
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      close(cfg.valorCancel);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      e.stopPropagation();
      close(cfg.onEnter());
    }
  };
  const onBackdropClick = (e: MouseEvent) => {
    if (e.target === overlay) close(cfg.valorCancel);
  };

  cfg.btnOk.addEventListener('click', () => close(cfg.onAccept()), { once: true, signal });
  if (cfg.btnCancel) {
    cfg.btnCancel.addEventListener('click', () => close(cfg.valorCancel), { once: true, signal });
  }
  overlay.addEventListener('click', onBackdropClick, { signal });
  document.addEventListener('keydown', onKey, { capture: true, signal });
}

export function montarDialogoModalBase<T>(cfg: ConfigDialogoModal<T>): Promise<T> {
  return new Promise<T>((resolve) => {
    const overlay = obtenerOverlayDialogo();
    const previousActiveElement = document.activeElement;
    const box = construirCajaDialogo(cfg);

    overlay.replaceChildren(box);
    overlay.classList.add('activo');

    const controller = new AbortController();
    let cerrado = false;
    let focusTimer: ReturnType<typeof setTimeout> | null = null;

    const limpiar = () => {
      if (cerrado) return;
      cerrado = true;
      if (focusTimer !== null) {
        clearTimeout(focusTimer);
        timersActivos.delete(focusTimer);
        focusTimer = null;
      }
      controller.abort();
      overlay.classList.remove('activo');
      overlay.replaceChildren();
      if (cleanupsPorOverlay.get(overlay) === cancelarPorReemplazo) {
        cleanupsPorOverlay.delete(overlay);
      }
    };

    const close = (result: T) => {
      if (cerrado) return;
      limpiar();
      restaurarFoco(previousActiveElement);
      resolve(result);
    };

    const cancelarPorReemplazo = () => {
      limpiar();
      resolve(cfg.valorCancel);
    };

    cleanupsPorOverlay.set(overlay, cancelarPorReemplazo);
    registrarListenersDialogo(overlay, cfg, controller, close);

    focusTimer = setTimeout(() => {
      if (focusTimer !== null) timersActivos.delete(focusTimer);
      focusTimer = null;
      if (!cerrado) cfg.onFocus();
    }, cfg.focusDelayMs ?? 30);
    timersActivos.add(focusTimer);
  });
}

export function destruirDialogosDOM(): void {
  for (const timer of timersActivos) clearTimeout(timer);
  timersActivos.clear();
  if (typeof document === 'undefined') return;
  const overlay = document.getElementById('lira-dialog-overlay');
  const cleanup = overlay ? cleanupsPorOverlay.get(overlay) : undefined;
  if (cleanup) cleanup();
}
