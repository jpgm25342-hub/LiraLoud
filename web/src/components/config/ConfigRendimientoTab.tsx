import { useStore } from '@nanostores/preact';
import { useEffect, useRef } from 'preact/hooks';
import { aplicarTraduccionesLegacy } from '../../core/runtime/configRuntime';
import { $modoPrivacidad } from '../../store';
import {
  actualizarModoPrivacidadConfig,
  validarPretraduccionRed,
} from './configPrivacidadStore';
import {
  actualizarToggleRendimiento,
  establecerPrecargaHojas,
} from './configRendimientoStore';
import { $estadoRendimiento } from './configState';

export interface ConfigRendimientoTabProps {
  soloContenido?: boolean;
  activo?: boolean;
}

export function ConfigRendimientoTab({
  soloContenido = false,
  activo = false,
}: ConfigRendimientoTabProps) {
  const privacidad = useStore($modoPrivacidad);
  const rend = useStore($estadoRendimiento);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (rootRef.current) aplicarTraduccionesLegacy(rootRef.current);
  }, []);

  const contenido = (
    <>
      <div class="grupo-calibracion" id="sec-privacidad-estricta">
        <h4>
          <svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style={{ width: '18px', height: '18px' }}>
            <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
          </svg>
          <span data-i18n="lbl-privacidad-titulo">Privacidad Estricta (Modo 100% Offline)</span>
        </h4>
        <p style={{ fontSize: '11px', color: 'var(--ui-ink-muted)', lineHeight: 1.4, marginBottom: '15px' }} data-i18n="lbl-privacidad-desc">
          Apaga y bloquea todas las funciones que envían datos o texto a servidores externos (Edge-TTS de Microsoft, Google Translate y modelos de nube). Ideal para leer documentos confidenciales o sensibles sin conexión.
        </p>

        <div class="control-row" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <label style={{ fontSize: '13px', fontWeight: 'bold', color: 'var(--ui-ink)' }} data-i18n="lbl-privacidad-toggle">
              Aislamiento de Red (Sin Internet):
            </label>
            <div style={{ fontSize: '10px', color: 'var(--ui-ink-muted)' }} data-i18n="lbl-privacidad-sub">
              Fuerza Piper, síntesis local y traducción offline
            </div>
          </div>
          <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
            <span style={{ fontSize: '11px', color: 'var(--ui-ink-muted)' }}>OFF</span>
            <input
              type="checkbox"
              id="chk-modo-privacidad"
              class="switch-individual"
              checked={privacidad}
              onChange={(ev) => actualizarModoPrivacidadConfig(ev.currentTarget.checked)}
            />
            <span style={{ fontSize: '11px', color: 'var(--ui-hover-ink)', fontWeight: 'bold' }}>ON</span>
          </div>
        </div>
      </div>

      <div class="grupo-calibracion">
        <h4>
          <span data-i18n="lbl-rendimiento-cache">Rendimiento y Caché</span>
        </h4>

        <div>
          <div class="rendimiento-subtitulo" style={{ fontSize: '13px', fontWeight: 'bold', color: 'var(--ui-ink)', marginBottom: '4px' }} data-i18n="lbl-rendimiento-titulo">
            Pre-renderizado de Página
          </div>
          <p style={{ fontSize: '11px', color: 'var(--ui-ink-muted)', lineHeight: 1.4, margin: '0 0 10px 0' }}>
            <span data-i18n="lbl-rendimiento-desc">
              Optimiza la <b>Inferencia Activa</b> del motor Piper. Al activarlo, el procesador genera el audio de la página completa al cargarla, eliminando la latencia entre oraciones.
            </span>
          </p>
          <div class="control-row" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <label style={{ fontSize: '13px', fontWeight: 'bold', color: 'var(--ui-ink)' }} data-i18n="lbl-alto-rendimiento">
              Modo de Alto Rendimiento:
            </label>
            <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
              <span style={{ fontSize: '11px', color: 'var(--ui-ink-muted)' }} data-i18n="lbl-estandar">Estándar</span>
              <input
                type="checkbox"
                id="chk-alto-rendimiento"
                class="switch-individual"
                checked={rend.altoRendimiento}
                onChange={(ev) => actualizarToggleRendimiento('altoRendimiento', ev.currentTarget.checked)}
              />
              <span style={{ fontSize: '11px', color: 'var(--ui-ink)', fontWeight: 'bold' }} data-i18n="lbl-potenciado">
                Potenciado
              </span>
            </div>
          </div>
        </div>

        <div class="rendimiento-subbloque" style={{ borderTop: '1px dashed var(--ui-divider)', paddingTop: '12px', marginTop: '12px' }}>
          <div class="rendimiento-subtitulo" style={{ fontSize: '13px', fontWeight: 'bold', color: 'var(--ui-ink)', marginBottom: '4px' }} data-i18n="lbl-buffer-extendido-titulo">
            Pre-renderizado Extendido
          </div>
          <p style={{ fontSize: '11px', color: 'var(--ui-ink-muted)', lineHeight: 1.4, margin: '0 0 10px 0' }}>
            <span data-i18n="lbl-buffer-extendido-desc">
              Carga el audio de la página <b>anterior y posterior</b> automáticamente. Ideal para repasos rápidos sin latencia.
            </span>
          </p>
          <div class="control-row" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <label style={{ fontSize: '13px', fontWeight: 'bold', color: 'var(--ui-ink)' }} data-i18n="lbl-buffer-adyacente">
              Buffer Adyacente:
            </label>
            <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
              <span style={{ fontSize: '11px', color: 'var(--ui-ink-muted)' }}>OFF</span>
              <input
                type="checkbox"
                id="chk-buffer-extendido"
                class="switch-individual"
                checked={rend.bufferExtendido}
                onChange={(ev) => actualizarToggleRendimiento('bufferExtendido', ev.currentTarget.checked)}
              />
              <span style={{ fontSize: '11px', color: 'var(--ui-ink)', fontWeight: 'bold' }}>ON</span>
            </div>
          </div>
        </div>

        <div class="rendimiento-subbloque" style={{ borderTop: '1px dashed var(--ui-divider)', paddingTop: '12px', marginTop: '12px' }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', fontWeight: 'bold', cursor: 'pointer', color: 'var(--ui-ink)' }}>
            <input
              type="checkbox"
              id="chk-precarga-ram"
              checked={rend.precargaRAM}
              onChange={(ev) => actualizarToggleRendimiento('precargaRAM', ev.currentTarget.checked)}
              style={{ transform: 'scale(1.1)' }}
            />
            <span data-i18n="lbl-precargar-ram">Precargar modelos en RAM</span>
          </label>
          <p style={{ fontSize: '11px', color: 'var(--ui-ink-muted)', lineHeight: 1.4, margin: '8px 0 0 22px' }}>
            <span data-i18n="lbl-precargar-ram-desc">
              Asigna los archivos .onnx de tus voces favoritas directamente a la memoria al iniciar. <br /><b>Nota:</b> Aumenta el tiempo de arranque, pero elimina latencias al reproducir.
            </span>
          </p>
        </div>
      </div>

      <div class="grupo-calibracion">
        <h4>
          <span data-i18n="lbl-pretraducir-titulo">Pre-traducir Páginas</span>
        </h4>
        <p style={{ fontSize: '11px', color: 'var(--ui-ink-muted)', lineHeight: 1.4, marginBottom: '10px' }}>
          <span data-i18n="lbl-pretraducir-desc">
            Traduce en segundo plano la página actual y sus páginas <b>anterior y posterior</b> para que la lectura y subtítulos sean instantáneos.
          </span>
        </p>
        <div class="control-row" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <label style={{ fontSize: '13px', fontWeight: 'bold', color: 'var(--ui-ink)' }} data-i18n="lbl-pretraducir-adyacente">
            Pre-traducción en Fondo:
          </label>
          <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
            <span style={{ fontSize: '11px', color: 'var(--ui-ink-muted)' }}>OFF</span>
            <input
              type="checkbox"
              id="chk-pretraducir-paginas"
              class="switch-individual"
              checked={rend.pretraducirPaginas}
              onChange={(ev) => validarPretraduccionRed(ev.currentTarget)}
            />
            <span style={{ fontSize: '11px', color: 'var(--ui-ink)', fontWeight: 'bold' }}>ON</span>
          </div>
        </div>

        <div
          id="panel-precarga-hojas"
          class="rendimiento-subbloque"
          style={{
            display: rend.pretraducirPaginas ? 'block' : 'none',
            marginTop: '12px',
            paddingTop: '12px',
            borderTop: '1px dashed var(--ui-divider)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px' }}>
            <label for="num-precarga-hojas" style={{ fontSize: '13px', fontWeight: 'bold', color: 'var(--ui-ink)' }} data-i18n="lbl-precarga-hojas">
              Precarga de hojas (Auto-Layout):
            </label>
            <input
              type="number"
              id="num-precarga-hojas"
              min={0}
              max={5}
              value={rend.precargaHojas}
              onChange={(ev) => establecerPrecargaHojas(ev.currentTarget.value)}
              style={{ width: '58px', padding: '4px 6px', border: '1px solid var(--ui-divider)', borderRadius: '6px', fontSize: '13px', textAlign: 'center', background: 'var(--ui-input-bg)', color: 'var(--ui-ink)' }}
            />
          </div>
          <p style={{ fontSize: '11px', color: 'var(--ui-ink-muted)', lineHeight: 1.4, margin: '4px 0 0 0' }} data-i18n="lbl-precarga-hojas-desc">
            Cantidad de páginas siguientes que se analizan en segundo plano (0 = desactivado, recomendado: 2).
          </p>
        </div>
      </div>
    </>
  );

  if (soloContenido) {
    return (
      <div ref={rootRef} data-v3-tab="rendimiento">
        {contenido}
      </div>
    );
  }

  return (
    <div
      ref={rootRef}
      id="tab-rendimiento"
      class={activo ? 'tab-content active' : 'tab-content'}
      style={{ display: activo ? 'block' : 'none' }}
      data-v3-tab="rendimiento"
    >
      {contenido}
    </div>
  );
}
