import {
  guardarTodosAjustesLegacy,
  traducirTextoLegacy,
} from '../../core/runtime/uiRuntimeOps';
import {
  actualizarEstadoFuentesUI,
  seleccionarTodosColoresSubrayados,
  toggleOpcionesSubrayadosUI,
} from './liraAIFuentesStore';
import type { ColorSubrayadoIA } from './types';

interface ColorMarcatextoDef {
  id: ColorSubrayadoIA;
  bg: string;
  border: string;
  i18nKey: string;
  label: string;
}

const COLORES_MARCATEXTOS: readonly ColorMarcatextoDef[] = [
  {
    id: 'amarillo',
    bg: '#FFFF00',
    border: '#d4d400',
    i18nKey: 'lbl-color-amarillo',
    label: 'Amarillo',
  },
  {
    id: 'verde',
    bg: '#00FF00',
    border: '#00cc00',
    i18nKey: 'lbl-color-verde',
    label: 'Verde',
  },
  {
    id: 'cian',
    bg: '#00FFFF',
    border: '#00cccc',
    i18nKey: 'lbl-color-cian',
    label: 'Cian',
  },
  {
    id: 'magenta',
    bg: '#FF00FF',
    border: '#cc00cc',
    i18nKey: 'lbl-color-magenta',
    label: 'Magenta',
  },
  {
    id: 'dorado',
    bg: '#f1c40f',
    border: '#d4ac0d',
    i18nKey: 'lbl-color-dorado',
    label: 'Dorado',
  },
  {
    id: 'rojo',
    bg: '#e74c3c',
    border: '#c0392b',
    i18nKey: 'lbl-color-rojo',
    label: 'Rojo',
  },
];

function sincronizarFuentesYGuardar(): void {
  actualizarEstadoFuentesUI();
  guardarTodosAjustesLegacy();
}

export function LiraAIFuenteSubrayadosCard({
  mostrarOpciones,
}: {
  mostrarOpciones: boolean;
}) {
  return (
    <div className="ia-config-card ia-fuente-card">
      <div style="display:flex; justify-content:space-between; align-items:center;">
        <div style="display:flex; align-items:center; gap:10px;">
          <svg
            viewBox="0 0 1024 1024"
            width="18"
            height="18"
            fill="currentColor"
            xmlns="http://www.w3.org/2000/svg"
            style="color:var(--ui-accent-warm); flex-shrink:0;"
          >
            <path d="M957.6 507.4L603.2 158.2a7.9 7.9 0 0 0-11.2 0L353.3 393.4a8.03 8.03 0 0 0-.1 11.3l.1.1 40 39.4-117.2 115.3a8.03 8.03 0 0 0-.1 11.3l.1.1 39.5 38.9-189.1 187H72.1c-4.4 0-8.1 3.6-8.1 8V860c0 4.4 3.6 8 8 8h344.9c2.1 0 4.1-.8 5.6-2.3l76.1-75.6 40.4 39.8a7.9 7.9 0 0 0 11.2 0l117.1-115.6 40.1 39.5a7.9 7.9 0 0 0 11.2 0l238.7-235.2c3.4-3 3.4-8 .3-11.2zM389.8 796.2H229.6l134.4-133 80.1 78.9-54.3 54.1zm154.8-62.1L373.2 565.2l68.6-67.6 171.4 168.9-68.6 67.6zM713.1 658L450.3 399.1 597.6 254l262.8 259-147.3 145z" />
          </svg>
          <div>
            <h4
              style="margin:0; font-size:13px;"
              data-i18n="lbl-ia-fuente-sub-titulo"
            >
              {traducirTextoLegacy(
                'lbl-ia-fuente-sub-titulo',
                'Mis Subrayados (Marcatextos)'
              )}
            </h4>
            <span
              style="font-size:11px; color:var(--ui-ink-muted);"
              data-i18n="lbl-ia-fuente-sub-desc"
            >
              {traducirTextoLegacy(
                'lbl-ia-fuente-sub-desc',
                'Texto resaltado en la lectura'
              )}
            </span>
          </div>
        </div>
        <input
          type="checkbox"
          id="chk-ia-fuente-subrayados"
          className="switch-individual"
          defaultChecked={false}
          onChange={(e) => {
            toggleOpcionesSubrayadosUI(e.currentTarget.checked);
            sincronizarFuentesYGuardar();
          }}
        />
      </div>

      <div
        id="ia-sub-opciones-subrayados"
        style={`display:${mostrarOpciones ? 'block' : 'none'}; margin-top:12px; padding-top:10px; border-top:1px dashed var(--ui-border);`}
      >
        <div style="margin-bottom:10px;">
          <label style="font-size:11.5px; font-weight:700; color:var(--ui-ink-muted); display:flex; align-items:center; gap:5px; margin-bottom:4px;">
            <svg
              viewBox="0 0 24 24"
              width="13"
              height="13"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <circle cx="12" cy="12" r="10" />
              <line x1="2" y1="12" x2="22" y2="12" />
              <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
            </svg>
            <span data-i18n="lbl-ia-alcance-sub">
              {traducirTextoLegacy(
                'lbl-ia-alcance-sub',
                'Alcance de Subrayados:'
              )}
            </span>
          </label>
          <select
            id="sel-ia-sub-alcance"
            defaultValue="libro_actual"
            onChange={sincronizarFuentesYGuardar}
            style="width:100%; padding:6px 10px; border:1px solid var(--ui-divider); border-radius:var(--ui-radius-sm, 6px); font-size:12px; background:var(--ui-input-bg); color:var(--ui-ink);"
          >
            <option value="libro_actual" data-i18n="opt-ia-solo-este-libro">
              {traducirTextoLegacy(
                'opt-ia-solo-este-libro',
                '📖 Solo este libro actual'
              )}
            </option>
            <option value="todos_libros" data-i18n="opt-ia-todos-libros-bib">
              {traducirTextoLegacy(
                'opt-ia-todos-libros-bib',
                '🌐 Todos los libros de la biblioteca'
              )}
            </option>
          </select>
        </div>

        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
          <label style="font-size:11.5px; font-weight:700; color:var(--ui-ink-muted); display:flex; align-items:center; gap:5px;">
            <svg
              viewBox="0 0 24 24"
              width="13"
              height="13"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <circle cx="13.5" cy="6.5" r=".5" />
              <circle cx="17.5" cy="10.5" r=".5" />
              <circle cx="8.5" cy="7.5" r=".5" />
              <circle cx="6.5" cy="12.5" r=".5" />
              <path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.926 0 1.648-.746 1.648-1.688 0-.437-.18-.835-.437-1.125-.29-.289-.438-.652-.438-1.125a1.64 1.64 0 0 1 1.668-1.668h1.996c3.051 0 5.555-2.503 5.555-5.554C21.965 6.012 17.461 2 12 2z" />
            </svg>
            <span data-i18n="lbl-ia-colores-marcatextos">
              {traducirTextoLegacy(
                'lbl-ia-colores-marcatextos',
                'COLORES DE MARCATEXTOS A INCLUIR:'
              )}
            </span>
          </label>
          <div style="display:flex; gap:6px;">
            <button
              type="button"
              className="btn-link-key"
              onClick={() => seleccionarTodosColoresSubrayados(true)}
              style="background:none; border:none; color:var(--ui-control-bg); font-size:11px; font-weight:600; cursor:pointer;"
              data-i18n="btn-todos"
            >
              {traducirTextoLegacy('btn-todos', 'Todos')}
            </button>
            <span style="color:var(--ui-divider);">|</span>
            <button
              type="button"
              className="btn-link-key"
              onClick={() => seleccionarTodosColoresSubrayados(false)}
              style="background:none; border:none; color:var(--ui-ink-muted); font-size:11px; font-weight:600; cursor:pointer;"
              data-i18n="btn-ninguno"
            >
              {traducirTextoLegacy('btn-ninguno', 'Ninguno')}
            </button>
          </div>
        </div>

        <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(105px, 1fr)); gap:6px; margin-bottom:10px;">
          {COLORES_MARCATEXTOS.map((c) => (
            <label
              key={c.id}
              style="display:flex; align-items:center; gap:6px; font-size:11.5px; color:var(--ui-ink); cursor:pointer; background:var(--ui-elevated); padding:4px 8px; border-radius:6px; border:1px solid var(--ui-border);"
            >
              <input
                type="checkbox"
                id={`chk-ia-sub-${c.id}`}
                defaultChecked
                onChange={sincronizarFuentesYGuardar}
              />
              <span
                style={`display:inline-block; width:12px; height:12px; border-radius:3px; background:${c.bg}; border:1px solid ${c.border}; flex-shrink:0;`}
              />
              <span data-i18n={c.i18nKey}>
                {traducirTextoLegacy(c.i18nKey, c.label)}
              </span>
            </label>
          ))}
        </div>

        <div style="margin-top:8px;">
          <label style="font-size:11.5px; font-weight:700; color:var(--ui-ink-muted); display:flex; align-items:center; gap:5px; margin-bottom:4px;">
            <svg
              viewBox="0 0 24 24"
              width="13"
              height="13"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
              <polyline points="14 2 14 8 20 8" />
            </svg>
            <span data-i18n="lbl-ia-rango-paginas-opc">
              {traducirTextoLegacy(
                'lbl-ia-rango-paginas-opc',
                'Rango de Páginas (Opcional):'
              )}
            </span>
          </label>
          <input
            type="text"
            id="txt-ia-sub-paginas"
            defaultValue=""
            placeholder={traducirTextoLegacy(
              'ph-ia-rango-pags',
              'Ej: 1-5, 8 (deja vacío para todas las páginas)'
            )}
            data-i18n-placeholder="ph-ia-rango-pags"
            onInput={sincronizarFuentesYGuardar}
            style="width:100%; padding:6px 10px; border:1px solid var(--ui-border); border-radius:6px; font-size:12px;"
          />
        </div>
      </div>
    </div>
  );
}
