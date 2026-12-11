import { atom } from 'nanostores';
import {
  leerEstadoVisorPdfLegacy,
  leerNombreLibroActivoLegacy,
  obtenerTextoMensajeLegacy,
  notificarNotasActualizadasLegacy,
} from '../../core/runtime/liraAIRuntime';
import { leerRutaNotasPersonalizadaLegacy } from '../../core/runtime/uiRuntimeOps';
import type { NotaItem } from '../../types/bridge';
import { mostrarToastLira } from './liraAICitasNav';
import { ejecutarSolicitudPersonalizada } from './liraAISolicitudesStore';
import type { PromptPersonalizadoIA } from './types';

export const $promptsPersonalizados = atom<PromptPersonalizadoIA[]>([]);
export const $promptEditandoIdx = atom<number>(-1);

function normalizarListaPrompts(raw: unknown): PromptPersonalizadoIA[] {
  if (!Array.isArray(raw)) return [];
  const salida: PromptPersonalizadoIA[] = [];
  for (const item of raw) {
    if (typeof item === 'object' && item !== null) {
      const rec = item as Record<string, unknown>;
      const prompt = typeof rec.prompt === 'string' ? rec.prompt : '';
      if (prompt) {
        salida.push({
          titulo: typeof rec.titulo === 'string' ? rec.titulo : '',
          prompt,
        });
      }
    }
  }
  return salida;
}

export function renderizarPromptsPersonalizadosDOM(): void {
  // Lista de prompts renderizada declarativamente por ListaPromptsGuardados en LiraAISolicitudesTab.tsx
}

export async function cargarPromptsPersonalizados(): Promise<void> {
  if (typeof window !== 'undefined') {
    const rpc = window.eel?.cargar_prompts_personalizados;
    if (typeof rpc === 'function') {
      try {
        const lista = await rpc()();
        $promptsPersonalizados.set(normalizarListaPrompts(lista));
      } catch {
        $promptsPersonalizados.set([]);
      }
    }
  }
  renderizarPromptsPersonalizadosDOM();
}

async function persistirPromptsBackend(lista: PromptPersonalizadoIA[]): Promise<void> {
  if (typeof window === 'undefined') return;
  const rpc = window.eel?.guardar_prompts_personalizados;
  if (typeof rpc === 'function') {
    const payload = lista.map((p) => ({ titulo: p.titulo, prompt: p.prompt }));
    await rpc(payload)();
  }
}

function leerCamposPromptDOM(): { titulo: string; prompt: string } {
  const titEl = document.getElementById('ia-prompt-titulo');
  const txtEl = document.getElementById('ia-input-solicitud-custom');
  const titulo = titEl instanceof HTMLInputElement ? titEl.value.trim() : '';
  const prompt =
    txtEl instanceof HTMLTextAreaElement || txtEl instanceof HTMLInputElement
      ? txtEl.value.trim()
      : '';
  return { titulo, prompt };
}

function limpiarCamposPromptDOM(): void {
  const titEl = document.getElementById('ia-prompt-titulo');
  const txtEl = document.getElementById('ia-input-solicitud-custom');
  if (titEl instanceof HTMLInputElement) titEl.value = '';
  if (txtEl instanceof HTMLTextAreaElement || txtEl instanceof HTMLInputElement) {
    txtEl.value = '';
  }
}

export async function guardarPromptPersonalizado(): Promise<void> {
  const { titulo, prompt } = leerCamposPromptDOM();
  if (!prompt) {
    mostrarToastLira('Escribe el texto del prompt antes de guardar.');
    return;
  }

  const actual = [...$promptsPersonalizados.get()];
  const idxEdit = $promptEditandoIdx.get();
  const item: PromptPersonalizadoIA = {
    titulo: titulo || `Prompt ${actual.length + 1}`,
    prompt,
  };

  if (idxEdit >= 0 && idxEdit < actual.length) {
    actual[idxEdit] = item;
    $promptEditandoIdx.set(-1);
  } else {
    actual.unshift(item);
  }

  $promptsPersonalizados.set(actual);
  await persistirPromptsBackend(actual);
  limpiarCamposPromptDOM();
  renderizarPromptsPersonalizadosDOM();
  mostrarToastLira('Prompt guardado.');
}

export function ejecutarPromptGuardado(idx: number): void {
  const item = $promptsPersonalizados.get()[idx];
  if (!item) return;
  const txtEl = document.getElementById('ia-input-solicitud-custom');
  if (txtEl instanceof HTMLTextAreaElement || txtEl instanceof HTMLInputElement) {
    txtEl.value = item.prompt;
  }
  ejecutarSolicitudPersonalizada();
}

export function editarPromptGuardado(idx: number): void {
  const item = $promptsPersonalizados.get()[idx];
  if (!item) return;
  $promptEditandoIdx.set(idx);
  const titEl = document.getElementById('ia-prompt-titulo');
  const txtEl = document.getElementById('ia-input-solicitud-custom');
  if (titEl instanceof HTMLInputElement) titEl.value = item.titulo || '';
  if (txtEl instanceof HTMLTextAreaElement || txtEl instanceof HTMLInputElement) {
    txtEl.value = item.prompt || '';
    txtEl.focus();
  }
}

export async function eliminarPromptGuardado(idx: number): Promise<void> {
  const actual = [...$promptsPersonalizados.get()];
  actual.splice(idx, 1);
  if ($promptEditandoIdx.get() === idx) $promptEditandoIdx.set(-1);
  $promptsPersonalizados.set(actual);
  await persistirPromptsBackend(actual);
  renderizarPromptsPersonalizadosDOM();
}

function construirDatosNotaIA(
  tituloSugerido: string,
  contenidoHtmlOPlano: string
): NotaItem {
  const { paginaActual, rutaPDFActual } = leerEstadoVisorPdfLegacy();
  const pag = typeof paginaActual === 'number' ? paginaActual + 1 : 1;
  const libroFallback = rutaPDFActual
    ? rutaPDFActual.split(/[\\/]/).pop() || 'General'
    : 'General';
  const libro = leerNombreLibroActivoLegacy() || libroFallback;

  return {
    titulo: tituloSugerido || `Análisis LiraAI - Pág. ${pag}`,
    clasificacion: 'LiraAI',
    pagina: pag,
    libro,
    contenido: String(contenidoHtmlOPlano).trim().replace(/\n/g, '<br>'),
    fecha_creacion: null,
    ruta_absoluta: null,
  };
}

async function guardarRespuestaIAEnNotas(
  tituloSugerido: string,
  contenidoHtmlOPlano: string
): Promise<void> {
  if (!contenidoHtmlOPlano || !String(contenidoHtmlOPlano).trim()) {
    mostrarToastLira('No hay contenido para guardar en notas.');
    return;
  }
  if (typeof window === 'undefined') return;
  const rpc = window.eel?.notas_guardar;
  if (typeof rpc !== 'function') return;

  try {
    const res = await rpc(
      construirDatosNotaIA(tituloSugerido, contenidoHtmlOPlano),
      leerRutaNotasPersonalizadaLegacy()
    )();
    if (res && res.exito) {
      notificarNotasActualizadasLegacy();
      mostrarToastLira('Respuesta importada a tus Notas', 'exito');
    } else {
      mostrarToastLira('Error al guardar en notas', 'advertencia');
    }
  } catch {
    mostrarToastLira('Error al guardar en notas', 'advertencia');
  }
}

export async function importarResultadoIAANotas(): Promise<void> {
  const cuerpo = document.getElementById('ia-resultado-cuerpo');
  const tituloEl = document.getElementById('ia-resultado-titulo');
  const texto =
    cuerpo?.getAttribute('data-texto-plano') || cuerpo?.innerText || '';
  const tit = (tituloEl?.innerText || 'Análisis LiraAI')
    .replace(/^[^\wÁÉÍÓÚáéíóúñÑ]+/, '')
    .trim();
  await guardarRespuestaIAEnNotas(tit, texto);
}

export async function liraImportarMensajeANotas(msgId: string): Promise<void> {
  const textoMapa = obtenerTextoMensajeLegacy(msgId);
  const texto =
    textoMapa ??
    (document.getElementById(msgId)?.querySelector('.ia-burbuja')?.textContent ||
      '');
  const { paginaActual } = leerEstadoVisorPdfLegacy();
  const pag = typeof paginaActual === 'number' ? paginaActual + 1 : 1;
  await guardarRespuestaIAEnNotas(`Respuesta LiraAI - Pág. ${pag}`, texto);
}
