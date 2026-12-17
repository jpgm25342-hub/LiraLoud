import { atom } from 'nanostores';
import {
  leerConfigProveedoresLegacy,
  leerEstadoVisorPdfLegacy,
  notificarBloqueoPrivacidadLegacy,
} from '../../core/runtime/liraAIRuntime';
import {
  sincronizarTextoMensajeMapLegacy,
  traducirTextoLegacy,
} from '../../core/runtime/uiRuntimeOps';
import { actualizarGaugeTokensUI } from './liraAIGaugeTokens';
import { asegurarDelegacionClicksChatIA } from './liraAIChatDelegacion';
import { construirContextoFuentesParaIA } from './liraAIFuentesStore';
import {
  construirHtmlCargandoIA,
  construirSvgAvatarIA,
  escaparAttr,
  escaparHTML,
  formatearMarkdown,
  obtenerIdiomaUIActivoIA,
} from './liraAIMarkdown';
import { mostrarToastLira } from './liraAICitasNav';
import { registrarSnippetCitaIA } from './liraAICitasNav';
import { esProveedorCloud } from './liraAIProveedoresCatalogo';
import { cambiarProveedorIA } from './liraAIProveedoresStore';
import {
  $configProveedores,
  $estadoIA,
  $modoSalidaIA,
  actualizarEstadoIAState,
  asegurarAjustesHidratadosIA,
  esperarSyncInicialIA,
  estaPrivacidadActivaIA,
} from './liraAIState';
import type { FuenteCitaIA, MensajeChatIA } from './types';

export const $docNombreChatIA = atom<string>('Documento actual');
export const $mensajesChatIA = atom<MensajeChatIA[]>([]);
export const $cargandoChatIA = atom<boolean>(false);

const CHIPS_SUGERENCIA: Record<string, [string, string]> = {
  trata: ['prompt-ia-chip-trata', '¿De qué trata este documento?'],
  puntos: [
    'prompt-ia-chip-puntos',
    '¿Cuáles son los puntos o resultados más importantes?',
  ],
  metodo: ['prompt-ia-chip-metodo', '¿Qué metodología o enfoque se utilizó?'],
};

function obtenerNombreDocumentoActivo(
  docIdParam: string | null = null,
  fallback = 'Documento actual'
): string {
  if (docIdParam && docIdParam.trim()) return docIdParam;
  const { rutaPDFActual } = leerEstadoVisorPdfLegacy();
  if (rutaPDFActual) {
    const base = rutaPDFActual.split('\\').pop()?.split('/').pop() || '';
    if (base.trim()) return base;
  }
  return fallback;
}

export function mostrarSaludoInicialChat(nombreDoc = 'este documento'): void {
  $docNombreChatIA.set(nombreDoc);
  $mensajesChatIA.set([]);
  const historial = document.getElementById('ia-chat-historial');
  if (!historial) return;

  const saludo1 = traducirTextoLegacy(
    'lbl-ia-saludo-1',
    '¡Hola! Soy <b>LiraAI</b>, tu asistente offline para este documento.'
  );
  const saludo2 = traducirTextoLegacy(
    'lbl-ia-saludo-2',
    'Puedo responder preguntas específicas, analizar datos o resumir conceptos basados en el contenido del PDF indexado.'
  );
  historial.innerHTML = `
    <div class="ia-mensaje ai">
      ${construirSvgAvatarIA()}
      <div class="ia-burbuja">
        <p data-i18n="lbl-ia-saludo-1">${saludo1}</p>
        <p data-i18n="lbl-ia-saludo-2">${saludo2}</p>
      </div>
    </div>
  `;
}

export function agregarMensajeUsuarioChat(texto: string): void {
  const id = `ia-usr-${Date.now()}-${Math.floor(Math.random() * 10000)}`;
  $mensajesChatIA.set([...$mensajesChatIA.get(), { id, role: 'user', texto }]);

  const historial = document.getElementById('ia-chat-historial');
  if (!historial) return;
  const div = document.createElement('div');
  div.className = 'ia-mensaje user';
  div.innerHTML = `<div class="ia-avatar"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path><circle cx="12" cy="7" r="4"></circle></svg></div><div class="ia-burbuja"><p>${escaparHTML(texto)}</p></div>`;
  historial.appendChild(div);
  historial.scrollTop = historial.scrollHeight;
}

function construirHtmlFuentesLista(
  msgId: string,
  fuentes: FuenteCitaIA[]
): string {
  if (!Array.isArray(fuentes) || fuentes.length === 0) return '';
  const items = fuentes
    .map((f, i) => {
      const numPag = f.pagina || f.pagina_inicio || 1;
      const tagPag = f.pags_tag || `Pág. ${numPag}`;
      const snipKey = registrarSnippetCitaIA(f.texto_puro || f.texto || '');
      const relev = Math.max(0, Math.round((1 - (f.distancia || 0)) * 100));
      const relevTxt = escaparHTML(
        traducirTextoLegacy('lbl-ia-relevancia', `Relevancia: ${relev}%`)
      );
      const saltarTxt = escaparHTML(
        traducirTextoLegacy(
          'btn-ia-saltar-fuente',
          `Saltar a ${tagPag} y resaltar en PDF`
        )
      );
      return `
        <div class="ia-fuente-item">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:4px;">
            <span style="font-weight:700; color:var(--ui-accent-warm);">📑 [F${i + 1} | ${escaparHTML(tagPag)}]</span>
            <span style="font-size:10px; color:var(--ui-ink-muted); font-weight:600;">${relevTxt}</span>
          </div>
          <div style="color:var(--ui-ink); font-size:11.5px; line-height:1.4; margin-bottom:6px;">
            ${escaparHTML(f.texto || '')}
          </div>
          <button type="button" class="ia-btn-ir-fuente" data-ia-action="navegar-fuente" data-ia-pag="${Number.parseInt(String(numPag), 10) || 1}" data-ia-snip="${escaparAttr(snipKey)}">
            🎯 ${saltarTxt}
          </button>
        </div>
      `;
    })
    .join('');

  const verFuentesTxt = escaparHTML(
    traducirTextoLegacy(
      'btn-ia-ver-fuentes',
      `Ver ${fuentes.length} fuentes consultadas (con acceso directo a páginas)`
    )
  );
  return `
    <div class="ia-fuentes-box">
      <button type="button" class="ia-fuentes-toggle" data-ia-action="toggle-fuentes" data-ia-target="${msgId}-fuentes">
        🔍 <span>${verFuentesTxt}</span> ▼
      </button>
      <div id="${msgId}-fuentes" class="ia-fuentes-lista" style="display:none;">
        ${items}
      </div>
    </div>
  `;
}

function construirHtmlAccionesMensaje(msgId: string): string {
  const ttlEsc = escaparAttr(
    traducirTextoLegacy('ttl-ia-escuchar', 'Escuchar respuesta con la voz activa')
  );
  const btnEsc = escaparHTML(traducirTextoLegacy('btn-ia-escuchar', 'Escuchar'));
  const ttlCop = escaparAttr(
    traducirTextoLegacy('ttl-copiar-texto', 'Copiar texto al portapapeles')
  );
  const btnCop = escaparHTML(traducirTextoLegacy('btn-copiar', 'Copiar'));
  const ttlNot = escaparAttr(
    traducirTextoLegacy('ttl-ia-a-notas', 'Guardar respuesta como nota del documento')
  );
  const btnNot = escaparHTML(traducirTextoLegacy('btn-ia-a-notas', 'A Notas'));

  return `
    <div class="ia-msg-acciones">
      <button type="button" class="ia-btn-accion-msg" id="btn-escuchar-${msgId}" data-ia-action="escuchar-msg" data-ia-msg="${msgId}" title="${ttlEsc}">
        <span class="ia-btn-icon">🔊</span> <span class="ia-btn-texto" data-i18n="btn-ia-escuchar">${btnEsc}</span>
      </button>
      <button type="button" class="ia-btn-accion-msg" data-ia-action="copiar-msg" data-ia-msg="${msgId}" title="${ttlCop}">
        <span class="ia-btn-icon">📋</span> <span data-i18n="btn-copiar">${btnCop}</span>
      </button>
      <button type="button" class="ia-btn-accion-msg" data-ia-action="importar-msg" data-ia-msg="${msgId}" title="${ttlNot}">
        <span class="ia-btn-icon"><svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2" style="vertical-align:-1px;"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="12" y1="18" x2="12" y2="12"/><line x1="9" y1="15" x2="15" y2="15"/></svg></span> <span data-i18n="btn-ia-a-notas">${btnNot}</span>
      </button>
    </div>
  `;
}

export function agregarMensajeAIChat(
  textoMarkdown: string,
  fuentes: FuenteCitaIA[] = []
): void {
  asegurarDelegacionClicksChatIA(toggleFuentesIA);
  const msgId = `ia-msg-${Date.now()}-${Math.floor(Math.random() * 100000)}`;
  sincronizarTextoMensajeMapLegacy(msgId, textoMarkdown);
  $mensajesChatIA.set([
    ...$mensajesChatIA.get(),
    { id: msgId, role: 'ai', texto: textoMarkdown, fuentes },
  ]);

  const historial = document.getElementById('ia-chat-historial');
  if (!historial) return;
  const div = document.createElement('div');
  div.className = 'ia-mensaje ai';
  div.id = msgId;
  div.innerHTML = `
    ${construirSvgAvatarIA()}
    <div class="ia-burbuja">
      <div>${formatearMarkdown(textoMarkdown, fuentes)}</div>
      ${construirHtmlFuentesLista(msgId, fuentes)}
      ${construirHtmlAccionesMensaje(msgId)}
    </div>
  `;
  historial.appendChild(div);
  historial.scrollTop = historial.scrollHeight;
}

export function agregarMensajeLoadingChat(id: string): void {
  $cargandoChatIA.set(true);
  const historial = document.getElementById('ia-chat-historial');
  if (!historial) return;
  const div = document.createElement('div');
  div.className = 'ia-mensaje ai';
  div.id = id;
  div.innerHTML = `${construirSvgAvatarIA()}<div class="ia-burbuja">${construirHtmlCargandoIA('msg-ia-analizando-respuesta', 'Analizando documento y generando respuesta exhaustiva...')}</div>`;
  historial.appendChild(div);
  historial.scrollTop = historial.scrollHeight;
}

export function removerMensajeChat(id: string): void {
  $cargandoChatIA.set(false);
  document.getElementById(id)?.remove();
}

export function toggleFuentesIA(id: string): void {
  const lista = document.getElementById(id);
  if (lista) {
    lista.style.display = lista.style.display === 'none' ? 'flex' : 'none';
  }
}

export function autoAjustarTextarea(textarea: HTMLTextAreaElement): void {
  textarea.style.height = 'auto';
  textarea.style.height = `${Math.min(textarea.scrollHeight, 100)}px`;
}

export function manejarKeydownChat(event: KeyboardEvent): void {
  if (event.isComposing || event.keyCode === 229) return;
  if (event.key === 'Enter' && !event.shiftKey) {
    event.preventDefault();
    void enviarMensajeChatIA();
  }
}

function renderizarMensajesHistorial(
  historialDOM: HTMLElement,
  mensajes: Array<Record<string, unknown>>
): void {
  historialDOM.innerHTML = '';
  $mensajesChatIA.set([]);
  for (const msg of mensajes) {
    const texto = String(msg.texto || '');
    if (msg.role === 'user') {
      agregarMensajeUsuarioChat(texto);
    } else {
      const fuentes = Array.isArray(msg.fuentes)
        ? (msg.fuentes as FuenteCitaIA[])
        : [];
      agregarMensajeAIChat(texto, fuentes);
    }
  }
}

function extraerHistorialRespuesta(
  res: unknown
): Array<Record<string, unknown>> | null {
  if (Array.isArray(res) || typeof res !== 'object' || res === null) return null;
  const obj = res as Record<string, unknown>;
  if (!obj.exito || !Array.isArray(obj.historial) || obj.historial.length === 0) {
    return null;
  }
  return obj.historial as Array<Record<string, unknown>>;
}

export async function cargarHistorialChatDocumento(
  docIdParam: string | null = null
): Promise<void> {
  const nombreDoc = obtenerNombreDocumentoActivo(docIdParam, 'Documento actual');
  $docNombreChatIA.set(nombreDoc);

  const historial = document.getElementById('ia-chat-historial');
  if (!historial) return;

  try {
    const rpc =
      typeof window !== 'undefined' ? window.eel?.rag_obtener_historial_chat : undefined;
    if (typeof rpc === 'function') {
      const lista = extraerHistorialRespuesta(await rpc(nombreDoc)());
      if (lista) {
        renderizarMensajesHistorial(historial, lista);
        return;
      }
    }
  } catch (err) {
    console.warn('⚠️ [LiraAI] No se pudo cargar historial de chat:', err);
  }
  mostrarSaludoInicialChat(nombreDoc);
}

export async function reiniciarChatIA(): Promise<void> {
  const nombreDoc = obtenerNombreDocumentoActivo(null, 'documento_actual');
  try {
    const rpc =
      typeof window !== 'undefined' ? window.eel?.rag_limpiar_historial_chat : undefined;
    if (typeof rpc === 'function') {
      await rpc(nombreDoc)();
    }
  } catch (err) {
    console.warn('⚠️ [LiraAI] Error limpiando historial en backend:', err);
  }
  mostrarSaludoInicialChat(nombreDoc);
  mostrarToastLira(
    traducirTextoLegacy(
      'msg-ia-chat-reiniciado',
      'Conversación reiniciada para este documento.'
    ),
    'reiniciar'
  );
}

function resolverModoSalidaChat(): string {
  const actual = $modoSalidaIA.get();
  if (actual) return actual;
  const modoSelect = document.getElementById('sel-ia-modo-salida');
  return modoSelect instanceof HTMLSelectElement ? modoSelect.value : 'trazabilidad';
}

function aplicarRespuestaChatBackend(
  res: Record<string, unknown> | undefined
): void {
  if (res && res.exito) {
    const fuentes = Array.isArray(res.fuentes)
      ? (res.fuentes as FuenteCitaIA[])
      : [];
    agregarMensajeAIChat(String(res.respuesta || ''), fuentes);
    return;
  }
  const aviso = traducirTextoLegacy('lbl-ia-nota-aviso', 'Nota de LiraAI:');
  const errTxt =
    typeof res?.error === 'string' && res.error
      ? res.error
      : traducirTextoLegacy('msg-ia-error-generar', 'No se pudo generar el resultado.');
  agregarMensajeAIChat(`⚠️ **${aviso}** ${errTxt}`);
}

async function consultarChatBackend(
  pregunta: string,
  loadingId: string
): Promise<void> {
  const rpc = typeof window !== 'undefined' ? window.eel?.rag_preguntar : undefined;
  if (typeof rpc !== 'function') {
    removerMensajeChat(loadingId);
    agregarMensajeAIChat(
      `⚠️ ${traducirTextoLegacy('msg-ia-sin-conexion-eel', 'El backend de LiraAI no está conectado.')}`
    );
    return;
  }

  const docId = obtenerNombreDocumentoActivo(null, '');
  const fuentesCtx = await construirContextoFuentesParaIA();
  const res = await rpc(
    pregunta,
    docId || null,
    10,
    resolverModoSalidaChat(),
    fuentesCtx.contextoExtra,
    fuentesCtx.ignorarPdf,
    obtenerIdiomaUIActivoIA()
  )();
  removerMensajeChat(loadingId);
  aplicarRespuestaChatBackend(res);
}

function leerPreguntaChatDOM(preguntaDirecta: string | null): {
  input: HTMLElement | null;
  pregunta: string;
} {
  const input = document.getElementById('ia-chat-input');
  const valorInput =
    input instanceof HTMLTextAreaElement || input instanceof HTMLInputElement
      ? input.value
      : '';
  return { input, pregunta: (preguntaDirecta || valorInput).trim() };
}

function limpiarInputChatPostEnvio(
  input: HTMLElement | null,
  preguntaDirecta: string | null
): void {
  if (preguntaDirecta) return;
  if (input instanceof HTMLTextAreaElement || input instanceof HTMLInputElement) {
    input.value = '';
    if (input instanceof HTMLTextAreaElement) autoAjustarTextarea(input);
  }
}

async function bloquearChatSiPrivacidadCloud(): Promise<boolean> {
  await esperarSyncInicialIA();
  await asegurarAjustesHidratadosIA();
  const provActivo = $configProveedores.get().proveedorActivo;
  const provLegacy = leerConfigProveedoresLegacy()?.proveedorActivo;
  if (
    estaPrivacidadActivaIA() &&
    (esProveedorCloud(provActivo) || esProveedorCloud(provLegacy))
  ) {
    notificarBloqueoPrivacidadLegacy('chat LiraAI con proveedor externo');
    cambiarProveedorIA('ollama', false);
    agregarMensajeAIChat(
      '🛡️ **Modo privacidad activo:** las consultas hacia proveedores cloud están bloqueadas. Usa Ollama local offline.'
    );
    return true;
  }
  return false;
}

function setEstadoBotonEnviarChat(deshabilitado: boolean): void {
  const btnEnviar = document.getElementById('btn-ia-chat-enviar');
  if (btnEnviar instanceof HTMLButtonElement) btnEnviar.disabled = deshabilitado;
}

export async function enviarMensajeChatIA(
  preguntaDirecta: string | null = null
): Promise<void> {
  const { input, pregunta } = leerPreguntaChatDOM(preguntaDirecta);
  if (!pregunta || $estadoIA.get().enProceso) return;
  if (await bloquearChatSiPrivacidadCloud()) return;

  limpiarInputChatPostEnvio(input, preguntaDirecta);
  agregarMensajeUsuarioChat(pregunta);
  const loadingId = `ia-loading-${Date.now()}`;
  agregarMensajeLoadingChat(loadingId);
  actualizarEstadoIAState((prev) => ({ ...prev, enProceso: true }));
  setEstadoBotonEnviarChat(true);

  try {
    await consultarChatBackend(pregunta, loadingId);
  } catch (err) {
    removerMensajeChat(loadingId);
    const msg = err instanceof Error ? err.message : String(err);
    agregarMensajeAIChat(`❌ **Error en la consulta:** ${msg}`);
  } finally {
    actualizarEstadoIAState((prev) => ({ ...prev, enProceso: false }));
    setEstadoBotonEnviarChat(false);
    await actualizarGaugeTokensUI(false);
  }
}

export async function enviarSugerenciaChipIA(clave: string): Promise<void> {
  const entrada = CHIPS_SUGERENCIA[clave];
  const texto = entrada
    ? traducirTextoLegacy(entrada[0], entrada[1])
    : String(clave || '');
  await enviarMensajeChatIA(texto);
}

export function recibirStreamIA(destino: string, textoParcial: string): void {
  if (!textoParcial) return;
  if (destino === 'solicitud') {
    const cuerpo = document.getElementById('ia-resultado-cuerpo');
    if (cuerpo) cuerpo.innerHTML = formatearMarkdown(textoParcial, []);
    return;
  }
  if (destino === 'chat') {
    const historial = document.getElementById('ia-chat-historial');
    if (!historial) return;
    const burbujas = historial.querySelectorAll('.ia-mensaje.ai .ia-burbuja');
    const ultima = burbujas.length ? burbujas[burbujas.length - 1] : null;
    if (ultima instanceof HTMLElement && !ultima.querySelector('.ia-msg-acciones')) {
      ultima.style.display = 'block';
      ultima.innerHTML = formatearMarkdown(textoParcial, []);
      historial.scrollTop = historial.scrollHeight;
    }
  }
}

export function registrarBridgeEelLiraAIChat(): void {
  if (
    typeof window !== 'undefined' &&
    typeof window.eel?.expose === 'function'
  ) {
    window.eel.expose(recibirStreamIA, 'recibirStreamIA');
  }
}
