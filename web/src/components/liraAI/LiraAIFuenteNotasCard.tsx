import {
  guardarTodosAjustesLegacy,
  traducirTextoLegacy,
} from '../../core/runtime/uiRuntimeOps';
import {
  actualizarEstadoFuentesUI,
  toggleOpcionesNotasUI,
} from './liraAIFuentesStore';

function sincronizarFuentesYGuardar(): void {
  actualizarEstadoFuentesUI();
  guardarTodosAjustesLegacy();
}

export function LiraAIFuenteNotasCard({
  mostrarOpciones,
}: {
  mostrarOpciones: boolean;
}) {
  return (
    <div className="ia-config-card ia-fuente-card">
      <div style="display:flex; justify-content:space-between; align-items:center;">
        <div style="display:flex; align-items:center; gap:10px;">
          <svg
            viewBox="0 0 24 24"
            width="20"
            height="20"
            fill="none"
            stroke="var(--ui-svg-main)"
            strokeWidth="2"
          >
            <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
            <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
            <line x1="8" y1="7" x2="16" y2="7" />
            <line x1="8" y1="11" x2="14" y2="11" />
          </svg>
          <div>
            <h4
              style="margin:0; font-size:13px;"
              data-i18n="lbl-ia-fuente-notas-titulo"
            >
              {traducirTextoLegacy(
                'lbl-ia-fuente-notas-titulo',
                'Mis Apuntes y Notas'
              )}
            </h4>
            <span
              style="font-size:11px; color:var(--ui-ink-muted);"
              data-i18n="lbl-ia-fuente-notas-desc"
            >
              {traducirTextoLegacy(
                'lbl-ia-fuente-notas-desc',
                'Notas y reflexiones del cuaderno'
              )}
            </span>
          </div>
        </div>
        <input
          type="checkbox"
          id="chk-ia-fuente-notas"
          className="switch-individual"
          defaultChecked={false}
          onChange={(e) => {
            toggleOpcionesNotasUI(e.currentTarget.checked);
            sincronizarFuentesYGuardar();
          }}
        />
      </div>

      <div
        id="ia-sub-opciones-notas"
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
            <span data-i18n="lbl-ia-alcance-apuntes">
              {traducirTextoLegacy(
                'lbl-ia-alcance-apuntes',
                'Alcance de Apuntes:'
              )}
            </span>
          </label>
          <select
            id="sel-ia-notas-alcance"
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
            <option
              value="todos_libros"
              data-i18n="opt-ia-todos-libros-cuaderno"
            >
              {traducirTextoLegacy(
                'opt-ia-todos-libros-cuaderno',
                '🌐 Todos los libros (Cuaderno completo)'
              )}
            </option>
          </select>
        </div>

        <div style="margin-bottom:8px;">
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
            id="txt-ia-notas-paginas"
            defaultValue=""
            placeholder={traducirTextoLegacy(
              'ph-ia-rango-notas',
              'Ej: 1-5, 8 (deja vacío para todas las notas)'
            )}
            data-i18n-placeholder="ph-ia-rango-notas"
            onInput={sincronizarFuentesYGuardar}
            style="width:100%; padding:6px 10px; border:1px solid var(--ui-border); border-radius:6px; font-size:12px;"
          />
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
              <path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z" />
              <line x1="7" y1="7" x2="7.01" y2="7" />
            </svg>
            <span data-i18n="lbl-ia-area-clasif">
              {traducirTextoLegacy(
                'lbl-ia-area-clasif',
                'Área / Clasificación:'
              )}
            </span>
          </label>
          <input
            type="text"
            id="txt-ia-notas-clasif"
            defaultValue=""
            placeholder={traducirTextoLegacy(
              'ph-ia-area-clasif',
              'Todas o escribe un área...'
            )}
            data-i18n-placeholder="ph-ia-area-clasif"
            onInput={sincronizarFuentesYGuardar}
            style="width:100%; padding:6px 10px; border:1px solid var(--ui-border); border-radius:6px; font-size:12px;"
          />
        </div>
      </div>
    </div>
  );
}
