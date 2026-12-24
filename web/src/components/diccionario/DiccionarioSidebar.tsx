import { useStore } from '@nanostores/preact';
import { useRef, useState } from 'preact/hooks';
import { $idiomaActual, t } from '../../i18n';
import {
  solicitarTextoLegacy,
  traducirTextoLegacy,
} from '../../core/runtime/uiRuntimeOps';
import {
  $dbDiccionario,
  $seccionActual,
  abrirMenuContextualTab,
  cambiarPestanaDiccionario,
  crearSeccionDiccionario,
  eliminarSeccionDiccionario,
  renombrarSeccionDiccionario,
  reordenarSeccionesDiccionario,
  toggleSeccionDiccionario,
} from './diccionarioStore';
import { ordenarNombresSecciones } from './types';

function IconoRelojLibro() {
  useStore($idiomaActual);
  return (
    <svg
      width="14"
      height="14"
      style="vertical-align:-2px; margin-right:5px;"
      aria-hidden="true"
    >
      <title>{t('ttl-este-libro-svg', 'Abreviaturas y reglas exclusivas de este PDF')}</title>
      <use href="assets/icons.svg#icon-clock" />
    </svg>
  );
}

interface TabSeccionItemProps {
  nombreSec: string;
  activa: boolean;
  checked: boolean;
  arrastrando: boolean;
  onDragStartTab: (nombre: string) => void;
  onDragEndTab: () => void;
  onDropTab: (e: DragEvent, destino: string) => void;
}

function TabSeccionItem({
  nombreSec,
  activa,
  checked,
  arrastrando,
  onDragStartTab,
  onDragEndTab,
  onDropTab,
}: TabSeccionItemProps) {
  useStore($idiomaActual);
  const esEsteLibro = nombreSec === 'Este Libro';
  const tituloTab = esEsteLibro
    ? t('ttl-este-libro-pdf-rename', 'Reglas exclusivas de este PDF (clic derecho o doble clic para cambiar nombre)')
    : 'Clic derecho o doble clic para cambiar nombre';

  const handleDblClick = async (e: MouseEvent) => {
    const target = e.target as HTMLElement | null;
    if (target?.closest('.tab-acciones')) return;
    e.preventDefault();
    e.stopPropagation();
    const nuevo = await solicitarTextoLegacy(
      `Cambiar nombre del bloque "${nombreSec}":`,
      nombreSec,
      'etiqueta'
    );
    if (nuevo && nuevo !== nombreSec) {
      await renombrarSeccionDiccionario(nombreSec, nuevo);
    }
  };

  return (
    <div
      className={`tab-item${activa ? ' active' : ''}${arrastrando ? ' dragging-tab' : ''}`}
      draggable
      data-nombre={nombreSec}
      onDragStart={() => onDragStartTab(nombreSec)}
      onDragEnd={onDragEndTab}
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => onDropTab(e, nombreSec)}
      onClick={(e) => {
        const target = e.target as HTMLElement | null;
        if (target?.closest('.tab-acciones')) return;
        cambiarPestanaDiccionario(nombreSec);
      }}
      onContextMenu={(e) => {
        e.preventDefault();
        e.stopPropagation();
        abrirMenuContextualTab(nombreSec, e.clientX, e.clientY);
      }}
      onDblClick={(e) => void handleDblClick(e)}
    >
      <span className="tab-nombre-texto" style="flex:1;" title={tituloTab}>
        {esEsteLibro ? <IconoRelojLibro /> : null}
        {esEsteLibro ? t('lbl-este-libro', 'Este Libro') : nombreSec}
      </span>
      <div className="tab-acciones">
        <input
          type="checkbox"
          checked={checked}
          style="cursor:pointer;"
          title={t('ttl-activar-bloque', 'Activar/desactivar bloque')}
          onClick={(e) => e.stopPropagation()}
          onChange={(e) => {
            e.stopPropagation();
            void toggleSeccionDiccionario(nombreSec, e.currentTarget.checked);
          }}
        />
        <span
          className="btn-cerrar-bloque"
          title={t('ttl-eliminar-bloque', 'Eliminar bloque')}
          onClick={(e) => {
            e.stopPropagation();
            void eliminarSeccionDiccionario(nombreSec);
          }}
        >
          ✕
        </span>
      </div>
    </div>
  );
}

export function DiccionarioSidebar() {
  useStore($idiomaActual);
  const db = useStore($dbDiccionario);
  const seccionActual = useStore($seccionActual);
  const [draggingTab, setDraggingTab] = useState<string | null>(null);
  const dragTabRef = useRef<string | null>(null);

  const seccionesOrdenadas = ordenarNombresSecciones(db);

  const handleDropTab = (e: DragEvent, destino: string) => {
    e.preventDefault();
    const origen = dragTabRef.current;
    if (!origen || origen === destino) return;
    const target = e.currentTarget as HTMLElement | null;
    const rect = target?.getBoundingClientRect();
    const insertarAntes = rect ? e.clientY < rect.top + rect.height / 2 : true;
    reordenarSeccionesDiccionario(origen, destino, insertarAntes);
  };

  return (
    <>
      <div className="tabs-secciones" id="lista-secciones">
        {seccionesOrdenadas.map((nombreSec) => (
          <TabSeccionItem
            key={nombreSec}
            nombreSec={nombreSec}
            activa={seccionActual === nombreSec}
            checked={db[nombreSec]?.active !== false}
            arrastrando={draggingTab === nombreSec}
            onDragStartTab={(nombre) => {
              dragTabRef.current = nombre;
              setDraggingTab(nombre);
            }}
            onDragEndTab={() => {
              dragTabRef.current = null;
              setDraggingTab(null);
            }}
            onDropTab={handleDropTab}
          />
        ))}
      </div>

      <div className="seccion-input-group">
        <input
          type="text"
          id="input-nueva-seccion"
          placeholder={traducirTextoLegacy('ph-nueva-seccion', 'Nueva sección')}
          data-i18n-ph="ph-nueva-seccion"
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              void crearSeccionDiccionario();
            }
          }}
        />
        <button
          type="button"
          className="btn-add-seccion"
          onClick={() => void crearSeccionDiccionario()}
          title={traducirTextoLegacy('ttl-agregar-seccion', 'Agregar nuevo bloque')}
          data-i18n-title="ttl-agregar-seccion"
        >
          +
        </button>
      </div>
    </>
  );
}
