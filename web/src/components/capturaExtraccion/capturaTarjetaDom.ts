import { irAPaginaCapturaLegacy, leerCapturaWindow } from '../../core/runtime/capturaRuntime';
import type { CapturaExtraccionItem } from '../../core/runtime/capturaTypes';
import {
  formatearEtiquetaPaginaCaptura, generarSvgFallbackMiniatura,
  normalizarTituloCaptura, resolverSrcImagenCapturaPure,
} from './capturaExtraccionPure';

const SVG_NS = 'http://www.w3.org/2000/svg';

export interface AccionesTarjetaCaptura {
  onVer: (imgSrc: string, titulo?: string, pagina?: number) => void;
  onCopiar: (dataUrl: string) => Promise<void>;
  onEliminar: (idCaptura: string) => Promise<void>;
}

function crearIconoCamaraTarjeta(): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, 'svg');
  for (const [k, v] of [
    ['width', '13'], ['height', '13'], ['viewBox', '0 0 24 24'], ['fill', 'none'], ['stroke', 'currentColor'],
    ['stroke-width', '2'], ['stroke-linecap', 'round'], ['stroke-linejoin', 'round'], ['aria-hidden', 'true'],
  ]) svg.setAttribute(k, v);
  Object.assign(svg.style, { verticalAlign: '-1px', marginRight: '4px', display: 'inline-block' });
  const path = document.createElementNS(SVG_NS, 'path');
  path.setAttribute('d', 'M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z');
  const circle = document.createElementNS(SVG_NS, 'circle');
  circle.setAttribute('cx', '12'); circle.setAttribute('cy', '13'); circle.setAttribute('r', '4');
  svg.append(path, circle);
  return svg;
}

function crearFallbackMiniatura(): string {
  const genDemo = leerCapturaWindow()?.generarMiniaturaDiagramaDemo;
  return typeof genDemo === 'function' ? genDemo() : generarSvgFallbackMiniatura();
}

function resolverAcciones(acciones?: AccionesTarjetaCaptura): AccionesTarjetaCaptura {
  if (acciones) return acciones;
  return {
    onVer: (src, tit, pag) => leerCapturaWindow()?.abrirModalVerCaptura?.(src, tit, pag),
    onCopiar: async (src) => { await leerCapturaWindow()?.copiarImagenPortapapeles?.(src); },
    onEliminar: async (id) => { await leerCapturaWindow()?.eliminarCaptura?.(id); },
  };
}

function crearHeaderTarjeta(item: CapturaExtraccionItem, onEliminar: (id: string) => Promise<void>): HTMLDivElement {
  const headerDiv = document.createElement('div');
  Object.assign(headerDiv.style, { display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' });
  const titleDiv = document.createElement('div');
  Object.assign(titleDiv.style, { fontWeight: '600', fontSize: '12px', color: 'var(--ui-ink)', lineHeight: '1.3' });
  titleDiv.append(crearIconoCamaraTarjeta(), document.createTextNode(normalizarTituloCaptura(item.titulo, 'Captura')));

  const deleteBtn = document.createElement('button');
  deleteBtn.type = 'button';
  deleteBtn.className = 'capture-delete-btn';
  deleteBtn.textContent = '×';
  deleteBtn.title = 'Eliminar captura';
  Object.assign(deleteBtn.style, { background: 'none', border: 'none', color: 'var(--ui-ink-muted)', cursor: 'pointer', fontSize: '13px', padding: '0 4px' });
  deleteBtn.onmouseover = () => { deleteBtn.style.color = 'var(--ui-danger)'; };
  deleteBtn.onmouseout = () => { deleteBtn.style.color = 'var(--ui-ink-muted)'; };
  deleteBtn.onclick = (e: MouseEvent) => { e.stopPropagation(); void onEliminar(item.id); };
  headerDiv.append(titleDiv, deleteBtn);
  return headerDiv;
}

function crearImagenTarjeta(
  item: CapturaExtraccionItem, srcImagen: string, onVer: AccionesTarjetaCaptura['onVer']
): HTMLDivElement {
  const imgWrapper = document.createElement('div');
  Object.assign(imgWrapper.style, {
    width: '100%', maxHeight: '160px', overflow: 'hidden', borderRadius: '4px', border: '1px solid var(--ui-border)',
    cursor: 'zoom-in', background: 'var(--ui-elevated)', display: 'flex', justifyContent: 'center', alignItems: 'center',
  });
  const img = document.createElement('img');
  img.src = srcImagen;
  img.alt = normalizarTituloCaptura(item.titulo, 'Captura');
  img.onerror = () => { img.onerror = null; img.src = crearFallbackMiniatura(); };
  Object.assign(img.style, { maxWidth: '100%', maxHeight: '160px', objectFit: 'contain', display: 'block' });
  imgWrapper.onclick = (e: MouseEvent) => { e.stopPropagation(); onVer(srcImagen, item.titulo, item.pagina); };
  imgWrapper.appendChild(img);
  return imgWrapper;
}

function crearFooterTarjeta(
  item: CapturaExtraccionItem, srcImagen: string, onCopiar: AccionesTarjetaCaptura['onCopiar']
): HTMLDivElement {
  const footerDiv = document.createElement('div');
  Object.assign(footerDiv.style, { display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '11px', color: 'var(--ui-ink-muted)' });
  const pageSpan = document.createElement('span');
  pageSpan.textContent = formatearEtiquetaPaginaCaptura(item.pagina, 'Pág.');
  Object.assign(pageSpan.style, { cursor: 'pointer', textDecoration: 'underline' });
  pageSpan.title = 'Ir a esta página';
  pageSpan.onclick = (e: MouseEvent) => { e.stopPropagation(); irAPaginaCapturaLegacy(item.pagina); };

  const actionDiv = document.createElement('div');
  Object.assign(actionDiv.style, { display: 'flex', gap: '6px' });
  const copyBtn = document.createElement('button');
  copyBtn.type = 'button';
  copyBtn.className = 'capture-copy-btn';
  copyBtn.textContent = 'Copiar';
  copyBtn.title = 'Copiar imagen al portapapeles';
  Object.assign(copyBtn.style, {
    border: '1px solid var(--ui-border)', background: 'var(--ui-subcard)', color: 'var(--ui-ink)',
    borderRadius: '4px', padding: '2px 8px', fontSize: '11px', cursor: 'pointer',
  });
  copyBtn.onclick = async (e: MouseEvent) => {
    e.stopPropagation(); await onCopiar(srcImagen);
    copyBtn.textContent = '¡Copiada!'; setTimeout(() => { copyBtn.textContent = 'Copiar'; }, 2000);
  };
  actionDiv.appendChild(copyBtn);
  footerDiv.append(pageSpan, actionDiv);
  return footerDiv;
}

export function renderizarTarjetaCaptura(
  item: CapturaExtraccionItem, contenedor: HTMLElement, acciones?: AccionesTarjetaCaptura
): void {
  const resolved = resolverAcciones(acciones);
  const srcImagen = resolverSrcImagenCapturaPure(item);
  const card = document.createElement('div');
  card.id = `card_${item.id}`;
  card.className = 'text-card capture-card tarjeta-extraccion tarjeta-captura';
  card.dataset.tipo = 'captura';
  card.dataset.id = String(item.id ?? '');
  card.dataset.page = typeof item.pagina === 'number' ? String(item.pagina + 1) : '';
  card.dataset.color = '#3498DB';
  Object.assign(card.style, {
    borderColor: 'var(--ui-accent-warm)', borderLeftWidth: '4px', background: 'var(--ui-card)', padding: '10px 12px',
    borderRadius: '6px', boxShadow: '0 2px 5px rgba(0,0,0,0.04)', display: 'flex', flexDirection: 'column', gap: '8px',
  });
  card.append(
    crearHeaderTarjeta(item, resolved.onEliminar),
    crearImagenTarjeta(item, srcImagen, resolved.onVer),
    crearFooterTarjeta(item, srcImagen, resolved.onCopiar)
  );
  contenedor.appendChild(card);
}
