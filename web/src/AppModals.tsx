import { LazyModalSlot } from './components/common/LazyModalSlot';
import { LiraAIModal } from './components/liraAI';
import { $modalNotasAbierto } from './components/notas/notasCoreState';
import { NotaRapidaPanel } from './components/notas/NotaRapidaPanel';
import { $organizarPdfAbierto } from './components/organizarPdf/organizarPdfState';
import { $tiendaOllamaAbierta } from './components/tiendaOllama/tiendaOllamaStore';
import { $tiendaVocesAbierta } from './components/tiendaVoces/tiendaVocesStore';
import { $bibliotecaAbierta } from './engines/herramientas/bibliotecaEngine';
import { BuscadorPdfPanel } from './components/buscadorPdf';
import { CapturaModales } from './components/capturaExtraccion';
import { ConfigModal } from './components/config';
import { ActualizadorModal } from './components/actualizador';
import { CreditosModal } from './components/creditos';
import { DiccionarioModal } from './components/diccionario';
import { EditorHerramientasUI } from './components/editorHerramientas';
import { ExportadorMP3Modal } from './components/exportadorMP3';
import { FigurasPdfUI } from './components/figurasPdf';
import { GuardarCambiosPdfModal } from './components/editor/GuardarCambiosPdfModal';
import { OcrModales } from './components/ocr';
import { LanzadorModal } from './components/shell';
import { EditorVinietasBar } from './components/lector/EditorVinietasBar';
import { ReproducirSecuenciaOverlay } from './components/lector/ReproducirSecuenciaOverlay';
import { TeatroAvisoZen, TeatroMarcajeBar, TeatroModal } from './components/teatro';
import { TraduccionDocModales } from './components/traduccion';
import { ZenYHerramientasPaneles } from './components/zenPaneles';

const loadTiendaOllamaModal = () =>
  import('./components/tiendaOllama/TiendaOllamaModal').then((m) => m.TiendaOllamaModal);
const loadTiendaVocesModal = () =>
  import('./components/tiendaVoces/TiendaVocesModal').then((m) => m.TiendaVocesModal);
const loadBibliotecaModal = () =>
  import('./components/biblioteca/BibliotecaModal').then((m) => m.BibliotecaModal);
const loadOrganizarPdfModal = () =>
  import('./components/organizarPdf/OrganizarPdfModal').then((m) => m.OrganizarPdfModal);
const loadNotasModal = () =>
  import('./components/notas/NotasModal').then((m) => m.NotasModal);

export function AppModals() {
  return (
    <>
      <LazyModalSlot abiertoAtom={$tiendaOllamaAbierta} loader={loadTiendaOllamaModal} />
      <LazyModalSlot abiertoAtom={$tiendaVocesAbierta} loader={loadTiendaVocesModal} />
      <LazyModalSlot abiertoAtom={$bibliotecaAbierta} loader={loadBibliotecaModal} />
      <LazyModalSlot abiertoAtom={$organizarPdfAbierto} loader={loadOrganizarPdfModal} />
      <NotaRapidaPanel />
      <LazyModalSlot abiertoAtom={$modalNotasAbierto} loader={loadNotasModal} />
      <DiccionarioModal />
      <TeatroModal />
      <TeatroAvisoZen />
      <TeatroMarcajeBar />
      <LiraAIModal />
      <ConfigModal />
      <ExportadorMP3Modal />
      <CreditosModal />
      <ActualizadorModal />
      <BuscadorPdfPanel />
      <OcrModales />
      <TraduccionDocModales />
      <CapturaModales />
      <EditorHerramientasUI />
      <FigurasPdfUI />
      <GuardarCambiosPdfModal />
      <ZenYHerramientasPaneles />
      <LanzadorModal />
      <EditorVinietasBar />
      <ReproducirSecuenciaOverlay />
    </>
  );
}
