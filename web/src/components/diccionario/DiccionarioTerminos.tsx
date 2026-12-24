import { useStore } from '@nanostores/preact';
import { useRef, useState } from 'preact/hooks';
import { $idiomaActual, t } from '../../i18n';
import { traducirTextoLegacy } from '../../core/runtime/uiRuntimeOps';
import {
  $busquedaTerminos,
  $dbDiccionario,
  $resaltarCajaAgregar,
  $seccionActual,
  actualizarBusquedaTerminos,
  agregarTerminoDiccionario,
  borrarTerminoDiccionario,
  moverTerminoABloqueDiccionario,
  prepararEdicionTermino,
  reordenarTerminosDiccionario,
  toggleTerminoIndividualDiccionario,
} from './diccionarioStore';
import { filtrarEntradasTerminos, type TerminoDiccionarioUI } from './types';

function IconoEditarTermino() {
  return (
    <svg
      className="svg-icon"
      viewBox="0 0 16 16"
      fill="currentColor"
      style="width:14px; height:14px;"
      aria-hidden="true"
    >
      <path d="M8.29289 3.70711L1 11V15H5L12.2929 7.70711L8.29289 3.70711Z" />
      <path d="M9.70711 2.29289L13.7071 6.29289L15.1716 4.82843C15.702 4.29799 16 3.57857 16 2.82843C16 1.26633 14.7337 0 13.1716 0C12.4214 0 11.702 0.297995 11.1716 0.828428L9.70711 2.29289Z" />
    </svg>
  );
}

interface FilaTerminoProps {
  sigla: string;
  data: TerminoDiccionarioUI;
  otrasSecciones: string[];
  arrastrando: boolean;
  onDragStartFila: (sigla: string) => void;
  onDragEndFila: () => void;
  onDropFila: (e: DragEvent, destino: string) => void;
}

function FilaTermino({
  sigla,
  data,
  otrasSecciones,
  arrastrando,
  onDragStartFila,
  onDragEndFila,
  onDropFila,
}: FilaTerminoProps) {
  useStore($idiomaActual);
  return (
    <div
      className={`fila-termino${arrastrando ? ' dragging' : ''}`}
      draggable
      data-sigla={sigla}
      style={data.on ? undefined : 'opacity: 0.5;'}
      onDragStart={() => onDragStartFila(sigla)}
      onDragEnd={onDragEndFila}
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => onDropFila(e, sigla)}
    >
      <div style="display:flex; align-items:center; gap:10px; flex:1; min-width:0;">
        <input
          type="checkbox"
          className="switch-individual"
          checked={data.on}
          onChange={(e) =>
            void toggleTerminoIndividualDiccionario(sigla, e.currentTarget.checked)
          }
        />
        <div
          style="display:flex; flex-direction:column; cursor:pointer; flex:1; min-width:0;"
          onClick={() => prepararEdicionTermino(sigla)}
        >
          <span className="col-sigla">{sigla}</span>
          <span className="col-significado">{data.val}</span>
        </div>
      </div>

      <div
        className="acciones-term"
        style="display:flex; align-items:center; gap:8px;"
      >
        <span
          className="btn-editar-term"
          title={t('ttl-editar', 'Editar')}
          onClick={() => prepararEdicionTermino(sigla)}
        >
          <IconoEditarTermino />
        </span>

        <select
          className="select-mover"
          title={t('ttl-mover-seccion', 'Mover a otra sección')}
          value=""
          onChange={(e) => {
            const dest = e.currentTarget.value;
            e.currentTarget.value = '';
            void moverTerminoABloqueDiccionario(sigla, dest);
          }}
        >
          <option value="" disabled>
            {t('opt-mover', 'Mover')}
          </option>
          {otrasSecciones.map((sec) => (
            <option key={sec} value={sec}>
              {sec === 'Este Libro' ? t('lbl-este-libro', 'Este Libro') : sec}
            </option>
          ))}
        </select>

        <span
          className="btn-borrar-term"
          title={t('ttl-eliminar', 'Eliminar')}
          onClick={() => void borrarTerminoDiccionario(sigla)}
        >
          ✕
        </span>
      </div>
    </div>
  );
}

export function DiccionarioTerminos() {
  useStore($idiomaActual);
  const db = useStore($dbDiccionario);
  const seccionActual = useStore($seccionActual);
  const filtro = useStore($busquedaTerminos);
  const resaltarCaja = useStore($resaltarCajaAgregar);
  const [draggingSigla, setDraggingSigla] = useState<string | null>(null);
  const dragSiglaRef = useRef<string | null>(null);

  const terminos = db[seccionActual]?.terms ?? {};
  const filasVisibles = filtrarEntradasTerminos(terminos, filtro);
  const otrasSecciones = Object.keys(db).filter((s) => s !== seccionActual);

  const handleDropFila = (e: DragEvent, destino: string) => {
    e.preventDefault();
    const origen = dragSiglaRef.current;
    if (!origen || origen === destino) return;
    const target = e.currentTarget as HTMLElement | null;
    const rect = target?.getBoundingClientRect();
    const insertarAntes = rect ? e.clientY < rect.top + rect.height / 2 : true;
    reordenarTerminosDiccionario(origen, destino, insertarAntes);
  };

  return (
    <div className="contenido-terminos">
      <div className="modo-captura-badge">
        <span className="modo-captura-dot" />
        <span data-i18n="lbl-modo-captura">
          <b>Modo Captura:</b> Haz clic en el texto para copiar.
        </span>
      </div>

      <div
        className="add-termino-box"
        style={resaltarCaja ? 'border: 2px solid var(--ui-accent-warm);' : undefined}
      >
        <div className="fila-inputs">
          <input
            type="text"
            id="input-sigla"
            placeholder={traducirTextoLegacy('ph-sigla', 'Sigla')}
            data-i18n-ph="ph-sigla"
            style="width:35%;"
          />
          <input
            type="text"
            id="input-significado"
            placeholder={traducirTextoLegacy('ph-significado', 'Significado')}
            data-i18n-ph="ph-significado"
            style="flex:1;"
          />
        </div>
        <button
          type="button"
          className="btn-guardar-termino"
          onClick={() => void agregarTerminoDiccionario()}
          data-i18n="btn-guardar"
        >
          Guardar
        </button>
      </div>

      <input
        type="text"
        id="buscador-terminos"
        placeholder={traducirTextoLegacy('ph-buscar', 'Buscar abreviatura...')}
        data-i18n-ph="ph-buscar"
        value={filtro}
        onInput={(e) => actualizarBusquedaTerminos(e.currentTarget.value)}
        onKeyUp={(e) => actualizarBusquedaTerminos(e.currentTarget.value)}
      />

      <div className="lista-terminos-scroll" id="tabla-terminos">
        {filasVisibles.map(([sigla, data]) => (
          <FilaTermino
            key={sigla}
            sigla={sigla}
            data={data}
            otrasSecciones={otrasSecciones}
            arrastrando={draggingSigla === sigla}
            onDragStartFila={(s) => {
              dragSiglaRef.current = s;
              setDraggingSigla(s);
            }}
            onDragEndFila={() => {
              dragSiglaRef.current = null;
              setDraggingSigla(null);
            }}
            onDropFila={handleDropFila}
          />
        ))}
      </div>
    </div>
  );
}
