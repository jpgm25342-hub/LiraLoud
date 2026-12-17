import { useStore } from '@nanostores/preact';
import { useEffect, useRef } from 'preact/hooks';
import { traducirTextoLegacy } from '../../core/runtime/uiRuntimeOps';
import { TiendaVocesAyudaPanel } from './TiendaVocesAyudaPanel';
import { TiendaVocesCard, type TiendaVocesCardTextos } from './TiendaVocesCard';
import { TiendaVocesTokenPanel } from './TiendaVocesTokenPanel';
import {
  $bloqueadoPrivacidadVoces,
  $busquedaTiendaVoces,
  $catalogoTiendaVoces,
  $descargasVocesEstado,
  $eliminandoVocesEstado,
  $filtroMotorTiendaVoces,
  $tabTiendaVoces,
  $tiendaVocesAbierta,
  $tokenHFEstado,
  abrirRepoHFTienda,
  actualizarBusquedaTiendaVoces,
  actualizarFiltroMotorTiendaVoces,
  cambiarTabTiendaVoces,
  cancelarDescargaTiendaUI,
  cerrarTiendaVoces,
  descargarVozTiendaUI,
  eliminarVozTiendaUI,
  toggleAyudaTiendaVoces,
  togglePanelTokenHF,
  togglePausaDescargaTienda,
} from './tiendaVocesStore';
import {
  filtrarListaVoces,
  OPCIONES_FILTRO_MOTOR_TIENDA,
  type TabTiendaVoces,
} from './types';

function useDialogFocusAndEscape(abierta: boolean): void {
  const prevAbiertaRef = useRef<boolean>(false);
  const prevFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (abierta && !prevAbiertaRef.current) {
      prevFocusRef.current =
        document.activeElement instanceof HTMLElement
          ? document.activeElement
          : null;
    } else if (!abierta && prevAbiertaRef.current) {
      const prevEl = prevFocusRef.current;
      prevFocusRef.current = null;
      if (prevEl && document.contains(prevEl)) {
        try {
          prevEl.focus({ preventScroll: true });
        } catch {
          // Ignorar si ya no es enfocable
        }
      }
    }
    prevAbiertaRef.current = abierta;
  }, [abierta]);

  useEffect(() => {
    if (!abierta) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        cerrarTiendaVoces();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [abierta]);
}

function getEmptyMessage(tab: TabTiendaVoces, query: string): string {
  const esDescVacia = tab === 'descargadas' && query.trim().length === 0;
  return traducirTextoLegacy(
    esDescVacia ? 'msg-tienda-sin-descargadas' : 'msg-tienda-sin-voces',
    esDescVacia
      ? 'Aún no tienes voces descargadas en la tienda.'
      : 'No se encontraron voces con ese filtro.'
  );
}

function TiendaVocesLista({ textos }: { textos: TiendaVocesCardTextos }) {
  const bloqueado = useStore($bloqueadoPrivacidadVoces);
  const tab = useStore($tabTiendaVoces);
  const query = useStore($busquedaTiendaVoces);
  const motorFiltro = useStore($filtroMotorTiendaVoces);
  const catalogo = useStore($catalogoTiendaVoces);
  const descargas = useStore($descargasVocesEstado);
  const eliminaciones = useStore($eliminandoVocesEstado);

  const filtradas = filtrarListaVoces(catalogo, tab, query, motorFiltro);

  if (bloqueado && tab === 'buscar') {
    return (
      <div
        data-testid="tienda-voces-privacidad-bloqueo"
        style="font-size:12px; color:var(--ui-accent-warm); padding:12px; border:1px solid var(--ui-divider); border-radius:var(--ui-radius-md, 8px); background:var(--ui-accent-warm-tint);"
      >
        Modo privacidad activo (100% offline): la consulta y descarga de voces desde Hugging Face está bloqueada.
      </div>
    );
  }

  if (filtradas.length === 0) {
    return (
      <div style="padding:12px; color:var(--ui-ink-muted);">
        {getEmptyMessage(tab, query)}
      </div>
    );
  }

  return (
    <>
      {filtradas.map((voz) => (
        <TiendaVocesCard
          key={voz.id}
          voz={voz}
          descarga={descargas[voz.id]}
          estadoEliminacion={eliminaciones[voz.id]}
          textos={textos}
          onDescargar={(motor, vozId) => void descargarVozTiendaUI(motor, vozId)}
          onEliminar={(motor, vozId) => void eliminarVozTiendaUI(motor, vozId)}
          onTogglePausa={(vozId) => void togglePausaDescargaTienda(vozId)}
          onCancelar={(vozId) => void cancelarDescargaTiendaUI(vozId)}
          onAbrirRepoHF={(url) => void abrirRepoHFTienda(url)}
        />
      ))}
    </>
  );
}

export function TiendaVocesModal() {
  const abierta = useStore($tiendaVocesAbierta);
  const tab = useStore($tabTiendaVoces);
  const query = useStore($busquedaTiendaVoces);
  const filtroMotor = useStore($filtroMotorTiendaVoces);
  const catalogo = useStore($catalogoTiendaVoces);
  const tokenEstado = useStore($tokenHFEstado);

  useDialogFocusAndEscape(abierta);

  const totalDescargadas = catalogo.filter((v) => v.instalada).length;
  const textosCard: TiendaVocesCardTextos = {
    eliminar: traducirTextoLegacy('btn-eliminar', 'Eliminar'),
    descargar: traducirTextoLegacy('btn-descargar', 'Descargar'),
    permiso: traducirTextoLegacy(
      'lbl-tienda-requiere-permiso',
      'Requiere permiso en Hugging Face'
    ),
    abrirHF: traducirTextoLegacy(
      'ttl-abrir-hf-repo',
      'Abrir página del modelo en Hugging Face'
    ),
  };

  return (
    <div
      id="modal-tienda-voces"
      data-testid="modal-tienda-voces"
      className="overlay-bloqueante"
      role="dialog"
      aria-modal="true"
      aria-labelledby="tienda-voces-titulo"
      style={`display:${abierta ? 'flex' : 'none'}; z-index:110000;`}
    >
      <div className="modal-content" style="max-width:560px; width:92%;">
        <div
          className="modal-header"
          style="display:flex; flex-direction:column; gap:10px;"
        >
          <div style="display:flex; justify-content:space-between; width:100%; align-items:center;">
            <h2
              id="tienda-voces-titulo"
              style="margin:0; font-size:18px;"
              data-i18n="lbl-tienda-voces-titulo"
            >
              {traducirTextoLegacy(
                'lbl-tienda-voces-titulo',
                'Tienda de Voces (Hugging Face)'
              )}
            </h2>
            <button
              type="button"
              onClick={cerrarTiendaVoces}
              className="btn-cerrar-x"
              aria-label="Cerrar"
            >
              ×
            </button>
          </div>

          <div className="tabs-config-header">
            <button
              type="button"
              id="tab-tienda-buscar-btn"
              className={tab === 'buscar' ? 'tab-btn active' : 'tab-btn'}
              onClick={() => cambiarTabTiendaVoces('buscar')}
              style="display:flex; align-items:center; justify-content:center; gap:5px;"
            >
              <svg
                className="svg-icon"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                style="width:15px; height:15px; flex-shrink:0;"
                aria-hidden="true"
              >
                <circle cx="11" cy="11" r="8" />
                <line x1="21" y1="21" x2="16.65" y2="16.65" />
              </svg>
              <span data-i18n="tab-tienda-buscar">
                {traducirTextoLegacy('tab-tienda-buscar', 'Buscar voces')}
              </span>
            </button>

            <button
              type="button"
              id="tab-tienda-descargadas-btn"
              className={tab === 'descargadas' ? 'tab-btn active' : 'tab-btn'}
              onClick={() => cambiarTabTiendaVoces('descargadas')}
              style="display:flex; align-items:center; justify-content:center; gap:5px;"
            >
              <svg
                className="svg-icon"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                style="width:15px; height:15px; flex-shrink:0;"
                aria-hidden="true"
              >
                <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
                <polyline points="22 4 12 14.01 9 11.01" />
              </svg>
              <span data-i18n="tab-tienda-descargadas">
                {traducirTextoLegacy('tab-tienda-descargadas', 'Descargadas')}
              </span>
              <span
                id="badge-tienda-descargadas"
                style="font-size:11px; opacity:0.85;"
              >
                ({totalDescargadas})
              </span>
            </button>
          </div>
        </div>

        <div className="modal-body">
          <div style="display:flex; gap:8px; margin-bottom:8px; align-items:center; flex-wrap:wrap;">
            <input
              type="text"
              id="buscar-voz-tienda"
              className="tienda-input-buscar"
              style="flex:1 1 200px; min-width:160px;"
              value={query}
              placeholder={traducirTextoLegacy(
                'ph-buscar-voz-tienda',
                'Buscar por nombre, autor o idioma (ej. es_MX, es_ES, en_US)...'
              )}
              data-i18n-placeholder="ph-buscar-voz-tienda"
              onInput={(e) =>
                actualizarBusquedaTiendaVoces(e.currentTarget.value)
              }
            />
            <select
              id="filtro-motor-tienda"
              className="tienda-select-motor"
              aria-label="Filtrar por motor"
              value={filtroMotor}
              onChange={(e) =>
                actualizarFiltroMotorTiendaVoces(e.currentTarget.value)
              }
              style="padding:6px 10px; border-radius:var(--ui-radius-sm, 6px); border:1px solid var(--ui-divider); background:var(--ui-input-bg); color:var(--ui-ink); font-size:13px;"
            >
              {OPCIONES_FILTRO_MOTOR_TIENDA.map((opc) => (
                <option key={opc.valor} value={opc.valor}>
                  {opc.etiqueta}
                </option>
              ))}
            </select>
            <button
              type="button"
              id="btn-token-hf-tienda"
              className={
                tokenEstado.hasToken
                  ? 'btn-tienda-token activo'
                  : 'btn-tienda-token'
              }
              onClick={togglePanelTokenHF}
              title={traducirTextoLegacy(
                'ttl-token-hf-tienda',
                'Token de Hugging Face (para voces con acceso restringido)'
              )}
              data-i18n-title="ttl-token-hf-tienda"
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.1"
                strokeLinecap="round"
                strokeLinejoin="round"
                width="16"
                height="16"
                style="display:block; width:16px; height:16px; flex-shrink:0;"
                aria-hidden="true"
              >
                <path d="M21 2l-2 2m-7.61 7.61a5.5 5.5 0 1 1-7.778 7.778 5.5 5.5 0 0 1 7.777-7.777zm0 0L15.5 7.5m0 0l3 3L22 7l-3-3m-3.5 3.5L19 4" />
              </svg>
            </button>
            <button
              type="button"
              id="btn-ayuda-tienda-voces"
              className="btn-tienda-ayuda"
              onClick={toggleAyudaTiendaVoces}
              title={traducirTextoLegacy(
                'ttl-ayuda-tienda-voces',
                '¿Cómo buscar voces en tu idioma?'
              )}
              data-i18n-title="ttl-ayuda-tienda-voces"
            >
              ?
            </button>
          </div>

          <TiendaVocesTokenPanel />
          <TiendaVocesAyudaPanel />

          <div
            id="lista-tienda-voces"
            style="display:flex; flex-direction:column; gap:8px; max-height:380px; overflow-y:auto;"
          >
            <TiendaVocesLista textos={textosCard} />
          </div>
        </div>
      </div>
    </div>
  );
}
