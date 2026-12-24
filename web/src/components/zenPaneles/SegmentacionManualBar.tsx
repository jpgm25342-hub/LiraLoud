import { invocarServicioApp } from '../../core/appServices';

function sincronizarEtiquetasSensibilidad(valor: string): void {
  const lblMain = document.getElementById('lbl-sensibilidad-main');
  if (lblMain) lblMain.textContent = valor;
  const rngConfig = document.getElementById('rng-sensibilidad-salto');
  if (rngConfig instanceof HTMLInputElement) rngConfig.value = valor;
  const lblConfig = document.getElementById('lbl-sensibilidad');
  if (lblConfig) lblConfig.textContent = valor;
}

export function SegmentacionManualBar() {
  return (
    <div id="barra-segmentacion-manual-main" style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', marginLeft: '10px' }}>
      <span style={{ color: 'var(--ui-ink-muted)' }} data-i18n="lbl-interlineado-main">interlineado</span>
      <input
        type="range"
        id="rng-sensibilidad-salto-main"
        min={0.1}
        max={3.0}
        step={0.1}
        defaultValue="0.5"
        onInput={(ev) => sincronizarEtiquetasSensibilidad(ev.currentTarget.value)}
        onChange={(ev) => {
          sincronizarEtiquetasSensibilidad(ev.currentTarget.value);
          void Promise.resolve(invocarServicioApp<Promise<void> | void>('guardarTodosAjustes', true))
            .then(() => invocarServicioApp<Promise<void> | void>('actualizarFiltrosSnapshot', true));
        }}
        style={{ width: '60px', height: '10px' }}
      />
      <span id="lbl-sensibilidad-main" style={{ width: '15px', color: 'var(--ui-ink-muted)' }}>0.9</span>
    </div>
  );
}