import { useStore } from '@nanostores/preact';
import { $idiomaActual, t } from '../../i18n';
import type { EstadoExportadorMP3, ModoCortePdf } from './exportadorMP3Pure';
import {
  actualizarUIControlesCortePdfExport,
  aplicarTodoRangoPdfExport,
  cerrarModalDescarga,
  iniciarExportacionPdfConfigurado,
  previsualizarPaginaPdfExport,
} from './exportadorMP3Store';

interface PreviewCajaPdfProps {
  imgId: string;
  txtId: string;
  labelKey: string;
  labelFallback: string;
  src: string;
}

function PreviewCajaPdf({ imgId, txtId, labelKey, labelFallback, src }: PreviewCajaPdfProps) {
  return (
    <div style="display:flex; flex-direction:column; align-items:center; gap:4px;">
      <span style="font-size:10px; font-weight:700; color:var(--ui-ink-muted);" data-i18n={labelKey}>{labelFallback}</span>
      <div style="width: 112px; height: 150px; background: var(--ui-subcard); border-radius: 4px; overflow: hidden; display: flex; align-items: center; justify-content: center; border: 2px solid var(--ui-divider);">
        <img id={imgId} src={src || undefined} style={{ maxWidth: '100%', maxHeight: '100%', display: src ? 'block' : 'none' }} />
        <span id={txtId} style={{ fontSize: '10px', color: 'var(--ui-ink-muted)', textAlign: 'center', display: src ? 'none' : undefined }} data-i18n="lbl-previsualizacion">Previsualización</span>
      </div>
    </div>
  );
}

function CortesPdf({ corteModoPdf }: { corteModoPdf: ModoCortePdf }) {
  return (
    <div style="margin-top: 14px; display: flex; gap: 10px; align-items: center; flex-wrap: wrap;">
      <label style="font-size: 12px; font-weight: bold; color: var(--ui-ink-muted);" data-i18n="lbl-corte-mp3">Cortes:</label>
      <select id="pdf-corte-modo" value={corteModoPdf} onChange={(e) => actualizarUIControlesCortePdfExport(e.currentTarget.value)} style="flex:1; min-width:170px; padding:6px; border:1px solid var(--ui-divider); border-radius:4px; background: var(--ui-input-bg); color: var(--ui-ink);">
        <option value="unico" data-i18n="opt-corte-unico">Archivo único</option>
        <option value="pagina" data-i18n="opt-corte-pagina">Por página</option>
        <option value="seccion" data-i18n="opt-corte-seccion">Por sección / capítulo</option>
      </select>
      <span id="pdf-corte-pag-wrap" style={{ display: corteModoPdf === 'pagina' ? 'inline-flex' : 'none', alignItems: 'center', gap: '4px' }}>
        <input type="number" id="pdf-corte-paginas" defaultValue="1" min={1} max={500} style="width:55px; padding:5px; border:1px solid var(--ui-divider); border-radius:4px; background: var(--ui-input-bg); color: var(--ui-ink);" />
        <span style="font-size:11px; color: var(--ui-ink-muted);" data-i18n="lbl-pags-corto">págs</span>
      </span>
    </div>
  );
}

export function ExportadorMP3TabPdf({ activo, estado }: { activo: boolean; estado: EstadoExportadorMP3 }) {
  useStore($idiomaActual);
  return (
    <div id="tab-content-export-pdf" style={{ display: activo ? 'block' : 'none', textAlign: 'left' }}>
      <div id="pdf-export-card-rango" style="display: flex; gap: 20px; background: var(--ui-card); padding: 15px; border-radius: 8px; border: 1px solid var(--ui-divider);">
        <div style="flex: 1; display:flex; flex-direction:column; justify-content:space-between;">
          <div>
            <div style="display:flex; justify-content:space-between; align-items:center;">
              <label style="font-size: 11px; font-weight: bold; color: var(--ui-ink);"><span data-i18n="lbl-paginas">{t('lbl-paginas', 'PÁGINAS:')}</span></label>
              <button type="button" onClick={aplicarTodoRangoPdfExport} className="btn-export-secondary" data-i18n="btn-todo-documento">{t('btn-todo-documento', 'Todo el PDF')}</button>
            </div>
            <div style="display: flex; align-items: center; gap: 10px; margin-top:8px;">
              <input type="number" id="pdf-export-pag-ini" defaultValue="1" min={1} onChange={() => void previsualizarPaginaPdfExport('ini')} style="width:65px; padding:6px; border: 1px solid var(--ui-divider); border-radius: 4px; background: var(--ui-input-bg); color: var(--ui-ink);" />
              <span data-i18n="lbl-a" style="color: var(--ui-ink-muted);">{t('lbl-a', 'a')}</span>
              <input type="number" id="pdf-export-pag-fin" defaultValue="1" min={1} onChange={() => void previsualizarPaginaPdfExport('fin')} style="width:65px; padding:6px; border: 1px solid var(--ui-divider); border-radius: 4px; background: var(--ui-input-bg); color: var(--ui-ink);" />
            </div>
          </div>
          <div style="margin-top: 14px; display: flex; flex-direction: column; gap: 8px;">
            <label style="font-size: 12px; display:flex; align-items:center; gap:7px; cursor:pointer; color: var(--ui-ink);">
              <input type="checkbox" id="pdf-chk-subrayados" defaultChecked style="width:15px; height:15px; cursor:pointer;" />
              <span data-i18n="lbl-pdf-incluir-subrayados">{t('lbl-pdf-incluir-subrayados', 'Incluir subrayados y marcatextos')}</span>
            </label>
            <label
              style="font-size: 12px; display:flex; align-items:center; gap:7px; cursor:pointer; color: var(--ui-ink);"
              title={t('ttl-pdf-aplanar', 'Fusiona los subrayados y cuadros de texto de forma permanente en la página para que no puedan alterarse')}
              data-i18n-title="ttl-pdf-aplanar"
            >
              <input type="checkbox" id="pdf-chk-aplanar" style="width:15px; height:15px; cursor:pointer;" />
              <span data-i18n="lbl-pdf-aplanar">{t('lbl-pdf-aplanar', 'Aplanar ediciones (fijar en página)')}</span>
            </label>
            <label style="font-size: 12px; display:flex; align-items:center; gap:7px; cursor:pointer; color: var(--ui-ink);">
              <input type="checkbox" id="pdf-chk-optimizar" defaultChecked style="width:15px; height:15px; cursor:pointer;" />
              <span data-i18n="lbl-pdf-optimizar">{t('lbl-pdf-optimizar', 'Optimizar y comprimir tamaño')}</span>
            </label>
          </div>
        </div>
        <div style="display:flex; gap:10px; align-items:flex-start;">
          <PreviewCajaPdf imgId="img-preview-pdf-ini" txtId="txt-preview-pdf-ini" labelKey="lbl-preview-inicio" labelFallback="Inicio" src={estado.previewPdfIniSrc} />
          <PreviewCajaPdf imgId="img-preview-pdf-fin" txtId="txt-preview-pdf-fin" labelKey="lbl-preview-fin" labelFallback="Fin" src={estado.previewPdfFinSrc} />
        </div>
      </div>
      <CortesPdf corteModoPdf={estado.corteModoPdf} />
      <p id="txt-estado-export-pdf" style={{ color: estado.estadoPdfColor, fontSize: '12px', marginTop: '8px', minHeight: '16px' }}>
        {estado.estadoPdf}
      </p>
      <div style="display: flex; gap: 10px; margin-top: 14px;">
        <button type="button" id="btn-cancelar-export-pdf" className="btn-export-cancel" onClick={() => void cerrarModalDescarga()} data-i18n="btn-cancelar">{t('btn-cancelar', 'Cancelar')}</button>
        <button type="button" id="btn-iniciar-export-pdf" className="btn-export-primary" disabled={estado.exportandoPdf} onClick={() => void iniciarExportacionPdfConfigurado()} data-i18n="btn-guardar-pdf-estudio">{t('btn-guardar-pdf-estudio', 'GUARDAR DOCUMENTO PDF')}</button>
      </div>
    </div>
  );
}
