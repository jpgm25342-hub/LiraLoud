import type { ComponentChildren } from 'preact';
import { toggleModalNotas, togglePanelNotaRapida } from '../../notas';
import { alternarPaletaColores, ejecutarHerramienta, elegirColorSubrayado, type HerramientaId } from './barraAcciones';
import { COLORES_SUBRAYADO } from './coloresSubrayado';
import {
  IconoAnadirFigura,
  IconoBorrador,
  IconoCuadroTexto,
  IconoEditorTexto,
  IconoGestorExtraccion,
  IconoGestorNotas,
  IconoMoverElementos,
  IconoNotaRapida,
  IconoRecorte,
  IconoSubrayador,
} from './IconosBarraHerram';

const ESTILO_PALETA =
  'position:absolute; top:100%; left:0; z-index:1000; background:var(--ui-panel); padding:8px; border-radius:6px; box-shadow:var(--ui-shadow-card); gap:6px; flex-wrap:wrap; width:110px; border:1px solid var(--ui-divider);';

interface GrupoHerramientaProps {
  grupo: string;
  id: string;
  titulo: string;
  i18n: string;
  herramienta: HerramientaId;
  pressed?: boolean;
  children: ComponentChildren;
}

function GrupoHerramienta({ grupo, id, titulo, i18n, herramienta, pressed = false, children }: GrupoHerramientaProps) {
  return (
    <div className="tool-group" id={grupo}>
      <button
        type="button"
        id={id}
        className="tool-btn"
        title={titulo}
        data-i18n-title={i18n}
        aria-pressed={pressed ? 'false' : undefined}
        onClick={() => ejecutarHerramienta(herramienta)}
      >
        {children}
      </button>
    </div>
  );
}

function GrupoSubrayador() {
  return (
    <div className="tool-group highlighter-group" id="group-highlight">
      <button type="button" id="btn-highlight" className="tool-btn" title="Activar Subrayador" data-i18n-title="ttl-activar-subrayador" onClick={() => ejecutarHerramienta('subrayador')}>
        <IconoSubrayador />
      </button>
      <button type="button" id="color-dropdown-btn" className="dropdown-btn" onClick={alternarPaletaColores}>
        <svg viewBox="0 0 24 24" width="12" height="12">
          <path d="M7 10l5 5 5-5z" />
        </svg>
      </button>
      <div id="color-palette" className="palette hidden" style={ESTILO_PALETA}>
        {COLORES_SUBRAYADO.map((c) => (
          <div key={c.color} className="color-swatch" data-color={c.color} style={`background:${c.color};`} onClick={() => elegirColorSubrayado(c.color)} />
        ))}
      </div>
    </div>
  );
}

export function HerramientasEdicion() {
  return (
    <div className="pdf-toolbar-inline" style="display: flex; gap: 8px; align-items: center; position: relative;">
      <GrupoSubrayador />
      <GrupoHerramienta grupo="group-erase" id="btn-erase" titulo="Activar Borrador" i18n="ttl-activar-borrador" herramienta="borrador">
        <IconoBorrador />
      </GrupoHerramienta>
      <GrupoHerramienta grupo="group-text-editor" id="btn-text-editor" titulo="Activar Editor de Texto PDF" i18n="ttl-activar-editor-pdf" herramienta="editor">
        <IconoEditorTexto color="currentColor" />
      </GrupoHerramienta>
      <GrupoHerramienta grupo="group-text-box" id="btn-text-box" titulo="Crear cuadro de texto" i18n="ttl-crear-cuadro-texto" herramienta="cuadro">
        <IconoCuadroTexto />
      </GrupoHerramienta>
      <GrupoHerramienta grupo="group-crop-extract" id="btn-crop-extract" titulo="Capturar recorte visual para Gestor de Extracción (Alt+C)" i18n="ttl-capturar-recorte" herramienta="recorte">
        <IconoRecorte />
      </GrupoHerramienta>
      <button type="button" className="btn-secundario" id="btn-gestor-extraccion" title="Gestor de Extracción" data-i18n-title="ttl-gestor-extraccion" onClick={() => ejecutarHerramienta('gestor')} style="padding:6px; border-radius:4px; margin-left:4px;">
        <IconoGestorExtraccion />
      </button>
      <button type="button" className="btn-secundario" id="btn-crear-nota" title="Crear Nota Rápida (Alt+N)" data-i18n-title="ttl-crear-nota-rapida" onClick={() => togglePanelNotaRapida()} style="padding:6px; border-radius:4px; margin-left:4px; display:inline-flex; align-items:center; justify-content:center;">
        <IconoNotaRapida />
      </button>
      <button type="button" className="btn-secundario" id="btn-gestor-notas" title="Ver Todas las Notas (N)" data-i18n-title="ttl-ver-todas-notas" onClick={() => toggleModalNotas()} style="padding:6px; border-radius:4px; margin-left:2px; display:inline-flex; align-items:center; justify-content:center;">
        <IconoGestorNotas />
      </button>
      <GrupoHerramienta grupo="group-mover-elementos" id="btn-mover-elementos" titulo="Mover elementos" i18n="ttl-mover-elementos" herramienta="mover" pressed>
        <IconoMoverElementos />
      </GrupoHerramienta>
      <GrupoHerramienta grupo="group-anadir-figura" id="btn-anadir-figura" titulo="Añadir figura (Rectángulo / Círculo)" i18n="ttl-anadir-figura" herramienta="figuras" pressed>
        <IconoAnadirFigura />
      </GrupoHerramienta>
    </div>
  );
}
