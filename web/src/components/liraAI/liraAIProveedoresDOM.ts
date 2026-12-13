import {
  $estadoModelosCloud,
  $estadoTestCloud,
  $modelosCloudLista,
} from './liraAIState';
import type {
  ModeloCloudItem,
  ProveedorCloudId,
} from './types';

export function leerValorInputDOM(id: string): string {
  const el = document.getElementById(id);
  if (el instanceof HTMLInputElement || el instanceof HTMLSelectElement) {
    return el.value.trim();
  }
  return '';
}

export function limpiarEstadosCloudDOM(): void {
  $estadoTestCloud.set({ tono: 'neutral', texto: '' });
  $estadoModelosCloud.set({ tono: 'neutral', texto: '' });
}

function construirListaModelosSelect(
  modelosBase: ModeloCloudItem[],
  modeloGuardado: string
): ModeloCloudItem[] {
  const lista = [...modelosBase];
  const yaExiste = lista.some((m) => m.id === modeloGuardado);
  if (modeloGuardado && !yaExiste) {
    lista.unshift({
      id: modeloGuardado,
      nombre: `${modeloGuardado} (Guardado / Personalizado)`,
    });
  }
  return lista;
}

export function poblarSelectModelosCloudDOM(
  modelosBase: ModeloCloudItem[],
  modeloGuardado: string,
  fallbackPrimero: boolean,
  onFallbackModelo: (prov: ProveedorCloudId, modeloId: string) => void,
  prov: ProveedorCloudId
): void {
  const lista = construirListaModelosSelect(modelosBase, modeloGuardado);
  $modelosCloudLista.set(lista);

  const matchFound = lista.some((m) => m.id === modeloGuardado);
  if (!matchFound && fallbackPrimero && lista.length > 0) {
    onFallbackModelo(prov, lista[0].id);
  }
}

export function insertarOpcionCustomSelectCloud(nuevo: string): void {
  const actual = $modelosCloudLista.get();
  if (!actual.some((m) => m.id === nuevo)) {
    $modelosCloudLista.set([
      { id: nuevo, nombre: `${nuevo} (Personalizado)` },
      ...actual,
    ]);
  }
}

export function restaurarSelectModeloCloudDOM(valor: string): void {
  const sel = document.getElementById('sel-ia-modelo-cloud');
  if (sel instanceof HTMLSelectElement) {
    sel.value = valor;
  }
}

export function setEstadoTestCloudUI(
  tono: 'info' | 'exito' | 'advertencia' | 'error' | 'neutral',
  _color: string,
  texto: string,
  _negrita = true
): void {
  $estadoTestCloud.set({ tono, texto });
}

export function setEstadoModelosCloudUI(
  tono: 'info' | 'exito' | 'advertencia' | 'error' | 'neutral',
  _color: string,
  texto: string,
  _negrita = false
): void {
  $estadoModelosCloud.set({ tono, texto });
}
