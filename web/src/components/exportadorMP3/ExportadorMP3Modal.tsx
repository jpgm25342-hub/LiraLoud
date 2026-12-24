import { useStore } from '@nanostores/preact';
import { useEffect, useRef } from 'preact/hooks';
import { aplicarTraduccionesLegacy } from '../../core/runtime/configRuntime';
import { $idiomaActual, t } from '../../i18n';
import {
  $exportadorMP3,
  cambiarTabModalDescarga,
  cerrarModalDescarga,
} from './exportadorMP3Store';
import { ExportadorMP3TabAudio } from './ExportadorMP3TabAudio';
import { ExportadorMP3TabPdf } from './ExportadorMP3TabPdf';

function IconoMicExport() {
  return (
    <svg className="svg-icon" viewBox="0 0 64 64" width="18" height="18" aria-hidden="true">
      <path className="svg-main" fill="var(--ui-svg-main)" d="M32,44c6.629,0,12-5.371,12-12V12c0-6.629-5.371-12-12-12S20,5.371,20,12v20C20,38.629,25.371,44,32,44z M28,12c0-2.211,1.789-4,4-4s4,1.789,4,4v20c0,2.211-1.789,4-4,4s-4-1.789-4-4V12z" />
      <path className="svg-main" fill="var(--ui-svg-main)" d="M52,28c-2.211,0-4,1.789-4,4c0,8.836-7.164,16-16,16s-16-7.164-16-16c0-2.211-1.789-4-4-4s-4,1.789-4,4 c0,11.887,8.656,21.73,20,23.641V60c0,2.211,1.789,4,4,4s4-1.789,4-4v-4.359C47.344,53.73,56,43.887,56,32 C56,29.789,54.211,28,52,28z" />
      <path className="svg-sec" fill="var(--ui-svg-sec)" d="M28,12c0-2.211,1.789-4,4-4s4,1.789,4,4v20c0,2.211-1.789,4-4,4s-4-1.789-4-4V12z" />
    </svg>
  );
}

function IconoPdfExport() {
  return (
    <svg className="svg-icon" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
      <path className="svg-main" fill="var(--ui-svg-main)" d="M14 2H6C4.89543 2 4 2.89543 4 4V20C4 21.1046 4.89543 22 6 22H18C19.1046 22 20 21.1046 20 20V8L14 2ZM18 20H6V4H13V9H18V20Z" />
      <path className="svg-sec" fill="var(--ui-svg-sec)" d="M12 18L8.5 14.5L9.91 13.09L11 14.17V10.5H13V14.17L14.09 13.09L15.5 14.5L12 18Z" />
    </svg>
  );
}

function restaurarFocoExport(el: HTMLElement | null): void {
  if (!el || !document.contains(el)) return;
  try { el.focus({ preventScroll: true }); } catch { /* Ignorar si no es enfocable */ }
}

function manejarEscapeExport(e: KeyboardEvent): void {
  if (e.key !== 'Escape') return;
  if (document.getElementById('lira-dialog-overlay')?.classList.contains('activo')) return;
  e.preventDefault();
  void cerrarModalDescarga();
}

function useExportadorDialogLifecycle(abierto: boolean): void {
  const prevAbiertoRef = useRef<boolean>(false);
  const prevFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (abierto && !prevAbiertoRef.current) {
      prevFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    } else if (!abierto && prevAbiertoRef.current) {
      const prevEl = prevFocusRef.current;
      prevFocusRef.current = null;
      restaurarFocoExport(prevEl);
    }
    prevAbiertoRef.current = abierto;
  }, [abierto]);

  useEffect(() => {
    if (!abierto) return;
    document.addEventListener('keydown', manejarEscapeExport);
    return () => document.removeEventListener('keydown', manejarEscapeExport);
  }, [abierto]);
}

export function ExportadorMP3Modal() {
  useStore($idiomaActual);
  const estado = useStore($exportadorMP3);
  const modalRef = useRef<HTMLDivElement>(null);
  useExportadorDialogLifecycle(estado.abierto);

  useEffect(() => {
    const aplicar = () => { if (modalRef.current) aplicarTraduccionesLegacy(modalRef.current); };
    aplicar();
    window.addEventListener('lira:idioma-cambiado', aplicar);
    return () => window.removeEventListener('lira:idioma-cambiado', aplicar);
  }, []);

  return (
    <div ref={modalRef} id="modal-descarga" data-testid="modal-descarga" data-v3-modal="true" className="overlay-bloqueante" role="dialog" aria-modal="true" aria-labelledby="exportador-mp3-titulo-lbl" style={{ display: estado.abierto ? 'flex' : 'none', pointerEvents: 'auto' }}>
      <div id="panel-descarga" style="width: 560px; padding: 22px 25px; border-radius: 12px; box-shadow: var(--ui-shadow-modal); background: var(--ui-panel); border: 1px solid var(--ui-divider);">
        <div style="display:flex; justify-content:space-between; align-items:center; border-bottom: 2px solid var(--ui-divider); padding-bottom: 10px; margin-bottom: 12px;">
          <h3 style="margin:0; color: var(--ui-ink); border:none; padding:0;">
            <span id="exportador-mp3-titulo-lbl" data-i18n="lbl-exportar-audio">
              {t('lbl-exportar-audio', 'Exportar y Guardar Estudio')}
            </span>
          </h3>
          <button type="button" className="btn-cerrar-x" onClick={() => void cerrarModalDescarga()} title={t('btn-cerrar', 'Cerrar')} data-i18n-title="btn-cerrar">
            ×
          </button>
        </div>
        <div className="tabs-descarga-header" style="display:flex; gap:8px; margin-bottom:15px; border-bottom:1px solid var(--ui-divider); padding-bottom:8px;">
          <button type="button" id="tab-btn-export-mp3" className={estado.tabActiva === 'mp3' ? 'tab-btn active' : 'tab-btn'} onClick={() => cambiarTabModalDescarga('mp3')} style="flex:1; display:flex; align-items:center; justify-content:center; gap:7px; border-radius:6px;">
            <IconoMicExport />
            <span data-i18n="tab-export-mp3">{t('tab-export-mp3', 'Exportar Audio MP3')}</span>
          </button>
          <button type="button" id="tab-btn-export-pdf" className={estado.tabActiva === 'pdf' ? 'tab-btn active' : 'tab-btn'} onClick={() => cambiarTabModalDescarga('pdf')} style="flex:1; display:flex; align-items:center; justify-content:center; gap:7px; border-radius:6px;">
            <IconoPdfExport />
            <span data-i18n="tab-export-pdf">{t('tab-export-pdf', 'Guardar / Exportar PDF')}</span>
          </button>
        </div>
        <ExportadorMP3TabAudio activo={estado.tabActiva === 'mp3'} estado={estado} />
        <ExportadorMP3TabPdf activo={estado.tabActiva === 'pdf'} estado={estado} />
      </div>
    </div>
  );
}
