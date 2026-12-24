import { useStore } from '@nanostores/preact';
import { $idiomaActual, t } from '../../i18n';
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
      title={t('ttl-ollama-escoge-modelos', 'Consultar qué modelos soporta tu equipo')}
      data-i18n-title="ttl-ollama-escoge-modelos"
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
      <span data-i18n="btn-ollama-escoge-modelos">
        {t('btn-ollama-escoge-modelos', 'Escoge modelos')}
      </span>
    </button>
  );
}

function PanelRecomendacionHardware({
  hardwareInfo,
}: {
  hardwareInfo: ReturnType<typeof $hardwareInfo.get>;
}) {
  const esp = hardwareInfo?.especificacion;
  const q4 = esp?.rango_parametros_q4 ?? [2, 4];
  return (
    <>
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
        <strong style="font-size:12.5px;" data-i18n="lbl-ollama-recom-titulo">
          {t('lbl-ollama-recom-titulo', 'Recomendación según tu equipo')}
        </strong>
        <button
          type="button"
          aria-label={t('aria-cerrar-recomendacion', 'Cerrar recomendación')}
          data-i18n-aria-label="aria-cerrar-recomendacion"
          onClick={toggleRecomendacionHardware}
          style="background:none; border:none; cursor:pointer; font-size:15px; line-height:1; color:inherit;"
        >
          ×
        </button>
      </div>
      {hardwareInfo?.gpu_nombre ? (
        <div style="font-size:11px; opacity:0.8; margin-bottom:6px;">
          <span data-i18n="lbl-ollama-gpu-detectada">
            {t('lbl-ollama-gpu-detectada', 'GPU detectada:')}
          </span>{' '}
          <b>{hardwareInfo.gpu_nombre}</b> ({hardwareInfo.vram_gb || 0} GB VRAM) · RAM:{' '}
          <b>{hardwareInfo.ram_gb || 8} GB</b> ·{' '}
          <span data-i18n="lbl-ollama-nucleos-fisicos">
            {t('lbl-ollama-nucleos-fisicos', 'Núcleos físicos:')}
          </span>{' '}
          <b>{hardwareInfo.nucleos_fisicos || 4}</b>
        </div>
      ) : null}
      <ul style="margin:0 0 8px 16px; padding:0;">
        <li>
          <b data-i18n="lbl-ollama-modo-recomendado">
            {t('lbl-ollama-modo-recomendado', 'Modo recomendado:')}
          </b>{' '}
          {esp?.modo || t('lbl-ollama-modo-hibrido', 'Híbrido')}
        </li>
        <li>
          <b data-i18n="lbl-ollama-peso-max">
            {t('lbl-ollama-peso-max', 'Peso máximo del archivo:')}
          </b>{' '}
          ~{esp?.peso_max_gb ?? 4.0} GB
        </li>
        <li>
          <b data-i18n="lbl-ollama-opcion-equilibrada">
            {t('lbl-ollama-opcion-equilibrada', 'Opción equilibrada (Recomendada):')}
          </b>{' '}
          {t(
            'lbl-ollama-modelos-rango-params',
            'Modelos de {min}B a {max}B parámetros en',
            { min: q4[0], max: q4[1] }
          )}{' '}
          <code>Q4_K_M</code>
        </li>
        <li>
          <b data-i18n="lbl-ollama-opcion-max-precision">
            {t('lbl-ollama-opcion-max-precision', 'Opción máxima precisión:')}
          </b>{' '}
          {t(
            'lbl-ollama-modelos-hasta-params',
            'Modelos de hasta {max}B parámetros en',
            { max: esp?.params_q8_max ?? 3 }
          )}{' '}
          <code>Q8_0</code>
        </li>
        <li>
          <b data-i18n="lbl-ollama-hilos-sugeridos">
            {t('lbl-ollama-hilos-sugeridos', 'Hilos sugeridos (num_thread):')}
          </b>{' '}
          {esp?.num_thread || hardwareInfo?.nucleos_fisicos || 4}
        </li>
      </ul>
      <div style="display:flex; gap:8px; flex-wrap:wrap;">
        <button
          type="button"
          data-testid="btn-filtro-q4"
          data-i18n="btn-ollama-buscar-q4"
          onClick={() => aplicarFiltroCuantizacionHF('Q4_K_M')}
          style="padding:4px 10px; border-radius:var(--ui-radius-sm, 6px); border:1px solid var(--ui-control-bg); background:var(--ui-control-bg); color:var(--ui-control-ink); font-size:11px; font-weight:600; cursor:pointer;"
        >
          {t('btn-ollama-buscar-q4', 'Buscar Q4_K_M')}
        </button>
        <button
          type="button"
          data-testid="btn-filtro-q8"
          data-i18n="btn-ollama-buscar-q8"
          onClick={() => aplicarFiltroCuantizacionHF('Q8_0')}
          style="padding:4px 10px; border-radius:var(--ui-radius-sm, 6px); border:1px solid var(--ui-divider); background:transparent; color:inherit; font-size:11px; font-weight:600; cursor:pointer;"
        >
          {t('btn-ollama-buscar-q8', 'Buscar Q8_0')}
        </button>
      </div>
    </>
  );
}

export function OllamaHardwareBanner() {
  useStore($idiomaActual);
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
          {t('lbl-verificando-ollama', 'Verificando Ollama y RAM...')}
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
          <b data-i18n="lbl-ollama-instalados">{t('lbl-ollama-instalados', 'Instalados:')}</b>{' '}
          {instaladosOllama.length}
        </>
      );
    }

    return (
      <>
        <b data-i18n="lbl-ollama-no-detectado-titulo">
          {t('lbl-ollama-no-detectado-titulo', 'Ollama no detectado en localhost:11434.')}
        </b>{' '}
        <span data-i18n="lbl-ollama-no-detectado-desc">
          {t(
            'lbl-ollama-no-detectado-desc',
            'Descarga Ollama desde ollama.com para acceder a los modelos locales.'
          )}
        </span>
        {'\u00A0 '}
        <BotonConsultarModelos />
      </>
    );
  };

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
          <PanelRecomendacionHardware hardwareInfo={hardwareInfo} />
        ) : null}
      </div>
    </>
  );
}
