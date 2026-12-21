import { BibliotecaModal } from './components/biblioteca';
import { OrganizarPdfModal } from './components/organizarPdf/OrganizarPdfModal';
import { BuscadorPdfPanel } from './components/buscadorPdf';
import { CapturaModales } from './components/capturaExtraccion';
import { ConfigModal } from './components/config';
import { CreditosModal } from './components/creditos';
import { DiccionarioModal } from './components/diccionario';
import { EditorHerramientasUI } from './components/editorHerramientas';
import { ExportadorMP3Modal } from './components/exportadorMP3';
import { FigurasPdfUI } from './components/figurasPdf';
import { GuardarCambiosPdfModal } from './components/editor/GuardarCambiosPdfModal';
import { LiraAIModal } from './components/liraAI';
import { NotaRapidaPanel, NotasModal } from './components/notas';
import { OcrModales } from './components/ocr';
import { LanzadorModal } from './components/shell';
import { EditorVinietasBar } from './components/lector/EditorVinietasBar';
import { ReproducirSecuenciaOverlay } from './components/lector/ReproducirSecuenciaOverlay';
import { TeatroAvisoZen, TeatroMarcajeBar, TeatroModal } from './components/teatro';
import { TiendaOllamaModal } from './components/tiendaOllama';
import { TiendaVocesModal } from './components/tiendaVoces';
import { TraduccionDocModales } from './components/traduccion';
import { ZenYHerramientasPaneles } from './components/zenPaneles';

export function AppModals() {
  return (
    <>
      <TiendaOllamaModal />
      <TiendaVocesModal />
      <BibliotecaModal />
      <OrganizarPdfModal />
      <NotaRapidaPanel />
      <NotasModal />
      <DiccionarioModal />
      <TeatroModal />
      <TeatroAvisoZen />
      <TeatroMarcajeBar />
      <LiraAIModal />
      <ConfigModal />
      <ExportadorMP3Modal />
      <CreditosModal />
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
