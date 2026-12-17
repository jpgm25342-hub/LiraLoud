import { useStore } from '@nanostores/preact';
import { useEffect, useRef } from 'preact/hooks';
import { aplicarTraduccionesLegacy } from '../../core/runtime/configRuntime';
import { cambiarIdiomaUI } from './configRendimientoStore';
import { $idiomaUI } from './configState';
import type { IdiomaUICodigo } from './types';

export interface ConfigIdiomaTabProps {
  soloContenido?: boolean;
  activo?: boolean;
}

const IDIOMAS_UI_OPCIONES: ReadonlyArray<{ code: IdiomaUICodigo; label: string }> = [
  { code: 'es', label: 'Español (América Latina)' },
  { code: 'en', label: 'English (United States)' },
  { code: 'fr', label: 'Français (France)' },
  { code: 'de', label: 'Deutsch (Deutschland)' },
  { code: 'zh', label: '中文 (China)' },
  { code: 'pt', label: 'Português (Brasil)' },
  { code: 'ru', label: 'Русский (Россия)' },
  { code: 'ar', label: 'العربية (Arabic)' },
  { code: 'hi', label: 'हिन्दी (Hindi)' },
  { code: 'bn', label: 'বাংলা (Bengali)' },
];

export function ConfigIdiomaTab({
  soloContenido = false,
  activo = false,
}: ConfigIdiomaTabProps) {
  const idiomaUI = useStore($idiomaUI);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (rootRef.current) aplicarTraduccionesLegacy(rootRef.current);
  }, []);

  const contenido = (
    <div style={{ paddingTop: '5px' }}>
      <h4
        style={{ marginTop: 0, color: 'var(--ui-ink)', borderBottom: '1px solid var(--ui-divider)', paddingBottom: '6px' }}
        data-i18n="lbl-idioma-titulo"
      >
        Idioma de la Interfaz
      </h4>
      <p
        style={{ fontSize: '11px', color: 'var(--ui-ink-muted)', lineHeight: 1.4, marginBottom: '15px' }}
        data-i18n="lbl-idioma-desc"
      >
        Selecciona el idioma con el que deseas utilizar la aplicación.
      </p>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
        {IDIOMAS_UI_OPCIONES.map((op) => (
          <label
            key={op.code}
            class="idioma-opcion"
            style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', padding: '10px' }}
          >
            <input
              type="radio"
              name="radio-idioma"
              value={op.code}
              checked={idiomaUI === op.code}
              onChange={() => cambiarIdiomaUI(op.code)}
            />
            {' '}
            {op.label}
          </label>
        ))}
      </div>
    </div>
  );

  if (soloContenido) {
    return (
      <div ref={rootRef} data-v3-tab="idioma">
        {contenido}
      </div>
    );
  }

  return (
    <div
      ref={rootRef}
      id="tab-idioma"
      class={activo ? 'tab-content active' : 'tab-content'}
      style={{ display: activo ? 'block' : 'none' }}
      data-v3-tab="idioma"
    >
      {contenido}
    </div>
  );
}
