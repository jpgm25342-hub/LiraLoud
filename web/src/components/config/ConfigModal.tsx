import { useStore } from '@nanostores/preact';
import { useEffect, useRef } from 'preact/hooks';
import { aplicarTraduccionesLegacy } from '../../compat/configLegacyHelpers';
import { ConfigAtajosTab } from './ConfigAtajosTab';
import { ConfigAudioTab } from './ConfigAudioTab';
import { ConfigEstiloTab } from './ConfigEstiloTab';
import { ConfigFooter } from './ConfigFooter';
import { ConfigHeader } from './ConfigHeader';
import { ConfigIdiomaTab } from './ConfigIdiomaTab';
import { cerrarConfiguracion } from './configRendimientoStore';
import { ConfigRendimientoTab } from './ConfigRendimientoTab';
import {
  $atajoEscuchando,
  $configAbierto,
  $tabConfigActivo,
} from './configState';

function restaurarFocoPrevio(el: HTMLElement | null): void {
  if (!el || !document.contains(el)) return;
  try {
    el.focus({ preventScroll: true });
  } catch {
    // Ignorar si ya no es enfocable
  }
}

function manejarEscapeConfigModal(e: KeyboardEvent): void {
  if (e.key !== 'Escape') return;
  if (document.getElementById('lira-dialog-overlay')?.classList.contains('activo')) {
    return;
  }
  if ($atajoEscuchando.get() !== null) return;
  e.preventDefault();
  cerrarConfiguracion();
}

function useConfigDialogLifecycle(abierto: boolean): void {
  const prevAbiertoRef = useRef<boolean>(false);
  const prevFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (abierto && !prevAbiertoRef.current) {
      prevFocusRef.current =
        document.activeElement instanceof HTMLElement
          ? document.activeElement
          : null;
    } else if (!abierto && prevAbiertoRef.current) {
      const prevEl = prevFocusRef.current;
      prevFocusRef.current = null;
      restaurarFocoPrevio(prevEl);
    }
    prevAbiertoRef.current = abierto;
  }, [abierto]);

  useEffect(() => {
    if (!abierto) return;
    document.addEventListener('keydown', manejarEscapeConfigModal);
    return () => document.removeEventListener('keydown', manejarEscapeConfigModal);
  }, [abierto]);
}

export function ConfigModal() {
  const abierto = useStore($configAbierto);
  const tabActivo = useStore($tabConfigActivo);
  const modalRef = useRef<HTMLDivElement>(null);

  useConfigDialogLifecycle(abierto);

  useEffect(() => {
    const aplicar = () => {
      if (modalRef.current) aplicarTraduccionesLegacy(modalRef.current);
    };
    aplicar();
    window.addEventListener('lira:idioma-cambiado', aplicar);
    return () => window.removeEventListener('lira:idioma-cambiado', aplicar);
  }, []);

  return (
    <div
      ref={modalRef}
      id="modalConfig"
      data-testid="modal-config"
      data-v3-modal="true"
      class="overlay-bloqueante"
      role="dialog"
      aria-modal="true"
      aria-labelledby="lbl-config-titulo-modal"
      style={{ display: abierto ? 'flex' : 'none' }}
    >
      <div class="modal-content">
        <ConfigHeader tabActivo={tabActivo} />
        <div class="modal-body">
          <ConfigAtajosTab activo={tabActivo === 'tab-atajos'} />
          <ConfigAudioTab activo={tabActivo === 'tab-karaoke'} />
          <ConfigEstiloTab activo={tabActivo === 'tab-estilo'} />
          <ConfigRendimientoTab activo={tabActivo === 'tab-rendimiento'} />
          <ConfigIdiomaTab activo={tabActivo === 'tab-idioma'} />
        </div>
        <ConfigFooter />
      </div>
    </div>
  );
}
