export {
  ATAJOS_CATALOGO,
  ATAJOS_DEFAULTS,
  ICONOS_ATAJOS_SVG,
  NOMBRES_ACCIONES_ATAJOS,
} from './configAtajosCatalogo';
export {
  activarEscucha,
  cancelarCapturaAtajo,
  formatearTecla,
  iniciarEscuchaAtajo,
  renderizarAtajos,
  restablecerAtajosBase,
} from './configAtajosStore';
export {
  actualizarEqPiperBanda,
  actualizarEqPiperPerfil,
  actualizarIdiomaDictadoConfig,
  actualizarSegmentacionConfig,
  actualizarVisibilidadEqPiperPersonalizado,
  actualizarVolumenConfig,
  restablecerAudioBase,
  sincronizarAudioTabDesdeAjustes,
} from './configAudioTabStore';
export {
  actualizarIconoDuckingDinamico,
  aplicarVisibilidadDucking,
  sincronizarDuckingDesdeAjustes,
  sincronizarDuckingNivel,
  toggleDuckingVolumen,
  togglePausaSistema,
} from './configDuckingStore';
export {
  actualizarEstiloParcial,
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
export {
  actualizarModoPrivacidadConfig,
  actualizarVisibilidadPrecargaHojas,
  notificarBloqueoPrivacidad,
  toggleModoPrivacidad,
  validarCambioMotorTraduccion,
  validarPretraduccionRed,
} from './configPrivacidadStore';
export {
  abrirConfiguracion,
  abrirConfiguracionEnTab,
  actualizarToggleRendimiento,
  cambiarIdiomaUI,
  cambiarTabConfig,
  cerrarConfiguracion,
  establecerPrecargaHojas,
  sincronizarAjustesConfigIniciales,
  sincronizarRendimientoDesdeAjustes,
} from './configRendimientoStore';
export {
  $atajoEscuchando,
  $atajoPreviewTeclas,
  $atajos,
  $blendsKokoro,
  $clonesPocket,
  $configAbierto,
  $estadoAudio,
  $estadoDucking,
  $estadoEstilo,
  $estadoPocketClone,
  $estadoRendimiento,
  $estadoTraduccion,
  $estadoVoiceLab,
  $idiomaUI,
  $tabConfigActivo,
  asegurarAjustesHidratadosConfig,
  estaPrivacidadActivaConfig,
  normalizarIdiomaUICodigo,
  normalizarTabConfig,
  normalizarTraduccionModo,
  normalizarTraduccionMotor,
} from './configState';
export { ConfigAtajosTab } from './ConfigAtajosTab';
export { ConfigAudioDuckingCard } from './ConfigAudioDuckingCard';
export { ConfigAudioEqCard } from './ConfigAudioEqCard';
export { ConfigAudioLecturaTradCard } from './ConfigAudioLecturaTradCard';
export { ConfigAudioTab } from './ConfigAudioTab';
export { ConfigEstiloKaraokeSubCard } from './ConfigEstiloKaraokeSubCard';
export { ConfigEstiloPdfCard } from './ConfigEstiloPdfCard';
export { ConfigEstiloTab } from './ConfigEstiloTab';
export { ConfigEstiloTemaZenCard } from './ConfigEstiloTemaZenCard';
export { ConfigFooter } from './ConfigFooter';
export { ConfigHeader } from './ConfigHeader';
export { ConfigIdiomaTab } from './ConfigIdiomaTab';
export { ConfigModal } from './ConfigModal';
export { ConfigPocketCloneCard } from './ConfigPocketCloneCard';
export { ConfigRendimientoTab } from './ConfigRendimientoTab';
export { ConfigVoiceLabCard } from './ConfigVoiceLabCard';
export {
  actualizarNombrePocketClone,
  cargarYRenderizarClonesPocketUI,
  eliminarClonPocketLive,
  probarMuestraClonPocket,
  procesarArchivoClonPocket,
  toggleGrabacionClonPocket,
} from './configPocketCloneStore';
export {
  convertirBlobAudioAWav,
  detectarMimeTypeGrabacionVoiceLab,
  formatearErrorVoiceLab,
  iniciarODetenerGrabacionGenerica,
  leerBlobABase64,
  mezclarACanalMono,
  refrescarCatalogoYSeleccionarVozLab,
  reproducirMuestraPCM,
  resolverNombreVozLab,
} from './configVoiceLabAudio';
export {
  calcularPesosBlendKokoro,
  EQ_MUESTRA_KOKORO,
  KOKORO_ACENTOS,
  KOKORO_CADENCIAS,
  KOKORO_EXPRESIVIDADES,
  KOKORO_GRUPOS_BASE,
  KOKORO_PERFILES_EQ,
  obtenerGruposVocesKokoroOrdenados,
  resolverIdiomaDesdeAcento,
} from './configVoiceLabCatalogo';
export {
  actualizarCampoVoiceLab,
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
export {
  abrirConfiguracionTraduccion,
  actualizarCampoTraduccion,
  actualizarKaraokeSubtitulos,
  actualizarSubtituloEspaciado,
  actualizarVisibilidadBtnTraduccion,
  aplicarSubtituloEspaciado,
  cerrarSubtituloTraduccion,
  dispararPretraduccionEntorno,
  limpiarCacheTraduccion,
  limpiarCacheTraduccionFrontend,
  limpiarSubtitulosTraduccion,
  mostrarSubtituloTraduccion,
  sincronizarTraduccionDesdeAjustes,
  toggleMenuTraduccion,
} from './configTraduccionStore';
export {
  inicializarConfigBase,
  sincronizarConfigTabsDesdeAjustes,
} from './inicializarConfigBase';
export type {
  AccionAtajo,
  AtajoAccionMeta,
  EstadoAudioTabConfig,
  EstadoDuckingConfig,
  EstadoEstiloConfig,
  EstadoPocketCloneConfig,
  EstadoRendimientoConfig,
  EstadoTraduccionConfig,
  EstadoVoiceLabConfig,
  IdiomaUICodigo,
  KokoroBlendItem,
  KokoroSelectOption,
  KokoroVozGrupo,
  KokoroVozOption,
  LimitesVisiblesRecorte,
  PocketCloneItem,
  SubtituloPalabraAudio,
  SubtituloPartituraRebanada,
  TabConfigId,
  TraduccionModo,
  TraduccionMotor,
} from './types';
