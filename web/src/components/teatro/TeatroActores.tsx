import { useStore } from '@nanostores/preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { traducirTextoLegacy } from '../../core/runtime/uiRuntimeOps';
import {
  $busquedaActoresTeatro,
  $dbTeatro,
  $obraActualTeatro,
  actualizarBusquedaActoresTeatro,
  agregarActorTeatro,
  borrarActorTeatro,
  cargarIdiomasTeatroDesdeDOM,
  crearObraTeatro,
  filtrarVocesTeatroDesdeDOM,
  prepararEdicionActorTeatro,
  reordenarActoresTeatro,
  toggleActorIndividualTeatro,
} from './teatroStore';
import { filtrarActoresPorTexto, type ActorTeatroUI } from './types';

function IconoRayoActor() {
  return (
    <svg
      className="lira-inline-svg"
      viewBox="0 0 24 24"
      width="13"
      height="13"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
    </svg>
  );
}

function IconoEditarActor() {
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

interface FilaActorProps {
  personaje: string;
  data: ActorTeatroUI;
  arrastrando: boolean;
  onDragStartFila: (p: string) => void;
  onDragEndFila: () => void;
  onDropFila: (e: DragEvent, destino: string) => void;
}

function FilaActor({
  personaje,
  data,
  arrastrando,
  onDragStartFila,
  onDragEndFila,
  onDropFila,
}: FilaActorProps) {
  return (
    <div
      className={`fila-termino fila-actor${arrastrando ? ' dragging' : ''}`}
      draggable
      data-personaje={personaje}
      onDragStart={() => onDragStartFila(personaje)}
      onDragEnd={onDragEndFila}
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => onDropFila(e, personaje)}
    >
      <div style="display:flex; align-items:center; gap:10px; flex:1; min-width:0;">
        <input
          type="checkbox"
          className="switch-individual"
          checked={data.on}
          onChange={(e) =>
            void toggleActorIndividualTeatro(personaje, e.currentTarget.checked)
          }
        />
        <div
          style="display:flex; flex-direction:column; cursor:pointer; flex:1; min-width:0;"
          onClick={() => prepararEdicionActorTeatro(personaje)}
        >
          <span style="font-weight:700; color:var(--ui-ink);">{personaje}</span>
          <span className="badge-voz-actor">
            <IconoRayoActor />
            {data.voz.replace('Local-', '')}
          </span>
        </div>
      </div>

      <div style="display:flex; gap:10px; align-items:center;">
        <span
          className="btn-editar-term"
          title="Editar"
          onClick={() => prepararEdicionActorTeatro(personaje)}
        >
          <IconoEditarActor />
        </span>
        <span
          className="btn-borrar-term"
          title="Eliminar"
          onClick={() => void borrarActorTeatro(personaje)}
        >
          ✕
        </span>
      </div>
    </div>
  );
}

export function TeatroActores() {
  const db = useStore($dbTeatro);
  const obraActual = useStore($obraActualTeatro);
  const filtro = useStore($busquedaActoresTeatro);
  const [draggingActor, setDraggingActor] = useState<string | null>(null);
  const dragActorRef = useRef<string | null>(null);

  useEffect(() => {
    cargarIdiomasTeatroDesdeDOM();
  }, []);

  const obra = obraActual ? db[obraActual] : undefined;
  const actoresVisibles = obra
    ? filtrarActoresPorTexto(obra.actors, filtro)
    : [];

  const handleDropActor = (e: DragEvent, destino: string) => {
    e.preventDefault();
    const origen = dragActorRef.current;
    if (!origen || origen === destino) return;
    const target = e.currentTarget as HTMLElement | null;
    const rect = target?.getBoundingClientRect();
    const insertarAntes = rect ? e.clientY < rect.top + rect.height / 2 : true;
    reordenarActoresTeatro(origen, destino, insertarAntes);
  };

  return (
    <div className="cuerpo-teatro">
      <div className="teatro-input-group">
        <input
          type="text"
          id="input-nueva-obra"
          placeholder={traducirTextoLegacy(
            'ph-nuevo-cuento',
            'Nombre del nuevo cuento u obra...'
          )}
          data-i18n-ph="ph-nuevo-cuento"
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              void crearObraTeatro();
            }
          }}
        />
        <button
          type="button"
          className="btn-add-obra"
          onClick={() => void crearObraTeatro()}
        >
          +
        </button>
      </div>

      <div className="add-termino-box teatro-box">
        <div style="display: flex; gap: 8px; flex-direction: column;">
          <div
            className="modo-captura-badge"
            style="color: var(--ui-ink); background: var(--ui-accent-warm-tint); border-color: var(--ui-divider); margin-bottom: 4px;"
          >
            <span
              className="modo-captura-dot"
              style="background: var(--ui-accent-warm); box-shadow: 0 0 6px var(--ui-divider);"
            />
            <span data-i18n="lbl-modo-captura-teatro">
              <b>Modo Captura:</b> Haz clic en el personaje en el texto para
              copiarlo.
            </span>
          </div>
          <input
            type="text"
            id="input-personaje"
            placeholder={traducirTextoLegacy(
              'ph-nombre-personaje',
              'Nombre (ej: Sergio:)'
            )}
            data-i18n-ph="ph-nombre-personaje"
          />
          <div style="display: flex; gap: 8px;">
            <select
              id="select-idioma-teatro"
              onChange={() => filtrarVocesTeatroDesdeDOM()}
              style="flex: 1;"
            />
            <select id="select-voz-teatro" style="flex: 2;" />
          </div>
        </div>
        <button
          type="button"
          className="btn-guardar-actor"
          onClick={() => void agregarActorTeatro()}
          data-i18n="btn-guardar-personaje"
        >
          Guardar Personaje
        </button>
      </div>

      <input
        type="text"
        id="buscador-actores"
        placeholder={traducirTextoLegacy(
          'ph-buscar-personaje',
          'Buscar personaje...'
        )}
        data-i18n-ph="ph-buscar-personaje"
        value={filtro}
        onInput={(e) => actualizarBusquedaActoresTeatro(e.currentTarget.value)}
        onKeyUp={(e) => actualizarBusquedaActoresTeatro(e.currentTarget.value)}
      />

      <div className="lista-terminos-scroll" id="tabla-actores">
        {!obra ? (
          <div style="color:var(--ui-ink-muted); font-size:11px; text-align:center; padding:20px;">
            Crea o selecciona una obra para asignar actores.
          </div>
        ) : (
          actoresVisibles.map(([personaje, data]) => (
            <FilaActor
              key={personaje}
              personaje={personaje}
              data={data}
              arrastrando={draggingActor === personaje}
              onDragStartFila={(p) => {
                dragActorRef.current = p;
                setDraggingActor(p);
              }}
              onDragEndFila={() => {
                dragActorRef.current = null;
                setDraggingActor(null);
              }}
              onDropFila={handleDropActor}
            />
          ))
        )}
      </div>
    </div>
  );
}
