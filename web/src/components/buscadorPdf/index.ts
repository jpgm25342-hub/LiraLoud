export { BuscadorPdfPanel } from './BuscadorPdfPanel';
export {
  calcularIndiceNavegacionBusqueda,
  calcularScrollVisorARect,
  claveCoincidenciaBusqueda,
  extraerRectPrincipalBusqueda,
  extraerRectsResaltadoBuscador,
  normalizarRespuestaBusqueda,
  type LoteBusquedaNormalizado,
  type MetricsVisorScroll,
} from './buscadorPdfPure';
export {
  $buscadorPdf,
  abrirBuscadorPDF,
  actualizarQueryBusqueda,
  aplicarResaltadoBuscador,
  buscarMasResultadosPDF,
  cerrarBuscadorPDF,
  ejecutarBusquedaPDF,
  limpiarResaltadoBusqueda,
  navegarBusquedaPDF,
  seleccionarCoincidenciaBusqueda,
  type EstadoBuscadorPdf,
  type EstadoMotorBuscador,
} from './buscadorPdfStore';
