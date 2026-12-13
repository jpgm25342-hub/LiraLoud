import type { ComponentType } from 'preact';
import { ejecutarHerramienta, elegirColorSubrayado, type HerramientaId } from './barraAcciones';
import { COLORES_SUBRAYADO } from './coloresSubrayado';
import {
  IconoAnadirFigura,
  IconoBorrador,
  IconoCuadroTexto,
  IconoEditorTexto,
  IconoGestorExtraccion,
  IconoMoverElementos,
  IconoRecorte,
  IconoSubrayador,
} from './IconosBarraHerram';
import { IconoZenEdicionResumen } from './IconoZenEdicionResumen';

interface ItemZenDef {
  id?: string;
  clase: string;
  titulo: string;
  i18nTitulo: string;
  texto: string;
  i18nTexto: string;
  herramienta: HerramientaId;
  Icono: ComponentType;
  pressed?: boolean;
}

const IconoZenSubrayador = () => <IconoSubrayador size={16} />;
const IconoZenBorrador = () => <IconoBorrador size={16} />;
const IconoZenEditor = () => <IconoEditorTexto size={16} />;
const IconoZenCuadro = () => <IconoCuadroTexto size={16} />;
const IconoZenMover = () => <IconoMoverElementos size={16} />;
const IconoZenFigura = () => <IconoAnadirFigura size={16} zen />;
const IconoZenRecorte = () => <IconoRecorte size={16} color="currentColor" />;
const IconoZenGestor = () => <IconoGestorExtraccion size={16} color="currentColor" />;

const ITEMS_ANTES_PALETA: ReadonlyArray<ItemZenDef> = [
  { clase: 'zen-item-subrayador', titulo: 'Activar / Desactivar Marcatextos', i18nTitulo: 'ttl-activar-subrayador', texto: 'Marcatextos', i18nTexto: 'lbl-marcatextos', herramienta: 'subrayador', Icono: IconoZenSubrayador },
];

const ITEMS_DESPUES_PALETA: ReadonlyArray<ItemZenDef> = [
  { clase: 'zen-item-borrador', titulo: 'Activar / Desactivar Borrador', i18nTitulo: 'ttl-activar-borrador', texto: 'Borrador', i18nTexto: 'lbl-borrador', herramienta: 'borrador', Icono: IconoZenBorrador },
  { id: 'btn-edit-pdf', clase: 'zen-item-editor-texto', titulo: 'Activar Editor de Texto PDF', i18nTitulo: 'ttl-activar-editor-pdf', texto: 'Editor de Texto', i18nTexto: 'lbl-editor-texto', herramienta: 'editor', Icono: IconoZenEditor },
  { id: 'btn-text-box-zen', clase: 'zen-item-cuadro-texto', titulo: 'Crear cuadro de texto', i18nTitulo: 'ttl-crear-cuadro-texto', texto: 'Crear Cuadro de Texto', i18nTexto: 'lbl-crear-cuadro-texto', herramienta: 'cuadro', Icono: IconoZenCuadro },
  { id: 'btn-mover-elementos-zen', clase: 'zen-item-mover-elementos', titulo: 'Mover elementos', i18nTitulo: 'ttl-mover-elementos', texto: 'Mover elementos', i18nTexto: 'lbl-mover-elementos', herramienta: 'mover', Icono: IconoZenMover, pressed: true },
  { id: 'btn-anadir-figura-zen', clase: 'zen-item-anadir-figura', titulo: 'Añadir figura (Rectángulo / Círculo)', i18nTitulo: 'ttl-anadir-figura', texto: 'Añadir figura', i18nTexto: 'lbl-anadir-figura', herramienta: 'figuras', Icono: IconoZenFigura, pressed: true },
  { id: 'btn-crop-extract-zen', clase: 'zen-item-recorte', titulo: 'Capturar recorte visual para Gestor de Extracción (Alt+C)', i18nTitulo: 'ttl-capturar-recorte', texto: 'Capturar Recorte', i18nTexto: 'lbl-capturar-recorte', herramienta: 'recorte', Icono: IconoZenRecorte },
  { id: 'btn-gestor-extraccion-zen', clase: 'zen-item-gestor', titulo: 'Abrir Gestor de Extracción', i18nTitulo: 'ttl-gestor-extraccion', texto: 'Gestor de Extracción', i18nTexto: 'lbl-gestor-extraccion', herramienta: 'gestor', Icono: IconoZenGestor },
];

function ItemZen({ id, clase, titulo, i18nTitulo, texto, i18nTexto, herramienta, Icono, pressed = false }: ItemZenDef) {
  return (
    <button
      type="button"
      id={id}
      className={`zen-ocr-item ${clase}`}
      title={titulo}
      data-i18n-title={i18nTitulo}
      aria-pressed={pressed ? 'false' : undefined}
      onClick={() => ejecutarHerramienta(herramienta, true)}
    >
      <Icono />
      <span data-i18n={i18nTexto}>{texto}</span>
    </button>
  );
}

function PaletaZen() {
  return (
    <div className="zen-palette-container" style="display: flex; gap: 6px; justify-content: center; padding: 4px 0 8px 0;">
      {COLORES_SUBRAYADO.map((c) => (
        <div
          key={c.color}
          className="zen-color-swatch"
          data-color={c.color}
          style={`background:${c.color};`}
          onClick={() => elegirColorSubrayado(c.color, true)}
          title={c.titulo}
          data-i18n-title={c.i18n}
        />
      ))}
    </div>
  );
}

export function ZenEdicionBar() {
  return (
    <details id="zen-details-edicion-bar" className="btn-zen-only" style="position:relative;">
      <summary id="btn-zen-summary-edicion" className="btn-zen-only" style="list-style:none; padding:0; cursor:pointer;" title="Herramientas de Edición" data-i18n-title="lbl-herramientas-edicion">
        <IconoZenEdicionResumen />
      </summary>
      <div className="zen-dropdown-popup" style="top: calc(100% + 10px); left: 50%; transform: translateX(-50%); width: 220px; z-index: 99999;">
        <h6 data-i18n="lbl-herramientas-edicion">Herramientas de Edición</h6>
        {ITEMS_ANTES_PALETA.map((it) => <ItemZen key={it.clase} {...it} />)}
        <PaletaZen />
        {ITEMS_DESPUES_PALETA.map((it) => <ItemZen key={it.clase} {...it} />)}
      </div>
    </details>
  );
}
