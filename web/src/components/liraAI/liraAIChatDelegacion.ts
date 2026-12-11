/* LiraLoud
 * Copyright 2026 José Pablo González Macías
 * Licensed under the Apache License, Version 2.0
 */

import { invocarServicioApp } from '../../core/appServices';

let delegacionChatRegistrada = false;

const ACCIONES_MSG_IA: Record<string, string> = {
  'escuchar-msg': 'liraToggleLecturaMensaje',
  'copiar-msg': 'liraCopiarTextoMensaje',
  'importar-msg': 'liraImportarMensajeANotas',
};

function despacharNavegacionFuente(btn: HTMLElement): void {
  const pag = Number.parseInt(btn.dataset.iaPag || '0', 10);
  const pagFin = btn.dataset.iaPagFin ? Number.parseInt(btn.dataset.iaPagFin, 10) : null;
  invocarServicioApp('liraNavegarYResaltarFuente', pag, btn.dataset.iaSnip || '', btn, pagFin);
}

function despacharAccionDelegadaIA(
  btn: HTMLElement,
  onToggleFuentes: (id: string) => void
): void {
  const accion = btn.dataset.iaAction || '';
  if (accion === 'toggle-fuentes' && btn.dataset.iaTarget) {
    onToggleFuentes(btn.dataset.iaTarget);
    return;
  }
  if (accion === 'navegar-fuente') {
    despacharNavegacionFuente(btn);
    return;
  }
  const servicioMsg = Object.prototype.hasOwnProperty.call(ACCIONES_MSG_IA, accion)
    ? ACCIONES_MSG_IA[accion]
    : undefined;
  if (servicioMsg && btn.dataset.iaMsg) {
    invocarServicioApp(servicioMsg, btn.dataset.iaMsg);
  }
}

export function asegurarDelegacionClicksChatIA(onToggleFuentes: (id: string) => void): void {
  if (delegacionChatRegistrada || typeof document === 'undefined') return;
  delegacionChatRegistrada = true;
  document.addEventListener('click', (ev) => {
    const target = ev.target instanceof Element ? ev.target.closest<HTMLElement>('[data-ia-action]') : null;
    if (target) despacharAccionDelegadaIA(target, onToggleFuentes);
  });
}
