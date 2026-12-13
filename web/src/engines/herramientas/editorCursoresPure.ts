export const MAPA_CURSORES_EDITOR: Record<string, string> = {
  navegacion: 'default', figura: 'crosshair', mover: 'grab',
  borde: 'move', arrastrando: 'grabbing', texto: 'text',
};

export const MAPA_CLASES_MODO_EDITOR: Record<string, string> = {
  figura: 'editor-modo-figura', texto: 'editor-modo-texto', mover: 'editor-modo-mover',
};

export const MAPA_CURSORES_HANDLE: Record<string, string> = {
  nw: 'nwse-resize', se: 'nwse-resize', ne: 'nesw-resize', sw: 'nesw-resize',
  n: 'ns-resize', s: 'ns-resize', e: 'ew-resize', w: 'ew-resize',
};

export const CLASES_RESIZE: ReadonlyArray<string> = [
  'editor-redimensionando-nwse', 'editor-redimensionando-nesw',
  'editor-redimensionando-ns', 'editor-redimensionando-ew',
];

export interface RectBordeSimple { left: number; right: number; top: number; bottom: number; }

export function resolverCursorEditor(herramienta: string): string {
  return MAPA_CURSORES_EDITOR[herramienta] || 'default';
}

export function resolverCursorHandle(dir: string): string {
  return MAPA_CURSORES_HANDLE[dir] || 'default';
}

export function estaEnBordeElemento(
  clientX: number,
  clientY: number,
  rect: RectBordeSimple | null | undefined,
  margen = 8
): boolean {
  if (!rect || typeof clientX !== 'number' || typeof clientY !== 'number') return false;
  const m = Math.max(2, Number(margen) || 8);
  return (
    clientX <= rect.left + m || clientX >= rect.right - m ||
    clientY <= rect.top + m || clientY >= rect.bottom - m
  );
}

export function resolverCursorElementoEditable(
  clientX: number,
  clientY: number,
  rect: RectBordeSimple | null | undefined,
  margen = 8,
  cursorInterior = 'text'
): string {
  return estaEnBordeElemento(clientX, clientY, rect, margen) ? 'move' : cursorInterior;
}
