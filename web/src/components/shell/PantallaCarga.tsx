export function PantallaCarga() {
  return (
    <div
      id="pantalla-carga"
      className="overlay-bloqueante"
      style="display: flex; flex-direction: column; background-color: var(--ui-canvas); z-index: 2147483647 !important; position: fixed; top: 0; left: 0; width: 100vw; height: 100vh;"
    >
      <div className="spinner-carga" />
      <h2 data-i18n="carga-titulo" style="color: var(--ui-ink); font-weight: bold; margin-top: 25px; letter-spacing: 1px;">
        Sincronizando LiraLoud...
      </h2>
      <div style="margin-top: 20px; background: var(--ui-card); padding: 10px 15px; border-radius: 4px; border-left: 3px solid var(--ui-accent-warm); width: 320px;">
        <p id="txt-paso-carga" data-i18n="carga-init-dom" style="color: var(--ui-ink-muted); font-size: 12px; margin: 0; font-family: monospace;">
          Inicializando DOM...
        </p>
      </div>
    </div>
  );
}
