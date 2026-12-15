import { useStore } from '@nanostores/preact';
import { actualizarSegmentacionConfig } from './configAudioTabStore';
import { $estadoAudio, $estadoTraduccion } from './configState';
import {
  actualizarCampoTraduccion,
  limpiarCacheTraduccion,
} from './configTraduccionStore';

const IDIOMAS_TRADUCCION: ReadonlyArray<{ value: string; label: string }> = [
  { value: 'en', label: 'Inglés (English)' },
  { value: 'es', label: 'Español (Spanish)' },
  { value: 'fr', label: 'Francés (Français)' },
  { value: 'de', label: 'Alemán (Deutsch)' },
  { value: 'it', label: 'Italiano (Italiano)' },
  { value: 'pt', label: 'Portugués (Português)' },
  { value: 'ru', label: 'Ruso (Русский)' },
  { value: 'zh-CN', label: 'Chino (中文)' },
  { value: 'ja', label: 'Japonés (日本語)' },
  { value: 'ko', label: 'Coreano (한국어)' },
  { value: 'ar', label: 'Árabe (العربية)' },
  { value: 'hi', label: 'Hindi (हिन्दी)' },
  { value: 'bn', label: 'Bengalí (বাংলা)' },
];

export function ConfigAudioLecturaTradCard() {
  const trad = useStore($estadoTraduccion);
  const audio = useStore($estadoAudio);

  return (
    <>
      <div class="grupo-calibracion">
        <h4>
          <svg class="svg-icon" viewBox="0 0 24 24" fill="currentColor" style={{ width: '18px', height: '18px' }}>
            <path d="M12.87 15.07l-2.54-2.51.03-.03c1.74-1.94 2.98-4.17 3.71-6.53H17V4h-7V2H8v2H1v1.99h11.17C11.5 7.92 10.44 9.75 9 11.35 8.07 10.32 7.3 9.19 6.69 8h-2c.73 1.63 1.73 3.17 2.98 4.56l-5.09 5.02L4 19l5-5 3.11 3.11.76-2.04zM18.5 10h-2L12 22h2l1.12-3h4.75L21 22h2l-4.5-12zm-2.62 7l1.62-4.33L19.12 17h-3.24z" />
          </svg>
          <span data-i18n="lbl-traduccion-titulo">Traducción en Tiempo Real</span>
        </h4>

        <div class="ajuste-row" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
          <div>
            <label for="chk-traduccion-activa" style={{ fontWeight: 600, color: 'var(--ui-ink)', cursor: 'pointer' }} data-i18n="lbl-traduccion-activar">
              Activar Traductor al Leer
            </label>
            <div class="ayuda-text" style={{ fontSize: '11px', color: 'var(--ui-ink-muted)', marginTop: '2px' }} data-i18n="lbl-traduccion-desc">
              Traduce automáticamente cada oración punto a punto durante la lectura.
            </div>
          </div>
          <input
            type="checkbox"
            id="chk-traduccion-activa"
            class="switch-individual"
            checked={trad.activa}
            onChange={(ev) => actualizarCampoTraduccion('activa', ev.currentTarget.checked)}
          />
        </div>

        <div id="panel-ajustes-traduccion" style={{ display: trad.activa ? 'block' : 'none' }}>
          <div style={{ display: 'flex', gap: '10px', marginBottom: '12px', flexWrap: 'wrap' }}>
            <div style={{ flex: 1, minWidth: '140px' }}>
              <label style={{ fontSize: '12px', fontWeight: 600, color: 'var(--ui-ink)', display: 'block', marginBottom: '4px' }} data-i18n="lbl-traduccion-origen">
                Idioma del Texto (Origen):
              </label>
              <select
                id="sel-traduccion-origen"
                class="combo-config"
                value={trad.origen}
                onChange={(ev) => actualizarCampoTraduccion('origen', ev.currentTarget.value)}
                style={{ width: '100%', padding: '6px', fontSize: '12px' }}
              >
                <option value="auto" data-i18n="opt-auto-detect">🌐 Autodetectar</option>
                {IDIOMAS_TRADUCCION.map((opt) => (
                  <option key={opt.value} value={opt.value}>{opt.label}</option>
                ))}
              </select>
            </div>
            <div style={{ flex: 1, minWidth: '140px' }}>
              <label style={{ fontSize: '12px', fontWeight: 600, color: 'var(--ui-ink)', display: 'block', marginBottom: '4px' }} data-i18n="lbl-traduccion-destino">
                Idioma de Traducción (Destino):
              </label>
              <select
                id="sel-traduccion-destino"
                class="combo-config"
                value={trad.destino}
                onChange={(ev) => actualizarCampoTraduccion('destino', ev.currentTarget.value)}
                style={{ width: '100%', padding: '6px', fontSize: '12px' }}
              >
                {IDIOMAS_TRADUCCION.map((opt) => (
                  <option key={opt.value} value={opt.value}>{opt.label}</option>
                ))}
              </select>
            </div>
          </div>

          <div style={{ display: 'flex', gap: '10px', marginBottom: '6px', flexWrap: 'wrap' }}>
            <div style={{ flex: 1, minWidth: '140px' }}>
              <label style={{ fontSize: '12px', fontWeight: 600, color: 'var(--ui-ink)', display: 'block', marginBottom: '4px' }} data-i18n="lbl-traduccion-motor">
                Tipo de Traductor:
              </label>
              <select
                id="sel-traduccion-motor"
                class="combo-config"
                value={trad.motor}
                onChange={(ev) => actualizarCampoTraduccion('motor', ev.currentTarget.value, ev.currentTarget)}
                style={{ width: '100%', padding: '6px', fontSize: '12px' }}
              >
                <option value="online" data-i18n="opt-motor-online">🌐 Traductor en Línea (Google / Rápido)</option>
                <option value="offline" data-i18n="opt-motor-offline">💻 Traductor Local (Offline / Sin Internet)</option>
                <option value="hibrido" data-i18n="opt-motor-hibrido">⚡ Híbrido Automático (Online + Local)</option>
              </select>
            </div>
            <div style={{ flex: 1, minWidth: '140px' }}>
              <label style={{ fontSize: '12px', fontWeight: 600, color: 'var(--ui-ink)', display: 'block', marginBottom: '4px' }} data-i18n="lbl-traduccion-modo">
                Modo de Lectura:
              </label>
              <select
                id="sel-traduccion-modo"
                class="combo-config"
                value={trad.modo}
                onChange={(ev) => actualizarCampoTraduccion('modo', ev.currentTarget.value)}
                style={{ width: '100%', padding: '6px', fontSize: '12px' }}
              >
                <option value="solo_traduccion" data-i18n="opt-modo-directo">🔊 Solo Traducción (Lee directamente la traducción)</option>
                <option value="subtitulos" data-i18n="opt-modo-subtitulos">📺 Subtítulos Traducidos (Voz original + Subtítulo)</option>
                <option value="aprendizaje" data-i18n="opt-modo-aprendizaje">🎓 Modo Aprendizaje (Lee Original + Lee Traducción)</option>
              </select>
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '8px' }}>
            <button
              type="button"
              onClick={() => void limpiarCacheTraduccion()}
              class="btn-secundario"
              style={{ fontSize: '11px', padding: '6px 12px', background: 'var(--ui-control-bg)', color: 'var(--ui-control-ink)', border: 'none', borderRadius: '4px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px', fontWeight: 600 }}
            >
              <svg viewBox="0 0 24 24" fill="none" style={{ width: '14px', height: '14px' }}>
                <path d="M20.5001 6H3.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" />
                <path d="M9.5 11L10 16" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" />
                <path d="M14.5 11L14 16" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" />
                <path d="M6.5 6C6.55588 6 6.58382 6 6.60915 5.99936C7.43259 5.97849 8.15902 5.45491 8.43922 4.68032C8.44784 4.65649 8.45667 4.62999 8.47434 4.57697L8.57143 4.28571C8.65431 4.03708 8.69575 3.91276 8.75071 3.8072C8.97001 3.38607 9.37574 3.09364 9.84461 3.01877C9.96213 3 10.0932 3 10.3553 3H13.6447C13.9068 3 14.0379 3 14.1554 3.01877C14.6243 3.09364 15.03 3.38607 15.2493 3.8072C15.3043 3.91276 15.3457 4.03708 15.4286 4.28571L15.5257 4.57697C15.5433 4.62992 15.5522 4.65651 15.5608 4.68032C15.841 5.45491 16.5674 5.97849 17.3909 5.99936C17.4162 6 17.4441 6 17.5 6" stroke="currentColor" stroke-width="1.5" />
                <path d="M18.3735 15.3991C18.1965 18.054 18.108 19.3815 17.243 20.1907C16.378 21 15.0476 21 12.3868 21H11.6134C8.9526 21 7.6222 21 6.75719 20.1907C5.89218 19.3815 5.80368 18.054 5.62669 15.3991L5.16675 8.5M18.8334 8.5L18.6334 11.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" />
              </svg>
              <span data-i18n="btn-limpiar-cache-trad">Limpiar Caché de Traducciones</span>
            </button>
          </div>
        </div>
      </div>

      <div class="grupo-calibracion">
        <h4>
          <svg class="svg-icon" viewBox="0 0 512.001 512.001" transform="rotate(180)">
            <path class="svg-sec" style={{ fill: 'var(--ui-svg-sec)' }} d="M259.486,262.366c0.001-0.001,0.002-0.003,0.003-0.004l-41.697,5.995l-8.785-41.593L363.142,8.187 C420.686,48.766,311.782,189.071,259.486,262.366z" />
            <path class="svg-main" style={{ fill: 'var(--ui-svg-main)' }} d="M255.208,268.394c1.378-1.954,2.809-3.968,4.281-6.033l-50.482-35.598l-49.744,70.542 c0.002,0,0.003,0,0.005,0c-0.491-0.01-0.978-0.037-1.472-0.037c-40.593,0-73.618,33.025-73.618,73.619v59.305 c0,40.593,33.025,73.618,73.618,73.618c40.594,0,73.619-33.025,73.619-73.618v-59.305c0-12.978-3.389-25.173-9.306-35.771 c0,0.001,0.001,0.002,0.002,0.003C226.776,317.504,236.389,295.081,255.208,268.394z" />
            <path class="svg-ter" style={{ fill: 'var(--ui-svg-ter)' }} d="M252.516,262.366c-0.001-0.001-0.002-0.003-0.003-0.004l41.697,5.995l8.785-41.593L148.861,8.187 C91.316,48.766,200.22,189.071,252.516,262.366z" />
            <path class="svg-main" style={{ fill: 'var(--ui-svg-main)' }} d="M354.204,297.269c-0.495,0-0.981,0.027-1.474,0.037h0.007l-49.744-70.542l-50.482,35.598 c1.473,2.064,2.904,4.078,4.281,6.033c18.819,26.688,28.432,49.109,33.096,66.724c-5.918,10.598-9.305,22.793-9.305,35.768v59.305 c0,40.593,33.025,73.618,73.619,73.618c40.593,0,73.618-33.025,73.618-73.618v-59.305 C427.822,330.294,394.797,297.269,354.204,297.269z" />
          </svg>
          <span data-i18n="lbl-segmentacion-titulo">Segmentación Avanzada</span>
        </h4>

        <div class="ajuste-row" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '15px' }}>
          <div>
            <label style={{ fontWeight: 600, color: 'var(--ui-ink)' }} data-i18n="lbl-inteligencia-nativa">
              Usar Inteligencia Nativa del PDF (Recomendado)
            </label>
            <div style={{ fontSize: '11px', color: 'var(--ui-ink-muted)', marginTop: '2px' }} data-i18n="lbl-inteligencia-nativa-desc">
              Usa el detector de bloques interno del PDF para evitar problemas con columnas y títulos.
            </div>
          </div>
          <input
            type="checkbox"
            id="chk-usar-bloques"
            class="switch-individual"
            checked={audio.usarBloques}
            onChange={(ev) => actualizarSegmentacionConfig({ usarBloques: ev.currentTarget.checked }, true)}
          />
        </div>

        <div
          id="panel-segmentacion-manual"
          style={{
            background: 'var(--ui-card)',
            padding: '15px',
            borderRadius: '8px',
            border: '1px solid var(--ui-divider)',
            display: audio.usarBloques ? 'none' : 'block',
          }}
        >
          <h5 style={{ marginTop: 0, marginBottom: '10px', display: 'flex', alignItems: 'center', gap: '5px' }}>
            <svg class="svg-icon" viewBox="0 0 64 64">
              <path fill="none" stroke="currentColor" stroke-width="2" d="M17,48c-4.4,0-6.2-3.1-4-6.9L28,15c2.2-3.8,5.8-3.8,8,0l15,26.1c2.2,3.8,0.4,6.9-4,6.9H17z" />
              <line x1="32" y1="22" x2="32" y2="34" stroke="currentColor" stroke-width="3" stroke-linecap="round" />
              <circle cx="32" cy="40" r="2" fill="currentColor" />
            </svg>
            <span data-i18n="lbl-modo-manual">Modo Manual Activado</span>
          </h5>
          <div class="ajuste-row" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '15px' }}>
            <div style={{ flex: 1 }}>
              <label style={{ fontWeight: 600, color: 'var(--ui-ink)' }} data-i18n="lbl-sensibilidad-salto">
                Sensibilidad de Salto de Párrafo
              </label>
              <div style={{ fontSize: '11px', color: 'var(--ui-ink-muted)', marginTop: '2px' }} data-i18n="lbl-sensibilidad-salto-desc">
                Multiplicador de altura de letra para cortar la oración (por defecto 0.5)
              </div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <input
                type="range"
                id="rng-sensibilidad-salto"
                min={0.1}
                max={3.0}
                step={0.1}
                value={audio.sensibilidadSalto}
                onInput={(ev) => actualizarSegmentacionConfig({ sensibilidadSalto: Number(ev.currentTarget.value) }, false)}
                onChange={(ev) => actualizarSegmentacionConfig({ sensibilidadSalto: Number(ev.currentTarget.value) }, true)}
                style={{ width: '100px' }}
              />
              <span id="lbl-sensibilidad" style={{ fontWeight: 'bold', width: '30px' }}>
                {audio.sensibilidadSalto}
              </span>
            </div>
          </div>

          <div class="ajuste-row" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <label style={{ fontWeight: 600, color: 'var(--ui-ink)' }} data-i18n="lbl-detectar-sangria">
                Detectar Sangría Horizontal
              </label>
              <div style={{ fontSize: '11px', color: 'var(--ui-ink-muted)', marginTop: '2px' }} data-i18n="lbl-detectar-sangria-desc">
                Corta párrafos si el texto empieza muy separado del margen (causa fallos en columnas).
              </div>
            </div>
            <input
              type="checkbox"
              id="chk-detectar-sangria"
              class="switch-individual"
              checked={audio.detectarSangria}
              onChange={(ev) => actualizarSegmentacionConfig({ detectarSangria: ev.currentTarget.checked }, true)}
            />
          </div>
        </div>
      </div>
    </>
  );
}
