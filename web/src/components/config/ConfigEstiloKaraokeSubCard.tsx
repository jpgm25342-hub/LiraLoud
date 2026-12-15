import { useStore } from '@nanostores/preact';
import { actualizarEstiloParcial } from './configEstiloStore';
import { $estadoEstilo, $estadoTraduccion } from './configState';
import { actualizarSubtituloEspaciado } from './configTraduccionStore';

export function ConfigEstiloKaraokeSubCard() {
  const estilo = useStore($estadoEstilo);
  const trad = useStore($estadoTraduccion);

  return (
    <>
      <div class="grupo-calibracion">
        <h4>
          <svg class="svg-icon" viewBox="0 0 24 24">
            <g transform="translate(0 -1028.4)">
              <path d="m19 1038.4c0.552 0 1 0.4 1 1v1c0 4-3.056 7.4-7 7.9v2.1h6c0.552 0 1 0.4 1 1 0 0.5-0.448 1-1 1h-14c-0.5523 0-1-0.5-1-1 0-0.6 0.4477-1 1-1h6v-2.1c-3.9444-0.5-7-3.9-7-7.9v-1c0-0.6 0.4477-1 1-1s1 0.4 1 1v1c0 3.3 2.6863 6 6 6 3.314 0 6-2.7 6-6v-1c0-0.6 0.448-1 1-1z" fill="var(--ui-svg-main)" />
              <path d="m12 1028.4c2.209 0 4 1.8 4 4v8c0 2.2-1.791 4-4 4-2.2091 0-4-1.8-4-4v-8c0-2.2 1.7909-4 4-4z" fill="var(--ui-svg-sec)" />
              <path d="m12 1028.4v16c-2.2091 0-4-1.8-4-4v-8c0-2.2 1.7909-4 4-4z" fill="var(--ui-svg-main)" />
            </g>
          </svg>
          <span data-i18n="lbl-resaltado-palabra">Resaltado de Palabra</span>
        </h4>

        <div class="control-row" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
          <label style={{ fontSize: '13px' }} data-i18n="lbl-animacion">Animación:</label>
          <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
            <span style={{ fontSize: '11px', color: 'var(--ui-ink-muted)' }} data-i18n="lbl-brinco">Brinco</span>
            <input
              type="checkbox"
              id="chk-llenado-fluido"
              class="switch-individual"
              checked={estilo.llenadoFluido}
              onChange={(ev) => actualizarEstiloParcial({ llenadoFluido: ev.currentTarget.checked }, true)}
            />
            <span style={{ fontSize: '11px', color: 'var(--ui-ink-muted)' }} data-i18n="lbl-llenado">Llenado</span>
          </div>
        </div>

        <div class="control-row" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
          <label style={{ fontSize: '13px' }} data-i18n="lbl-color">Color:</label>
          <input
            type="color"
            id="color-resaltado"
            value={estilo.colorResaltado}
            onInput={(ev) => actualizarEstiloParcial({ colorResaltado: ev.currentTarget.value }, false)}
            onChange={(ev) => actualizarEstiloParcial({ colorResaltado: ev.currentTarget.value }, true)}
            style={{ width: '40px', height: '25px', border: '1px solid var(--ui-border)', cursor: 'pointer' }}
          />
        </div>

        <div class="control-row" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <label style={{ fontSize: '13px' }} data-i18n="lbl-grosor">Grosor (Padding):</label>
          <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
            <input
              type="range"
              id="rng-pad-karaoke"
              min={0}
              max={10}
              value={estilo.padKaraoke}
              onInput={(ev) => actualizarEstiloParcial({ padKaraoke: Number(ev.currentTarget.value) }, false)}
              onChange={(ev) => actualizarEstiloParcial({ padKaraoke: Number(ev.currentTarget.value) }, true)}
              style={{ width: '80px' }}
            />
            <span id="val-pad-karaoke" style={{ fontSize: '11px', width: '25px' }}>
              {estilo.padKaraoke}px
            </span>
          </div>
        </div>

        <div class="subtitulos-traduccion-calib" style={{ marginTop: '12px', paddingTop: '10px', borderTop: '1px dashed var(--ui-divider)' }}>
          <div class="subtitulos-traduccion-titulo" style={{ fontSize: '12px', fontWeight: 600, color: 'var(--ui-ink)', marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '5px' }}>
            <svg viewBox="0 0 24 24" fill="none" style={{ width: '13px', height: '13px' }}>
              <path d="M3 5h18M3 12h18M3 19h18" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
            </svg>
            <span data-i18n="lbl-subtitulos-traduccion-calib">Subtítulos de Traducción</span>
          </div>

          <div class="control-row" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
            <label style={{ fontSize: '13px', color: 'var(--ui-ink-muted)' }} data-i18n="lbl-interlineado">Interlineado:</label>
            <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
              <input
                type="range"
                id="rng-sub-lineheight"
                min={10}
                max={20}
                step={1}
                value={trad.subLineHeight}
                onInput={(ev) => actualizarSubtituloEspaciado({ subLineHeight: Number(ev.currentTarget.value) }, false)}
                onChange={(ev) => actualizarSubtituloEspaciado({ subLineHeight: Number(ev.currentTarget.value) }, true)}
                style={{ width: '80px' }}
              />
              <span id="val-sub-lineheight" style={{ fontSize: '11px', width: '30px' }}>
                {(trad.subLineHeight / 10).toFixed(1)}
              </span>
            </div>
          </div>

          <div class="control-row" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <label style={{ fontSize: '13px', color: 'var(--ui-ink-muted)' }} data-i18n="lbl-sep-palabras">Sep. palabras:</label>
            <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
              <input
                type="range"
                id="rng-sub-wordgap"
                min={0}
                max={12}
                step={1}
                value={trad.subWordGap}
                onInput={(ev) => actualizarSubtituloEspaciado({ subWordGap: Number(ev.currentTarget.value) }, false)}
                onChange={(ev) => actualizarSubtituloEspaciado({ subWordGap: Number(ev.currentTarget.value) }, true)}
                style={{ width: '80px' }}
              />
              <span id="val-sub-wordgap" style={{ fontSize: '11px', width: '30px' }}>
                {trad.subWordGap}px
              </span>
            </div>
          </div>
        </div>
      </div>

      <div class="grupo-calibracion">
        <h4>
          <svg class="svg-icon" viewBox="0 0 24 24" fill="none">
            <path d="M12 2.5C9.2 2.5 7 4.7 7 7.5C7 10.3 9.2 12.5 12 12.5C14.8 12.5 17 10.3 17 7.5C17 4.7 14.8 2.5 12 2.5Z" fill="var(--ui-accent-warm)" />
            <rect x="11.3" y="12" width="1.4" height="9.5" rx="0.7" fill="var(--ui-svg-main)" />
          </svg>
          <span data-i18n="lbl-guia-oracion">Guía de Oración (Punto a Punto)</span>
        </h4>

        <div class="control-row" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
          <label style={{ fontSize: '13px' }} data-i18n="lbl-color-guia">Color de Guía:</label>
          <input
            type="color"
            id="color-guia-oracion"
            value={estilo.colorGuia}
            onInput={(ev) => actualizarEstiloParcial({ colorGuia: ev.currentTarget.value }, false)}
            onChange={(ev) => actualizarEstiloParcial({ colorGuia: ev.currentTarget.value }, true)}
            style={{ width: '40px', height: '25px', border: '1px solid var(--ui-border)', cursor: 'pointer' }}
          />
        </div>

        <div class="control-row" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <label style={{ fontSize: '13px' }} data-i18n="lbl-grosor">Grosor (Padding):</label>
          <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
            <input
              type="range"
              id="rng-pad-guia"
              min={0}
              max={10}
              value={estilo.padGuia}
              onInput={(ev) => actualizarEstiloParcial({ padGuia: Number(ev.currentTarget.value) }, false)}
              onChange={(ev) => actualizarEstiloParcial({ padGuia: Number(ev.currentTarget.value) }, true)}
              style={{ width: '80px' }}
            />
            <span id="val-pad-guia" style={{ fontSize: '11px', width: '25px' }}>
              {estilo.padGuia}px
            </span>
          </div>
        </div>
      </div>
    </>
  );
}
