import { useStore } from '@nanostores/preact';
import {
  actualizarEqPiperBanda,
  actualizarEqPiperPerfil,
  actualizarVolumenConfig,
} from './configAudioTabStore';
import { $estadoAudio } from './configState';

interface BandaEqDef {
  campo: 'eqGraves' | 'eqMedios' | 'eqAgudos';
  i18nKey: string;
  label: string;
  rngId: string;
  lblId: string;
}

const BANDAS_DB: readonly BandaEqDef[] = [
  { campo: 'eqGraves', i18nKey: 'lbl-eq-graves', label: 'Graves (Cuerpo / 200 Hz):', rngId: 'rng-eq-piper-graves', lblId: 'lbl-eq-piper-graves-val' },
  { campo: 'eqMedios', i18nKey: 'lbl-eq-medios', label: 'Medios (Presencia / 3 kHz):', rngId: 'rng-eq-piper-medios', lblId: 'lbl-eq-piper-medios-val' },
  { campo: 'eqAgudos', i18nKey: 'lbl-eq-agudos', label: 'Agudos (Brillo / 6 kHz):', rngId: 'rng-eq-piper-agudos', lblId: 'lbl-eq-piper-agudos-val' },
];

const PERFILES_EQ_PIPER: ReadonlyArray<{ value: string; i18nKey: string; label: string }> = [
  { value: 'estudio', i18nKey: 'opt-eq-estudio', label: 'Estudio Cálido (Anti-ruido / Recomendado)' },
  { value: 'cristalino', i18nKey: 'opt-eq-cristalino', label: 'Cristalino (Alta Claridad y Velocidad)' },
  { value: 'radio', i18nKey: 'opt-eq-radio', label: 'Radiodifusión (Graves Profundos / Audiolibro)' },
  { value: 'anti_siseo', i18nKey: 'opt-eq-antisiseo', label: 'Reducción Máxima de Siseo (Filtro 5 kHz)' },
  { value: 'natural', i18nKey: 'opt-eq-natural', label: 'Plano / Natural (Sin filtros DSP)' },
  { value: 'personalizado', i18nKey: 'opt-eq-personalizado', label: 'Personalizado (Ajuste Manual)' },
];

function formatearDb(valor: number): string {
  return `${valor > 0 ? '+' : ''}${valor} dB`;
}

export function ConfigAudioEqCard() {
  const audio = useStore($estadoAudio);
  const mostrarPersonalizado = audio.eqPiperPerfil === 'personalizado';

  return (
    <>
      <div class="grupo-calibracion" style={{ marginTop: 0 }}>
        <h4>
          <svg class="svg-icon" viewBox="0 0 64 64">
            <g>
              <path class="svg-main" fill="var(--ui-svg-main)" d="M59.998,28.001h-7.999c-2.211,0-4,1.789-4,4s1.789,4,4,4h7.999c2.211,0,4-1.789,4-4 S62.209,28.001,59.998,28.001z" />
              <path class="svg-main" fill="var(--ui-svg-main)" d="M49.71,19.466l6.929-4c1.914-1.105,2.57-3.551,1.461-5.465c-1.102-1.914-3.547-2.57-5.46-1.465l-6.93,4 c-1.914,1.105-2.57,3.551-1.461,5.464C45.351,19.915,47.796,20.571,49.71,19.466z" />
              <path class="svg-main" fill="var(--ui-svg-main)" d="M56.639,48.535l-6.929-3.999c-1.914-1.105-4.355-0.449-5.461,1.464c-1.105,1.914-0.453,4.359,1.461,5.465 l6.93,4c1.913,1.105,4.358,0.449,5.464-1.465S58.553,49.641,56.639,48.535z" />
              <path class="svg-main" fill="var(--ui-svg-main)" d="M37.53,0.307c-1.492-0.625-3.211-0.277-4.359,0.867L18.343,16.001H4c-2.211,0-4,1.789-4,4v24 C0,46.211,1.789,48,4,48h14.343l14.828,14.828C33.937,63.594,34.96,64,35.999,64c0.516,0,1.035-0.098,1.531-0.305 c1.496-0.617,2.469-2.078,2.469-3.695V4.001C39.999,2.384,39.026,0.924,37.53,0.307z M31.999,50.344l-9.172-9.171 c-0.75-0.75-1.766-1.172-2.828-1.172H8v-16h11.999c1.062,0,2.078-0.422,2.828-1.172l9.172-9.171V50.344z" />
              <path class="svg-sec" fill="var(--ui-svg-sec)" d="M31.999,50.344l-9.172-9.171c-0.75-0.75-1.766-1.172-2.828-1.172H8v-16h11.999 c1.062,0,2.078-0.422,2.828-1.172l9.172-9.171V50.344z" />
            </g>
          </svg>
          <span data-i18n="lbl-vol-titulo">Control de Volumen</span>
        </h4>
        <div class="control-row" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <label style={{ fontSize: '13px' }} data-i18n="lbl-vol-maestro">Volumen:</label>
          <div style={{ display: 'flex', gap: '10px', alignItems: 'center', flex: 1, justifyContent: 'flex-end' }}>
            <input
              type="range"
              id="rng-volumen-master"
              min={0}
              max={100}
              step={1}
              value={audio.volumen}
              onInput={(ev) => actualizarVolumenConfig(ev.currentTarget.value, false)}
              onChange={(ev) => actualizarVolumenConfig(ev.currentTarget.value, true)}
              style={{ width: '120px' }}
            />
            <input
              type="number"
              id="num-volumen-master"
              min={0}
              max={100}
              value={audio.volumen}
              class="input-valor"
              style={{ width: '60px' }}
              onInput={(ev) => actualizarVolumenConfig(ev.currentTarget.value, false)}
              onChange={(ev) => actualizarVolumenConfig(ev.currentTarget.value, true)}
            />
            <span style={{ fontSize: '12px', width: '30px' }}>%</span>
          </div>
        </div>
      </div>

      <div class="grupo-calibracion" id="sec-eq-piper">
        <h4>
          <svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style={{ width: '18px', height: '18px' }}>
            <line x1="4" y1="21" x2="4" y2="14" />
            <line x1="4" y1="10" x2="4" y2="3" />
            <line x1="12" y1="21" x2="12" y2="12" />
            <line x1="12" y1="8" x2="12" y2="3" />
            <line x1="20" y1="21" x2="20" y2="16" />
            <line x1="20" y1="12" x2="20" y2="3" />
            <line x1="1" y1="14" x2="7" y2="14" />
            <line x1="9" y1="8" x2="15" y2="8" />
            <line x1="17" y1="16" x2="23" y2="16" />
          </svg>
          <span data-i18n="lbl-eq-piper-titulo">Ecualizador Acústico (Piper / Local)</span>
        </h4>
        <div class="ayuda-text" style={{ fontSize: '11px', color: 'var(--ui-ink-muted)', marginBottom: '10px' }} data-i18n="lbl-eq-piper-desc">
          Aplica filtros de audio en tiempo real para eliminar ruido digital, resonancias metálicas y mejorar la claridad.
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          <div style={{ flex: 1, minWidth: '140px' }}>
            <label for="sel-eq-piper-perfil" style={{ fontSize: '12px', fontWeight: 600, color: 'var(--ui-ink)', display: 'block' }} data-i18n="lbl-eq-piper-perfil">
              Perfil Sonoro:
            </label>
            <div style={{ fontSize: '10px', color: 'var(--ui-ink-muted)' }} data-i18n="lbl-eq-piper-sub">
              Procesamiento DSP en altavoces
            </div>
          </div>
          <select
            id="sel-eq-piper-perfil"
            class="combo-config"
            value={audio.eqPiperPerfil}
            onChange={(ev) => actualizarEqPiperPerfil(ev.currentTarget.value)}
            style={{ padding: '6px 10px', fontSize: '12px', minWidth: '210px' }}
          >
            {PERFILES_EQ_PIPER.map((opt) => (
              <option key={opt.value} value={opt.value} data-i18n={opt.i18nKey}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div
          id="panel-eq-piper-personalizado"
          style={{
            display: mostrarPersonalizado ? 'block' : 'none',
            marginTop: '12px',
            paddingTop: '12px',
            borderTop: '1px dashed var(--ui-divider)',
          }}
        >
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '12px' }}>
            {BANDAS_DB.map((b) => (
              <div key={b.campo}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', marginBottom: '3px' }}>
                  <span style={{ fontWeight: 600, color: 'var(--ui-ink)' }} data-i18n={b.i18nKey}>
                    {b.label}
                  </span>
                  <span id={b.lblId} style={{ color: 'var(--ui-ink)', fontWeight: 600 }}>
                    {formatearDb(audio[b.campo])}
                  </span>
                </div>
                <input
                  type="range"
                  id={b.rngId}
                  min={-12}
                  max={12}
                  step={1}
                  value={audio[b.campo]}
                  style={{ width: '100%' }}
                  onInput={(ev) => actualizarEqPiperBanda(b.campo, Number(ev.currentTarget.value), false)}
                  onChange={(ev) => actualizarEqPiperBanda(b.campo, Number(ev.currentTarget.value), true)}
                />
              </div>
            ))}
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', marginBottom: '3px' }}>
                <span style={{ fontWeight: 600, color: 'var(--ui-ink)' }} data-i18n="lbl-eq-corte">
                  Corte Anti-siseo (Hz):
                </span>
                <span id="lbl-eq-piper-corte-val" style={{ color: 'var(--ui-ink)', fontWeight: 600 }}>
                  {audio.eqCorte} Hz
                </span>
              </div>
              <input
                type="range"
                id="rng-eq-piper-corte"
                min={3000}
                max={14000}
                step={500}
                value={audio.eqCorte}
                style={{ width: '100%' }}
                onInput={(ev) => actualizarEqPiperBanda('eqCorte', Number(ev.currentTarget.value), false)}
                onChange={(ev) => actualizarEqPiperBanda('eqCorte', Number(ev.currentTarget.value), true)}
              />
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
