/* LiraLoud
 * Copyright 2026 José Pablo González Macías
 * Licensed under the Apache License, Version 2.0
 */

export interface RectBasico {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface VisorBounds {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export interface OpcionesHintVisor {
  pdfX: number;
  pdfY: number;
  anchoPdf: number;
  altoPdf: number;
  canvasRect: RectBasico;
  visorRect?: VisorBounds | null;
  offsetX: number;
  offsetY: number;
  minLeft?: number;
  minTop?: number;
}

export function calcularPosicionHintEnVisorPure(opts: OpcionesHintVisor): {
  left: number;
  top: number;
  visible: boolean;
} {
  const scaleX = opts.anchoPdf > 0 ? opts.canvasRect.width / opts.anchoPdf : 1;
  const scaleY = opts.altoPdf > 0 ? opts.canvasRect.height / opts.altoPdf : 1;
  const targetX = opts.canvasRect.left + opts.pdfX * scaleX;
  const targetY = opts.canvasRect.top + opts.pdfY * scaleY;

  let visible = true;
  if (opts.visorRect) {
    visible = (
      targetY >= opts.visorRect.top - 12
      && targetY <= opts.visorRect.bottom + 12
      && targetX >= opts.visorRect.left - 12
      && targetX <= opts.visorRect.right + 12
    );
  }

  const minLeft = opts.minLeft ?? 8;
  const minTop = opts.minTop ?? 8;
  return {
    left: Math.max(minLeft, Math.round(targetX - opts.offsetX)),
    top: Math.max(minTop, Math.round(targetY - opts.offsetY)),
    visible,
  };
}

export interface OpcionesDragHintVisor {
  pdfX0: number;
  pdfY0: number;
  pdfX1: number;
  pdfY1: number;
  anchoPdf: number;
  altoPdf: number;
  canvasRect: RectBasico;
  visorRect?: VisorBounds | null;
}

export function calcularRectDragHintEnVisorPure(opts: OpcionesDragHintVisor): {
  left: number;
  top: number;
  width: number;
  height: number;
  visible: boolean;
} {
  const scaleX = opts.anchoPdf > 0 ? opts.canvasRect.width / opts.anchoPdf : 1;
  const scaleY = opts.altoPdf > 0 ? opts.canvasRect.height / opts.altoPdf : 1;
  const x0 = opts.canvasRect.left + opts.pdfX0 * scaleX;
  const y0 = opts.canvasRect.top + opts.pdfY0 * scaleY;
  const x1 = opts.canvasRect.left + opts.pdfX1 * scaleX;
  const y1 = opts.canvasRect.top + opts.pdfY1 * scaleY;

  const left = Math.round(Math.min(x0, x1));
  const top = Math.round(Math.min(y0, y1));
  const width = Math.max(24, Math.round(Math.abs(x1 - x0)));
  const height = Math.max(24, Math.round(Math.abs(y1 - y0)));

  let visible = true;
  if (opts.visorRect) {
    visible = (
      top + height >= opts.visorRect.top - 12
      && top <= opts.visorRect.bottom + 12
      && left + width >= opts.visorRect.left - 12
      && left <= opts.visorRect.right + 12
    );
  }

  return { left, top, width, height, visible };
}

let listenerScrollActivo: (() => void) | null = null;
let rafScrollId: number | null = null;

export function desinstalarListenerScrollHintsTutorial(): void {
  if (rafScrollId !== null) {
    cancelAnimationFrame(rafScrollId);
    rafScrollId = null;
  }
  if (listenerScrollActivo) {
    document.removeEventListener('scroll', listenerScrollActivo, true);
    window.removeEventListener('scroll', listenerScrollActivo);
    listenerScrollActivo = null;
  }
}

export function instalarListenerScrollHintsTutorial(onReposition: () => void): void {
  desinstalarListenerScrollHintsTutorial();
  listenerScrollActivo = (): void => {
    if (rafScrollId !== null) return;
    rafScrollId = requestAnimationFrame(() => {
      rafScrollId = null;
      onReposition();
    });
  };
  document.addEventListener('scroll', listenerScrollActivo, { capture: true, passive: true });
  window.addEventListener('scroll', listenerScrollActivo, { passive: true });
}
