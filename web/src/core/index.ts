export { cargarComponentesHTML, esRutaComponenteLocalSegura } from './componentesLoader';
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
  crearProxyEel,
  crearProxyReturnValuesCallbacks,
  destruirWebviewBridge,
  inicializarWebviewBridge,
} from './webviewBridge';
export type {
  ArrastreEstado, CoreBridgeCallbacks, EelCallableResult, EelProxyApi, EelProxyBase,
  EstadoCoreInicial, IdiomaVozEntry, LibroTeatroEstado, OpcionesCrearProxyEel,
  OpcionesPoblarSelectIdiomas, PyWebViewApiLike, PyWebViewCallbacksMap, PyWebViewReturnValuesRoot,
} from './types';
