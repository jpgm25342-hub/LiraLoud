import { useEffect } from 'preact/hooks';
import { aplicarTraduccionesLegacy } from '../../core/runtime/configRuntime';
import { OcrDecisionModal } from './OcrDecisionModal';
import { OcrProgresoModal } from './OcrProgresoModal';
import { OcrRangoModal } from './OcrRangoModal';
import {
  $ocrState,
  cancelarBatchOCRYLeer,
  cerrarModalOCRDecision,
  cerrarModalRangoOCR,
  iniciarRangoOCRConfirmado,
} from './ocrStore';

const OCR_MODAL_IDS = ['modal-ocr-decision', 'modal-ocr-rango', 'modal-ocr-progreso'] as const;

function manejarKeydownRango(e: KeyboardEvent): void {
  if (e.key === 'Escape') {
    e.preventDefault();
    cerrarModalRangoOCR();
    return;
  }
  if (e.key === 'Enter' && document.activeElement?.tagName !== 'BUTTON') {
    e.preventDefault();
    const btnConfirm = document.getElementById('btn-ocr-rango-confirmar');
    if (btnConfirm) btnConfirm.click();
    else void iniciarRangoOCRConfirmado();
  }
}

function manejarKeydownOcrModal(e: KeyboardEvent): void {
  if (document.getElementById('lira-dialog-overlay')?.classList.contains('activo')) return;
  const est = $ocrState.get();
  if (est.modalRangoAbierto) { manejarKeydownRango(e); return; }
  if (est.modalDecisionAbierto && e.key === 'Escape') {
    e.preventDefault();
    cerrarModalOCRDecision();
    return;
  }
  if (est.modalProgresoAbierto && e.key === 'Escape') {
    e.preventDefault();
    cancelarBatchOCRYLeer();
  }
}

export function OcrModales() {
  useEffect(() => {
    const aplicar = () => {
      for (const id of OCR_MODAL_IDS) {
        const el = document.getElementById(id);
        if (el) aplicarTraduccionesLegacy(el);
      }
    };
    aplicar();
    window.addEventListener('lira:idioma-cambiado', aplicar);
    return () => window.removeEventListener('lira:idioma-cambiado', aplicar);
  }, []);

  useEffect(() => {
    document.addEventListener('keydown', manejarKeydownOcrModal);
    return () => document.removeEventListener('keydown', manejarKeydownOcrModal);
  }, []);

  return (
    <>
      <OcrDecisionModal />
      <OcrRangoModal />
      <OcrProgresoModal />
    </>
  );
}
