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
