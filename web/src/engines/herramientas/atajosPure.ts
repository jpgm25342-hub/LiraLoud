export interface EventoTecladoCombo {
  ctrlKey: boolean;
  altKey: boolean;
  shiftKey: boolean;
  key: string;
}

interface EditableTargetLike {
  tagName?: string;
  isContentEditable?: boolean;
  getAttribute?: (name: string) => string | null;
  closest?: (selector: string) => unknown;
}

const TECLAS_MODIFICADORAS = new Set(['Control', 'Alt', 'Shift']);

function tieneContentEditableAncestro(el: EditableTargetLike): boolean {
  const attr = typeof el.getAttribute === 'function' ? el.getAttribute('contenteditable') : null;
  if (attr === 'true') return true;
  return typeof el.closest === 'function' && Boolean(el.closest('[contenteditable="true"]'));
}

export function esElementoEditableTeclado(target: EventTarget | null): boolean {
  if (!target || typeof target !== 'object') return false;
  const el = target as EditableTargetLike;
  if (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable) return true;
  return tieneContentEditableAncestro(el);
}

export function construirComboTeclado(ev: EventoTecladoCombo): string {
  const combo: string[] = [];
  if (ev.ctrlKey) combo.push('control');
  if (ev.altKey) combo.push('alt');
  if (ev.shiftKey) combo.push('shift');
  if (ev.key && !TECLAS_MODIFICADORAS.has(ev.key)) {
    combo.push(ev.key.toLowerCase());
  }
  return combo.join('+');
}

export function esAtajoBloqueadoEnCambioPagina(
  pulsado: string,
  misAtajos: Record<string, string | undefined>,
  bloqueo: boolean
): boolean {
  if (!bloqueo || !pulsado) return false;
  const bloqueados = [
    misAtajos.play_pause,
    misAtajos.prev_page,
    misAtajos.next_page,
    misAtajos.prev_sentence,
    misAtajos.next_sentence,
  ];
  return bloqueados.includes(pulsado);
}
