import { useCallback, useState } from 'preact/hooks';
import { useStore } from '@nanostores/preact';
import { $idiomaActual, t } from '../../../i18n';
import { abrirLanzador } from '../../../engines/herramientas';
import { solicitarReproducirSecuencia } from '../../../engines/audio/secuenciaVinietasTrigger';
import { mostrarAvisoModoTeatro } from '../../teatro';
import {
  agregarCorteV,
  alternarDireccionComic,
  clicAutoLayout,
  irAPagina,
  irAPaginaDirecta,
  menuContextualAutoLayout,
  quitarCorteV,
  restablecerLimitesH,
  toggleEditarVinietas,
} from './barraAcciones';
import { IconoEditarVinietas } from './IconoEditarVinietas';
import { IconoSecuencia } from './IconoSecuencia';
import {
  IconoArchivoPdf,
  IconoBocinaTache,
  IconoFlechaNav,
  IconoRobotLayout,
  IconoTeatroAviso,
  IconoVozOn,
} from './IconosBarraNav';
import { IconoModoComic, SelectorModoLecturaPopover } from './SelectorModoLecturaPopover';

interface BotonLimiteDef {
  id?: string;
  texto: string;
  titulo: string;
  i18n: string;
  accion: () => void;
}

const BOTONES_LIMITES: ReadonlyArray<BotonLimiteDef> = [
  { id: 'btn-agregar-corte-v', texto: '+', titulo: 'Agregar columna vertical', i18n: 'ttl-agregar-col', accion: agregarCorteV },
  { texto: '-', titulo: 'Quitar columna vertical', i18n: 'ttl-quitar-col', accion: quitarCorteV },
  { texto: '↕', titulo: 'Restablecer límites de lectura (Arriba / Abajo)', i18n: 'ttl-reset-limites-h', accion: restablecerLimitesH },
];

function BotonSoloLectura() {
  const [popoverAbierto, setPopoverAbierto] = useState(false);
  const cerrarPopover = useCallback(() => setPopoverAbierto(false), []);

  return (
    <>
      <button
        type="button"
        id="btn-solo-lectura"
        className="btn-solo-lectura"
        onClick={() => setPopoverAbierto((prev) => !prev)}
        title="Modo Libro / Sin lectura / Cómic"
        data-i18n-title="ttl-solo-lectura"
        aria-pressed="false"
        aria-haspopup="menu"
        aria-expanded={popoverAbierto}
      >
        <IconoVozOn />
        <IconoBocinaTache />
        <IconoModoComic size={16} className="svg-icon icon-modo-comic" />
        <span data-i18n="btn-modo-libro">Libro</span>
      </button>
      <SelectorModoLecturaPopover abierto={popoverAbierto} onCerrar={cerrarPopover} />
    </>
  );
}

function SubdockComic() {
  useStore($idiomaActual);
  return (
    <div className="zen-comic-subdock" id="zen-comic-subdock">
      <button
        type="button"
        id="btn-direccion-comic"
        className="btn-direccion-comic"
        onClick={alternarDireccionComic}
        title={t('ttl-direccion-comic-manga', 'Cambiar dirección de lectura: Cómic (Izq → Der) / Manga (Der → Izq)')}
        data-i18n-title="ttl-direccion-comic-manga"
        style={{ display: 'none' }}
      >
        LTR →
      </button>
      <span className="zen-comic-subdock-sep" aria-hidden="true" />
      <button
        type="button"
        id="btn-editar-vinietas"
        className="btn-editar-vinietas oculto-modo"
        onClick={toggleEditarVinietas}
        title="Editar viñetas y globos de texto"
        data-i18n-title="btn-editar-vinietas-title"
        aria-pressed="false"
        style={{ display: 'none' }}
      >
        <IconoEditarVinietas />
        <span data-i18n="btn-editar-vinietas">Editar viñetas</span>
      </button>
      <span className="zen-comic-subdock-sep" aria-hidden="true" />
      <button
        type="button"
        id="btn-reproducir-secuencia"
        className="btn-secuencia-vinietas oculto-modo"
        onClick={() => solicitarReproducirSecuencia()}
        title="Reproducir secuencia de viñetas"
        data-i18n-title="btn-reproducir-secuencia-title"
      >
        <IconoSecuencia />
        <span data-i18n="btn-reproducir-secuencia">Secuencia</span>
      </button>
    </div>
  );
}

function Paginacion() {
  return (
    <div className="paginacion-container">
      <button type="button" className="btn-nav custom-nav-btn" onClick={() => irAPagina(-1)}>
        <IconoFlechaNav invertida />
      </button>
      <input type="number" id="input-pagina-actual" defaultValue="0" onChange={irAPaginaDirecta} />
      <span id="total-paginas-texto">/ --</span>
      <button type="button" className="btn-nav custom-nav-btn" onClick={() => irAPagina(1)}>
        <IconoFlechaNav />
      </button>
    </div>
  );
}

function CajaLimites() {
  return (
    <div className="box-columnas" id="box-limites-toolbar">
      <span style="font-size:12px; font-weight:bold;" data-i18n="lbl-limites">Límites:</span>
      {BOTONES_LIMITES.map((b) => (
        <button key={b.i18n} type="button" className="btn-mini" id={b.id} onClick={b.accion} title={b.titulo} data-i18n-title={b.i18n}>
          {b.texto}
        </button>
      ))}
      <button
        type="button"
        className="btn-mini btn-layout-robot"
        id="btn-auto-layout"
        onClick={clicAutoLayout}
        onContextMenu={menuContextualAutoLayout}
        title="Diseño automático con IA (Clic: Analizar página actual | Clic derecho: Activar/Desactivar al navegar)"
        data-i18n-title="ttl-auto-layout"
        style="display:inline-flex; align-items:center; justify-content:center; padding: 2px 5px; position:relative;"
      >
        <IconoRobotLayout />
      </button>
    </div>
  );
}

export function BarraNavegacion() {
  return (
    <>
      <div className="zen-grupo-modo-izq">
        <BotonSoloLectura />
        <button
          type="button"
          id="btn-zen-teatro-aviso"
          className="btn-zen-teatro-aviso"
          onClick={() => mostrarAvisoModoTeatro()}
          title="Modo Teatro activo"
          data-i18n-title="ttl-teatro-activo-aviso"
          aria-label="Modo Teatro activo"
        >
          <IconoTeatroAviso />
        </button>
      </div>
      <SubdockComic />
      <button type="button" className="btn-principal" id="btn-pdf" onClick={() => abrirLanzador()}>
        <IconoArchivoPdf /> <span data-i18n="btn-pdf">PDF</span>
      </button>
      <Paginacion />
      <CajaLimites />
    </>
  );
}
