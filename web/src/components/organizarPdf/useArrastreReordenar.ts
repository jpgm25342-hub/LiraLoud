import { useCallback, useEffect, useRef, useState } from 'preact/hooks';
import { calcularIndiceDestinoArrastre } from './organizarPdfPure';

export type EjeArrastre = 'horizontal' | 'vertical';
export type LadoDrop = 'antes' | 'despues';

export interface EstadoArrastreVisual {
  desdeIdx: number;
  initX: number;
  initY: number;
  width: number;
  height: number;
}

export interface OpcionesUseArrastreReordenar {
  eje: EjeArrastre;
  deshabilitado: boolean;
  total: number;
  onReordenar: (desde: number, hacia: number) => void;
}

interface TarjetaRectCache {
  idx: number;
  el: HTMLElement;
  left: number;
  right: number;
  top: number;
  bottom: number;
}

interface DatosArrastreInterno {
  desdeIdx: number;
  startX: number;
  startY: number;
  lastX: number;
  lastY: number;
  offsetX: number;
  offsetY: number;
  width: number;
  height: number;
  grupo: string;
  activo: boolean;
  sobreIdx: number | null;
  lado: LadoDrop | null;
  contenedorScroll: HTMLElement | null;
  contenedorRect: { top: number; bottom: number } | null;
  scrollTopActual: number;
  modalEl: HTMLElement | null;
  origenEl: HTMLElement;
  sobreEl: HTMLElement | null;
  claseDropActual: string | null;
  rects: TarjetaRectCache[];
  rafId: number | null;
}

function esObjetivoInteractivo(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null;
  return Boolean(el?.closest('button, a, input, select, textarea'));
}

function capturarRectsGrupo(
  grupo: string,
  baseScrollTop: number
): TarjetaRectCache[] {
  const selector = grupo
    ? `[data-org-drag-grupo="${grupo}"][data-org-drag-idx]`
    : '[data-org-drag-idx]';
  const nodos = document.querySelectorAll<HTMLElement>(selector);
  const lista: TarjetaRectCache[] = [];
  for (let i = 0; i < nodos.length; i += 1) {
    const el = nodos[i];
    const rawIdx = el.getAttribute('data-org-drag-idx');
    const idx = rawIdx !== null ? Number(rawIdx) : NaN;
    if (!Number.isInteger(idx)) continue;
    const r = el.getBoundingClientRect();
    lista.push({
      idx,
      el,
      left: r.left,
      right: r.right,
      top: r.top + baseScrollTop,
      bottom: r.bottom + baseScrollTop,
    });
  }
  return lista;
}

function detectarDestinoDesdeCache(
  clientX: number,
  clientY: number,
  scrollTopActual: number,
  eje: EjeArrastre,
  rects: TarjetaRectCache[]
): { sobreIdx: number; lado: LadoDrop; el: HTMLElement } | null {
  const yContenido = clientY + scrollTopActual;
  for (let i = 0; i < rects.length; i += 1) {
    const item = rects[i];
    if (
      clientX >= item.left &&
      clientX <= item.right &&
      yContenido >= item.top &&
      yContenido <= item.bottom
    ) {
      const lado: LadoDrop =
        eje === 'horizontal'
          ? clientX < (item.left + item.right) * 0.5
            ? 'antes'
            : 'despues'
          : yContenido < (item.top + item.bottom) * 0.5
            ? 'antes'
            : 'despues';
      return { sobreIdx: item.idx, lado, el: item.el };
    }
  }
  return null;
}

function claseIndicadorDrop(eje: EjeArrastre, lado: LadoDrop): string {
  if (eje === 'horizontal') {
    return lado === 'antes' ? 'is-drop-left' : 'is-drop-right';
  }
  return lado === 'antes' ? 'is-drop-top' : 'is-drop-bottom';
}

function limpiarClasesArrastre(d: DatosArrastreInterno): void {
  d.origenEl.classList.remove('is-dragging');
  if (d.sobreEl && d.claseDropActual) {
    d.sobreEl.classList.remove(d.claseDropActual);
  }
  d.sobreEl = null;
  d.claseDropActual = null;
  d.modalEl?.classList.remove('org-dragging');
}

export function useArrastreReordenar({
  eje,
  deshabilitado,
  total,
  onReordenar,
}: OpcionesUseArrastreReordenar) {
  const [arrastreActivo, setArrastreActivo] = useState<EstadoArrastreVisual | null>(null);
  const ghostRef = useRef<HTMLDivElement | null>(null);
  const datosRef = useRef<DatosArrastreInterno | null>(null);
  const limpiarRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    return () => {
      limpiarRef.current?.();
      if (datosRef.current) {
        limpiarClasesArrastre(datosRef.current);
        datosRef.current = null;
      }
    };
  }, []);

  const iniciarArrastre = useCallback(
    (idx: number, e: PointerEvent) => {
      if (deshabilitado || e.button !== 0 || esObjetivoInteractivo(e.target)) {
        return;
      }
      const tarjeta = e.currentTarget as HTMLElement | null;
      if (!tarjeta) return;

      const rect = tarjeta.getBoundingClientRect();
      const grupo = tarjeta.getAttribute('data-org-drag-grupo') || '';
      const contenedorScroll = tarjeta.closest(
        '.org-paginas-grid, .org-lista-pdfs, .org-modal-cuerpo'
      ) as HTMLElement | null;
      const modalEl = tarjeta.closest('#modal-organizar-pdf') as HTMLElement | null;

      datosRef.current = {
        desdeIdx: idx,
        startX: e.clientX,
        startY: e.clientY,
        lastX: e.clientX,
        lastY: e.clientY,
        offsetX: e.clientX - rect.left,
        offsetY: e.clientY - rect.top,
        width: rect.width,
        height: rect.height,
        grupo,
        activo: false,
        sobreIdx: null,
        lado: null,
        contenedorScroll,
        contenedorRect: null,
        scrollTopActual: contenedorScroll ? contenedorScroll.scrollTop : 0,
        modalEl,
        origenEl: tarjeta,
        sobreEl: null,
        claseDropActual: null,
        rects: [],
        rafId: null,
      };

      const manejarScroll = () => {
        const d = datosRef.current;
        if (d?.contenedorScroll) {
          d.scrollTopActual = d.contenedorScroll.scrollTop;
        }
      };

      const actualizarFrame = () => {
        const d = datosRef.current;
        if (!d) return;
        d.rafId = null;

        const ghost = ghostRef.current;
        if (ghost) {
          ghost.style.transform = `translate3d(${d.lastX - d.offsetX}px, ${d.lastY - d.offsetY}px, 0)`;
        }

        if (d.contenedorScroll && d.contenedorRect) {
          const umbral = 56;
          if (d.lastY < d.contenedorRect.top + umbral) {
            d.contenedorScroll.scrollTop -= 12;
            d.scrollTopActual = d.contenedorScroll.scrollTop;
          } else if (d.lastY > d.contenedorRect.bottom - umbral) {
            d.contenedorScroll.scrollTop += 12;
            d.scrollTopActual = d.contenedorScroll.scrollTop;
          }
        }

        const destino = detectarDestinoDesdeCache(
          d.lastX,
          d.lastY,
          d.scrollTopActual,
          eje,
          d.rects
        );
        const nuevoSobre = destino ? destino.sobreIdx : null;
        const nuevoLado = destino ? destino.lado : null;

        if (nuevoSobre !== d.sobreIdx || nuevoLado !== d.lado) {
          if (d.sobreEl && d.claseDropActual) {
            d.sobreEl.classList.remove(d.claseDropActual);
          }
          d.sobreIdx = nuevoSobre;
          d.lado = nuevoLado;
          if (destino && destino.sobreIdx !== d.desdeIdx) {
            const cls = claseIndicadorDrop(eje, destino.lado);
            destino.el.classList.add(cls);
            d.sobreEl = destino.el;
            d.claseDropActual = cls;
          } else {
            d.sobreEl = null;
            d.claseDropActual = null;
          }
        }
      };

      const manejarMove = (ev: PointerEvent) => {
        const d = datosRef.current;
        if (!d) return;
        d.lastX = ev.clientX;
        d.lastY = ev.clientY;

        if (!d.activo) {
          if (Math.hypot(ev.clientX - d.startX, ev.clientY - d.startY) <= 6) return;
          d.activo = true;
          d.scrollTopActual = d.contenedorScroll ? d.contenedorScroll.scrollTop : 0;
          if (d.contenedorScroll) {
            const cr = d.contenedorScroll.getBoundingClientRect();
            d.contenedorRect = { top: cr.top, bottom: cr.bottom };
            d.contenedorScroll.addEventListener('scroll', manejarScroll, { passive: true });
          }
          d.rects = capturarRectsGrupo(d.grupo, d.scrollTopActual);
          d.modalEl?.classList.add('org-dragging');
          d.origenEl.classList.add('is-dragging');
          setArrastreActivo({
            desdeIdx: d.desdeIdx,
            initX: ev.clientX - d.offsetX,
            initY: ev.clientY - d.offsetY,
            width: d.width,
            height: d.height,
          });
        }

        if (d.rafId === null) {
          d.rafId = requestAnimationFrame(actualizarFrame);
        }
      };

      const finalizar = () => {
        limpiarRef.current?.();
        const d = datosRef.current;
        datosRef.current = null;
        if (d) {
          if (d.rafId !== null) {
            cancelAnimationFrame(d.rafId);
            d.rafId = null;
          }
          limpiarClasesArrastre(d);
        }
        setArrastreActivo(null);
        if (d?.activo) {
          const destinoFinal = detectarDestinoDesdeCache(
            d.lastX,
            d.lastY,
            d.scrollTopActual,
            eje,
            d.rects
          );
          const sobreFinal = destinoFinal ? destinoFinal.sobreIdx : d.sobreIdx;
          const ladoFinal = destinoFinal ? destinoFinal.lado : d.lado;
          if (sobreFinal !== null && ladoFinal !== null) {
            const destino = calcularIndiceDestinoArrastre(d.desdeIdx, sobreFinal, ladoFinal, total);
            if (destino !== d.desdeIdx) {
              onReordenar(d.desdeIdx, destino);
            }
          }
        }
      };

      limpiarRef.current = () => {
        window.removeEventListener('pointermove', manejarMove);
        window.removeEventListener('pointerup', finalizar);
        window.removeEventListener('pointercancel', finalizar);
        datosRef.current?.contenedorScroll?.removeEventListener('scroll', manejarScroll);
        limpiarRef.current = null;
      };

      window.addEventListener('pointermove', manejarMove, { passive: true });
      window.addEventListener('pointerup', finalizar);
      window.addEventListener('pointercancel', finalizar);
    },
    [deshabilitado, eje, onReordenar, total]
  );

  return { arrastreActivo, ghostRef, iniciarArrastre };
}
