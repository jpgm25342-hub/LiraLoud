import {
  aplicarColorCuadroTextoActivo,
  aplicarFuenteCuadroTextoActivo,
  aplicarTamanoCuadroTextoActivo,
  eliminarCuadroTextoActual,
  guardarCuadroTextoActual,
  toggleFmtBold,
  toggleFmtItalic,
  toggleFmtUnderline,
} from '../../engines/herramientas/cuadroTextoEngine';

export function ToolbarFormatoTexto() {
  return (
    <div id="toolbar-formato-texto" className="oculto">
      <select
        id="fmt-fuente"
        className="fmt-select"
        title="Tipografía"
        data-i18n-title="fmt-tipografia"
        onChange={(e) => aplicarFuenteCuadroTextoActivo(e.currentTarget.value)}
      >
        <option value="Arial, sans-serif">Arial</option>
        <option value="Times New Roman, serif">Times New Roman</option>
        <option value="Courier New, monospace">Courier New</option>
        <option value="Georgia, serif">Georgia</option>
      </select>
      <input
        type="number"
        id="fmt-tamano"
        className="fmt-input-num"
        title="Tamaño"
        data-i18n-title="fmt-tamano"
        defaultValue="16"
        min={8}
        max={72}
        onChange={(e) => aplicarTamanoCuadroTextoActivo(e.currentTarget.value)}
      />
      <input
        type="color"
        id="fmt-color"
        className="fmt-input-color"
        title="Color"
        data-i18n-title="fmt-color"
        defaultValue="#000000"
        onChange={(e) => aplicarColorCuadroTextoActivo(e.currentTarget.value)}
      />
      <div className="fmt-separator" />
      <button type="button" className="fmt-btn" id="btn-fmt-bold" onClick={toggleFmtBold} title="Negrita (B)" data-i18n-title="fmt-negrita">
        <b>B</b>
      </button>
      <button type="button" className="fmt-btn" id="btn-fmt-italic" onClick={toggleFmtItalic} title="Cursiva (I)" data-i18n-title="fmt-cursiva">
        <i>I</i>
      </button>
      <button type="button" className="fmt-btn" id="btn-fmt-underline" onClick={toggleFmtUnderline} title="Subrayado (U)" data-i18n-title="fmt-subrayado">
        <u>U</u>
      </button>
      <div className="fmt-separator" />
      <button type="button" className="fmt-action-btn" onClick={eliminarCuadroTextoActual} title="Eliminar cuadro de texto" data-i18n-title="fmt-eliminar-cuadro">
        <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true">
          <path d="M16 9v10H8V9h8m-1.5-6h-5l-1 1H5v2h14V4h-3.5l-1-1zM18 7H6v12c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7z" />
        </svg>
      </button>
      <button type="button" className="fmt-action-btn fmt-save-btn" onClick={() => void guardarCuadroTextoActual()} title="Aplicar (Guardar)" data-i18n-title="fmt-guardar-cuadro">
        <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true">
          <path d="M9 16.2L4.8 12l-1.4 1.4L9 19 21 7l-1.4-1.4L9 16.2z" />
        </svg>
      </button>
    </div>
  );
}
