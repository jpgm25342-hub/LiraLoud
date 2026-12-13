export { CapturaGuardarModal } from './CapturaGuardarModal';
export { CapturaModales } from './CapturaModales';
export { CapturaVerModal } from './CapturaVerModal';
export { MenuContextualVisor } from './MenuContextualVisor';
export {
  calcularContadoresExtraccionPure,
  calcularInterseccionRecorteCanvas,
  clasificarVisibilidadTarjetaPorTab,
  filtrarListaPorTabPure,
  formatearEtiquetaPaginaCaptura,
  generarSvgFallbackMiniatura,
  normalizarTituloCaptura,
  resolverSrcImagenCapturaPure,
  type CajaRectInput,
  type CanvasRectInput,
  type RecorteCanvasResultado,
} from './capturaExtraccionPure';
export {
  $capturaModales,
  abrirModalGuardarCaptura,
  abrirModalVerCaptura,
  actualizarContadoresExtraccion,
  actualizarTituloCaptura,
  cambiarTabExtraccion,
  cargarExtraccionesCompletas,
  cerrarModalGuardarCaptura,
  cerrarModalVerCaptura,
  confirmarGuardarCaptura,
  copiarImagenPortapapeles,
  eliminarCaptura,
  filtrarPorPestanaExtraccion,
  type EstadoCapturaModales,
} from './capturaExtraccionStore';
export {
  iniciarCapaSeleccionRecorte,
  procesarRecorteVisual,
  removerCapaSeleccionRecorte,
  toggleModoRecorteExtraccion,
} from './capturaOverlayEngine';
export { renderizarTarjetaCaptura, type AccionesTarjetaCaptura } from './capturaTarjetaDom';
