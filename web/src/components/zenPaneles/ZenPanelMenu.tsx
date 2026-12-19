import {
  abrirModalBiblioteca,
  cerrarOtrasFuncionesPrincipales,
  toggleZenMenu,
} from '../../engines/herramientas';
import { abrirModalOrganizarPdf } from '../organizarPdf/OrganizarPdfModal';
import { abrirDiccionario } from '../diccionario';
import { abrirModalDescarga } from '../exportadorMP3';
import { abrirModalIA } from '../liraAI';
import { toggleModalNotas, togglePanelNotaRapida } from '../notas';
import { abrirTeatro } from '../teatro';
import {
  ZenDetailsFiltros,
  ZenDetailsLimites,
  ZenDetailsOcr,
  ZenDetailsTraduccion,
  ZenDetailsZoom,
} from './ZenMenuDesplegables';
import {
  IconoZenBiblioteca,
  IconoZenBuscar,
  IconoZenCrearNota,
  IconoZenDescarga,
  IconoZenDiccionario,
  IconoZenGestorNotas,
  IconoZenIa,
  IconoZenOrganizarPdf,
  IconoZenTeatro,
} from './ZenPanelMenuIconos';

function abrirBuscadorDesdeZen(): void {
  const panel = document.getElementById('panel-busqueda');
  if (panel) {
    panel.style.display = 'block';
    const inp = document.getElementById('input-busqueda-pdf');
    if (inp instanceof HTMLElement) inp.focus();
  }
  toggleZenMenu(false);
}

export function ZenPanelMenu() {
  return (
    <div id="zen-panel-menu" className="zen-panel" style={{ display: 'none', padding: '15px' }}>
      <h5 data-i18n="lbl-funciones-principales" style={{ margin: '0 0 15px 0', color: 'var(--ui-ink)', borderBottom: '1px solid var(--ui-divider)', paddingBottom: '5px', textAlign: 'center' }}>
        Funciones Principales
      </h5>
      <div className="zen-grid-menu">
        <div className="zen-grid-item">
          <button type="button" className="zen-icon-btn" id="btn-zen-biblioteca" onClick={() => { abrirModalBiblioteca(); cerrarOtrasFuncionesPrincipales('biblioteca'); toggleZenMenu(false); }} title="Abrir Biblioteca de Libros" data-i18n-title="ttl-zen-biblioteca">
            <IconoZenBiblioteca />
          </button>
          <span className="zen-btn-label" data-i18n="lbl-zen-biblioteca">Biblioteca</span>
        </div>

        <div className="zen-grid-item">
          <button type="button" className="zen-icon-btn" id="btn-zen-organizar-pdf" onClick={() => { abrirModalOrganizarPdf(); cerrarOtrasFuncionesPrincipales('organizar_pdf'); toggleZenMenu(false); }} title="Organizar PDF" data-i18n-title="ttl-zen-organizar-pdf">
            <IconoZenOrganizarPdf />
          </button>
          <span className="zen-btn-label" data-i18n="lbl-zen-organizar-pdf">Organizar</span>
        </div>

        <div className="zen-grid-item">
          <button type="button" className="zen-icon-btn" id="btn-zen-descarga-mp3" onClick={() => { abrirModalDescarga(); cerrarOtrasFuncionesPrincipales('mp3'); toggleZenMenu(false); }} title="Guardar MP3" data-i18n-title="btn-guardar-mp3">
            <IconoZenDescarga />
          </button>
          <span className="zen-btn-label" data-i18n="lbl-zen-descarga">Descarga</span>
        </div>

        <div className="zen-grid-item">
          <button type="button" className="zen-icon-btn" id="btn-zen-teatro" onClick={() => { abrirTeatro(); cerrarOtrasFuncionesPrincipales('teatro'); toggleZenMenu(false); }} title="Modo Teatro" data-i18n-title="btn-teatro">
            <IconoZenTeatro />
          </button>
          <span className="zen-btn-label" data-i18n="lbl-zen-teatro">Teatro</span>
        </div>

        <div className="zen-grid-item">
          <button type="button" className="zen-icon-btn" id="btn-zen-dicc" onClick={() => { void abrirDiccionario(); cerrarOtrasFuncionesPrincipales('diccionario'); toggleZenMenu(false); }} title="Abreviaturas" data-i18n-title="btn-dicc">
            <IconoZenDiccionario />
          </button>
          <span className="zen-btn-label" data-i18n="lbl-zen-abreviatura">Abreviatura</span>
        </div>

        <ZenDetailsOcr />
        <ZenDetailsTraduccion />

        <div className="zen-grid-item">
          <button type="button" className="zen-icon-btn" id="btn-zen-ia" onClick={() => { abrirModalIA(); cerrarOtrasFuncionesPrincipales('ia'); toggleZenMenu(false); }} title="LiraAI - Asistente de Documentos" data-i18n-title="lbl-ia-header-titulo">
            <IconoZenIa />
          </button>
          <span className="zen-btn-label" data-i18n="lbl-zen-ia">IA</span>
        </div>

        <div className="zen-grid-item">
          <button type="button" className="zen-icon-btn" id="btn-zen-crear-nota" onClick={() => { togglePanelNotaRapida(); cerrarOtrasFuncionesPrincipales('nota_rapida'); toggleZenMenu(false); }} title="Crear Nota Rápida (Alt+N)" data-i18n-title="ttl-crear-nota-rapida">
            <IconoZenCrearNota />
          </button>
          <span className="zen-btn-label" data-i18n="lbl-zen-nota">Nota</span>
        </div>

        <div className="zen-grid-item">
          <button type="button" className="zen-icon-btn" id="btn-zen-gestor-notas" onClick={() => { toggleModalNotas(); cerrarOtrasFuncionesPrincipales('notas'); toggleZenMenu(false); }} title="Ver Todas las Notas (N)" data-i18n-title="ttl-ver-todas-notas">
            <IconoZenGestorNotas />
          </button>
          <span className="zen-btn-label" data-i18n="lbl-zen-cuaderno">Cuaderno</span>
        </div>

        <ZenDetailsFiltros />
        <ZenDetailsLimites />
        <ZenDetailsZoom />

        <div className="zen-grid-item">
          <button type="button" className="zen-icon-btn" id="btn-zen-buscar-pdf" onClick={abrirBuscadorDesdeZen} title="Buscar texto en el PDF (Ctrl+F)" data-i18n-title="ttl-buscar-pdf">
            <IconoZenBuscar />
          </button>
          <span className="zen-btn-label" data-i18n="lbl-zen-buscar">Buscar</span>
        </div>
      </div>
    </div>
  );
}
