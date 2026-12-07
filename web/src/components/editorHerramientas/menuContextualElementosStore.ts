import { atom } from 'nanostores';
import type { ElementoContextualPdf } from '../../compat/editorHerramientasLegacyTypes';
import { esTipoElementoContextualValido } from './menuContextualElementosPure';

export type SubmenuContextualId = 'rotar' | 'capas' | null;

export interface EstadoMenuContextualElementos {
  abierto: boolean;
  elemento: ElementoContextualPdf | null;
  clientX: number;
  clientY: number;
  submenuAbierto: SubmenuContextualId;
}

const ESTADO_INICIAL: EstadoMenuContextualElementos = {
  abierto: false,
  elemento: null,
  clientX: 0,
  clientY: 0,
  submenuAbierto: null,
};

export const $menuCtxElementos = atom<EstadoMenuContextualElementos>(ESTADO_INICIAL);

export function abrirMenuContextualElemento(
  elemento: ElementoContextualPdf,
  clientX: number,
  clientY: number
): void {
  if (!elemento || !esTipoElementoContextualValido(elemento.tipo)) return;
  $menuCtxElementos.set({
    abierto: true,
    elemento,
    clientX,
    clientY,
    submenuAbierto: null,
  });
}

export function cerrarMenuContextualElementos(): void {
  $menuCtxElementos.set({
    abierto: false,
    elemento: null,
    clientX: 0,
    clientY: 0,
    submenuAbierto: null,
  });
}

export function obtenerElementoContextualActual(): ElementoContextualPdf | null {
  return $menuCtxElementos.get().elemento;
}

export function alternarSubmenuContextual(id: Exclude<SubmenuContextualId, null>): void {
  const actual = $menuCtxElementos.get();
  $menuCtxElementos.set({
    ...actual,
    submenuAbierto: actual.submenuAbierto === id ? null : id,
  });
}

export function establecerSubmenuContextual(id: SubmenuContextualId): void {
  const actual = $menuCtxElementos.get();
  if (actual.submenuAbierto === id) return;
  $menuCtxElementos.set({
    ...actual,
    submenuAbierto: id,
  });
}
