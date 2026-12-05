import { useStore } from '@nanostores/preact';
import { useEffect, useRef } from 'preact/hooks';
import { LiraAIChatTab } from './LiraAIChatTab';
import { LiraAIConfigTab } from './LiraAIConfigTab';
import { LiraAIFuentesTab } from './LiraAIFuentesTab';
import { LiraAIHeader } from './LiraAIHeader';
import { LiraAISolicitudesTab } from './LiraAISolicitudesTab';
import { cerrarModalIA } from './liraAIOllamaTokensStore';
import { $liraAIAbierto, $tabIAActivo } from './liraAIState';

function restaurarFocoPrevio(prevEl: HTMLElement | null): void {
  if (!prevEl || !document.contains(prevEl)) return;
  try {
    prevEl.focus({ preventScroll: true });
  } catch {
    // Ignorar si ya no es enfocable
  }
}

function esOverlaySuperiorActivo(): boolean {
  const dialogActivo = document
    .getElementById('lira-dialog-overlay')
    ?.classList.contains('activo');
  const tiendaAbierta =
    document.getElementById('modal-tienda-ollama')?.style.display === 'flex';
  return Boolean(dialogActivo || tiendaAbierta);
}

function useLiraAIDialogLifecycle(abierto: boolean): void {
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
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (esOverlaySuperiorActivo()) return;
      e.preventDefault();
      cerrarModalIA();
    };
    document.addEventListener('keydown', onKeyDown, true);
    return () => document.removeEventListener('keydown', onKeyDown, true);
  }, [abierto]);
}

export function LiraAIModal() {
  const abierto = useStore($liraAIAbierto);
  const tabActivo = useStore($tabIAActivo);
  useLiraAIDialogLifecycle(abierto);

  return (
    <div
      id="modal-ia"
      data-testid="modal-ia"
      className="overlay-diccionario"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ia-modal-titulo-lbl"
      style={`display:${abierto ? 'flex' : 'none'};`}
    >
      <div id="panel-ia">
        <LiraAIHeader tabActivo={tabActivo} />

        <div className="cuerpo-ia">
          <LiraAIChatTab activo={tabActivo === 'chat'} />
          <LiraAISolicitudesTab activo={tabActivo === 'solicitudes'} />
          <LiraAIFuentesTab activo={tabActivo === 'fuentes'} />
          <LiraAIConfigTab activo={tabActivo === 'config'} />
        </div>
      </div>
    </div>
  );
}
