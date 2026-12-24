/* LiraLoud
 * Copyright 2026 José Pablo González Macías
 * Licensed under the Apache License, Version 2.0
 */

import {
  limpiarContextoTransitorioTutorial,
  prepararContextoSubmoduloTutorial,
} from './tutorialBootstrap';
import { limpiarEstadoComicTutorial } from './tutorialLimpieza';
import { getTourText } from './tutorialDatos';
import { cerrarExploradorSimuladoTutorial } from './tutorialExploradorSimulado';
import { tutorialHooks } from './tutorialHooks';
import {
  cerrarMenuOcrTour,
  cerrarModalDescargaTour,
  quitarResaltadoTour,
} from './tutorialMotor';
import {
  MODULOS_TUTORIAL,
  calcularProgresoTutorial,
  marcarModuloCompletadoPure,
  marcarSubmoduloCompletadoPure,
  normalizarProgresoTutorial,
  obtenerModuloPorId,
  obtenerPasoIdsDeModulo,
  obtenerSiguienteModulo,
  obtenerSiguienteSubmodulo,
  obtenerSubmoduloPorId,
} from './tutorialModulos';
// removed duplicate import
import { mostrarSelectorIdiomaInicial } from './tutorialSelectorIdioma';
import {
  getTutorialHostWindow,
  setTutorialActivo,
  setTutorialCompletado,
  setTutorialPasoActual,
  syncTutorialLegacy,
  tutorialState,
} from './tutorialState';
import type { ModoEjecucionTutorial, ProgresoTutorialData } from './types';

const STORAGE_PROGRESO_KEY = 'liraloud_tutorial_progreso_v1';

function leerProgresoLocal(): ProgresoTutorialData | null {
  try {
    const raw = localStorage.getItem(STORAGE_PROGRESO_KEY);
    if (!raw) return null;
    return normalizarProgresoTutorial(JSON.parse(raw));
  } catch {
    return null;
  }
}

function escribirProgresoLocal(data: ProgresoTutorialData): void {
  try {
    localStorage.setItem(STORAGE_PROGRESO_KEY, JSON.stringify(data));
    if (data.completado) {
      localStorage.setItem('liraloud_tutorial_completado', 'true');
    }
  } catch {
    // ignorar en entornos sin storage
  }
}

function aplicarProgresoEnEstado(data: ProgresoTutorialData): ProgresoTutorialData {
  const norm = normalizarProgresoTutorial(data);
  tutorialState.progresoModulos = norm.modulos_completados;
  tutorialState.progresoSubmodulos = norm.submodulos_completados;
  if (norm.completado) setTutorialCompletado(true);
  return norm;
}

export async function cargarProgresoTutorial(): Promise<ProgresoTutorialData> {
  const win = getTutorialHostWindow();
  let remoto: unknown = null;
  if (typeof win?.eel?.cargar_estado_tutorial === 'function') {
    try {
      remoto = await win.eel.cargar_estado_tutorial()();
    } catch {
      remoto = null;
    }
  }
  const local = leerProgresoLocal();
  const remNorm = remoto ? normalizarProgresoTutorial(remoto as Partial<ProgresoTutorialData>) : null;
  const combinado = normalizarProgresoTutorial({
    completado: Boolean(remNorm?.completado || local?.completado || tutorialState.completado),
    modulos_completados: [
      ...(remNorm?.modulos_completados || []),
      ...(local?.modulos_completados || []),
      ...tutorialState.progresoModulos,
    ],
    submodulos_completados: [
      ...(remNorm?.submodulos_completados || []),
      ...(local?.submodulos_completados || []),
      ...tutorialState.progresoSubmodulos,
    ],
  });
  const norm = aplicarProgresoEnEstado(combinado);
  escribirProgresoLocal(norm);
  return norm;
}

export async function guardarProgresoTutorial(completado?: boolean): Promise<void> {
  const completadoFinal = completado ?? tutorialState.completado;
  if (completadoFinal) setTutorialCompletado(true);

  const payload: ProgresoTutorialData = {
    completado: completadoFinal,
    modulos_completados: [...tutorialState.progresoModulos],
    submodulos_completados: [...tutorialState.progresoSubmodulos],
  };
  escribirProgresoLocal(payload);

  const win = getTutorialHostWindow();
  if (typeof win?.eel?.guardar_estado_tutorial === 'function') {
    try {
      await (win.eel.guardar_estado_tutorial as (
        c: boolean,
        p?: { modulos_completados: string[]; submodulos_completados: string[] }
      ) => () => Promise<unknown>)(completadoFinal, {
        modulos_completados: payload.modulos_completados,
        submodulos_completados: payload.submodulos_completados,
      })();
    } catch (err) {
      console.warn('⚠️ No se pudo guardar progreso modular del tutorial:', err);
    }
  }
}

function escaparHtml(str: string): string {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function renderizarContenidoHub(): void {
  const hubOverlay = document.getElementById('tour-hub-overlay');
  if (!hubOverlay) return;

  const resumen = calcularProgresoTutorial({
    modulos_completados: tutorialState.progresoModulos,
    submodulos_completados: tutorialState.progresoSubmodulos,
  });
  if (tutorialState.moduloExpandidoId === null) {
    tutorialState.moduloExpandidoId = resumen.siguienteModuloRecomendadoId || MODULOS_TUTORIAL[0]?.id || '';
  }
  const expandidoId = tutorialState.moduloExpandidoId;

  const modulosHtml = MODULOS_TUTORIAL.map((mod) => {
    const modCompletado = tutorialState.progresoModulos.includes(mod.id);
    const subsCompletados = mod.submodulos.filter((s) =>
      tutorialState.progresoSubmodulos.includes(s.id)
    ).length;
    const isExpandido = mod.id === expandidoId;
    const numStr = String(mod.numero).padStart(2, '0');
    const titulo = getTourText(mod.tituloKey, mod.tituloFallback);
    const desc = getTourText(mod.descKey, mod.descFallback);
    const badgeEstado = modCompletado
      ? '✓'
      : `${subsCompletados}/${mod.submodulos.length}`;

    const subsHtml = isExpandido
      ? mod.submodulos
          .map((sub) => {
            const subDone = tutorialState.progresoSubmodulos.includes(sub.id);
            const subTitle = getTourText(sub.tituloKey, sub.tituloFallback);
            return `
              <button
                type="button"
                class="tour-hub-sub-btn${subDone ? ' is-completed' : ''}"
                data-tour-iniciar-submodulo="${escaparHtml(sub.id)}"
              >
                <span class="tour-hub-sub-code">${escaparHtml(sub.codigo)}</span>
                <span class="tour-hub-sub-title">${escaparHtml(subTitle)}</span>
                ${subDone ? '<span class="tour-hub-sub-check" aria-label="Completado">✓</span>' : ''}
              </button>
            `;
          })
          .join('')
      : '';

    const panelHtml = isExpandido
      ? `
        <div class="tour-hub-panel">
          <p class="tour-hub-panel-desc">${escaparHtml(desc)}</p>
          <div class="tour-hub-sub-list">${subsHtml}</div>
          <div class="tour-hub-panel-actions">
            <button
              type="button"
              class="tour-hub-btn-iniciar"
              data-tour-iniciar-modulo="${escaparHtml(mod.id)}"
            >
              ${escaparHtml(getTourText('tour-hub-iniciar-modulo', 'Iniciar módulo'))}
            </button>
          </div>
        </div>
      `
      : '';

    return `
      <div class="tour-hub-item${modCompletado ? ' is-completed' : ''}${isExpandido ? ' expandido' : ''}" data-tour-modulo-id="${escaparHtml(mod.id)}">
        <button
          type="button"
          class="tour-hub-row"
          data-tour-toggle-modulo="${escaparHtml(mod.id)}"
          aria-expanded="${isExpandido ? 'true' : 'false'}"
        >
          <span class="tour-hub-row-num">${numStr}</span>
          <span class="tour-hub-row-title">${escaparHtml(titulo)}</span>
          <span class="tour-hub-row-badge${modCompletado ? ' is-done' : ''}">${escaparHtml(badgeEstado)}</span>
          <span class="tour-hub-row-chevron" aria-hidden="true">${isExpandido ? '▾' : '▸'}</span>
        </button>
        ${panelHtml}
      </div>
    `;
  }).join('');

  hubOverlay.innerHTML = `
    <div class="tour-hub-shell" role="dialog" aria-modal="true" aria-labelledby="tour-hub-titulo">
      <header class="tour-hub-header">
        <div class="tour-hub-header-text">
          <h2 id="tour-hub-titulo" class="tour-hub-title">${escaparHtml(getTourText('tour-hub-titulo', 'Tutorial · LiraLoud'))}</h2>
          <div class="tour-hub-progreso-inline">
            <span class="tour-hub-progreso-label">
              ${resumen.modulosCompletados}/${resumen.totalModulos} ${escaparHtml(getTourText('tour-hub-modulos', 'módulos'))} · ${resumen.submodulosCompletados}/${resumen.totalSubmodulos} ${escaparHtml(getTourText('tour-hub-submodulos', 'submódulos'))}
            </span>
            <div class="tour-hub-progreso-track" role="progressbar" aria-valuenow="${resumen.porcentaje}" aria-valuemin="0" aria-valuemax="100">
              <div class="tour-hub-progreso-fill" style="width: ${resumen.porcentaje}%"></div>
            </div>
          </div>
        </div>
        <div class="tour-hub-header-actions">
          <button type="button" id="btn-tour-hub-idioma" class="tour-hub-btn-sec">
            ${escaparHtml(getTourText('tour-hub-idioma', 'Idioma'))}
          </button>
          <button type="button" id="btn-tour-hub-cerrar" class="tour-hub-btn-sec" aria-label="${escaparHtml(getTourText('tour-hub-cerrar', 'Cerrar'))}">
            ✕
          </button>
        </div>
      </header>

      <div class="tour-hub-list">
        ${modulosHtml}
      </div>

      <footer class="tour-hub-footer">
        <button type="button" id="btn-tour-hub-completo" class="tour-hub-btn-primario">
          ${escaparHtml(getTourText('tour-hub-ver-completo', 'Ver tutorial completo'))}
        </button>
        <button type="button" id="btn-tour-hub-saltar" class="tour-hub-btn-sec">
          ${escaparHtml(getTourText('tour-hub-saltar', 'Saltar tutorial'))}
        </button>
      </footer>
    </div>
  `;

  hubOverlay.querySelector('#btn-tour-hub-idioma')?.addEventListener('click', () => {
    hubOverlay.style.display = 'none';
    tutorialState.hubAbierto = false;
    mostrarSelectorIdiomaInicial(
      () => {
        abrirHubTutorial();
      },
      true
    );
  });

  hubOverlay.querySelector('#btn-tour-hub-cerrar')?.addEventListener('click', () => {
    cerrarHubTutorial();
  });

  hubOverlay.querySelector('#btn-tour-hub-completo')?.addEventListener('click', () => {
    iniciarTutorialCompleto();
  });

  hubOverlay.querySelector('#btn-tour-hub-saltar')?.addEventListener('click', () => {
    cerrarHubTutorial();
  });

  hubOverlay.querySelectorAll<HTMLButtonElement>('button[data-tour-toggle-modulo]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const modId = btn.dataset.tourToggleModulo || '';
      tutorialState.moduloExpandidoId = tutorialState.moduloExpandidoId === modId ? '' : modId;
      renderizarContenidoHub();
    });
  });

  hubOverlay.querySelectorAll<HTMLButtonElement>('button[data-tour-iniciar-modulo]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const modId = btn.dataset.tourIniciarModulo;
      if (modId) iniciarModuloTutorial(modId);
    });
  });

  hubOverlay.querySelectorAll<HTMLButtonElement>('button[data-tour-iniciar-submodulo]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const subId = btn.dataset.tourIniciarSubmodulo;
      if (subId) iniciarSubmoduloTutorial(subId);
    });
  });
}

export function abrirHubTutorial(): void {
  const overlay = document.getElementById('tour-guia-overlay');
  const card = document.getElementById('tour-card');
  const cierreOverlay = document.getElementById('tour-cierre-overlay');
  const hubOverlay = document.getElementById('tour-hub-overlay');
  if (!hubOverlay) return;

  if (overlay) overlay.style.display = 'none';
  if (card) card.style.display = 'none';
  if (cierreOverlay) cierreOverlay.style.display = 'none';

  tutorialState.hubAbierto = true;
  tutorialState.cierreAbierto = false;
  hubOverlay.style.display = 'flex';
  renderizarContenidoHub();

  void cargarProgresoTutorial().then(() => {
    if (tutorialState.hubAbierto) {
      renderizarContenidoHub();
    }
  });
}

export function cerrarHubTutorial(): void {
  const hubOverlay = document.getElementById('tour-hub-overlay');
  if (hubOverlay) hubOverlay.style.display = 'none';
  tutorialState.hubAbierto = false;
  if (!tutorialState.completado) {
    setTutorialCompletado(true);
    void guardarProgresoTutorial(true);
  }
}

function abrirOverlayPasoDesdeCola(pasoIds: string[]): void {
  const overlay = document.getElementById('tour-guia-overlay');
  const card = document.getElementById('tour-card');
  const hubOverlay = document.getElementById('tour-hub-overlay');
  const cierreOverlay = document.getElementById('tour-cierre-overlay');
  if (!overlay) return;

  if (hubOverlay) hubOverlay.style.display = 'none';
  if (cierreOverlay) cierreOverlay.style.display = 'none';
  tutorialState.hubAbierto = false;
  tutorialState.cierreAbierto = false;

  setTutorialActivo(true);
  document.body.classList.add('tour-guia-activo');

  const win = getTutorialHostWindow();
  const soloLecturaPrevio = Boolean(win?.modoSoloLecturaActivo);
  tutorialState.soloLecturaPrevio = soloLecturaPrevio;
  syncTutorialLegacy({ _soloLecturaPrevioTutorial: soloLecturaPrevio });
  if (soloLecturaPrevio) {
    if (typeof win?.toggleModoSoloLectura === 'function') win.toggleModoSoloLectura(false, true);
    else syncTutorialLegacy({ modoSoloLecturaActivo: false });
  }

  const pasos = tutorialHooks.getPasosTour();
  const primerPasoId = pasoIds[0];
  const idx = pasos.findIndex((p) => p.id === primerPasoId);
  setTutorialPasoActual(idx >= 0 ? idx : 0);

  overlay.style.display = 'block';
  if (card) card.style.display = 'block';
  tutorialHooks.renderizarPasoTour();
}

export function iniciarModuloTutorial(
  moduloId: string,
  modo: ModoEjecucionTutorial = 'modulo'
): void {
  const mod = obtenerModuloPorId(moduloId);
  if (!mod) return;

  const pasoIds = obtenerPasoIdsDeModulo(moduloId);
  if (pasoIds.length === 0) return;

  tutorialState.modoEjecucion = modo;
  tutorialState.moduloActivoId = mod.id;
  tutorialState.submoduloActivoId = mod.submodulos[0]?.id ?? null;
  tutorialState.pasoIdsCola = pasoIds;
  tutorialState.indiceCola = 0;

  if (mod.submodulos[0]) {
    prepararContextoSubmoduloTutorial(mod.submodulos[0].bootstrap);
  }
  abrirOverlayPasoDesdeCola(pasoIds);
}

export function iniciarTutorialCompleto(): void {
  const primerModulo = MODULOS_TUTORIAL[0];
  if (!primerModulo) return;
  iniciarModuloTutorial(primerModulo.id, 'completo');
}

export function iniciarSubmoduloTutorial(submoduloId: string): void {
  const sub = obtenerSubmoduloPorId(submoduloId);
  if (!sub || sub.pasoIds.length === 0) return;

  tutorialState.modoEjecucion = 'submodulo';
  tutorialState.moduloActivoId = sub.moduloId;
  tutorialState.submoduloActivoId = sub.id;
  tutorialState.pasoIdsCola = [...sub.pasoIds];
  tutorialState.indiceCola = 0;

  prepararContextoSubmoduloTutorial(sub.bootstrap);
  abrirOverlayPasoDesdeCola(sub.pasoIds);
}

export function ocultarCierreBloqueTutorial(): void {
  const cierreOverlay = document.getElementById('tour-cierre-overlay');
  if (cierreOverlay) cierreOverlay.style.display = 'none';
  tutorialState.cierreAbierto = false;
}

function registrarProgresoCierre(esModulo: boolean): void {
  if (tutorialState.submoduloActivoId) {
    const resSub = marcarSubmoduloCompletadoPure(
      {
        completado: tutorialState.completado,
        modulos_completados: tutorialState.progresoModulos,
        submodulos_completados: tutorialState.progresoSubmodulos,
      },
      tutorialState.submoduloActivoId
    );
    tutorialState.progresoModulos = resSub.modulos_completados;
    tutorialState.progresoSubmodulos = resSub.submodulos_completados;
  }
  if (esModulo && tutorialState.moduloActivoId) {
    const resMod = marcarModuloCompletadoPure(
      {
        completado: tutorialState.completado,
        modulos_completados: tutorialState.progresoModulos,
        submodulos_completados: tutorialState.progresoSubmodulos,
      },
      tutorialState.moduloActivoId
    );
    tutorialState.progresoModulos = resMod.modulos_completados;
    tutorialState.progresoSubmodulos = resMod.submodulos_completados;
  }
  void guardarProgresoTutorial(true);
}

function resolverMetaCierre(esModulo: boolean) {
  const siguienteMod =
    esModulo && tutorialState.moduloActivoId
      ? obtenerSiguienteModulo(tutorialState.moduloActivoId)
      : null;
  const siguienteSub =
    !esModulo && tutorialState.submoduloActivoId
      ? obtenerSiguienteSubmodulo(tutorialState.submoduloActivoId)
      : null;

  return {
    siguienteMod,
    siguienteSub,
    haySiguiente: Boolean(siguienteMod || siguienteSub),
    titulo: esModulo
      ? getTourText('tour-cierre-mod-titulo', 'Módulo completado')
      : getTourText('tour-cierre-sub-titulo', 'Submódulo completado'),
    btnSiguienteTexto: esModulo
      ? getTourText('tour-cierre-sig-modulo', 'Siguiente módulo →')
      : getTourText('tour-cierre-sig-submodulo', 'Siguiente submódulo →'),
    btnRepetirTexto: esModulo
      ? getTourText('tour-cierre-rep-modulo', 'Repetir módulo')
      : getTourText('tour-cierre-rep-submodulo', 'Repetir submódulo'),
  };
}

export function mostrarCierreBloqueTutorial(): void {
  tutorialHooks.detenerAudioTutorial();
  tutorialHooks.limpiarListenersCondicionales();
  limpiarContextoTransitorioTutorial();
  limpiarEstadoComicTutorial();
  const modalConfig = document.getElementById('modalConfig');
  if (modalConfig) modalConfig.style.display = 'none';
  document.body.classList.remove('tour-config-abierto');
  document.body.classList.remove('tour-descarga-abierto');
  cerrarMenuOcrTour();
  cerrarModalDescargaTour();
  quitarResaltadoTour();

  const card = document.getElementById('tour-card');
  if (card) card.style.display = 'none';

  const modoActual = tutorialState.modoEjecucion;
  const esModulo = modoActual === 'modulo' || modoActual === 'completo';
  registrarProgresoCierre(esModulo);

  const cierreOverlay = document.getElementById('tour-cierre-overlay');
  if (!cierreOverlay) return;

  const {
    siguienteMod,
    siguienteSub,
    haySiguiente,
    titulo,
    btnSiguienteTexto,
    btnRepetirTexto,
  } = resolverMetaCierre(esModulo);

  cierreOverlay.innerHTML = `
    <div class="tour-cierre-card" role="dialog" aria-modal="true" aria-labelledby="tour-cierre-titulo">
      <div class="tour-cierre-check" aria-hidden="true">✓</div>
      <h3 id="tour-cierre-titulo" class="tour-cierre-title">${escaparHtml(titulo)}</h3>
      <div class="tour-cierre-actions">
        ${
          haySiguiente
            ? `<button type="button" id="btn-tour-cierre-siguiente" class="tour-cierre-btn-primario">${escaparHtml(btnSiguienteTexto)}</button>`
            : `<button type="button" id="btn-tour-cierre-finalizar" class="tour-cierre-btn-primario">${escaparHtml(getTourText('tour-cierre-finalizar', 'Finalizar tutorial'))}</button>`
        }
        <button type="button" id="btn-tour-cierre-repetir" class="tour-cierre-btn-sec">${escaparHtml(btnRepetirTexto)}</button>
        <button type="button" id="btn-tour-cierre-hub" class="tour-cierre-btn-sec">${escaparHtml(getTourText('tour-cierre-volver-hub', 'Volver al menú de módulos'))}</button>
      </div>
    </div>
  `;

  cierreOverlay.style.display = 'flex';
  tutorialState.cierreAbierto = true;

  cierreOverlay.querySelector('#btn-tour-cierre-siguiente')?.addEventListener('click', () => {
    ocultarCierreBloqueTutorial();
    if (esModulo && siguienteMod) {
      iniciarModuloTutorial(siguienteMod.id, modoActual === 'completo' ? 'completo' : 'modulo');
    } else if (!esModulo && siguienteSub) {
      iniciarSubmoduloTutorial(siguienteSub.id);
    }
  });

  cierreOverlay.querySelector('#btn-tour-cierre-finalizar')?.addEventListener('click', () => {
    ocultarCierreBloqueTutorial();
    void tutorialHooks.cerrarTutorial(true);
  });

  cierreOverlay.querySelector('#btn-tour-cierre-repetir')?.addEventListener('click', () => {
    ocultarCierreBloqueTutorial();
    if (esModulo && tutorialState.moduloActivoId) {
      iniciarModuloTutorial(
        tutorialState.moduloActivoId,
        modoActual === 'completo' ? 'completo' : 'modulo'
      );
    } else if (!esModulo && tutorialState.submoduloActivoId) {
      iniciarSubmoduloTutorial(tutorialState.submoduloActivoId);
    }
  });

  cierreOverlay.querySelector('#btn-tour-cierre-hub')?.addEventListener('click', () => {
    volverAlHubDesdeTour();
  });
}

export function volverAlHubDesdeTour(): void {
  tutorialHooks.detenerAudioTutorial();
  cerrarExploradorSimuladoTutorial();
  setTutorialActivo(false);
  tutorialHooks.limpiarListenersCondicionales();
  quitarResaltadoTour();
  limpiarContextoTransitorioTutorial();

  const overlay = document.getElementById('tour-guia-overlay');
  const card = document.getElementById('tour-card');
  const cierreOverlay = document.getElementById('tour-cierre-overlay');
  if (overlay) overlay.style.display = 'none';
  if (card) card.style.display = 'none';
  if (cierreOverlay) cierreOverlay.style.display = 'none';
  document.body.classList.remove('tour-guia-activo');

  abrirHubTutorial();
}
