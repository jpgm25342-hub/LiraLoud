import {
  leerConfigProveedoresLegacy,
  notificarBloqueoPrivacidadLegacy,
  obtenerModoSalidaLegacy,
} from '../../core/runtime/liraAIRuntime';
import { traducirTextoLegacy } from '../../core/runtime/uiRuntimeOps';
import { actualizarGaugeTokensUI } from './liraAIGaugeTokens';
import { construirContextoFuentesParaIA } from './liraAIFuentesStore';
import {
  construirHtmlCargandoIA,
  formatearMarkdown,
  obtenerIdiomaUIActivoIA,
} from './liraAIMarkdown';
import { esProveedorCloud } from './liraAIProveedoresCatalogo';
import { cambiarProveedorIA } from './liraAIProveedoresStore';
import {
  $configProveedores,
  $modoSalidaIA,
  asegurarAjustesHidratadosIA,
  esperarSyncInicialIA,
  estaPrivacidadActivaIA,
} from './liraAIState';

const META_TITULO_SOLICITUD: Record<string, { key: string; fallback: string }> = {
  academico: { key: 'lbl-ia-res-academico', fallback: 'Síntesis Académica y Metodológica' },
  resumen: { key: 'lbl-ia-res-resumen', fallback: 'Resumen Estructurado' },
  conclusiones: { key: 'lbl-ia-res-conclusiones', fallback: 'Conclusiones y Hallazgos Estadísticos' },
  conceptos: { key: 'lbl-ia-res-conceptos', fallback: 'Glosario y Abreviaturas' },
  flashcards: { key: 'lbl-ia-res-flashcards', fallback: 'Flashcards y Preguntas de Estudio' },
  personalizado: { key: 'lbl-ia-res-personalizado', fallback: 'Análisis Personalizado' },
};

function resolverTituloSolicitud(tipo: string): { key: string; texto: string } {
  const meta = META_TITULO_SOLICITUD[tipo] || {
    key: 'lbl-ia-resultado-titulo',
    fallback: 'Resultado de Solicitud',
  };
  return { key: meta.key, texto: traducirTextoLegacy(meta.key, meta.fallback) };
}

function escaparErrorHtml(msg: string): string {
  return msg.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function renderizarRespuestaSolicitud(
  cuerpoResultado: HTMLElement,
  res: Record<string, unknown> | undefined
): void {
  if (res && res.exito) {
    const txtRes = String(res.respuesta || res.resumen || '');
    const fuentes = Array.isArray(res.fuentes) ? res.fuentes : [];
    cuerpoResultado.innerHTML = formatearMarkdown(txtRes, fuentes);
    cuerpoResultado.setAttribute('data-texto-plano', txtRes);
    return;
  }
  const fallback = traducirTextoLegacy(
    'msg-ia-error-generar',
    'No se pudo generar el resultado.'
  );
  const msgErr =
    typeof res?.error === 'string' && res.error ? res.error : fallback;
  cuerpoResultado.innerHTML = `⚠️ <span style="color:var(--ui-accent-warm);"><b>Error:</b> ${escaparErrorHtml(msgErr)}</span>`;
}

function prepararUICargandoSolicitud(
  box: HTMLElement,
  titulo: HTMLElement | null,
  cuerpoResultado: HTMLElement,
  tipo: string
): void {
  box.style.display = 'flex';
  if (titulo) {
    const infoTit = resolverTituloSolicitud(tipo);
    titulo.setAttribute('data-i18n', infoTit.key);
    titulo.innerText = infoTit.texto;
  }
  cuerpoResultado.innerHTML = construirHtmlCargandoIA(
    'msg-ia-generando-analisis',
    'Generando análisis exhaustivo con IA...'
  );
}

export async function ejecutarSolicitudIA(
  tipo: string,
  promptCustom: string | null = null
): Promise<void> {
  const box = document.getElementById('ia-resultado-box');
  const titulo = document.getElementById('ia-resultado-titulo');
  const cuerpoResultado = document.getElementById('ia-resultado-cuerpo');
  if (!box || !cuerpoResultado) return;

  await esperarSyncInicialIA();
  await asegurarAjustesHidratadosIA();
  const provActivo = $configProveedores.get().proveedorActivo;
  const provLegacy = leerConfigProveedoresLegacy()?.proveedorActivo;
  if (
    estaPrivacidadActivaIA() &&
    (esProveedorCloud(provActivo) || esProveedorCloud(provLegacy))
  ) {
    notificarBloqueoPrivacidadLegacy('solicitud IA con proveedor externo');
    cambiarProveedorIA('ollama', false);
    cuerpoResultado.innerHTML =
      '🛡️ <span style="color:var(--ui-accent-warm);">Modo privacidad activo: solicitud cloud bloqueada. Usa Ollama local.</span>';
    box.style.display = 'flex';
    return;
  }

  prepararUICargandoSolicitud(box, titulo, cuerpoResultado, tipo);

  try {
    const rpc = window.eel?.rag_ejecutar_solicitud;
    if (typeof rpc !== 'function') return;
    const fuentesCtx = await construirContextoFuentesParaIA();
    const modo = obtenerModoSalidaLegacy($modoSalidaIA.get());
    const idiomaUi = obtenerIdiomaUIActivoIA();
    const res = await rpc(
      tipo,
      null,
      promptCustom,
      modo,
      fuentesCtx.contextoExtra,
      fuentesCtx.ignorarPdf,
      idiomaUi
    )();
    renderizarRespuestaSolicitud(cuerpoResultado, res);
  } catch (err) {
    console.error('❌ [LiraAI] Error ejecutando solicitud:', err);
    const msg = err instanceof Error ? err.message : String(err);
    cuerpoResultado.innerHTML = `❌ <span style="color:var(--ui-accent-warm);">${escaparErrorHtml(msg)}</span>`;
  } finally {
    await actualizarGaugeTokensUI(false);
  }
}

export function ejecutarSolicitudPersonalizada(): void {
  const input = document.getElementById('ia-input-solicitud-custom');
  if (input instanceof HTMLTextAreaElement || input instanceof HTMLInputElement) {
    const val = input.value.trim();
    if (val) void ejecutarSolicitudIA('personalizado', val);
  }
}
