import { useStore } from '@nanostores/preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { aplicarTraduccionesLegacy } from '../../core/runtime/configRuntime';
import { traducirTextoLegacy } from '../../core/runtime/uiRuntimeOps';
import { $blendsKokoro, $estadoVoiceLab } from './configState';
import {
  calcularPesosBlendKokoro,
  KOKORO_ACENTOS,
  KOKORO_CADENCIAS,
  KOKORO_EXPRESIVIDADES,
  KOKORO_PERFILES_EQ,
  obtenerGruposVocesKokoroOrdenados,
} from './configVoiceLabCatalogo';
import {
  actualizarCampoVoiceLab,
  eliminarMezclaKokoroLive,
  guardarMezclaKokoroLive,
  procesarArchivoMuestraAudio,
  probarMezclaKokoroLive,
  reproducirMuestraRapidaBlend,
  toggleGrabacionMuestraAudio,
} from './configVoiceLabStore';
import type { EstadoVoiceLabConfig, KokoroBlendItem } from './types';

export interface ConfigVoiceLabCardProps {
  soloContenido?: boolean;
}

function resolverUiGrabacionKokoro(estado: EstadoVoiceLabConfig): {
  textoBtn: string;
  colorIcon: string;
  estiloBtn: Record<string, string> | undefined;
} {
  if (estado.grabando) {
    return { textoBtn: estado.textoBtnGrabar, colorIcon: 'var(--ui-active-ink)', estiloBtn: { background: 'var(--ui-danger)' } };
  }
  if (estado.procesandoGrabacion) {
    return { textoBtn: estado.textoBtnGrabar, colorIcon: 'var(--ui-danger)', estiloBtn: { background: 'var(--ui-ink)' } };
  }
  return {
    textoBtn: traducirTextoLegacy('btn-grabar-voz', estado.textoBtnGrabar),
    colorIcon: 'var(--ui-svg-main)',
    estiloBtn: undefined,
  };
}

function SelectorVocesKokoro({
  id, value, rol, incluirNinguna = false, onChange,
}: {
  id: string; value: string; rol: 'A' | 'B' | 'C'; incluirNinguna?: boolean; onChange: (val: string) => void;
}) {
  const grupos = obtenerGruposVocesKokoroOrdenados(rol);
  return (
    <select id={id} class="combo-config" value={value} onChange={(ev) => onChange(ev.currentTarget.value)} style={{ width: '100%', padding: '6px', fontSize: '12px' }}>
      {incluirNinguna ? <option value="ninguna" data-i18n="opt-ninguna-vozc">Ninguna (0% - Sin Matiz C)</option> : null}
      {grupos.map((grupo) => (
        <optgroup key={grupo.id} label={grupo.label}>
          {grupo.voces.map((voz) => <option key={voz.id} value={voz.id}>{voz.label}</option>)}
        </optgroup>
      ))}
    </select>
  );
}

function BlendKokoroItemRow({ blend }: { blend: KokoroBlendItem }) {
  return (
    <div class="voz-lab-item" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
      <div style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', marginRight: '8px' }}>
        <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--ui-ink)' }}>{blend.nombreSimple}</span>
        <span style={{ fontSize: '10px', color: 'var(--ui-ink-muted)', marginLeft: '6px' }} title={`${blend.formula} · ${blend.acento} · ${blend.perfilEq}`}>
          ({blend.formula} · {blend.acento} · {blend.perfilEq})
        </span>
      </div>
      <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
        <button
          type="button"
          class="btn-voz-item-test"
          title="Probar muestra rápida"
          onClick={() => void reproducirMuestraRapidaBlend(
            encodeURIComponent(blend.voiceKey), encodeURIComponent(blend.acento), encodeURIComponent(blend.nombreSimple), encodeURIComponent(blend.perfilEq)
          )}
        >
          <svg viewBox="0 0 24 24" fill="currentColor" style={{ width: '12px', height: '12px' }}>
            <path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02z" />
          </svg>
        </button>
        <button type="button" class="btn-voz-item-delete" title="Eliminar mezcla" onClick={() => void eliminarMezclaKokoroLive(blend.id)}>✕</button>
      </div>
    </div>
  );
}

function DetallesAcusticosKokoro({ estado }: { estado: EstadoVoiceLabConfig }) {
  return (
    <details class="detalles-kokoro-lab">
      <summary style={{ fontSize: '12px', fontWeight: 600, color: 'var(--ui-ink)', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px', userSelect: 'none' }}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style={{ width: '14px', height: '14px', color: 'var(--ui-svg-main)' }}>
          <circle cx="12" cy="12" r="3" />
          <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z" />
        </svg>
        <span data-i18n="lbl-ajustes-acusticos-expresividad">Ajustes Acústicos y Expresividad (Opcional)</span>
      </summary>
      <div style={{ marginTop: '10px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          <div style={{ flex: 1, minWidth: '140px' }}>
            <label style={{ fontSize: '11px', fontWeight: 600, color: 'var(--ui-ink)', display: 'block' }} data-i18n="lbl-caracter-estudio">Carácter de Estudio (DSP):</label>
            <div style={{ fontSize: '10px', color: 'var(--ui-ink-muted)' }} data-i18n="lbl-caracter-estudio-sub">Firma sonora del audio generado</div>
          </div>
          <select id="sel-kokoro-blend-eq" class="combo-config" value={estado.perfilEq} onChange={(ev) => actualizarCampoVoiceLab({ perfilEq: ev.currentTarget.value })} style={{ padding: '5px 8px', fontSize: '11px', minWidth: '180px' }}>
            {KOKORO_PERFILES_EQ.map((opt) => <option key={opt.value} value={opt.value} data-i18n={opt.i18nKey}>{opt.label}</option>)}
          </select>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          <div style={{ flex: 1, minWidth: '140px' }}>
            <label style={{ fontSize: '11px', fontWeight: 600, color: 'var(--ui-ink)', display: 'block' }} data-i18n="lbl-intensidad-estilo">Intensidad de Estilo (Expresividad):</label>
            <div style={{ fontSize: '10px', color: 'var(--ui-ink-muted)' }} data-i18n="lbl-intensidad-estilo-sub">Varianza y modulación prosódica</div>
          </div>
          <select id="sel-kokoro-blend-expresividad" class="combo-config" value={estado.expresividad.toFixed(1)} onChange={(ev) => actualizarCampoVoiceLab({ expresividad: Number.parseFloat(ev.currentTarget.value) })} style={{ padding: '5px 8px', fontSize: '11px', minWidth: '180px' }}>
            {KOKORO_EXPRESIVIDADES.map((opt) => <option key={opt.value} value={opt.value} data-i18n={opt.i18nKey}>{opt.label}</option>)}
          </select>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          <div style={{ flex: 1, minWidth: '140px' }}>
            <label style={{ fontSize: '11px', fontWeight: 600, color: 'var(--ui-ink)', display: 'block' }} data-i18n="lbl-cadencia-base">Cadencia Base Sugerida:</label>
            <div style={{ fontSize: '10px', color: 'var(--ui-ink-muted)' }} data-i18n="lbl-cadencia-base-sub">Velocidad intrínseca de esta voz</div>
          </div>
          <select id="sel-kokoro-blend-cadencia" class="combo-config" value={estado.cadencia.toFixed(1)} onChange={(ev) => actualizarCampoVoiceLab({ cadencia: Number.parseFloat(ev.currentTarget.value) })} style={{ padding: '5px 8px', fontSize: '11px', minWidth: '180px' }}>
            {KOKORO_CADENCIAS.map((opt) => <option key={opt.value} value={opt.value} data-i18n={opt.i18nKey}>{opt.label}</option>)}
          </select>
        </div>
      </div>
    </details>
  );
}

function KokoroTituloHeader() {
  return (
    <h4>
      <svg width="20px" height="20px" viewBox="0 0 512 512" style={{ verticalAlign: 'middle', display: 'inline-block' }}>
        <path style={{ fill: 'var(--ui-svg-ter)' }} d="M397.617,8.17l-43.574,495.66h43.574c23.966,0,43.574-19.609,43.574-43.574V8.17H397.617z" />
        <path style={{ fill: 'var(--ui-svg-bg)' }} d="M397.617,8.17H70.808l32.681,76.255v375.83c0,23.966,19.609,43.574,43.574,43.574h206.979 c23.966,0,43.574-19.609,43.574-43.574L375.83,343.367l21.787-116.889V8.17z" />
        <path style={{ fill: 'var(--ui-svg-main)' }} d="M367.551,255.68l-30.147,97.535l30.147,107.497c-0.02,0.031,29.986,0.081,29.986,0.081 c0.031-0.02,0.06-0.05,0.081-0.081V245.637C382.794,245.637,374.977,250.528,367.551,255.68z" />
        <path style={{ fill: 'var(--ui-svg-sec)' }} d="M334.979,267.425c-31.319,0-31.319-21.788-62.638-21.788s-31.319,21.788-62.638,21.788 s-31.319-21.788-62.638-21.788v215.075c0.02,0.031,0.05,0.06,0.081,0.081h220.406v-205.13 C359.28,261.383,351.473,267.425,334.979,267.425z" />
        <path style={{ fill: 'var(--ui-svg-main)' }} d="M441.191,0H70.808c-2.746,0-5.31,1.38-6.82,3.672c-1.512,2.293-1.771,5.192-0.688,7.717l32.02,74.714v374.152 c0,28.531,23.213,51.745,51.745,51.745h250.553c28.531,0,51.745-23.213,51.745-51.745V8.17C449.362,3.658,445.704,0,441.191,0z M433.021,460.255c0,19.521-15.883,35.404-35.404,35.404H147.064c-19.521,0-35.404-15.883-35.404-35.404V84.426 c0-1.107-0.226-2.202-0.66-3.219L83.199,16.34h349.822V460.255z" />
        <path style={{ fill: 'var(--ui-svg-main)' }} d="M141.948,466.563c1.463,1.205,3.299,1.863,5.194,1.863H397.54c1.923,0,3.783-0.678,5.255-1.914 c0.41-0.344,0.79-0.728,1.13-1.139c1.205-1.463,1.863-3.299,1.863-5.194v-91.195c0-4.512-3.658-8.17-8.17-8.17 c-4.512,0-8.17,3.658-8.17,8.17v83.102H155.234V253.927c7.827,1.367,12.689,4.75,18.481,8.779 c8.326,5.792,17.763,12.357,35.984,12.357c18.222,0,27.659-6.564,35.985-12.357c7.573-5.268,13.556-9.431,26.652-9.431 c13.097,0,19.08,4.161,26.654,9.431c8.326,5.792,17.763,12.357,35.986,12.357c18.222,0,27.659-6.564,35.985-12.357 c5.794-4.031,10.656-7.413,18.484-8.78V336.3c0,4.512,3.658,8.17,8.17,8.17c4.512,0,8.17-3.658,8.17-8.17v-91.194 c0-4.512-3.658-8.17-8.17-8.17c-18.223,0-27.66,6.564-35.986,12.357c-7.574,5.268-13.557,9.431-26.654,9.431 c-13.097,0-19.08-4.161-26.654-9.431c-8.326-5.792-17.763-12.357-35.986-12.357c-18.222,0-27.659,6.564-35.985,12.357 c-7.573,5.268-13.556,9.431-26.652,9.431c-13.097,0-19.079-4.161-26.652-9.431c-8.324-5.792-17.76-12.357-35.982-12.357 c-4.512,0-8.17,3.658-8.17,8.17v215.07c0,1.928,0.681,3.793,1.924,5.267C141.161,465.85,141.541,466.226,141.948,466.563z" />
      </svg>
      <span data-i18n="lbl-kokoro-blend-titulo">Mezcla de Voz (Kokoro AI)</span>
    </h4>
  );
}

function GuardarBlendButton({ estado }: { estado: EstadoVoiceLabConfig }) {
  return (
    <button
      type="button"
      id="btn-guardar-kokoro-blend"
      disabled={estado.guardando || estado.guardadoReciente}
      style={estado.guardadoReciente ? { background: 'var(--ui-success)' } : undefined}
      onClick={() => void guardarMezclaKokoroLive()}
      class="btn-principal btn-voz-lab-guardar"
    >
      {estado.guardadoReciente ? (
        <span key="saved" style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style={{ width: '14px', height: '14px' }}>
            <polyline points="20 6 9 17 4 12" />
          </svg>
          <span>¡Guardada!</span>
        </span>
      ) : (
        <span key="idle" style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
          <svg id="icon-guardar-kokoro-blend" viewBox="0 0 24 24" fill="currentColor" style={{ width: '14px', height: '14px' }}>
            <path d="M17 3H5c-1.11 0-2 .9-2 2v14c0 1.1.89 2 2 2h14c1.1 0 2-.9 2-2V7l-4-4zm-5 16c-1.66 0-3-1.34-3-3s1.34-3 3-3 3 1.34 3 3-1.34 3-3 3zm3-10H5V5h10v4z" />
          </svg>
          <span data-i18n="btn-guardar-mezcla">Guardar Mezcla</span>
        </span>
      )}
    </button>
  );
}

export function ConfigVoiceLabCard({ soloContenido = false }: ConfigVoiceLabCardProps) {
  const estado = useStore($estadoVoiceLab);
  const blends = useStore($blendsKokoro);
  const rootRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [, setIdiomaTick] = useState(0);

  useEffect(() => {
    if (rootRef.current) aplicarTraduccionesLegacy(rootRef.current);
    const onIdioma = () => setIdiomaTick((n) => n + 1);
    window.addEventListener('lira:idioma-cambiado', onIdioma);
    return () => window.removeEventListener('lira:idioma-cambiado', onIdioma);
  }, []);

  const pesos = calcularPesosBlendKokoro(estado.ratioAB, estado.vozC, estado.pesoC);
  const txtBtnArchivo = estado.cargandoArchivo
    ? estado.textoBtnArchivo
    : traducirTextoLegacy('btn-cargar-audio', estado.textoBtnArchivo);
  const uiGrab = resolverUiGrabacionKokoro(estado);

  const contenido = (
    <>
      <KokoroTituloHeader />
      <div class="ayuda-text" style={{ fontSize: '11px', color: 'var(--ui-ink-muted)', marginBottom: '12px' }} data-i18n="lbl-kokoro-blend-desc">
        Crea combinaciones neuronales personalizadas mezclando timbres de voz o afinando a partir de una muestra de audio.
      </div>
      <div class="subcard-dashed">
        <div style={{ flex: 1, minWidth: '200px' }}>
          <div style={{ fontSize: '12px', fontWeight: 600, color: 'var(--ui-ink)', display: 'flex', alignItems: 'center', gap: '6px' }}>
            <svg viewBox="0 0 24 24" fill="currentColor" style={{ width: '14px', height: '14px' }}>
              <path d="M12 14c1.66 0 3-1.34 3-3V5c0-1.66-1.34-3-3-3S9 3.34 9 5v6c0 1.66 1.34 3 3 3zm5.3-3c0 3-2.54 5.1-5.3 5.1S6.7 14 6.7 11H5c0 3.41 2.72 6.23 6 6.72V21h2v-3.28c3.28-.48 6-3.3 6-6.72h-1.7z" />
            </svg>
            <span data-i18n="lbl-afinar-mezcla-audio">Afinar Mezcla desde Audio</span>
          </div>
          <div style={{ fontSize: '11px', color: 'var(--ui-ink-muted)', marginTop: '2px' }} data-i18n="lbl-afinar-mezcla-audio-desc">
            Sube un audio de 5 a 15 segundos para capturar el timbre y la entonación en una nueva voz.
          </div>
        </div>
        <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
          <input ref={fileInputRef} type="file" id="file-kokoro-muestra-audio" accept="audio/*,.mp3,.wav,.m4a,.ogg" style={{ display: 'none' }} onChange={(ev) => void procesarArchivoMuestraAudio(ev.currentTarget)} />
          <button type="button" id="btn-cargar-muestra-audio" disabled={estado.cargandoArchivo} onClick={() => fileInputRef.current?.click()} class="btn-secundario btn-voz-lab-cargar-kokoro">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style={{ width: '12px', height: '12px' }}>
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
              <polyline points="17 8 12 3 7 8" />
              <line x1="12" y1="3" x2="12" y2="15" />
            </svg>
            <span id="lbl-btn-cargar-audio">{txtBtnArchivo}</span>
          </button>
          <button type="button" id="btn-grabar-muestra-audio" disabled={estado.procesandoGrabacion} style={uiGrab.estiloBtn} onClick={() => void toggleGrabacionMuestraAudio()} class="btn-secundario btn-voz-lab-grabar">
            <svg id="icon-grabar-muestra-audio" viewBox="0 0 24 24" fill="currentColor" style={{ width: '12px', height: '12px', color: uiGrab.colorIcon }}>
              {estado.grabando ? <rect x="6" y="6" width="12" height="12" rx="2" /> : <circle cx="12" cy="12" r="8" />}
            </svg>
            <span id="lbl-btn-grabar-audio">{uiGrab.textoBtn}</span>
          </button>
          <span id="lbl-tiempo-grabacion" style={{ fontSize: '11px', fontWeight: 'bold', color: 'var(--ui-danger)', display: estado.grabando ? 'inline' : 'none' }}>
            {estado.tiempoGrabacion}
          </span>
        </div>
      </div>
      <div style={{ marginBottom: '10px' }}>
        <label style={{ fontSize: '12px', fontWeight: 600, color: 'var(--ui-ink)', display: 'block', marginBottom: '4px' }} data-i18n="lbl-kokoro-blend-nombre">
          Nombre de la nueva voz:
        </label>
        <input
          type="text" id="txt-kokoro-blend-nombre" class="input-valor" value={estado.nombre}
          placeholder={traducirTextoLegacy('ph-kokoro-blend-nombre', 'Ej: Mi Voz Narradora, Clara Dinámica...')}
          data-i18n-placeholder="ph-kokoro-blend-nombre"
          onInput={(ev) => actualizarCampoVoiceLab({ nombre: ev.currentTarget.value }, false)}
          style={{ width: '100%', boxSizing: 'border-box', textAlign: 'left', padding: '6px 10px', fontSize: '13px', borderRadius: '4px' }}
        />
      </div>
      <div style={{ display: 'flex', gap: '10px', marginBottom: '10px', flexWrap: 'wrap' }}>
        <div style={{ flex: 1, minWidth: '140px' }}>
          <label style={{ fontSize: '12px', fontWeight: 600, color: 'var(--ui-ink)', display: 'block', marginBottom: '4px' }} data-i18n="lbl-voz-principal-a">Voz Principal (A):</label>
          <SelectorVocesKokoro id="sel-kokoro-blend-voza" rol="A" value={estado.vozA} onChange={(vozA) => actualizarCampoVoiceLab({ vozA })} />
        </div>
        <div style={{ flex: 1, minWidth: '140px' }}>
          <label style={{ fontSize: '12px', fontWeight: 600, color: 'var(--ui-ink)', display: 'block', marginBottom: '4px' }} data-i18n="lbl-voz-secundaria-b">Voz Secundaria (B):</label>
          <SelectorVocesKokoro id="sel-kokoro-blend-vozb" rol="B" value={estado.vozB} onChange={(vozB) => actualizarCampoVoiceLab({ vozB })} />
        </div>
      </div>
      <div style={{ display: 'flex', gap: '10px', marginBottom: '10px', flexWrap: 'wrap', alignItems: 'flex-end' }}>
        <div style={{ flex: 2, minWidth: '180px' }}>
          <label style={{ fontSize: '12px', fontWeight: 600, color: 'var(--ui-ink)', display: 'block', marginBottom: '4px' }} data-i18n="lbl-voz-terciaria-c">Voz Terciaria de Matiz (C - Opcional):</label>
          <SelectorVocesKokoro id="sel-kokoro-blend-vozc" rol="C" incluirNinguna value={estado.vozC} onChange={(vozC) => actualizarCampoVoiceLab({ vozC })} />
        </div>
        <div style={{ flex: 1, minWidth: '130px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', marginBottom: '4px' }}>
            <span style={{ fontWeight: 600, color: 'var(--ui-ink)' }} data-i18n="lbl-matiz-c">Matiz C:</span>
            <span id="lbl-kokoro-blend-pesoc-txt" style={{ fontWeight: 'bold', color: 'var(--ui-ink)' }}>{pesos.etiquetaPesoC}</span>
          </div>
          <input type="range" id="rng-kokoro-blend-pesoc" min="0" max="40" step="5" value={estado.pesoC} onInput={(ev) => actualizarCampoVoiceLab({ pesoC: Number(ev.currentTarget.value) })} style={{ width: '100%' }} />
        </div>
      </div>
      <div style={{ display: 'flex', gap: '15px', marginBottom: '12px', flexWrap: 'wrap', alignItems: 'center' }}>
        <div style={{ flex: 2, minWidth: '180px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', marginBottom: '4px' }}>
            <span style={{ fontWeight: 600, color: 'var(--ui-ink)' }} data-i18n="lbl-balance-mezcla">Balance de Mezcla:</span>
            <span id="lbl-kokoro-blend-ratio-txt" style={{ fontWeight: 'bold', color: 'var(--ui-ink)' }}>{pesos.etiquetaRatio}</span>
          </div>
          <input type="range" id="rng-kokoro-blend-ratio" min="0" max="100" step="5" value={estado.ratioAB} onInput={(ev) => actualizarCampoVoiceLab({ ratioAB: Number(ev.currentTarget.value) })} style={{ width: '100%' }} />
        </div>
        <div style={{ flex: 1, minWidth: '130px' }}>
          <label style={{ fontSize: '12px', fontWeight: 600, color: 'var(--ui-ink)', display: 'block', marginBottom: '4px' }} data-i18n="lbl-acento-fonetico">Acento Fonético:</label>
          <select id="sel-kokoro-blend-acento" class="combo-config" value={estado.acento} onChange={(ev) => actualizarCampoVoiceLab({ acento: ev.currentTarget.value })} style={{ width: '100%', padding: '6px', fontSize: '12px' }}>
            {KOKORO_ACENTOS.map((opt) => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
          </select>
        </div>
      </div>
      <DetallesAcusticosKokoro estado={estado} />
      <div style={{ display: 'flex', gap: '10px', marginBottom: '14px', justifyContent: 'flex-end' }}>
        <button type="button" id="btn-probar-kokoro-blend" disabled={estado.probando} onClick={() => void probarMezclaKokoroLive()} class="btn-secundario btn-voz-lab-probar">
          <svg id="icon-probar-kokoro-blend" viewBox="0 0 24 24" fill="currentColor" style={{ width: '14px', height: '14px', opacity: estado.probando ? 0.5 : 1 }}>
            <path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z" />
          </svg>
          <span data-i18n="btn-probar-muestra">Probar Muestra</span>
        </button>
        <GuardarBlendButton estado={estado} />
      </div>
      <div style={{ borderTop: '1px dashed var(--ui-border)', paddingTop: '10px' }}>
        <div style={{ fontSize: '12px', fontWeight: 600, color: 'var(--ui-ink)', marginBottom: '6px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span data-i18n="lbl-mezclas-guardadas">Tus Mezclas Guardadas:</span>
          <span id="lbl-total-blends-count" style={{ fontSize: '11px', color: 'var(--ui-ink-muted)' }}>({blends.length})</span>
        </div>
        <div id="lista-mezclas-kokoro-items" style={{ display: 'flex', flexDirection: 'column', gap: '6px', maxHeight: '160px', overflowY: 'auto', paddingRight: '4px' }}>
          {blends.length === 0 ? (
            <div key="empty" style={{ fontSize: '11px', color: 'var(--ui-ink-muted)', fontStyle: 'italic', padding: '6px 0' }} data-i18n="lbl-sin-mezclas-kokoro">
              No has creado mezclas personalizadas aún.
            </div>
          ) : (
            blends.map((blend) => <BlendKokoroItemRow key={blend.id} blend={blend} />)
          )}
        </div>
      </div>
    </>
  );

  if (soloContenido) return <div ref={rootRef} data-v3-voicelab="true">{contenido}</div>;
  return <div ref={rootRef} class="grupo-calibracion" id="sec-kokoro-voice-lab" data-v3-voicelab="true">{contenido}</div>;
}
