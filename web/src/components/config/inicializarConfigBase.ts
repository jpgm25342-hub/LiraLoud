import {
  leerMisAtajosLegacy,
  obtenerIdiomaActualLegacy,
} from '../../core/runtime/configRuntime';
import {
  registrarPuenteConfigBase,
  registrarPuenteConfigEstiloDuckingTrad,
  registrarPuenteConfigTabs,
  registrarPuenteConfigVoiceLab,
  sincronizarMisAtajosLegacy,
  sincronizarPrivacidadLegacy,
  sincronizarSubtituloPalabrasLegacy,
} from '../../core/runtime/uiRuntimeOps';
import { $ajustes, $modoPrivacidad } from '../../store';
import type { AjustesLectura } from '../../types/bridge';
import { ATAJOS_DEFAULTS } from './configAtajosCatalogo';
import {
  activarEscucha,
  formatearTecla,
  renderizarAtajos,
  restablecerAtajosBase,
} from './configAtajosStore';
import {
  actualizarVisibilidadEqPiperPersonalizado,
  restablecerAudioBase,
  sincronizarAudioTabDesdeAjustes,
} from './configAudioTabStore';
import {
  actualizarIconoDuckingDinamico,
  aplicarVisibilidadDucking,
  sincronizarDuckingDesdeAjustes,
  sincronizarDuckingNivel,
} from './configDuckingStore';
import {
  aplicarMargenDinamico,
  aplicarRecorteDinamico,
  aplicarZoomDinamico,
  obtenerLimitesVisiblesRecorte,
  restablecerEstiloBase,
  sincronizarEstiloDesdeAjustes,
  toggleBotonKofi,
  toggleDarkMode,
  toggleVisibilidadElemento,
} from './configEstiloStore';
import {
  actualizarVisibilidadPrecargaHojas,
  notificarBloqueoPrivacidad,
  toggleModoPrivacidad,
  validarCambioMotorTraduccion,
  validarPretraduccionRed,
} from './configPrivacidadStore';
import {
  abrirConfiguracion,
  abrirConfiguracionEnTab,
  cambiarIdiomaUI,
  cambiarTabConfig,
  cerrarConfiguracion,
  establecerPrecargaHojas,
  sincronizarAjustesConfigIniciales,
  sincronizarRendimientoDesdeAjustes,
} from './configRendimientoStore';
import {
  $atajos,
  $idiomaUI,
  normalizarIdiomaUICodigo,
} from './configState';
import {
  cargarYRenderizarClonesPocketUI,
  eliminarClonPocketLive,
  probarMuestraClonPocket,
  procesarArchivoClonPocket,
  toggleGrabacionClonPocket,
} from './configPocketCloneStore';
import {
  actualizarEtiquetasBlendKokoro,
  cargarYRenderizarMezclasKokoroUI,
  eliminarMezclaKokoroLive,
  guardarMezclaKokoroLive,
  procesarArchivoMuestraAudio,
  probarMezclaKokoroLive,
  reproducirMuestraRapidaBlend,
  sincronizarVoiceLabDesdeAjustes,
  toggleGrabacionMuestraAudio,
} from './configVoiceLabStore';
import { reproducirMuestraPCM } from './configVoiceLabAudio';
import {
  abrirConfiguracionTraduccion,
  actualizarKaraokeSubtitulos,
  actualizarVisibilidadBtnTraduccion,
  aplicarSubtituloEspaciado,
  cerrarSubtituloTraduccion,
  dispararPretraduccionEntorno,
  limpiarCacheTraduccionFrontend,
  limpiarSubtitulosTraduccion,
  mostrarSubtituloTraduccion,
  sincronizarTraduccionDesdeAjustes,
  toggleMenuTraduccion,
} from './configTraduccionStore';

export function sincronizarConfigTabsDesdeAjustes(ajustes: AjustesLectura): void {
  const priv = Boolean(ajustes.modo_privacidad);
  $modoPrivacidad.set(priv);
  sincronizarPrivacidadLegacy(priv);

  const idiomaRaw =
    typeof ajustes.idioma_ui === 'string' && ajustes.idioma_ui
      ? ajustes.idioma_ui
      : obtenerIdiomaActualLegacy();
  $idiomaUI.set(normalizarIdiomaUICodigo(idiomaRaw));

  sincronizarRendimientoDesdeAjustes(ajustes);
  sincronizarAudioTabDesdeAjustes(ajustes);
  sincronizarEstiloDesdeAjustes(ajustes);
  sincronizarDuckingDesdeAjustes(ajustes);
  sincronizarTraduccionDesdeAjustes(ajustes);
  sincronizarVoiceLabDesdeAjustes(ajustes);

  const atajosLegacy = leerMisAtajosLegacy();
  if (Object.keys($atajos.get()).length === 0) {
    const combinado = { ...ATAJOS_DEFAULTS, ...atajosLegacy };
    $atajos.set(combinado);
    sincronizarMisAtajosLegacy(combinado);
  }
}

export function inicializarConfigBase(): void {
  registrarPuenteConfigBase({
    abrirConfiguracion,
    cerrarConfiguracion,
    cambiarTabConfig,
    abrirConfiguracionEnTab,
    toggleModoPrivacidad,
    notificarBloqueoPrivacidad,
    validarCambioMotorTraduccion,
    actualizarVisibilidadPrecargaHojas,
    validarPretraduccionRed,
    renderizarAtajos,
    activarEscucha,
    formatearTecla,
    restablecerAtajosBase,
    cambiarIdiomaUI,
    establecerPrecargaHojas,
  });

  registrarPuenteConfigEstiloDuckingTrad({
    toggleDarkMode,
    toggleVisibilidadElemento,
    toggleBotonKofi,
    aplicarZoomDinamico,
    aplicarMargenDinamico,
    aplicarRecorteDinamico,
    obtenerLimitesVisiblesRecorte,
    restablecerEstiloBase,
    sincronizarDuckingNivel,
    actualizarIconoDuckingDinamico,
    aplicarVisibilidadDucking,
    toggleMenuTraduccion,
    abrirConfiguracionTraduccion,
    actualizarVisibilidadBtnTraduccion,
    mostrarSubtituloTraduccion,
    actualizarKaraokeSubtitulos,
    cerrarSubtituloTraduccion,
    limpiarSubtitulosTraduccion,
    aplicarSubtituloEspaciado,
    dispararPretraduccionEntorno,
    limpiarCacheTraduccionFrontend,
  });

  registrarPuenteConfigVoiceLab({
    actualizarEtiquetasBlendKokoro,
    probarMezclaKokoroLive,
    guardarMezclaKokoroLive,
    procesarArchivoMuestraAudio,
    toggleGrabacionMuestraAudio,
    eliminarMezclaKokoroLive,
    cargarYRenderizarMezclasKokoroUI,
    reproducirMuestraRapidaBlend,
    reproducirMuestraPCM,
    procesarArchivoClonPocket,
    toggleGrabacionClonPocket,
    cargarYRenderizarClonesPocketUI,
    probarMuestraClonPocket,
    eliminarClonPocketLive,
  });

  registrarPuenteConfigTabs({
    restablecerAudioBase,
    sincronizarConfigTabsDesdeAjustes,
    actualizarVisibilidadEqPiperPersonalizado,
  });

  sincronizarPrivacidadLegacy($modoPrivacidad.get());
  sincronizarSubtituloPalabrasLegacy([], -1);

  void (async () => {
    await sincronizarAjustesConfigIniciales();
    sincronizarConfigTabsDesdeAjustes($ajustes.get());
    void cargarYRenderizarMezclasKokoroUI();
    void cargarYRenderizarClonesPocketUI();
  })();
}
