import {
  $estadoModelosCloud,
  $estadoTestCloud,
  $modelosCloudLista,
  $modoSalidaIA,
} from './liraAIState';
import type {
  ModeloCloudItem,
  ProveedorCloudId,
  ProveedorCloudInfo,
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
  const testStatus = document.getElementById('ia-cloud-test-status');
  if (testStatus) testStatus.innerHTML = '';
  const lblInfo = document.getElementById('lbl-info-modelos-cloud');
  if (lblInfo) lblInfo.innerHTML = '';
}

export function alternarTarjetasProveedorDOM(esOllama: boolean): void {
  const cardLocal = document.getElementById('ia-card-local-ollama');
  const cardCloud = document.getElementById('ia-card-cloud-config');
  const accionesOllama = document.getElementById('ollama-acciones-locales');
  if (cardLocal) cardLocal.style.display = esOllama ? 'block' : 'none';
  if (cardCloud) cardCloud.style.display = esOllama ? 'none' : 'block';
  if (accionesOllama) accionesOllama.style.display = esOllama ? 'flex' : 'none';
}

export function sincronizarSelectProveedorDOM(proveedor: string): void {
  const sel = document.getElementById('sel-ia-proveedor');
  if (sel instanceof HTMLSelectElement && sel.value !== proveedor) {
    sel.value = proveedor;
  }
}

export function sincronizarSelectsModoSalidaDOM(): void {
  const modo = $modoSalidaIA.get();
  const selects = document.querySelectorAll(
    '.sel-ia-modo-salida, #sel-ia-modo-salida, #sel-ia-modo-salida-config'
  );
  selects.forEach((s) => {
    if (s instanceof HTMLSelectElement && s.value !== modo) {
      s.value = modo;
    }
  });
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

function crearOptionElement(
  value: string,
  text: string,
  selected: boolean
): HTMLOptionElement {
  const opt = document.createElement('option');
  opt.value = value;
  opt.text = text;
  opt.selected = selected;
  return opt;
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

  const sel = document.getElementById('sel-ia-modelo-cloud');
  if (!(sel instanceof HTMLSelectElement)) return;

  sel.innerHTML = '';
  let matchFound = false;
  for (const m of lista) {
    const esMatch = m.id === modeloGuardado;
    if (esMatch) matchFound = true;
    sel.appendChild(crearOptionElement(m.id, m.nombre || m.id, esMatch));
  }
  sel.appendChild(
    crearOptionElement('__custom_model_prompt__', '✍️ Escribir otro modelo...', false)
  );

  if (matchFound) {
    sel.value = modeloGuardado;
    return;
  }
  if (fallbackPrimero && lista.length > 0) {
    sel.value = lista[0].id;
    onFallbackModelo(prov, lista[0].id);
  }
}

export function insertarOpcionCustomSelectCloud(nuevo: string): void {
  const sel = document.getElementById('sel-ia-modelo-cloud');
  if (!(sel instanceof HTMLSelectElement)) return;
  const existe = Array.from(sel.options).some((o) => o.value === nuevo);
  if (!existe) {
    sel.insertBefore(
      crearOptionElement(nuevo, `${nuevo} (Personalizado)`, false),
      sel.firstChild
    );
  }
  sel.value = nuevo;
}

export function restaurarSelectModeloCloudDOM(valor: string): void {
  const sel = document.getElementById('sel-ia-modelo-cloud');
  if (sel instanceof HTMLSelectElement) {
    sel.value = valor;
  }
}

export function actualizarMetaTarjetaCloudDOM(
  info: ProveedorCloudInfo,
  key: string
): void {
  const cardTitle = document.getElementById('ia-cloud-card-title');
  const btnObtenerKey = document.getElementById('btn-ia-obtener-key');
  const txtApiKey = document.getElementById('txt-ia-api-key');

  if (cardTitle) cardTitle.innerText = info.cardTitulo;
  if (btnObtenerKey) {
    btnObtenerKey.innerText = info.linkTexto;
    btnObtenerKey.title = `Abrir consola oficial de ${info.nombre}`;
  }
  if (txtApiKey instanceof HTMLInputElement) {
    txtApiKey.placeholder = info.placeholder;
    txtApiKey.value = key;
  }
}

export function setEstadoTestCloudUI(
  tono: 'info' | 'exito' | 'advertencia' | 'error' | 'neutral',
  color: string,
  texto: string,
  negrita = true
): void {
  $estadoTestCloud.set({ tono, texto });
  const testStatus = document.getElementById('ia-cloud-test-status');
  if (!testStatus) return;
  testStatus.innerHTML = '';
  const span = document.createElement('span');
  span.style.color = color;
  if (negrita) span.style.fontWeight = '600';
  span.textContent = texto;
  testStatus.appendChild(span);
}

export function setEstadoModelosCloudUI(
  tono: 'info' | 'exito' | 'advertencia' | 'error' | 'neutral',
  color: string,
  texto: string,
  negrita = false
): void {
  $estadoModelosCloud.set({ tono, texto });
  const lblInfo = document.getElementById('lbl-info-modelos-cloud');
  if (!lblInfo) return;
  lblInfo.innerHTML = '';
  const span = document.createElement('span');
  span.style.color = color;
  if (negrita) span.style.fontWeight = '600';
  span.textContent = texto;
  lblInfo.appendChild(span);
}

export function setBotonEstadoDOM(
  btnId: string,
  disabled: boolean,
  texto: string
): void {
  const btn = document.getElementById(btnId);
  if (btn instanceof HTMLButtonElement) {
    btn.disabled = disabled;
    btn.innerText = texto;
  }
}
