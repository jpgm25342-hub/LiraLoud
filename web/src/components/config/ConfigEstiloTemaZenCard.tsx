import { useStore } from '@nanostores/preact';
import { $idiomaActual, t } from '../../i18n';
import { actualizarEstiloParcial } from './configEstiloStore';
import { $estadoEstilo } from './configState';
import type { EstadoEstiloConfig } from './types';

interface OpcionOcultarDef {
  id: string;
  campo: keyof Pick<EstadoEstiloConfig, 'hideFiltros' | 'hideDicc' | 'hideTeatro' | 'hideMp3'>;
  i18nKey: string;
  label: string;
  filaOcultar: boolean;
}

const OPCIONES_OCULTAR: readonly OpcionOcultarDef[] = [
  { id: 'chk-hide-filtros', campo: 'hideFiltros', i18nKey: 'lbl-hide-filtros', label: 'Ocultar barra de filtros (Inferior)', filaOcultar: true },
  { id: 'chk-hide-dicc', campo: 'hideDicc', i18nKey: 'lbl-hide-dicc', label: 'Ocultar botón Abreviaturas', filaOcultar: true },
  { id: 'chk-hide-teatro', campo: 'hideTeatro', i18nKey: 'lbl-hide-teatro', label: 'Ocultar botón Modo Teatro', filaOcultar: true },
  { id: 'chk-hide-mp3', campo: 'hideMp3', i18nKey: 'lbl-hide-mp3', label: 'Ocultar botón MP3', filaOcultar: false },
];

export function ConfigEstiloTemaZenCard() {
  useStore($idiomaActual);
  const estilo = useStore($estadoEstilo);

  return (
    <>
      <div class="grupo-calibracion">
        <h4>
          <svg class="svg-icon icon-tema-sol" viewBox="0 0 512.001 512.001">
            <path style={{ fill: 'var(--ui-svg-main)' }} d="M234.628,471.237l-37.366,34.415c-8.148,7.505-21.356,3.627-24.152-7.092l-12.827-49.153 c-4.147-15.888-19.787-25.939-35.961-23.11l-50.04,8.752c-10.912,1.908-19.927-8.495-16.485-19.024l15.783-48.286 c5.102-15.608-2.621-32.518-17.758-38.884L8.993,309.164c-10.212-4.295-12.17-17.918-3.583-24.916l39.383-32.087 c12.73-10.372,15.376-28.774,6.084-42.312l-28.746-41.884c-6.269-9.133-0.55-21.654,10.457-22.897l50.479-5.701 c16.317-1.843,28.492-15.893,27.993-32.306l-1.54-50.776c-0.336-11.073,11.244-18.514,21.177-13.609l45.548,22.494 c14.722,7.271,32.562,2.033,41.015-12.043l26.155-43.549c5.704-9.497,19.469-9.497,25.172,0l26.155,43.549 c8.455,14.076,26.293,19.314,41.015,12.043l45.548-22.494c9.933-4.905,21.512,2.537,21.177,13.609l-1.54,50.776 c-0.498,16.413,11.676,30.463,27.993,32.306l50.479,5.701c11.008,1.243,16.726,13.764,10.457,22.897l-28.747,41.883 c-9.292,13.538-6.647,31.94,6.083,42.312l39.383,32.087c8.588,6.997,6.629,20.622-3.582,24.916l-46.828,19.692 c-15.136,6.365-22.859,23.276-17.758,38.884l15.783,48.286c3.442,10.53-5.572,20.932-16.484,19.024l-50.041-8.752 c-16.175-2.829-31.814,7.223-35.961,23.111l-12.827,49.153c-2.797,10.719-16.005,14.597-24.152,7.091l-37.366-34.415 C265.297,460.114,246.706,460.114,234.628,471.237z" />
            <circle style={{ fill: 'var(--ui-svg-sec)' }} cx="256.005" cy="254.158" r="145.511" />
          </svg>
          <svg class="svg-icon icon-tema-luna" viewBox="0 0 512 512" transform="rotate(45)matrix(-1, 0, 0, 1, 0, 0)">
            <path style={{ fill: 'var(--ui-svg-main)' }} d="M311.464,512c-68.38,0-132.667-26.628-181.02-74.98C82.094,388.667,55.464,324.38,55.464,256 s26.628-132.667,74.98-181.02C178.797,26.628,243.084,0,311.464,0c40.727,0,79.674,9.291,115.755,27.612l29.316,14.887 l-29.316,14.886c-36.116,18.34-66.594,46.205-88.14,80.584c-22.133,35.317-33.832,76.131-33.832,118.03s11.699,82.714,33.832,118.03 c21.545,34.38,52.024,62.246,88.14,80.584l29.316,14.886l-29.316,14.887C391.138,502.709,352.193,512,311.464,512z" />
            <circle style={{ fill: 'var(--ui-svg-sec)' }} cx="145.742" cy="166.957" r="25.778" />
          </svg>
          <span data-i18n="lbl-filtros-visuales">Filtros Visuales</span>
        </h4>
        <div class="control-row" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <label style={{ fontSize: '13px' }} data-i18n="lbl-modo-noche">Modo Noche:</label>
          <input
            type="checkbox"
            id="btn-tema-config"
            class="switch-individual"
            checked={estilo.temaOscuro}
            onChange={(ev) => actualizarEstiloParcial({ temaOscuro: ev.currentTarget.checked }, true)}
          />
        </div>
      </div>

      <div class="grupo-calibracion">
        <h4>
          <svg class="svg-icon" viewBox="0 0 505.058 505.058" style={{ width: '18px', height: '18px', flexShrink: 0 }}>
            <g transform="translate(1 1)">
              <path style={{ fill: 'var(--ui-svg-bg)' }} d="M460.668,255.434l-62.481,65.085c-99.797,103.268-195.254,103.268-295.051,0L42.39,258.037 l62.481-65.085c99.797-103.268,195.254-103.268,295.051,0L460.668,255.434z" />
              <circle style={{ fill: 'var(--ui-svg-sec)' }} cx="262.81" cy="256.302" r="111.078" />
              <circle style={{ fill: 'var(--ui-svg-ter)' }} cx="245.454" cy="256.302" r="93.722" />
              <path style={{ fill: 'var(--ui-svg-main)' }} d="M59.746,457.631c-2.603,0-4.339-0.868-6.075-2.603c-3.471-3.471-3.471-8.678,0-12.149 L457.197,39.353c3.471-3.471,8.678-3.471,12.149,0s3.471,8.678,0,12.149L65.82,455.027 C64.085,456.763,61.481,457.631,59.746,457.631z" />
            </g>
          </svg>
          <span data-i18n="lbl-seccion-diseno">Diseño e Interfaz</span>
        </h4>

        <div style={{ marginTop: '15px', marginBottom: '18px' }}>
          <h5 style={{ marginTop: 0, marginBottom: '8px', fontWeight: 'bold', paddingBottom: '4px', fontSize: '13.5px', display: 'flex', alignItems: 'center', gap: '6px' }}>
            <svg viewBox="0 0 17 17" fill="currentColor" style={{ width: '16px', height: '16px', flexShrink: 0 }}>
              <path d="M12.247,6.038 C13.662,3.434 14.192,1.401 13.872,1.099 C13.598,0.839 11.332,1.67 10.234,2.506 C10.024,2.668 9.172,5.111 8.904,5.217 C8.675,5.311 8.71,3.739 8.839,3.05 C7.774,3.545 5.985,4.822 4.997,5.707 C4.92,5.777 4.721,8.98 4.629,9.076 C4.441,9.264 3.875,6.907 3.717,7.109 C1.453,9.989 0.436,13.201 1.38,14.581 C0.478,16.033 0.026,16.973 0.026,16.973 L0.721,16.946 C1.141,16.227 1.558,15.552 1.973,14.898 L2.001,14.913 C2.999,15.011 5.429,14.73 7.855,12.46 C7.855,12.46 6.505,11.689 6.725,11.458 C6.943,11.226 9.038,10.536 9.257,10.276 C10.042,9.338 10.486,8.902 11.081,7.99 C11.238,7.752 9.45,8.185 9.595,7.95 C9.736,7.722 10.064,6.563 12.247,6.038 Z" />
            </svg>
            <span data-i18n="lbl-entorno-minimalista">Entorno Minimalista</span>
          </h5>

          <div class="control-row" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
            <label for="chk-modo-zen" style={{ fontSize: '13px', fontWeight: 600, color: 'var(--ui-ink)', cursor: 'pointer', flex: 1, margin: 0 }}>
              <span data-i18n="lbl-modo-zen">Activar Modo Minimalista</span>
            </label>
            <input
              type="checkbox"
              id="chk-modo-zen"
              class="switch-individual"
              checked={estilo.modoZen}
              onChange={(ev) => actualizarEstiloParcial({ modoZen: ev.currentTarget.checked }, true)}
            />
          </div>
          <p class="ayuda-text" data-i18n="lbl-modo-zen-desc" style={{ fontSize: '11px', color: 'var(--ui-ink-muted)', marginTop: '2px', marginBottom: 0, lineHeight: 1.4 }}>
            Transforma toda la interfaz ocultando herramientas secundarias y agrupándolas en menús flotantes.
          </p>

          <div class="control-row" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '10px', marginBottom: '4px', paddingTop: '8px', borderTop: '1px dashed var(--ui-divider)' }}>
            <label for="chk-etiquetas-zen" style={{ fontSize: '13px', fontWeight: 600, color: 'var(--ui-ink)', cursor: 'pointer', flex: 1, margin: 0 }}>
              <span data-i18n="lbl-etiquetas-zen">Mostrar nombres en menú de funciones</span>
            </label>
            <input
              type="checkbox"
              id="chk-etiquetas-zen"
              class="switch-individual"
              checked={estilo.etiquetasZen}
              onChange={(ev) => actualizarEstiloParcial({ etiquetasZen: ev.currentTarget.checked }, true)}
            />
          </div>
          <p class="ayuda-text" data-i18n="lbl-etiquetas-zen-desc" style={{ fontSize: '11px', color: 'var(--ui-ink-muted)', marginTop: '2px', marginBottom: 0, lineHeight: 1.4 }}>
            Muestra una etiqueta debajo de cada botón en el menú de funciones principales (Descarga, Teatro, OCR, IA, etc.).
          </p>

          <div class="control-row" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '10px', marginBottom: '4px', paddingTop: '8px', borderTop: '1px dashed var(--ui-divider)' }}>
            <label for="chk-unir-solo-lectura-zen" style={{ fontSize: '13px', fontWeight: 600, color: 'var(--ui-ink)', cursor: 'pointer', flex: 1, margin: 0 }}>
              <span data-i18n="lbl-unir-solo-lectura-zen">Unir «Solo lectura» al menú principal</span>
            </label>
            <input
              type="checkbox"
              id="chk-unir-solo-lectura-zen"
              class="switch-individual"
              checked={estilo.unirSoloLecturaZen}
              onChange={(ev) => actualizarEstiloParcial({ unirSoloLecturaZen: ev.currentTarget.checked }, true)}
            />
          </div>
          <p class="ayuda-text" data-i18n="lbl-unir-solo-lectura-zen-desc" style={{ fontSize: '11px', color: 'var(--ui-ink-muted)', marginTop: '2px', marginBottom: 0, lineHeight: 1.4 }}>
            Integra el botón Solo lectura dentro de la barra principal en Modo Minimalista sin flotarlo ni mostrar sombra.
          </p>
        </div>

        <div style={{ marginTop: '15px' }}>
          <h5 style={{ marginTop: 0, marginBottom: '6px', fontWeight: 'bold', paddingBottom: '4px', fontSize: '13.5px', display: 'flex', alignItems: 'center', gap: '6px' }}>
            <svg fill="currentColor" viewBox="0 0 460.054 460.054" style={{ width: '15px', height: '15px', flexShrink: 0 }}>
              <circle cx="40.003" cy="109.697" r="40" />
              <circle cx="40.003" cy="230.035" r="40" />
              <circle cx="40.003" cy="350.372" r="40" />
              <rect x="115.338" y="79.601" width="344.716" height="60.177" rx="30" />
              <rect x="115.338" y="199.939" width="344.716" height="60.177" rx="30" />
              <rect x="115.338" y="320.291" width="344.716" height="60.161" rx="30" />
            </svg>
            <span data-i18n="lbl-personalizacion-carta">Personalización de Botones</span>
          </h5>
          <p class="ayuda-text" data-i18n="lbl-personalizacion-carta-desc" style={{ fontSize: '11px', color: 'var(--ui-ink-muted)', marginTop: 0, marginBottom: '10px', lineHeight: 1.4 }}>
            Oculta selectivamente botones y barras en el modo estándar:
          </p>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {OPCIONES_OCULTAR.map((op) => (
              <div
                key={op.id}
                class={op.filaOcultar ? 'control-row fila-ocultar-item' : 'control-row'}
                style={
                  op.filaOcultar
                    ? { display: 'flex', justifyContent: 'space-between', alignItems: 'center', margin: 0, padding: '4px 0', borderBottom: '1px dashed var(--ui-divider)' }
                    : { display: 'flex', justifyContent: 'space-between', alignItems: 'center', margin: 0, padding: '4px 0' }
                }
              >
                <label for={op.id} style={{ fontSize: '13px', color: 'var(--ui-ink)', cursor: 'pointer', flex: 1, margin: 0 }}>
                  <span data-i18n={op.i18nKey}>{op.label}</span>
                </label>
                <input
                  type="checkbox"
                  id={op.id}
                  class="switch-individual"
                  checked={estilo[op.campo]}
                  onChange={(ev) => actualizarEstiloParcial({ [op.campo]: ev.currentTarget.checked }, true)}
                />
              </div>
            ))}
          </div>

          <div style={{ marginTop: '14px', paddingTop: '12px', borderTop: '1px dashed var(--ui-divider)' }}>
            <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--ui-ink)', marginBottom: '4px' }}>
              <span data-i18n="lbl-paleta-colores">{t('lbl-paleta-colores', 'Paleta de Colores')}</span>
            </div>
            <p class="ayuda-text" data-i18n="lbl-paleta-colores-desc" style={{ fontSize: '11px', color: 'var(--ui-ink-muted)', marginTop: 0, marginBottom: '10px', lineHeight: 1.4 }}>
              {t('lbl-paleta-colores-desc', 'Elige el tema visual de la interfaz (aplica sobre variables globales):')}
            </p>
            <div id="selector-paleta-colores" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
              {[
                { id: 'cafe', i18nKey: 'paleta-cafe', nombre: 'Café Clásico', muestras: ['#fdf6e3', '#5c5a56', '#7c563c'] },
                { id: 'pizarra', i18nKey: 'paleta-pizarra', nombre: 'Pizarra & Blanco', muestras: ['#ffffff', '#5d80a6', '#2c3e50'] },
                { id: 'salvia', i18nKey: 'paleta-salvia', nombre: 'Salvia & Papel', muestras: ['#f9fbf9', '#3b6b58', '#1e3329'] },
                { id: 'tinta', i18nKey: 'paleta-tinta', nombre: 'Tinta & Lavanda', muestras: ['#fbfafd', '#5c5470', '#2a2438'] },
              ].map((paleta) => {
                const activa = !estilo.temaOscuro && (estilo.paletaColor || 'cafe') === paleta.id;
                return (
                  <button
                    key={paleta.id}
                    type="button"
                    id={`btn-paleta-${paleta.id}`}
                    onClick={() => actualizarEstiloParcial({ paletaColor: paleta.id, temaOscuro: false }, true)}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '8px',
                      padding: '8px 10px',
                      borderRadius: 'var(--ui-radius-sm)',
                      border: activa ? '2px solid var(--ui-accent-warm)' : '1px solid var(--ui-border)',
                      background: activa ? 'var(--ui-hover-bg)' : 'var(--ui-card)',
                      color: activa ? 'var(--ui-hover-ink)' : 'var(--ui-ink)',
                      fontSize: '12px',
                      fontWeight: activa ? 700 : 500,
                      cursor: 'pointer',
                      transition: 'all 0.15s ease',
                    }}
                  >
                    <span data-i18n={paleta.i18nKey}>{t(paleta.i18nKey, paleta.nombre)}</span>
                    <span style={{ display: 'inline-flex', gap: '3px', flexShrink: 0 }}>
                      {paleta.muestras.map((hex) => (
                        <span
                          key={hex}
                          style={{
                            width: '10px',
                            height: '10px',
                            borderRadius: '50%',
                            background: hex,
                            border: '1px solid var(--ui-border-strong)',
                          }}
                        />
                      ))}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
