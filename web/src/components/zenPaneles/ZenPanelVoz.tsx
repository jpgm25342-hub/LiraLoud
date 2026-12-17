import { useEffect, useState } from 'preact/hooks';
import { abrirTiendaVoces } from '../tiendaVoces';
import {
  normalizarCompatibilidadVoz,
  obtenerMetaBadgeCompatibilidad,
  resolverModeloDesdeVozId,
} from '../tiendaVoces/compatibilidadHelpers';
import type { CompatibilidadTTSPayload, CompatibilidadVozItem } from '../tiendaVoces/types';

function obtenerVozActivaId(): string {
  if (typeof document === 'undefined') return '';
  const sel = document.getElementById('selector-voz-live') as HTMLSelectElement | null;
  return sel?.value || '';
}

export function ZenPanelVoz() {
  const [compatPayload, setCompatPayload] = useState<CompatibilidadTTSPayload | null>(null);
  const [vozActiva, setVozActiva] = useState<string>('');

  useEffect(() => {
    let montado = true;

    const actualizarVoz = () => {
      if (montado) setVozActiva(obtenerVozActivaId());
    };

    actualizarVoz();

    const sel = typeof document !== 'undefined' ? document.getElementById('selector-voz-live') : null;
    sel?.addEventListener('change', actualizarVoz);

    const bridge = typeof window !== 'undefined' ? window.eel : undefined;
    if (typeof bridge?.obtener_compatibilidad_tts === 'function') {
      try {
        void Promise.resolve(bridge.obtener_compatibilidad_tts()())
          .then((data: unknown) => {
            if (montado && data && typeof data === 'object') {
              setCompatPayload(data as CompatibilidadTTSPayload);
            }
          })
          .catch(() => {
            // Ignorar fallos de RPC en entornos sin backend o mocks
          });
      } catch {
        // No-op
      }
    }

    return () => {
      montado = false;
      sel?.removeEventListener('change', actualizarVoz);
    };
  }, []);

  const modeloClave = resolverModeloDesdeVozId(vozActiva);
  const rawItem = compatPayload?.models?.[modeloClave];
  const compatItem: CompatibilidadVozItem | undefined = rawItem
    ? normalizarCompatibilidadVoz(rawItem)
    : undefined;

  const mostrarAviso = Boolean(
    compatItem && (compatItem.nivel !== 'optimal' || compatItem.avisos.length > 0)
  );
  const meta = compatItem ? obtenerMetaBadgeCompatibilidad(compatItem) : null;
  const primerAviso = compatItem?.avisos[0] || meta?.etiqueta || '';

  return (
    <div id="zen-panel-voz" className="zen-panel" style={{ display: 'none' }}>
      <h5 style={{ margin: '0 0 10px 0', color: 'var(--ui-ink)', borderBottom: '1px solid var(--ui-divider)', paddingBottom: '5px' }} data-i18n="lbl-ajustes-voz">
        Ajustes de Voz
      </h5>

      <div id="zen-voz-select-container" style={{ marginBottom: '10px' }} />

      {mostrarAviso && meta && (
        <div
          className={`zen-tts-compat-aviso ${meta.claseTono}`}
          title={meta.titulo}
          data-compat-nivel={compatItem?.nivel}
          style={{
            fontSize: '11px',
            lineHeight: '1.3',
            padding: '4px 8px',
            marginBottom: '10px',
            borderRadius: '4px',
            border: '1px solid currentColor',
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
          }}
        >
          <span style={{ fontWeight: 'bold' }}>{meta.etiqueta}:</span>
          <span>{primerAviso}</span>
        </div>
      )}

      <div id="zen-velocidad-container" style={{ marginBottom: '15px' }} />

      <details style={{ marginBottom: '5px' }}>
        <summary style={{ fontSize: '12px', fontWeight: 'bold', color: 'var(--ui-accent-warm)', cursor: 'pointer', padding: '5px 0' }} data-i18n="lbl-avanzados">
          Avanzados
        </summary>
        <div style={{ paddingTop: '5px' }}>
          <div id="zen-pausa-container" style={{ marginBottom: '10px' }} />
          <div id="zen-tono-container" style={{ marginBottom: '5px' }} />
          <button type="button" className="btn-tienda-voces" onClick={() => { void abrirTiendaVoces(); }}>
            <svg width="14" height="14">
              <use href="assets/icons.svg#icon-mic" />
            </svg>
            <span data-i18n="btn-anadir-voces">Añadir más voces</span>
          </button>
        </div>
      </details>
    </div>
  );
}
