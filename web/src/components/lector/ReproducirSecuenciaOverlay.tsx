import { useEffect } from 'preact/hooks';
import { useStore } from '@nanostores/preact';
import {
  $secuenciaVinietas,
  alternarPausaSecuencia,
  cerrarSecuenciaVinietas,
  iniciarSecuenciaVinietas,
  irEscenaAnterior,
  irEscenaSiguiente,
} from '../../engines/audio/secuenciaVinietasEngine';
import { registrarManejadorSecuencia } from '../../engines/audio/secuenciaVinietasTrigger';

function manejarTeclaSecuencia(e: KeyboardEvent): void {
  if (e.key === 'Escape') {
    e.preventDefault();
    cerrarSecuenciaVinietas();
  } else if (e.key === 'ArrowLeft') {
    e.preventDefault();
    irEscenaAnterior();
  } else if (e.key === 'ArrowRight') {
    e.preventDefault();
    irEscenaSiguiente();
  } else if (e.key === ' ') {
    e.preventDefault();
    alternarPausaSecuencia();
  }
}

function obtenerTextoEscena(tieneTexto: boolean, texto: string | undefined): string {
  return tieneTexto && texto ? texto : '';
}

export function ReproducirSecuenciaOverlay() {
  const state = useStore($secuenciaVinietas);

  useEffect(() => {
    registrarManejadorSecuencia(iniciarSecuenciaVinietas);
    return () => registrarManejadorSecuencia(null);
  }, []);

  useEffect(() => {
    if (!state.activo) return;
    window.addEventListener('keydown', manejarTeclaSecuencia);
    return () => window.removeEventListener('keydown', manejarTeclaSecuencia);
  }, [state.activo]);

  if (!state.activo) return null;

  const escenaActual = state.escenas[state.indiceEscena];
  const tieneTexto = Boolean(escenaActual?.tiene_texto);
  const textoVisible = obtenerTextoEscena(tieneTexto, state.textoMostrado || escenaActual?.texto);

  return (
    <div
      id="secuencia-vinietas-overlay"
      class="secuencia-vinietas-overlay"
      role="dialog"
      aria-modal="true"
      aria-label="Reproducir secuencia de viñetas"
      data-activo={String(state.activo)}
      data-pagina={String(state.numPagina)}
      data-escena={String(state.indiceEscena)}
      data-total-escenas={String(state.escenas.length)}
      data-tiene-texto={String(tieneTexto)}
      data-espera-silencio-ms={String(state.esperaSilencioMs)}
      data-estado={state.estado}
    >
      <div class="secuencia-vinietas-stage">
        {state.cargando && !state.recorteUrl && (
          <div class="secuencia-vinietas-estado">Cargando viñeta…</div>
        )}
        {state.error && <div class="secuencia-vinietas-error">{state.error}</div>}
        {state.recorteUrl && (
          <img
            key={`${state.numPagina}-${state.indiceEscena}`}
            id="secuencia-vinietas-img"
            class="secuencia-vinietas-img"
            src={state.recorteUrl}
            alt={`Viñeta ${state.indiceEscena + 1}`}
          />
        )}
      </div>

      {textoVisible && (
        <div id="secuencia-vinietas-texto" class="secuencia-vinietas-texto">
          {textoVisible}
        </div>
      )}

      <div class="secuencia-vinietas-controles">
        <span class="secuencia-vinietas-badge">
          Escena {state.indiceEscena + 1} / {Math.max(1, state.escenas.length)} · Pág.{' '}
          {state.numPagina + 1} / {Math.max(1, state.totalPaginas)}
        </span>
        <button
          id="btn-secuencia-prev"
          type="button"
          class="secuencia-btn"
          onClick={irEscenaAnterior}
          title="Viñeta anterior (←)"
        >
          ◀ Anterior
        </button>
        <button
          id="btn-secuencia-pausa"
          type="button"
          class="secuencia-btn"
          onClick={alternarPausaSecuencia}
          title="Pausar / Reanudar (Espacio)"
        >
          {state.pausado ? '▶ Reanudar' : '⏸ Pausar'}
        </button>
        <button
          id="btn-secuencia-next"
          type="button"
          class="secuencia-btn"
          onClick={irEscenaSiguiente}
          title="Siguiente viñeta (→)"
        >
          Siguiente ▶
        </button>
        <button
          id="btn-secuencia-cerrar"
          type="button"
          class="secuencia-btn secuencia-btn-cerrar"
          onClick={cerrarSecuenciaVinietas}
          title="Salir (Esc)"
        >
          ✕ Salir
        </button>
      </div>
    </div>
  );
}
