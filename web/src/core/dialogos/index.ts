import { registrarServiciosApp, tieneServicioApp } from '../appServices';
import { t } from '../../i18n';
import {
  crearBotonDialogo,
  crearNodoIconoSVG,
  destruirDialogosDOM,
  montarDialogoModalBase,
} from './dialogosDom';
import {
  construirMapaIconosDialogoSVG,
  escapeHtml,
  limpiarTextoEmoji,
  obtenerIconoDialogoSVG,
  resolverClaveIcono,
} from './dialogosPure';
import { CLAVES_DESTRUCTIVAS } from './iconosSvgData';
import type { ClaveIconoDialogo, DialogosCoreAPI } from './types';

export type * from './types';
export {
  construirMapaIconosDialogoSVG,
  escapeHtml,
  limpiarTextoEmoji,
  normalizarEmoji,
  obtenerIconoDialogoSVG,
  resolverClaveIcono,
} from './dialogosPure';

let instanciaDialogos: DialogosCoreAPI | null = null;

function resolverClaseOk(clave: ClaveIconoDialogo): string {
  return CLAVES_DESTRUCTIVAS.has(clave)
    ? 'lira-dialog-btn lira-dialog-btn-ok lira-dialog-btn-danger'
    : 'lira-dialog-btn lira-dialog-btn-ok';
}

function normalizarArgsAlerta(
  msg: string,
  icono?: string,
  iconoTercerArg?: string
): { mensajeCrudo: string; iconoSolicitado: string | undefined } {
  if (typeof iconoTercerArg === 'undefined') {
    return { mensajeCrudo: msg, iconoSolicitado: icono };
  }
  const titulo = String(msg ?? '').trim();
  const cuerpo = String(icono ?? '').trim();
  const mensajeCrudo = titulo && cuerpo ? `${titulo}\n\n${cuerpo}` : titulo || cuerpo;
  return { mensajeCrudo, iconoSolicitado: iconoTercerArg };
}

function obtenerOCrearToast(): HTMLElement {
  let toast = document.getElementById('ia-toast');
  if (!toast) {
    toast = document.createElement('div');
    toast.id = 'ia-toast';
    document.body.appendChild(toast);
  }
  toast.classList.add('lira-toast');
  toast.setAttribute('role', 'status');
  toast.setAttribute('aria-live', 'polite');
  return toast;
}

function crearCampoPrompt(valorPorDefecto: string): {
  inputWrap: HTMLDivElement;
  input: HTMLInputElement;
} {
  const inputWrap = document.createElement('div');
  inputWrap.className = 'lira-dialog-input-wrap';
  const input = document.createElement('input');
  input.type = 'text';
  input.className = 'lira-dialog-input';
  input.id = 'lira-dlg-input';
  input.value = String(valorPorDefecto ?? '');
  inputWrap.appendChild(input);
  return { inputWrap, input };
}

export function crearControladorDialogos(): DialogosCoreAPI {
  let toastTimer: ReturnType<typeof setTimeout> | null = null;

  const liraAlert = (msg: string, icono?: string, iconoTercerArg?: string): Promise<void> => {
    const { mensajeCrudo, iconoSolicitado } = normalizarArgsAlerta(msg, icono, iconoTercerArg);
    const { texto, clave: claveDetectada } = limpiarTextoEmoji(mensajeCrudo);
    const clave = resolverClaveIcono(iconoSolicitado || claveDetectada || 'info', 'info');
    const btnOk = crearBotonDialogo('lira-dlg-ok', resolverClaseOk(clave), t('btn-aceptar', 'Aceptar'));
    return montarDialogoModalBase<void>({
      clave,
      texto,
      btnOk,
      valorCancel: undefined,
      onAccept: () => undefined,
      onEnter: () => undefined,
      onFocus: () => { if (document.contains(btnOk)) btnOk.focus(); },
    });
  };

  const liraConfirm = (msg: string, icono?: string): Promise<boolean> => {
    const { texto, clave: claveDetectada } = limpiarTextoEmoji(msg);
    const clave = resolverClaveIcono(icono || claveDetectada || 'pregunta', 'pregunta');
    const btnCancel = crearBotonDialogo(
      'lira-dlg-cancel',
      'lira-dialog-btn lira-dialog-btn-cancel',
      t('btn-cancelar', 'Cancelar')
    );
    const btnOk = crearBotonDialogo('lira-dlg-ok', resolverClaseOk(clave), t('btn-si-continuar', 'Sí, continuar'));
    return montarDialogoModalBase<boolean>({
      clave,
      texto,
      btnCancel,
      btnOk,
      valorCancel: false,
      onAccept: () => true,
      onEnter: () => document.activeElement !== btnCancel,
      onFocus: () => { if (document.contains(btnOk)) btnOk.focus(); },
    });
  };

  const liraPrompt = (msg: string, valorPorDefecto = '', icono?: string): Promise<string | null> => {
    const { texto, clave: claveDetectada } = limpiarTextoEmoji(msg);
    const clave = resolverClaveIcono(icono || claveDetectada || 'editar', 'editar');
    const { inputWrap, input } = crearCampoPrompt(valorPorDefecto);
    const btnCancel = crearBotonDialogo(
      'lira-dlg-cancel',
      'lira-dialog-btn lira-dialog-btn-cancel',
      t('btn-cancelar', 'Cancelar')
    );
    const btnOk = crearBotonDialogo('lira-dlg-ok', 'lira-dialog-btn lira-dialog-btn-ok', t('btn-aceptar', 'Aceptar'));
    return montarDialogoModalBase<string | null>({
      clave,
      texto,
      extraNode: inputWrap,
      btnCancel,
      btnOk,
      valorCancel: null,
      focusDelayMs: 40,
      onAccept: () => input.value,
      onEnter: () => (document.activeElement === btnCancel ? null : input.value),
      onFocus: () => {
        if (!document.contains(input)) return;
        input.focus();
        input.select();
      },
    });
  };

  const mostrarToast = (mensaje: string, icono?: string, duracionMs = 2800): void => {
    const toast = obtenerOCrearToast();
    const { texto, clave: claveDetectada } = limpiarTextoEmoji(mensaje);
    const clave = resolverClaveIcono(icono || claveDetectada || 'info', 'info');
    const duracion = typeof duracionMs === 'number' && duracionMs > 0 ? duracionMs : 2800;

    const iconSpan = document.createElement('span');
    iconSpan.className = `lira-toast-icon lira-icon-${clave}`;
    iconSpan.replaceChildren(crearNodoIconoSVG(clave));

    const msgSpan = document.createElement('span');
    msgSpan.className = 'lira-toast-msg';
    msgSpan.textContent = texto;

    toast.replaceChildren(iconSpan, msgSpan);
    toast.dataset.tipo = clave;
    toast.classList.add('visible');

    if (toastTimer !== null) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastTimer = null;
      toast.classList.remove('visible');
    }, duracion);
  };

  const destroy = (): void => {
    if (toastTimer !== null) {
      clearTimeout(toastTimer);
      toastTimer = null;
    }
    destruirDialogosDOM();
    if (typeof document !== 'undefined') {
      document.getElementById('ia-toast')?.classList.remove('visible');
    }
    if (instanciaDialogos === api) instanciaDialogos = null;
  };

  const api: DialogosCoreAPI = {
    liraAlert,
    liraConfirm,
    liraPrompt,
    mostrarToast,
    obtenerIconoDialogoSVG,
    limpiarTextoEmoji,
    escapeHtml,
    destroy,
    dispose: destroy,
  };
  return api;
}

export function inicializarDialogos(): DialogosCoreAPI {
  if (instanciaDialogos) return instanciaDialogos;
  const api = crearControladorDialogos();
  instanciaDialogos = api;
  registrarServiciosApp({
    liraAlert: api.liraAlert,
    liraConfirm: api.liraConfirm,
    liraPrompt: api.liraPrompt,
    mostrarToast: api.mostrarToast,
    ICONOS_DIALOGO_SVG: construirMapaIconosDialogoSVG(),
    obtenerIconoDialogoSVG: api.obtenerIconoDialogoSVG,
    limpiarTextoEmoji: api.limpiarTextoEmoji,
    ...(!tieneServicioApp('escapeHtml') ? { escapeHtml: api.escapeHtml } : {}),
    ...(!tieneServicioApp('mostrarToastLira') ? { mostrarToastLira: api.mostrarToast } : {}),
  });
  return api;
}
