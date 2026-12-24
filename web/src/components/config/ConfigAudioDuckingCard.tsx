import { useStore } from '@nanostores/preact';
import { useEffect, useRef } from 'preact/hooks';
import { $idiomaActual, t } from '../../i18n';
import { inicializarSelectorIdiomaDictado } from '../notas';
import { actualizarIdiomaDictadoConfig } from './configAudioTabStore';
import {
  sincronizarDuckingNivel,
  toggleDuckingVolumen,
  togglePausaSistema,
} from './configDuckingStore';
import { $estadoAudio, $estadoDucking } from './configState';

export function ConfigAudioDuckingCard() {
  useStore($idiomaActual);
  const ducking = useStore($estadoDucking);
  const audio = useStore($estadoAudio);
  const selectDictadoRef = useRef<HTMLSelectElement>(null);

  useEffect(() => {
    inicializarSelectorIdiomaDictado(audio.idiomaDictado);
  }, []);

  useEffect(() => {
    const sel = selectDictadoRef.current;
    if (sel && audio.idiomaDictado && sel.value !== audio.idiomaDictado) {
      sel.value = audio.idiomaDictado;
    }
  }, [audio.idiomaDictado]);

  return (
    <>
      <div class="grupo-calibracion">
        <h4>
          <svg class="svg-icon" viewBox="0 0 64 64">
            <g>
              <path fill="var(--ui-svg-main)" d="M56,32.734V24C56,10.746,45.254,0,32,0S8,10.746,8,24v8.734C3.348,34.387,0,38.781,0,44v8 c0,6.629,5.371,12,12,12h8c2.211,0,4-1.789,4-4V36c0-2.211-1.789-4-4-4h-4v-8c0-8.836,7.164-16,16-16s16,7.164,16,16v8h-4 c-2.211,0-4,1.789-4,4v24c0,2.211,1.789,4,4,4h8c6.629,0,12-5.371,12-12v-8C64,38.781,60.652,34.387,56,32.734z M16,56h-4 c-2.211,0-4-1.789-4-4v-8c0-2.211,1.789-4,4-4h4V56z M56,52c0,2.211-1.789,4-4,4h-4V40h4c2.211,0,4,1.789,4,4V52z" />
              <path fill="var(--ui-svg-sec)" d="M8,44v8c0,2.211,1.789,4,4,4h4V40h-4C9.789,40,8,41.789,8,44z" />
              <path fill="var(--ui-svg-sec)" d="M52,40h-4v16h4c2.211,0,4-1.789,4-4v-8C56,41.789,54.211,40,52,40z" />
            </g>
          </svg>
          <span data-i18n="lbl-audio-fondo-titulo">Audio de fondo</span>
        </h4>

        <label
          title="Pausa automáticamente la música (Spotify, YouTube) al empezar a leer"
          data-i18n-title="ttl-pausa-sistema"
          style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px', fontSize: '13px', cursor: 'pointer', color: 'var(--ui-ink)' }}
        >
          <span data-i18n="lbl-pausa-sistema">Pausar audio (Pausa inteligente)</span>
          <input
            type="checkbox"
            id="chk-pausa-sistema"
            class="switch-individual"
            checked={ducking.pausaSistema}
            onChange={(ev) => togglePausaSistema(ev.currentTarget.checked)}
          />
        </label>

        <label
          title="En lugar de pausar, reduce el volumen de las demás apps"
          data-i18n-title="ttl-ducking-volumen"
          style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px', fontSize: '13px', cursor: 'pointer', color: 'var(--ui-ink)' }}
        >
          <span data-i18n="lbl-ducking-volumen">Audio Ducking</span>
          <input
            type="checkbox"
            id="chk-ducking-volumen"
            class="switch-individual"
            checked={ducking.activo}
            onChange={(ev) => toggleDuckingVolumen(ev.currentTarget.checked)}
          />
        </label>

        <div class="control-row" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '2px', flex: 1 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px', color: 'var(--ui-ink)', alignItems: 'center' }}>
              <span data-i18n="lbl-ducking-nivel">Nivel de reducción:</span>
              <span id="lbl-ducking-nivel" style={{ fontWeight: 'bold', color: 'var(--ui-ink)' }}>
                {ducking.nivel}%
              </span>
            </div>
            <input
              type="range"
              id="rng-ducking-nivel"
              min={0}
              max={100}
              step={1}
              value={ducking.nivel}
              onInput={(ev) => sincronizarDuckingNivel(ev.currentTarget.value)}
              style={{ width: '100%', marginTop: '5px' }}
            />
          </div>
        </div>
      </div>

      <div class="grupo-calibracion" id="sec-dictado-voz">
        <h4>
          <svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style={{ width: '18px', height: '18px' }}>
            <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z" />
            <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
            <line x1="12" y1="19" x2="12" y2="23" />
            <line x1="8" y1="23" x2="16" y2="23" />
          </svg>
          <span data-i18n="lbl-dictado-voz-titulo">{t('lbl-dictado-voz-titulo', 'Dictado por Voz (Local)')}</span>
        </h4>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          <div style={{ flex: 1, minWidth: '140px' }}>
            <label for="sel-idioma-dictado" style={{ fontSize: '12px', fontWeight: 600, color: 'var(--ui-ink)', display: 'block' }} data-i18n="lbl-idioma-dictado">
              {t('lbl-idioma-dictado', 'Idioma de dictado:')}
            </label>
            <div style={{ fontSize: '10px', color: 'var(--ui-ink-muted)' }} data-i18n="lbl-idioma-dictado-sub">
              {t('lbl-idioma-dictado-sub', 'Transcripción local bajo demanda para notas')}
            </div>
          </div>
          <select
            ref={selectDictadoRef}
            id="sel-idioma-dictado"
            class="combo-config"
            onChange={(ev) => actualizarIdiomaDictadoConfig(ev.currentTarget.value)}
            style={{ padding: '6px 10px', fontSize: '12px', minWidth: '210px' }}
          />
        </div>
      </div>
    </>
  );
}