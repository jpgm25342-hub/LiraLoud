import { useStore } from '@nanostores/preact';
import { useEffect, useRef } from 'preact/hooks';
import { $idiomaActual, t } from '../../i18n';
import { OllamaHardwareBanner } from './OllamaHardwareBanner';
import { OllamaModelCard } from './OllamaModelCard';
import {
  $bloqueadoPorPrivacidad,
  $cargandoCatalogo,
  $errorCatalogo,
  $estadoDescargaPorModelo,
  $instaladosOllama,
  $modelosHF,
  $progresoTarjetaPorModelo,
  $queryHF,
  $tiendaOllamaAbierta,
  $ultimoPctPorModelo,
  cancelarDescargaOllama,
  cargarCatalogoHF,
  cerrarTiendaOllama,
  instalarModeloOllama,
  pausarDescargaOllama,
  reanudarDescargaOllama,
} from './tiendaOllamaStore';

export function TiendaOllamaModal() {
  useStore($idiomaActual);
  const abierta = useStore($tiendaOllamaAbierta);
  const queryHF = useStore($queryHF);
  const cargandoCatalogo = useStore($cargandoCatalogo);
  const errorCatalogo = useStore($errorCatalogo);
  const bloqueadoPorPrivacidad = useStore($bloqueadoPorPrivacidad);
  const modelosHF = useStore($modelosHF);
  const instaladosOllama = useStore($instaladosOllama);
  const estadoDescargaPorModelo = useStore($estadoDescargaPorModelo);
  const ultimoPctPorModelo = useStore($ultimoPctPorModelo);
  const progresoTarjetaPorModelo = useStore($progresoTarjetaPorModelo);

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
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        cerrarTiendaOllama();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [abierta]);

  const tituloTexto = t(
    'lbl-tienda-ollama-titulo',
    'Tienda de Modelos IA (Ollama / Hugging Face)'
  );
  const placeholderTexto = t(
    'ph-buscar-modelo-gguf',
    'Buscar modelo GGUF (ej. qwen, llama, gemma)...'
  );

  const renderListaContenido = () => {
    if (bloqueadoPorPrivacidad) {
      return (
        <div
          data-testid="ollama-privacidad-bloqueo"
          data-i18n="lbl-ollama-privacidad-bloqueo"
          style="font-size:12px; color:var(--ui-accent-warm); padding:12px; border:1px solid var(--ui-divider); border-radius:var(--ui-radius-md, 8px); background:var(--ui-accent-warm-tint);"
        >
          {t(
            'lbl-ollama-privacidad-bloqueo',
            'Modo privacidad activo (100% offline): la búsqueda y descarga de modelos externos desde Hugging Face está bloqueada.'
          )}
        </div>
      );
    }

    if (cargandoCatalogo) {
      return (
        <div
          data-i18n="lbl-ollama-consultando-hf"
          style="font-size:12px; color:var(--ui-ink-muted); padding:12px; text-align:center;"
        >
          {t('lbl-ollama-consultando-hf', 'Consultando Hugging Face API...')}
        </div>
      );
    }

    if (errorCatalogo) {
      return (
        <div style="font-size:12px; color:var(--ui-accent-warm); padding:12px;">
          {errorCatalogo}
        </div>
      );
    }

    return modelosHF.map((m) => {
      const yaInstalado = instaladosOllama.some(
        (x) => x.includes(m.id) || x.includes(m.hf_tag)
      );
      return (
        <OllamaModelCard
          key={m.hf_tag}
          modelo={m}
          yaInstalado={yaInstalado}
          estadoDescarga={estadoDescargaPorModelo[m.hf_tag]}
          ultimoPct={ultimoPctPorModelo[m.hf_tag] ?? 0}
          progreso={progresoTarjetaPorModelo[m.hf_tag]}
          onInstalar={(nombre, tipo) => void instalarModeloOllama(nombre, tipo)}
          onPausar={(nombre) => void pausarDescargaOllama(nombre)}
          onReanudar={(nombre) => void reanudarDescargaOllama(nombre)}
          onCancelar={(nombre) => void cancelarDescargaOllama(nombre)}
        />
      );
    });
  };

  return (
    <div
      id="modal-tienda-ollama"
      data-testid="modal-tienda-ollama"
      className="overlay-bloqueante"
      role="dialog"
      aria-modal="true"
      aria-labelledby="tienda-ollama-titulo"
      data-backdrop-bound="true"
      style={`display:${abierta ? 'flex' : 'none'}; z-index:120000 !important;`}
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          cerrarTiendaOllama();
        }
      }}
    >
      <div className="modal-content" style="max-width:620px; width:92%;">
        <div
          className="modal-header"
          style="display:flex; justify-content:space-between; align-items:center;"
        >
          <h2
            id="tienda-ollama-titulo"
            style="margin:0; font-size:18px;"
            data-i18n="lbl-tienda-ollama-titulo"
          >
            {tituloTexto}
          </h2>
          <button
            type="button"
            className="btn-cerrar-x"
            aria-label={t('btn-cerrar', 'Cerrar')}
            data-i18n-aria-label="btn-cerrar"
            onClick={cerrarTiendaOllama}
          >
            ×
          </button>
        </div>

        <div className="modal-body">
          <OllamaHardwareBanner />

          <div style="display:flex; gap:8px; margin-bottom:10px;">
            <input
              type="text"
              id="txt-hf-buscar"
              className="tienda-input-buscar"
              value={queryHF}
              placeholder={placeholderTexto}
              data-i18n-placeholder="ph-buscar-modelo-gguf"
              onInput={(e) => {
                void cargarCatalogoHF(e.currentTarget.value);
              }}
            />
          </div>

          <div
            id="tienda-ollama-lista"
            style="display:flex; flex-direction:column; gap:8px; max-height:380px; overflow-y:auto;"
          >
            {renderListaContenido()}
          </div>
        </div>
      </div>
    </div>
  );
}
