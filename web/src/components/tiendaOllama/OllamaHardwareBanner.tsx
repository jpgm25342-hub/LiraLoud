import { useStore } from '@nanostores/preact';
import {
  $alertaNoInstalado,
  $cargandoHardware,
  $hardwareInfo,
  $instaladosOllama,
  $recomPanelAbierto,
  aplicarFiltroCuantizacionHF,
  toggleRecomendacionHardware,
} from './tiendaOllamaStore';

const BTN_CONSULTAR_STYLE =
  'display:inline-flex; align-items:center; gap:5px; padding:3px 9px; border-radius:var(--ui-radius-sm, 6px); border:1px solid var(--ui-divider); background:var(--ui-accent-warm-tint); color:var(--ui-ink); font-size:11.5px; font-weight:700; cursor:pointer;';

function BotonConsultarModelos() {
  return (
    <button
      type="button"
      id="btn-consultar-modelos-hw"
      onClick={toggleRecomendacionHardware}
      title="Consultar qué modelos soporta tu equipo"
      style={BTN_CONSULTAR_STYLE}
    >
      <svg
        viewBox="0 0 24 24"
        width="13"
        height="13"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <circle cx="12" cy="12" r="10" />
        <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3" />
        <line x1="12" y1="17" x2="12.01" y2="17" />
      </svg>
      <span>Escoge modelos</span>
    </button>
  );
}

export function OllamaHardwareBanner() {
  const cargandoHardware = useStore($cargandoHardware);
  const alertaNoInstalado = useStore($alertaNoInstalado);
  const hardwareInfo = useStore($hardwareInfo);
  const instaladosOllama = useStore($instaladosOllama);
  const recomPanelAbierto = useStore($recomPanelAbierto);

  const renderHardwareResumen = () => {
    if (alertaNoInstalado !== null) {
      return (
        <span className="tienda-hw-alerta">
          <svg
            className="lira-svg-icon lira-inline-svg"
            viewBox="0 0 24 24"
            width="22"
            height="22"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
            <line x1="12" y1="9" x2="12" y2="13" />
            <line x1="12" y1="17" x2="12.01" y2="17" />
          </svg>{' '}
          <b>{alertaNoInstalado}</b>
        </span>
      );
    }

    if (cargandoHardware || !hardwareInfo) {
      return (
        <span data-i18n="lbl-verificando-ollama">
          Verificando Ollama y RAM...
        </span>
      );
    }

    if (hardwareInfo.ollama_activo) {
      return (
        <>
          <svg
            viewBox="0 0 24 24"
            width="13"
            height="13"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            style="vertical-align:-2px;"
            aria-hidden="true"
          >
            <rect x="4" y="4" width="16" height="16" rx="2" />
            <rect x="9" y="9" width="6" height="6" />
            <line x1="9" y1="1" x2="9" y2="4" />
            <line x1="15" y1="1" x2="15" y2="4" />
            <line x1="9" y1="20" x2="9" y2="23" />
            <line x1="15" y1="20" x2="15" y2="23" />
          </svg>{' '}
          <b>RAM:</b> {hardwareInfo.ram_gb} GB
          {hardwareInfo.vram_gb > 0 ? (
            <>
              {'\u00A0|\u00A0'}
              <b>VRAM:</b> {hardwareInfo.vram_gb} GB
            </>
          ) : null}
          {'\u00A0|\u00A0'}
          <svg
            viewBox="0 0 24 24"
            width="13"
            height="13"
            fill="none"
            stroke="var(--ui-accent-warm)"
            strokeWidth="2"
            style="vertical-align:-2px;"
            aria-hidden="true"
          >
            <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
          </svg>{' '}
          <BotonConsultarModelos />
          {'\u00A0|\u00A0'}
          <svg
            viewBox="0 0 24 24"
            width="13"
            height="13"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            style="vertical-align:-2px;"
            aria-hidden="true"
          >
            <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
          </svg>{' '}
          <b>Instalados:</b> {instaladosOllama.length}
        </>
      );
    }

    return (
      <>
        <b>Ollama no detectado en localhost:11434.</b> Descarga Ollama desde
        ollama.com para acceder a los modelos locales.{'\u00A0 '}
        <BotonConsultarModelos />
      </>
    );
  };

  const esp = hardwareInfo?.especificacion;
  const q4 = esp?.rango_parametros_q4 ?? [2, 4];

  return (
    <>
      <div id="tienda-ollama-hw" className="tienda-ollama-hw">
        {renderHardwareResumen()}
      </div>

      <div
        id="tienda-ollama-recom-panel"
        style={`display:${recomPanelAbierto ? 'block' : 'none'}; margin-bottom:10px; padding:12px 14px; border-radius:var(--ui-radius-md, 8px); border:1px solid var(--ui-divider); background:var(--ui-card); font-size:12px; line-height:1.5; color:var(--ui-ink);`}
      >
        {recomPanelAbierto ? (
          <>
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
              <strong style="font-size:12.5px;">
                Recomendación según tu equipo
              </strong>
              <button
                type="button"
                aria-label="Cerrar recomendación"
                onClick={toggleRecomendacionHardware}
                style="background:none; border:none; cursor:pointer; font-size:15px; line-height:1; color:inherit;"
              >
                ×
              </button>
            </div>
            {hardwareInfo?.gpu_nombre ? (
              <div style="font-size:11px; opacity:0.8; margin-bottom:6px;">
                GPU detectada: <b>{hardwareInfo.gpu_nombre}</b> (
                {hardwareInfo.vram_gb || 0} GB VRAM) · RAM:{' '}
                <b>{hardwareInfo.ram_gb || 8} GB</b> · Núcleos físicos:{' '}
                <b>{hardwareInfo.nucleos_fisicos || 4}</b>
              </div>
            ) : null}
            <ul style="margin:0 0 8px 16px; padding:0;">
              <li>
                <b>Modo recomendado:</b> {esp?.modo || 'Híbrido'}
              </li>
              <li>
                <b>Peso máximo del archivo:</b> ~{esp?.peso_max_gb ?? 4.0} GB
              </li>
              <li>
                <b>Opción equilibrada (Recomendada):</b> Modelos de{' '}
                <b>
                  {q4[0]}B a {q4[1]}B
                </b>{' '}
                parámetros en <code>Q4_K_M</code>
              </li>
              <li>
                <b>Opción máxima precisión:</b> Modelos de hasta{' '}
                <b>{esp?.params_q8_max ?? 3}B</b> parámetros en <code>Q8_0</code>
              </li>
              <li>
                <b>Hilos sugeridos (num_thread):</b>{' '}
                {esp?.num_thread || hardwareInfo?.nucleos_fisicos || 4}
              </li>
            </ul>
            <div style="display:flex; gap:8px; flex-wrap:wrap;">
              <button
                type="button"
                data-testid="btn-filtro-q4"
                onClick={() => aplicarFiltroCuantizacionHF('Q4_K_M')}
                style="padding:4px 10px; border-radius:var(--ui-radius-sm, 6px); border:1px solid var(--ui-control-bg); background:var(--ui-control-bg); color:var(--ui-control-ink); font-size:11px; font-weight:600; cursor:pointer;"
              >
                Buscar Q4_K_M
              </button>
              <button
                type="button"
                data-testid="btn-filtro-q8"
                onClick={() => aplicarFiltroCuantizacionHF('Q8_0')}
                style="padding:4px 10px; border-radius:var(--ui-radius-sm, 6px); border:1px solid var(--ui-divider); background:transparent; color:inherit; font-size:11px; font-weight:600; cursor:pointer;"
              >
                Buscar Q8_0
              </button>
            </div>
          </>
        ) : null}
      </div>
    </>
  );
}
