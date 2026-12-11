import { atom, map } from 'nanostores';
import {
  abrirModalIAConPromptLegacy,
  leerPrivacidadLegacyDOM,
  leerProveedorIAActivoLegacy,
  mostrarAlertaLegacy,
  mostrarToastLegacy,
  sincronizarNotaSeleccionadaLegacy,
  solicitarTextoLegacy,
} from '../../core/runtime/uiRuntimeOps';
import {
  $ajustes,
  $ajustesHidratados,
  $modoPrivacidad,
  hidratarAjustesDesdeBackend,
} from '../../store';
import {
  $notaRapidaClasificacion,
  $notaRapidaPaginaInput,
  $notaRapidaTitulo,
  $notaSeleccionada,
  cerrarPanelNotaRapida,
  registrarHookCierreNotaRapida,
} from './notasCoreState';
import { sanearPaginaNota } from './types';

export type TipoMenuIANota = 'rapida' | 'general';

export type AccionIANota = 'mejorar' | 'ortografia' | 'expandir' | 'custom';

export type EstadoBtnIANota = 'idle' | 'procesando' | 'listo';

export const $menuIANotaAbierto = atom<TipoMenuIANota | null>(null);

export const $iaEstadoPorTipo = map<Record<TipoMenuIANota, EstadoBtnIANota>>({
  rapida: 'idle',
  general: 'idle',
});

const INSTRUCCIONES_IA_NOTA: Record<Exclude<AccionIANota, 'custom'>, string> = {
  mejorar:
    'Mejora la redacción y claridad de este apunte, haciéndolo fluido, profesional y bien estructurado con viñetas limpias sin omitir ningún concepto clave.',
  ortografia:
    'Corrige minuciosamente todas las faltas de ortografía, acentuación, puntuación y concordancia gramatical de este apunte. Devuelve únicamente el texto corregido.',
  expandir:
    'Explica a fondo y complementa los conceptos clave de este apunte con definiciones claras y ejemplos didácticos para facilitar el estudio.',
};

let timerRestoreIA: ReturnType<typeof setTimeout> | null = null;

function limpiarTimerIA(): void {
  if (timerRestoreIA !== null) {
    clearTimeout(timerRestoreIA);
    timerRestoreIA = null;
  }
}

function setEstadoIA(tipo: TipoMenuIANota, estado: EstadoBtnIANota): void {
  $iaEstadoPorTipo.set({
    ...$iaEstadoPorTipo.get(),
    [tipo]: estado,
  });
}

export function cerrarMenuIANota(): void {
  $menuIANotaAbierto.set(null);
}

export function toggleMenuIANota(tipo: TipoMenuIANota = 'rapida'): void {
  const actual = $menuIANotaAbierto.get();
  $menuIANotaAbierto.set(actual === tipo ? null : tipo);
}

export function vincularCierreMenuIANotaExterior(): () => void {
  const onDocClick = (e: MouseEvent) => {
    const target = e.target;
    if (!(target instanceof Element)) return;
    if (!target.closest('.notas-btn-ia') && !target.closest('.menu-ia-nota-popup')) {
      cerrarMenuIANota();
    }
  };
  document.addEventListener('click', onDocClick);
  return () => document.removeEventListener('click', onDocClick);
}

export function formatearMarkdownParaNotaHTML(textoMD: string): string {
  if (!textoMD) return '';
  let html = textoMD
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

  html = html.replace(/^### (.*$)/gim, '<h3>$1</h3>');
  html = html.replace(/^## (.*$)/gim, '<h2>$1</h2>');
  html = html.replace(/^# (.*$)/gim, '<h1>$1</h1>');

  html = html.replace(/\*\*(.*?)\*\*/gim, '<b>$1</b>');
  html = html.replace(/\*(.*?)\*/gim, '<i>$1</i>');
  html = html.replace(/__(.*?)__/gim, '<u>$1</u>');
  html = html.replace(/~~(.*?)~~/gim, '<s>$1</s>');

  html = html.replace(/^\s*[-*]\s+(.*$)/gim, '<li>$1</li>');
  html = html.replace(/(<li>.*<\/li>)/gim, '<ul>$1</ul>');
  html = html.replace(/<\/ul>\s*<ul>/gim, '');

  return html.replace(/\n\n/g, '<br><br>').replace(/\n/g, '<br>');
}

async function asegurarAjustesHidratados(): Promise<void> {
  if ($ajustesHidratados.get()) return;
  try {
    await hidratarAjustesDesdeBackend();
  } catch {
    // Continuar con valores locales si eel no responde
  }
}

function normalizarProveedorIA(valor: unknown): string {
  return typeof valor === 'string' ? valor.trim().toLowerCase() : '';
}

function esProveedorExternoActivo(valor: unknown): boolean {
  const norm = normalizarProveedorIA(valor);
  return norm !== '' && norm !== 'ollama';
}

export function estaIAExternaBloqueadaPorPrivacidad(): boolean {
  const privacidadActiva =
    $modoPrivacidad.get() ||
    Boolean($ajustes.get().modo_privacidad) ||
    leerPrivacidadLegacyDOM();
  if (!privacidadActiva) return false;

  return (
    esProveedorExternoActivo($ajustes.get().ia_proveedor_activo) ||
    esProveedorExternoActivo(leerProveedorIAActivoLegacy())
  );
}

async function resolverInstruccionIANota(accion: AccionIANota): Promise<string | null> {
  if (accion === 'custom') {
    return solicitarTextoLegacy(
      '¿Qué deseas que la IA haga sobre esta nota?',
      'Resume los puntos principales',
      'editar'
    );
  }
  return INSTRUCCIONES_IA_NOTA[accion];
}

function leerResultadoIANota(raw: unknown): {
  exito: boolean;
  resultado: string;
  error: string;
} {
  if (typeof raw !== 'object' || raw === null) {
    return { exito: false, resultado: '', error: '' };
  }
  const rec = raw as Record<string, unknown>;
  return {
    exito: Boolean(rec.exito),
    resultado: typeof rec.resultado === 'string' ? rec.resultado : '',
    error: typeof rec.error === 'string' ? rec.error : '',
  };
}

async function invocarIANotaBackend(
  textoNota: string,
  instruccion: string,
  accion: AccionIANota
): Promise<string | null> {
  const bridge = typeof window !== 'undefined' ? window.eel : undefined;
  if (typeof bridge?.notas_procesar_con_ia !== 'function') return null;

  const raw: unknown = await bridge.notas_procesar_con_ia(
    textoNota,
    instruccion,
    accion
  )();
  const res = leerResultadoIANota(raw);
  if (res.exito && res.resultado) return res.resultado;
  if (res.error) {
    await mostrarAlertaLegacy(`Error de IA: ${res.error}`, 'advertencia');
  }
  return null;
}

function aplicarResultadoIANotaEnEditor(
  editor: HTMLElement,
  accion: AccionIANota,
  htmlResultado: string,
  esRapida: boolean
): void {
  if (accion === 'mejorar' || accion === 'ortografia') {
    editor.innerHTML = htmlResultado;
  } else if (accion === 'expandir') {
    editor.innerHTML = `${editor.innerHTML}<br><hr><h3>💡 Explicación de Conceptos</h3>${htmlResultado}`;
  } else {
    editor.innerHTML = `${editor.innerHTML}<br><hr>${htmlResultado}`;
  }

  if (!esRapida) {
    const actual = $notaSeleccionada.get();
    if (actual) {
      const actualizada = { ...actual, contenido: editor.innerHTML };
      $notaSeleccionada.set(actualizada);
      sincronizarNotaSeleccionadaLegacy(actualizada);
    }
  }
}

export async function ejecutarAccionIANota(
  accion: AccionIANota,
  editorId: string,
  _tituloInputId?: string
): Promise<boolean> {
  cerrarMenuIANota();
  if (typeof document === 'undefined') return false;

  const editor = document.getElementById(editorId);
  const textoNota = (editor?.innerText || editor?.textContent || '').trim();
  if (!editor || !textoNota) {
    await mostrarAlertaLegacy(
      'La nota está vacía. Escribe o dicta contenido para que la IA pueda trabajar sobre ella.',
      'info'
    );
    return false;
  }

  await asegurarAjustesHidratados();
  if (estaIAExternaBloqueadaPorPrivacidad()) {
    mostrarToastLegacy(
      'Modo privacidad activo: procesamiento IA con proveedor externo bloqueado. Usa Ollama local para procesar notas offline.',
      'advertencia'
    );
    return false;
  }

  const instruccion = await resolverInstruccionIANota(accion);
  if (instruccion === null) return false;

  const esRapida = editorId === 'nota-rapida-editor-content';
  const tipo: TipoMenuIANota = esRapida ? 'rapida' : 'general';
  return procesarNotaConIA(editor, textoNota, instruccion, accion, tipo, esRapida);
}

async function procesarNotaConIA(
  editor: HTMLElement,
  textoNota: string,
  instruccion: string,
  accion: AccionIANota,
  tipo: TipoMenuIANota,
  esRapida: boolean
): Promise<boolean> {
  limpiarTimerIA();
  setEstadoIA(tipo, 'procesando');

  try {
    const textoGenerado = await invocarIANotaBackend(textoNota, instruccion, accion);
    if (textoGenerado) {
      aplicarResultadoIANotaEnEditor(
        editor,
        accion,
        formatearMarkdownParaNotaHTML(textoGenerado),
        esRapida
      );
      setEstadoIA(tipo, 'listo');
      timerRestoreIA = setTimeout(() => setEstadoIA(tipo, 'idle'), 1200);
      return true;
    }

    setEstadoIA(tipo, 'idle');
    await mostrarAlertaLegacy(
      'No se pudo procesar la nota con la IA. Asegúrate de tener Ollama activo o una API Key configurada en Ajustes > Inteligencia Artificial.',
      'ia'
    );
    return false;
  } catch (err) {
    setEstadoIA(tipo, 'idle');
    const msg = err instanceof Error ? err.message : String(err);
    await mostrarAlertaLegacy(`Error al procesar con IA: ${msg}`, 'error');
    return false;
  }
}

export async function enviarNotaRapidaAIA(): Promise<boolean> {
  if (typeof document === 'undefined') return false;
  const editor = document.getElementById('nota-rapida-editor-content');
  const textoNota = (editor?.innerText || editor?.textContent || '').trim();
  if (!textoNota) {
    await mostrarAlertaLegacy(
      'La nota actual está vacía. Escribe contenido antes de enviarla a la IA.',
      'info'
    );
    return false;
  }

  const titulo = $notaRapidaTitulo.get().trim() || 'Nota';
  const clasif = $notaRapidaClasificacion.get().trim() || 'General';
  const pag = sanearPaginaNota($notaRapidaPaginaInput.get());
  const prompt = `[NOTA de Apuntes - ${titulo} | Pág. ${pag} | Área: ${clasif}]\n\n${textoNota}\n\nPregunta / Instrucción: Por favor analiza, resume y explica los puntos clave de este apunte.`;

  cerrarPanelNotaRapida();
  abrirModalIAConPromptLegacy(prompt);
  return true;
}

registrarHookCierreNotaRapida(cerrarMenuIANota);
