import { useStore } from '@nanostores/preact';
import { useRef } from 'preact/hooks';
import { traducirTextoLegacy } from '../../core/runtime/uiRuntimeOps';
import {
  $panelTokenHFAbierto,
  $tokenHFEstado,
  guardarTokenHFTienda,
  quitarTokenHFTienda,
} from './tiendaVocesStore';

export function TiendaVocesTokenPanel() {
  const panelAbierto = useStore($panelTokenHFAbierto);
  const tokenEstado = useStore($tokenHFEstado);
  const inputRef = useRef<HTMLInputElement>(null);

  const sufijo = tokenEstado.usuario ? ` (@${tokenEstado.usuario})` : '';
  const txtBadge = tokenEstado.hasToken
    ? `${traducirTextoLegacy('lbl-token-hf-configurado', 'Configurado')}${sufijo}`
    : traducirTextoLegacy('lbl-token-hf-sin-token', 'Sin token');
  const txtAviso = `${traducirTextoLegacy('lbl-token-hf-sesion-activa', 'Tienes un token de Hugging Face guardado')}${sufijo}`;
  const phToken = traducirTextoLegacy('ph-token-hf-tienda', 'Pega tu token hf_...');

  const handleGuardar = async () => {
    const val = inputRef.current?.value ?? '';
    const guardado = await guardarTokenHFTienda(val);
    if (guardado && inputRef.current) {
      inputRef.current.value = '';
    }
  };

  const handleQuitar = async () => {
    await quitarTokenHFTienda();
    if (inputRef.current) {
      inputRef.current.value = '';
    }
  };

  return (
    <>
      <div
        id="aviso-token-hf-activo"
        className="aviso-token-hf-activo"
        style={`display:${tokenEstado.hasToken ? 'flex' : 'none'};`}
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          width="14"
          height="14"
          style="display:block; width:14px; height:14px; flex-shrink:0;"
          aria-hidden="true"
        >
          <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
          <polyline points="22 4 12 14.01 9 11.01" />
        </svg>
        <span id="txt-aviso-token-hf-activo">
          {txtAviso}
        </span>
      </div>

      <div
        id="panel-token-hf-tienda"
        className="panel-tienda-token"
        style={`display:${panelAbierto ? 'block' : 'none'};`}
      >
        <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:4px;">
          <b data-i18n="lbl-token-hf-titulo">
            {traducirTextoLegacy('lbl-token-hf-titulo', 'Token de acceso de Hugging Face (opcional)')}
          </b>
          <span
            id="estado-token-hf-tienda"
            className={tokenEstado.hasToken ? 'badge-token-estado activo' : 'badge-token-estado'}
          >
            {txtBadge}
          </span>
        </div>
        <div data-i18n="lbl-token-hf-desc" style="margin-bottom:8px;">
          Algunas voces de la comunidad requieren aceptar sus términos en Hugging Face. Pega tu token de lectura (<code>hf_...</code>) aquí para descargarlas tras obtener acceso.
        </div>
        <div style="display:flex; gap:6px; align-items:center;">
          <input
            ref={inputRef}
            type="password"
            id="input-token-hf-tienda"
            className="tienda-input-token"
            placeholder={phToken}
            data-i18n-placeholder="ph-token-hf-tienda"
          />
          <button
            type="button"
            className="btn-tienda-descargar"
            onClick={() => void handleGuardar()}
            data-i18n="btn-guardar-token-hf"
          >
            {traducirTextoLegacy('btn-guardar-token-hf', 'Guardar')}
          </button>
          <button
            type="button"
            className="btn-tienda-eliminar"
            onClick={() => void handleQuitar()}
            data-i18n="btn-quitar-token-hf"
          >
            {traducirTextoLegacy('btn-quitar-token-hf', 'Quitar')}
          </button>
        </div>
      </div>
    </>
  );
}
