import { useStore } from '@nanostores/preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { aplicarTraduccionesLegacy } from '../../core/runtime/configRuntime';
import { traducirTextoLegacy } from '../../core/runtime/uiRuntimeOps';
import {
  actualizarNombrePocketClone,
  eliminarClonPocketLive,
  probarMuestraClonPocket,
  procesarArchivoClonPocket,
  toggleGrabacionClonPocket,
} from './configPocketCloneStore';
import { $clonesPocket, $estadoPocketClone } from './configState';
import type { EstadoPocketCloneConfig, PocketCloneItem } from './types';

export interface ConfigPocketCloneCardProps {
  soloContenido?: boolean;
}

function resolverUiGrabacionPocket(estado: EstadoPocketCloneConfig): {
  textoBtn: string;
  colorIcon: string;
  estiloBtn: Record<string, string> | undefined;
} {
  if (estado.grabando) {
    return { textoBtn: estado.textoBtnGrabar, colorIcon: 'var(--ui-active-ink)', estiloBtn: { background: 'var(--ui-accent-warm)', color: 'var(--ui-active-ink)' } };
  }
  if (estado.procesandoGrabacion) {
    return { textoBtn: estado.textoBtnGrabar, colorIcon: 'var(--ui-control-ink)', estiloBtn: { background: 'var(--ui-control-bg)', color: 'var(--ui-control-ink)' } };
  }
  return {
    textoBtn: traducirTextoLegacy('btn-grabar-voz', estado.textoBtnGrabar),
    colorIcon: 'currentColor',
    estiloBtn: undefined,
  };
}

function PocketCloneItemRow({ clon }: { clon: PocketCloneItem }) {
  return (
    <div class="voz-lab-item" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
      <div style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', marginRight: '8px' }}>
        <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--ui-ink)' }}>{clon.nombreSimple}</span>
        <span style={{ fontSize: '10px', color: 'var(--ui-ink-muted)', marginLeft: '6px' }}>(Clon Zero-Shot · Pocket AI)</span>
      </div>
      <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
        <button
          type="button"
          class="btn-voz-item-test"
          title="Probar muestra de voz clonada"
          onClick={() => void probarMuestraClonPocket(encodeURIComponent(clon.id), encodeURIComponent(clon.nombreSimple))}
        >
          <svg viewBox="0 0 24 24" fill="currentColor" style={{ width: '12px', height: '12px' }}>
            <path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02z" />
          </svg>
        </button>
        <button
          type="button"
          class="btn-voz-item-delete"
          title="Eliminar voz clonada"
          onClick={() => void eliminarClonPocketLive(clon.id)}
        >
          ✕
        </button>
      </div>
    </div>
  );
}

export function ConfigPocketCloneCard({ soloContenido = false }: ConfigPocketCloneCardProps) {
  const estado = useStore($estadoPocketClone);
  const clones = useStore($clonesPocket);
  const rootRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [, setIdiomaTick] = useState(0);

  useEffect(() => {
    if (rootRef.current) aplicarTraduccionesLegacy(rootRef.current);
    const onIdioma = () => setIdiomaTick((n) => n + 1);
    window.addEventListener('lira:idioma-cambiado', onIdioma);
    return () => window.removeEventListener('lira:idioma-cambiado', onIdioma);
  }, []);

  const txtBtnArchivo = estado.cargandoArchivo
    ? estado.textoBtnArchivo
    : traducirTextoLegacy('btn-cargar-audio', estado.textoBtnArchivo);
  const uiGrab = resolverUiGrabacionPocket(estado);

  const contenido = (
    <>
      <h4>
        <svg width="20px" height="20px" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z" />
          <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
          <line x1="12" x2="12" y1="19" y2="22" />
        </svg>
        <span data-i18n="lbl-pocket-clone-titulo">Clonación de Voz (Pocket AI)</span>
      </h4>
      <div class="ayuda-text" style={{ fontSize: '11px', color: 'var(--ui-ink-muted)', marginBottom: '12px' }} data-i18n="lbl-pocket-clone-desc">
        Clona cualquier voz real (incluso susurros, textura vocal y respiración) a partir de una grabación de 5 a 15 segundos mediante Pocket-TTS.
      </div>
      <div style={{ marginBottom: '10px' }}>
        <label style={{ fontSize: '12px', fontWeight: 600, color: 'var(--ui-ink)', display: 'block', marginBottom: '4px' }} data-i18n="lbl-pocket-clone-nombre">
          Nombre de la voz clonada:
        </label>
        <input
          type="text"
          id="txt-pocket-clone-nombre"
          class="input-valor"
          value={estado.nombre}
          placeholder={traducirTextoLegacy('ph-pocket-clone-nombre', 'Ej: Mi Voz Propia, Narrador Susurrado...')}
          data-i18n-placeholder="ph-pocket-clone-nombre"
          onInput={(ev) => actualizarNombrePocketClone(ev.currentTarget.value)}
          style={{ width: '100%', boxSizing: 'border-box', textAlign: 'left', padding: '6px 10px', fontSize: '13px', borderRadius: '4px' }}
        />
      </div>
      <div class="subcard-dashed">
        <div style={{ flex: 1, minWidth: '200px' }}>
          <div style={{ fontSize: '12px', fontWeight: 600, color: 'var(--ui-ink)', display: 'flex', alignItems: 'center', gap: '6px' }}>
            <svg viewBox="0 0 24 24" fill="currentColor" style={{ width: '14px', height: '14px' }}>
              <path d="M12 14c1.66 0 3-1.34 3-3V5c0-1.66-1.34-3-3-3S9 3.34 9 5v6c0 1.66 1.34 3 3 3zm5.3-3c0 3-2.54 5.1-5.3 5.1S6.7 14 6.7 11H5c0 3.41 2.72 6.23 6 6.72V21h2v-3.28c3.28-.48 6-3.3 6-6.72h-1.7z" />
            </svg>
            <span data-i18n="lbl-muestra-audio-clon">Muestra de Audio para Clonación</span>
          </div>
          <div style={{ fontSize: '11px', color: 'var(--ui-ink-muted)', marginTop: '2px' }} data-i18n="lbl-muestra-audio-clon-desc">
            Habla o carga un audio de 5 a 15 segundos para clonar el timbre exacto.
          </div>
        </div>
        <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
          <input ref={fileInputRef} type="file" id="file-pocket-clone-audio" accept="audio/*,.mp3,.wav,.m4a,.ogg" style={{ display: 'none' }} onChange={(ev) => void procesarArchivoClonPocket(ev.currentTarget)} />
          <button type="button" id="btn-cargar-clon-pocket" disabled={estado.cargandoArchivo} onClick={() => fileInputRef.current?.click()} class="btn-secundario btn-voz-lab-cargar-pocket">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style={{ width: '12px', height: '12px' }}>
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
              <polyline points="17 8 12 3 7 8" />
              <line x1="12" y1="3" x2="12" y2="15" />
            </svg>
            <span id="lbl-btn-cargar-clon-pocket">{txtBtnArchivo}</span>
          </button>
          <button type="button" id="btn-grabar-clon-pocket" disabled={estado.procesandoGrabacion} style={uiGrab.estiloBtn} onClick={() => void toggleGrabacionClonPocket()} class="btn-secundario btn-voz-lab-grabar">
            <svg id="icon-grabar-clon-pocket" viewBox="0 0 24 24" fill="currentColor" style={{ width: '12px', height: '12px', color: uiGrab.colorIcon }}>
              {estado.grabando ? <rect x="6" y="6" width="12" height="12" rx="2" /> : <circle cx="12" cy="12" r="8" />}
            </svg>
            <span id="lbl-btn-grabar-clon-pocket">{uiGrab.textoBtn}</span>
          </button>
          <span id="lbl-tiempo-grabacion-pocket" style={{ fontSize: '11px', fontWeight: 'bold', color: 'var(--ui-accent-warm)', display: estado.grabando ? 'inline' : 'none' }}>
            {estado.tiempoGrabacion}
          </span>
        </div>
      </div>
      <div style={{ borderTop: '1px dashed var(--ui-divider)', paddingTop: '10px' }}>
        <div style={{ fontSize: '12px', fontWeight: 600, color: 'var(--ui-ink)', marginBottom: '6px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span data-i18n="lbl-voces-clonadas">Tus Voces Clonadas:</span>
          <span id="lbl-total-clones-pocket-count" style={{ fontSize: '11px', color: 'var(--ui-ink-muted)' }}>({clones.length})</span>
        </div>
        <div id="lista-clones-pocket-items" style={{ display: 'flex', flexDirection: 'column', gap: '6px', maxHeight: '160px', overflowY: 'auto', paddingRight: '4px' }}>
          {clones.length === 0 ? (
            <div key="empty" style={{ fontSize: '11px', color: 'var(--ui-ink-muted)', fontStyle: 'italic', padding: '6px 0' }} data-i18n="lbl-sin-voces-clonadas">
              No has clonado ninguna voz aún.
            </div>
          ) : (
            clones.map((clon) => <PocketCloneItemRow key={clon.id} clon={clon} />)
          )}
        </div>
      </div>
    </>
  );

  if (soloContenido) return <div ref={rootRef} data-v3-pocket-clone="true">{contenido}</div>;
  return <div ref={rootRef} class="grupo-calibracion" id="sec-pocket-voice-clone" data-v3-pocket-clone="true">{contenido}</div>;
}
