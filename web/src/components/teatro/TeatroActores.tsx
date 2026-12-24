import { useStore } from '@nanostores/preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { $idiomaActual, t } from '../../i18n';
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
import {
  establecerModoCapturaTeatro,
  iniciarModoMarcajeTeatro,
  resolverColorDePersonaje,
} from './teatroMarcajeStore';
import {
  esModoTeatroComic,
  resolverModoCapturaEfectivoTeatro,
} from './teatroMarcajePure';
import { $modoCapturaTeatro } from './teatroState';
import { $modoLectura } from '../../store';
import { filtrarActoresPorTexto, type ActorTeatroUI } from './types';

function IconoGloboDialogo() {
  return (
    <svg
      className="svg-icon"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      style="width:15px; height:15px;"
      aria-hidden="true"
    >
      <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
    </svg>
  );
}

function IconoPincelMarcaje() {
  return (
    <svg
      className="svg-icon"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      style="width:14px; height:14px;"
      aria-hidden="true"
    >
      <path d="M18.37 2.63 14 7l-1.59-1.59a2 2 0 0 0-2.82 0L8 7l9 9 1.59-1.59a2 2 0 0 0 0-2.82L17 10l4.37-4.37a2.12 2.12 0 1 0-3-3Z" />
      <path d="M9 8c-2 3-4 3.5-7 4l8 10c2-1 6-5 6-7" />
    </svg>
  );
}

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
  mostrarPincel: boolean;
  esModoComic: boolean;
  arrastrando: boolean;
  onDragStartFila: (p: string) => void;
  onDragEndFila: () => void;
  onDropFila: (e: DragEvent, destino: string) => void;
}

function FilaActor({
  personaje,
  data,
  mostrarPincel,
  esModoComic,
  arrastrando,
  onDragStartFila,
  onDragEndFila,
  onDropFila,
}: FilaActorProps) {
  useStore($idiomaActual);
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
          <span style="font-weight:700; color:var(--ui-ink); display:flex; align-items:center; gap:6px;">
            <span
              style={`display:inline-block; width:10px; height:10px; border-radius:50%; background:${data.color || resolverColorDePersonaje(personaje)}; flex-shrink:0;`}
              aria-hidden="true"
            />
            {personaje}
          </span>
          <span className="badge-voz-actor">
            <IconoRayoActor />
            {data.voz.replace('Local-', '')}
          </span>
        </div>
      </div>

      <div style="display:flex; gap:10px; align-items:center;">
        {(mostrarPincel || esModoComic) && (
          <button
            type="button"
            className="btn-editar-term btn-pincel-teatro"
            data-testid={
              esModoComic
                ? `btn-globo-teatro-${personaje}`
                : `btn-pincel-teatro-${personaje}`
            }
            title={
              esModoComic
                ? 'Seleccionar globos de diálogo de este personaje'
                : 'Marcar diálogos de este personaje en el texto'
            }
            aria-label={
              esModoComic
                ? `Seleccionar globos de ${personaje}`
                : `Marcar diálogos de ${personaje}`
            }
            style={`background:none; border:none; padding:2px; cursor:pointer; color:${data.color || resolverColorDePersonaje(personaje)}; display:inline-flex; align-items:center;`}
            onClick={(e) => {
              e.stopPropagation();
              void iniciarModoMarcajeTeatro(personaje);
            }}
          >
            {esModoComic ? <IconoGloboDialogo /> : <IconoPincelMarcaje />}
          </button>
        )}
        <span
          className="btn-editar-term"
          title={t('ttl-editar', 'Editar')}
          onClick={() => prepararEdicionActorTeatro(personaje)}
        >
          <IconoEditarActor />
        </span>
        <span
          className="btn-borrar-term"
          title={t('ttl-eliminar', 'Eliminar')}
          onClick={() => void borrarActorTeatro(personaje)}
        >
          ✕
        </span>
      </div>
    </div>
  );
}

export function TeatroActores() {
  useStore($idiomaActual);
  const db = useStore($dbTeatro);
  const obraActual = useStore($obraActualTeatro);
  const filtro = useStore($busquedaActoresTeatro);
  const modoCaptura = useStore($modoCapturaTeatro);
  const modoLectura = useStore($modoLectura);
  const esComic = esModoTeatroComic(modoLectura);
  const modoEfectivo = resolverModoCapturaEfectivoTeatro(modoLectura, modoCaptura);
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
        <div className="teatro-add-form">
          <div className="teatro-modo-captura-row">
            {esComic ? (
              <span
                id="btn-teatro-modo-comic"
                data-testid="btn-teatro-modo-comic"
                className="btn-teatro-modo-captura is-active"
                title={t('teatro-ttl-modo-comic-globos', 'En modo cómic el reparto funciona por selección de globos de diálogo')}
              >
                <IconoGloboDialogo />
                <span>Globos</span>
              </span>
            ) : (
              <button
                type="button"
                id="btn-teatro-modo-captura"
                data-testid="btn-teatro-modo-captura"
                className={`btn-teatro-modo-captura${modoEfectivo === 'marcaje' ? ' is-active' : ''}`}
                title={
                  modoEfectivo === 'marcaje'
                    ? t('teatro-ttl-logica-marcaje', 'Lógica actual: Por Marcaje (pincel). Clic para cambiar a captura por dos puntos (Nombre:)')
                    : t('teatro-ttl-logica-dos-puntos', 'Lógica actual: Por dos puntos (Nombre:). Clic para cambiar a marcaje con pincel')
                }
                onClick={() =>
                  void establecerModoCapturaTeatro(
                    modoEfectivo === 'marcaje' ? 'dos_puntos' : 'marcaje'
                  )
                }
              >
                {modoEfectivo === 'marcaje' ? (
                  <>
                    <IconoPincelMarcaje />
                    <span>{t('teatro-btn-marcaje', 'Marcaje')}</span>
                  </>
                ) : (
                  <span>{t('teatro-btn-nombre', 'Nombre:')}</span>
                )}
              </button>
            )}
            <div className="modo-captura-badge teatro-modo-captura-badge">
              <span className="modo-captura-dot" />
              {esComic ? (
                <span key="badge-globos">
                  <b>{t('teatro-badge-globos-titulo', 'Modo Globos:')}</b> {t('teatro-badge-globos-desc', 'Toca el globo del personaje y haz clic sobre sus globos de diálogo.')}
                </span>
              ) : modoEfectivo === 'marcaje' ? (
                <span key="badge-marcaje">
                  <b>{t('teatro-badge-marcaje-titulo', 'Modo Marcaje:')}</b> {t('teatro-badge-marcaje-desc', 'Toca el pincel del personaje y marca Inicio → Fin en el texto.')}
                </span>
              ) : (
                <span key="badge-dos-puntos" data-i18n="lbl-modo-captura-teatro">
                  <b>Modo Captura:</b> Haz clic en el personaje en el texto para
                  copiarlo.
                </span>
              )}
            </div>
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
              mostrarPincel={modoEfectivo === 'marcaje'}
              esModoComic={esComic}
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
