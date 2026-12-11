export {
  ALIASES_IDIOMAS,
  IDIOMAS_VOCES,
  MAPA_IDIOMAS,
  nombresAcciones,
  obtenerNombreIdioma,
  poblarSelectIdiomas,
} from './estadoCatalogos';
export { crearEstadoCoreInicial, inicializarEstadoCore } from './estadoCore';
export {
  getServicioApp,
  invocarServicioApp,
  registrarServiciosApp,
  resetServiciosAppForTests,
  setServicesExternalMirror,
  tieneServicioApp,
  type AppServiceFn,
  type AppServicesRecord,
  type ServicesExternalMirror,
} from './appServices';
export {
  asegurarEelBridgeRecord,
  crearProxyEel,
  crearProxyReturnValuesCallbacks,
  destruirWebviewBridge,
  getEelBridge,
  inicializarWebviewBridge,
} from './webviewBridge';
export type {
  ArrastreEstado, CoreBridgeCallbacks, EelCallableResult, EelProxyApi, EelProxyBase,
  EstadoCoreInicial, IdiomaVozEntry, LibroTeatroEstado, OpcionesCrearProxyEel,
  OpcionesPoblarSelectIdiomas, PyWebViewApiLike, PyWebViewCallbacksMap, PyWebViewReturnValuesRoot,
} from './types';
