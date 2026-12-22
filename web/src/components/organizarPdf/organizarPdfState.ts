import { atom } from 'nanostores';

export const $organizarPdfAbierto = atom<boolean>(false);

export function abrirModalOrganizarPdf(): void {
  $organizarPdfAbierto.set(true);
}

export function cerrarModalOrganizarPdf(): void {
  $organizarPdfAbierto.set(false);
}
