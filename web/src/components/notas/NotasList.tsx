import { useStore } from '@nanostores/preact';
import { traducirTextoLegacy } from '../../core/runtime/uiRuntimeOps';
import {
  $filtroNotasBusqueda,
  $notaSeleccionada,
  $notasLista,
  actualizarBusquedaNotasDebounced,
  crearNuevaNota,
  seleccionarNota,
} from './notasStore';
import { extraerSnippetNota, type NotaRegistro } from './types';

function esTarjetaActiva(nota: NotaRegistro, seleccionada: NotaRegistro | null): boolean {
  if (!seleccionada) return false;
  if (seleccionada.ruta_absoluta && nota.ruta_absoluta) {
    return seleccionada.ruta_absoluta === nota.ruta_absoluta;
  }
  return seleccionada.titulo === nota.titulo;
}

function NotaCardItem({
  nota,
  activa,
  onSeleccionar,
}: {
  nota: NotaRegistro;
  activa: boolean;
  onSeleccionar: () => void;
}) {
  const snippet = extraerSnippetNota(nota.contenido);
  const fechaCorta = (nota.fecha_modificacion || '').split(' ')[0];

  return (
    <div
      className={activa ? 'nota-card activa' : 'nota-card'}
      onClick={onSeleccionar}
    >
      <div className="nota-card-header">
        <div className="nota-card-titulo">{nota.titulo || 'Sin título'}</div>
        <span className="nota-pill">Pág. {nota.pagina || 1}</span>
      </div>
      <div className="nota-card-snippet">{snippet || 'Nota vacía...'}</div>
      <div className="nota-card-meta">
        <span style="display:inline-flex; align-items:center; gap:4px;">
          <svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style="flex-shrink:0;" aria-hidden="true">
            <path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z" />
            <line x1="7" y1="7" x2="7.01" y2="7" />
          </svg>
          <span>{nota.clasificacion || 'General'}</span>
        </span>
        <span>{fechaCorta}</span>
      </div>
    </div>
  );
}

export function NotasList() {
  const notasLista = useStore($notasLista);
  const seleccionada = useStore($notaSeleccionada);
  const busqueda = useStore($filtroNotasBusqueda);

  return (
    <div className="notas-list-col">
      <div className="notas-search-bar" style="position:relative;">
        <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style="position:absolute; left:18px; top:50%; transform:translateY(-50%); color:var(--ui-ink-muted); pointer-events:none;" aria-hidden="true">
          <circle cx="11" cy="11" r="8" />
          <line x1="21" y1="21" x2="16.65" y2="16.65" />
        </svg>
        <input
          type="text"
          className="notas-search-input"
          defaultValue={busqueda}
          placeholder={traducirTextoLegacy('ph-buscar-notas', 'Buscar notas...')}
          data-i18n-placeholder="ph-buscar-notas"
          onInput={(e) => actualizarBusquedaNotasDebounced(e.currentTarget.value)}
          style="padding-left:28px;"
        />
        <button
          type="button"
          className="notas-btn-crear"
          onClick={crearNuevaNota}
          title={traducirTextoLegacy('ttl-crear-nueva-nota', 'Crear nueva nota')}
          data-i18n-title="ttl-crear-nueva-nota"
          data-i18n="btn-nueva-nota"
        >
          {traducirTextoLegacy('btn-nueva-nota', '+ Nueva')}
        </button>
      </div>

      <div className="notas-cards-container" id="notas-cards-container">
        {notasLista.length === 0 ? (
          <div style="text-align: center; color: var(--ui-ink-muted); padding: 30px 10px; font-size: 13px;">
            <p style="display:inline-flex; align-items:center; gap:6px; justify-content:center;">
              <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                <polyline points="14 2 14 8 20 8" />
                <line x1="16" y1="13" x2="8" y2="13" />
                <line x1="16" y1="17" x2="8" y2="17" />
              </svg>
              <span>No hay notas con este filtro.</span>
            </p>
            <button
              type="button"
              className="notas-btn-crear"
              onClick={crearNuevaNota}
              style="margin: 10px auto;"
            >
              + Crear Primera Nota
            </button>
          </div>
        ) : (
          notasLista.map((nota) => (
            <NotaCardItem
              key={nota.ruta_absoluta || `${nota.titulo}-${nota.pagina}`}
              nota={nota}
              activa={esTarjetaActiva(nota, seleccionada)}
              onSeleccionar={() => seleccionarNota(nota)}
            />
          ))
        )}
      </div>
    </div>
  );
}
