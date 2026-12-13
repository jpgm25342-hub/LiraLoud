import { traducirTextoExportLegacy } from '../../core/runtime/exportadorRuntime';
import type { EstadoExportadorMP3, ModoCorteMp3 } from './exportadorMP3Pure';
import {
  abrirComboMp3,
  actModalVel,
  actualizarUIControlesCorteMp3,
  actualizarUIControlesTraduccionMp3,
  cerrarModalDescarga,
  filtrarComboMp3,
  iniciarDescargaFinal,
  previsualizarPagina,
  seleccionarComboMp3,
} from './exportadorMP3Store';

interface PreviewCajaProps {
  imgId: string;
  txtId: string;
  labelKey: string;
  labelFallback: string;
  src: string;
}

function PreviewCajaMp3({ imgId, txtId, labelKey, labelFallback, src }: PreviewCajaProps) {
  return (
    <div style="display:flex; flex-direction:column; align-items:center; gap:4px;">
      <span style="font-size:10px; font-weight:700; color:#64748b;" data-i18n={labelKey}>{labelFallback}</span>
      <div style="width: 112px; height: 150px; background: #ddd; border-radius: 4px; overflow: hidden; display: flex; align-items: center; justify-content: center; border: 2px solid #bdc3c7;">
        <img id={imgId} src={src || undefined} style={{ maxWidth: '100%', maxHeight: '100%', display: src ? 'block' : 'none' }} />
        <span id={txtId} style={{ fontSize: '10px', color: '#7f8c8d', textAlign: 'center', display: src ? 'none' : undefined }} data-i18n="lbl-previsualizacion">Previsualización</span>
      </div>
    </div>
  );
}

function CombosVozMp3() {
  return (
    <div style="display: flex; gap: 15px; margin-bottom: 15px;">
      <div style="flex: 1; position: relative;">
        <label style="font-size: 11px; font-weight: bold; color: #7f8c8d;"><span data-i18n="lbl-idioma-mp3">🌐 IDIOMA:</span></label>
        <div style="position: relative;">
          <input type="text" id="busqueda-idioma-mp3" placeholder="Español..." data-i18n-placeholder="ph-idioma-mp3" onInput={() => filtrarComboMp3('idioma')} onClick={() => abrirComboMp3('idioma')} style="width:100%; padding:8px; border: 1px solid #bdc3c7; border-radius: 4px; box-sizing: border-box;" />
          <span style="position: absolute; right: 10px; top: 8px; color: #bdc3c7; pointer-events: none;">▼</span>
        </div>
        <select id="modal-filtro-idioma" className="opcion-combo" size={5} onChange={() => seleccionarComboMp3('idioma')} style="display:none; position:absolute; width:100%; z-index:1001; background:white; border:1px solid #3498db;" />
      </div>
      <div style="flex: 1; position: relative;">
        <label style="font-size: 11px; font-weight: bold; color: #7f8c8d;"><span data-i18n="lbl-voz-mp3">🗣️ VOZ (Escribe para buscar):</span></label>
        <div style="position: relative;">
          <input type="text" id="busqueda-voz-mp3" placeholder="Raul, Dalia..." data-i18n-placeholder="ph-voz-mp3" onInput={() => filtrarComboMp3('voz')} onClick={() => abrirComboMp3('voz')} style="width:100%; padding:8px; border: 1px solid #bdc3c7; border-radius: 4px; box-sizing: border-box;" />
          <span style="position: absolute; right: 10px; top: 8px; color: #bdc3c7; pointer-events: none;">▼</span>
        </div>
        <select id="modal-voz" className="opcion-combo" size={6} onChange={() => seleccionarComboMp3('voz')} style="display:none; position:absolute; width:100%; z-index:1001; background:white; border:1px solid #3498db;" />
      </div>
    </div>
  );
}

function OpcionesTeatroTradMp3({ traduccionActiva }: { traduccionActiva: boolean }) {
  return (
    <>
      <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-top: 15px;">
        <div id="mp3-box-teatro" style="background: #f0f0f0; padding: 10px; border-radius: 5px; border: 1px solid #ccc;">
          <label style="display: flex; align-items: center; gap: 8px; cursor: pointer; justify-content: center;">
            <input type="checkbox" id="chk-teatro-export" style="width: 17px; height: 17px; cursor: pointer;" />
            <span style="font-size: 12px; font-weight: bold; color: #d33682;"><span data-i18n="lbl-teatro-export">🎭 ACTIVAR MODO TEATRO</span></span>
          </label>
        </div>
        <div id="mp3-box-traduccion" style="background: #eef6fc; padding: 10px; border-radius: 5px; border: 1px solid #b8daff;">
          <label style="display: flex; align-items: center; gap: 8px; cursor: pointer; justify-content: center;">
            <input type="checkbox" id="chk-traduccion-export" checked={traduccionActiva} onChange={(e) => actualizarUIControlesTraduccionMp3(e.currentTarget.checked)} style="width: 17px; height: 17px; cursor: pointer;" />
            <span style="font-size: 12px; font-weight: bold; color: #1d4ed8;"><span data-i18n="lbl-traduccion-export">🌐 Con traducción</span></span>
          </label>
        </div>
      </div>
      <div id="mp3-trad-wrap" style={{ display: traduccionActiva ? 'flex' : 'none', marginTop: '10px', padding: '8px 10px', background: '#f8fafc', border: '1px solid #cbd5e1', borderRadius: '6px', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
        <select id="mp3-trad-destino" style="flex: 1; min-width: 130px; padding: 5px; border: 1px solid #bdc3c7; border-radius: 4px; font-size: 12px;" />
        <select id="mp3-trad-modo" style="flex: 1; min-width: 140px; padding: 5px; border: 1px solid #bdc3c7; border-radius: 4px; font-size: 12px;">
          <option value="solo_traduccion" data-i18n="opt-trad-solo">Solo traducción</option>
          <option value="aprendizaje" data-i18n="opt-trad-bilingue">Original + Traducción</option>
        </select>
      </div>
    </>
  );
}

function CortesMp3({ corteModoMp3 }: { corteModoMp3: ModoCorteMp3 }) {
  return (
    <div style="margin-top: 12px; display: flex; gap: 10px; align-items: center; flex-wrap: wrap;">
      <label style="font-size: 12px; font-weight: bold; color: #555;" data-i18n="lbl-corte-mp3">Cortes:</label>
      <select id="mp3-corte-modo" value={corteModoMp3} onChange={(e) => actualizarUIControlesCorteMp3(e.currentTarget.value)} style="flex:1; min-width:160px; padding:6px; border:1px solid #bdc3c7; border-radius:4px;">
        <option value="unico" data-i18n="opt-corte-unico">Archivo único</option>
        <option value="pagina" data-i18n="opt-corte-pagina">Por página</option>
        <option value="seccion" data-i18n="opt-corte-seccion">Por sección / capítulo</option>
        <option value="duracion" data-i18n="opt-corte-duracion">Por duración máxima (min)</option>
      </select>
      <span id="mp3-corte-pag-wrap" style={{ display: corteModoMp3 === 'pagina' ? 'inline-flex' : 'none', alignItems: 'center', gap: '4px' }}>
        <input type="number" id="mp3-corte-paginas" defaultValue="1" min={1} max={500} style="width:55px; padding:5px;" />
        <span style="font-size:11px;" data-i18n="lbl-pags-corto">págs</span>
      </span>
      <span id="mp3-corte-min-wrap" style={{ display: corteModoMp3 === 'duracion' ? 'inline-flex' : 'none', alignItems: 'center', gap: '4px' }}>
        <input type="number" id="mp3-corte-minutos" defaultValue="15" min={1} max={180} style="width:55px; padding:5px;" />
        <span style="font-size:11px;">min</span>
      </span>
      <label style="font-size: 12px; display:inline-flex; align-items:center; gap:5px; cursor:pointer;">
        <input type="checkbox" id="mp3-chk-zip" defaultChecked />
        <span data-i18n="lbl-empaquetar-zip">ZIP si hay varios</span>
      </label>
    </div>
  );
}

function AccionesEstadoMp3({ estado }: { estado: EstadoExportadorMP3 }) {
  return (
    <>
      <div id="barra-contenedor" style={{ display: estado.exportandoMp3 ? 'block' : 'none', marginTop: '15px' }}>
        <div id="barra-progreso" />
      </div>
      <p id="txt-estado-descarga" style={{ color: estado.estadoMp3Color, fontSize: '12px', marginTop: '5px', minHeight: '15px' }}>
        {estado.estadoMp3}
      </p>
      <div style="display: flex; gap: 10px; margin-top: 20px;">
        <button type="button" id="btn-cancelar-exportacion" onClick={() => void cerrarModalDescarga()} style="flex:1; padding:12px; background:#95a5a6; border:none; color:white; border-radius:6px; cursor:pointer;">
          {estado.exportandoMp3 ? (
            <span key="detener">{traducirTextoExportLegacy('btn-detener-exportacion', 'Detener exportación')}</span>
          ) : (
            <span key="cancelar" data-i18n="btn-cancelar">Cancelar</span>
          )}
        </button>
        <button type="button" id="btn-iniciar-descarga" onClick={() => void iniciarDescargaFinal()} style={{ display: estado.exportandoMp3 ? 'none' : 'block', flex: 2, padding: '12px', background: '#27ae60', border: 'none', color: 'white', borderRadius: '6px', cursor: 'pointer', fontWeight: 'bold' }} data-i18n="btn-generar-mp3">
          GENERAR ESTUDIO MP3
        </button>
      </div>
    </>
  );
}

export function ExportadorMP3TabAudio({ activo, estado }: { activo: boolean; estado: EstadoExportadorMP3 }) {
  return (
    <div id="tab-content-export-mp3" style={{ display: activo ? 'block' : 'none' }}>
      <CombosVozMp3 />
      <div style="display: flex; gap: 20px; background: #f8f9fa; padding: 15px; border-radius: 8px; border: 1px solid #ecf0f1;">
        <div style="flex: 1;">
          <label style="font-size: 11px; font-weight: bold;"><span data-i18n="lbl-paginas">📄 PÁGINAS:</span></label>
          <div style="display: flex; align-items: center; gap: 10px; margin-top:5px;">
            <input type="number" id="modal-pag-ini" defaultValue="1" onChange={() => void previsualizarPagina('ini')} style="width:60px; padding:5px;" />
            <span data-i18n="lbl-a">a</span>
            <input type="number" id="modal-pag-fin" defaultValue="1" onChange={() => void previsualizarPagina('fin')} style="width:60px; padding:5px;" />
          </div>
          <div style="margin-top: 15px; display: grid; grid-template-columns: 1fr 1fr; gap: 10px;">
            <label style="font-size: 12px;"><input type="checkbox" id="mp3-chk-abbr" defaultChecked /> <span data-i18n="lbl-abbr-chk">Abreviaturas</span></label>
            <label style="font-size: 12px;"><input type="checkbox" id="mp3-chk-limits" defaultChecked /> <span data-i18n="lbl-limites-chk">Límites</span></label>
          </div>
        </div>
        <div style="display:flex; gap:10px; align-items:flex-start;">
          <PreviewCajaMp3 imgId="img-preview-mp3-ini" txtId="txt-preview-mp3-ini" labelKey="lbl-preview-inicio" labelFallback="Inicio" src={estado.previewMp3IniSrc} />
          <PreviewCajaMp3 imgId="img-preview-mp3-fin" txtId="txt-preview-mp3-fin" labelKey="lbl-preview-fin" labelFallback="Fin" src={estado.previewMp3FinSrc} />
        </div>
      </div>
      <div style="margin-top: 15px;">
        <label style="font-size: 12px;"><span data-i18n="lbl-velocidad-mp3">🐇 VELOCIDAD:</span> <span id="modal-val-vel">{`${estado.velocidad}x`}</span></label>
        <input type="range" id="modal-rng-vel" min="0.5" max="3.0" value={estado.velocidad} step="0.1" onInput={(e) => actModalVel(e.currentTarget.value)} style="width:100%;" />
      </div>
      <OpcionesTeatroTradMp3 traduccionActiva={estado.traduccionActiva} />
      <CortesMp3 corteModoMp3={estado.corteModoMp3} />
      <AccionesEstadoMp3 estado={estado} />
    </div>
  );
}
