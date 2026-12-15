import { useStore } from '@nanostores/preact';
import {
  actualizarEstiloParcial,
  restablecerEstiloBase,
} from './configEstiloStore';
import { $estadoEstilo } from './configState';

export function ConfigEstiloPdfCard() {
  const estilo = useStore($estadoEstilo);

  return (
    <>
      <div class="grupo-calibracion">
        <h4>
          <svg class="svg-icon" fill="var(--ui-svg-main)" viewBox="0 0 512 512">
            <path d="M47.5,280.3H1v93.1h46.5V280.3z M1,94.1h46.5V47.5h46.5V1H1V94.1z M47.5,419.9H1V513h93.1v-46.5H47.5V419.9z M373.4,1h-93.1 v46.5h93.1V1z M47.5,140.6H1v93.1h46.5V140.6z M140.6,513h93.1v-46.5h-93.1V513z M419.9,1v46.5h46.5v46.5H513V1H419.9z M140.6,47.5 h93.1V1h-93.1V47.5z M466.5,233.7H513v-93.1h-46.5V233.7z M280.3,513H513V280.3H280.3V513z" />
          </svg>
          <span data-i18n="lbl-ajuste-visor">Ajuste de Visor</span>
        </h4>

        <div class="control-row" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
          <label style={{ fontSize: '13px' }} data-i18n="lbl-recorte-bordes">Recorte de Bordes:</label>
          <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
            <input
              type="range"
              id="rng-recorte-pdf"
              min={0}
              max={80}
              value={estilo.recortePDF}
              onInput={(ev) => actualizarEstiloParcial({ recortePDF: Number(ev.currentTarget.value) }, false)}
              onChange={(ev) => actualizarEstiloParcial({ recortePDF: Number(ev.currentTarget.value) }, true, true)}
              style={{ width: '100px' }}
            />
            <span id="val-recorte-pdf" style={{ fontSize: '12px', width: '35px' }}>
              {estilo.recortePDF}%
            </span>
          </div>
        </div>

        <div class="control-row" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
          <label style={{ fontSize: '13px' }} data-i18n="lbl-zoom-pdf">Zoom / Tamaño:</label>
          <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
            <input
              type="range"
              id="rng-zoom-pdf"
              min={50}
              max={250}
              value={estilo.zoomPDF}
              onInput={(ev) => actualizarEstiloParcial({ zoomPDF: Number(ev.currentTarget.value) }, false)}
              onChange={(ev) => actualizarEstiloParcial({ zoomPDF: Number(ev.currentTarget.value) }, true)}
              style={{ width: '100px' }}
            />
            <span id="val-zoom-pdf" style={{ fontSize: '12px', width: '35px' }}>
              {estilo.zoomPDF}%
            </span>
          </div>
        </div>

        <div class="control-row" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <label style={{ fontSize: '13px' }} data-i18n="lbl-margenes-laterales">Márgenes Laterales:</label>
          <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
            <input
              type="range"
              id="rng-margen-pdf"
              min={0}
              max={150}
              value={estilo.margenPDF}
              onInput={(ev) => actualizarEstiloParcial({ margenPDF: Number(ev.currentTarget.value) }, false)}
              onChange={(ev) => actualizarEstiloParcial({ margenPDF: Number(ev.currentTarget.value) }, true)}
              style={{ width: '100px' }}
            />
            <span id="val-margen-pdf" style={{ fontSize: '12px', width: '35px' }}>
              {estilo.margenPDF}px
            </span>
          </div>
        </div>

        <div class="control-group" style={{ marginTop: '25px', borderTop: '1px solid var(--ui-divider)', paddingTop: '15px' }}>
          <button type="button" class="btn-reset-sector" onClick={() => void restablecerEstiloBase()}>
            <span data-i18n="lbl-reset-diseno">RESTABLECER DISEÑO ORIGINAL</span>
          </button>
        </div>
      </div>

      <div class="grupo-calibracion">
        <h4>
          <svg class="svg-icon" viewBox="0 0 32 32">
            <path fill="var(--ui-svg-sec)" d="M22.89,17c-0.51,4.8-2.939,8.08-7.01,8.83c-3.94-0.84-6.29-4.1-6.78-8.83H22.89z" />
            <path fill="var(--ui-svg-main)" d="M23.97,16.01C23.98,15.68,24,15.35,24,15c0-0.55-0.45-1-1-1H5c-0.55,0-1,0.45-1,1c0,5.59,2.08,9.33,5.47,11 H9c-0.28,0-0.5,0.22-0.5,0.5S8.72,27,9,27h10c0.28,0,0.5-0.22,0.5-0.5S19.28,26,19,26h-0.47c0.56-0.28,1.09-0.61,1.58-1 c6.83-0.04,7.949-3.72,7.949-5.5C28.06,17.08,26.49,16.07,23.97,16.01z M14,26c-5.8,0-9-4.37-9-11h18c0,1.45-0.15,2.79-0.46,4H16.5 c-0.28,0-0.5,0.22-0.5,0.5s0.22,0.5,0.5,0.5h5.75c-0.24,0.73-0.55,1.4-0.91,2H17.5c-0.28,0-0.5,0.22-0.5,0.5s0.22,0.5,0.5,0.5h3.16 C19.14,24.91,16.89,26,14,26z M21.21,23.95c1.46-1.67,2.39-4,2.68-6.95c2.721,0.05,3.051,1.23,3.051,2.5 C26.94,20.28,26.69,23.48,21.21,23.95z" />
          </svg>
          <span data-i18n="lbl-soporte-proyecto">Soporte del Proyecto</span>
        </h4>

        <div class="ajuste-row" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <label style={{ fontSize: '13px', fontWeight: 'bold', color: 'var(--ui-ink)' }} data-i18n="lbl-mostrar-kofi">
            Mostrar botón "Invítame un café"
          </label>
          <input
            type="checkbox"
            id="chk-kofi"
            checked={estilo.mostrarKofi}
            onChange={(ev) => actualizarEstiloParcial({ mostrarKofi: ev.currentTarget.checked }, true)}
            style={{ transform: 'scale(1.2)' }}
          />
        </div>
        <p style={{ fontSize: '11px', color: 'var(--ui-ink-muted)', lineHeight: 1.4, marginTop: '10px' }}>
          <span data-i18n="lbl-kofi-desc">
            Desactivar esta opción ocultará el botón de apoyo en la barra superior para mantener tu área de trabajo libre de distracciones visuales.
          </span>
        </p>
      </div>
    </>
  );
}
