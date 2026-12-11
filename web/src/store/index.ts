export {
  $ajustes,
  $ajustesHidratados,
  $leyendo,
  $modoPrivacidad,
  $paginaActual,
  $rutaPDFActual,
  $totalPaginas,
  DEFAULT_AJUSTES_LECTURA,
  type AppStoreState,
} from './appStore';

export {
  guardarAjustesParciales,
  hidratarAjustesDesdeBackend,
} from './ajustesSync';

export {
  deleteRuntimeField,
  getRuntimeField,
  initRuntimeDefaults,
  patchRuntimeState,
  resetRuntimeStateForTests,
  setRuntimeExternalMirror,
  type RuntimeExternalMirror,
  type RuntimeStateRecord,
} from './runtimeState';
