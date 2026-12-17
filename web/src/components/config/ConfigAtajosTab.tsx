import { useStore } from '@nanostores/preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { aplicarTraduccionesLegacy } from '../../core/runtime/configRuntime';
import { traducirTextoLegacy } from '../../core/runtime/uiRuntimeOps';
import { ATAJOS_CATALOGO } from './configAtajosCatalogo';
import {
  formatearTecla,
  iniciarEscuchaAtajo,
  restablecerAtajosBase,
} from './configAtajosStore';
import { AtajoIcono } from './ConfigAtajosIconos';
import { $atajoEscuchando, $atajoPreviewTeclas, $atajos } from './configState';

export interface ConfigAtajosTabProps {
  soloContenido?: boolean;
  activo?: boolean;
}

function resolverNombreAccion(i18nKey: string, fallback: string): string {
  const trad = traducirTextoLegacy(i18nKey, i18nKey);
  return trad !== i18nKey ? trad : fallback;
}

export function ConfigAtajosTab({
  soloContenido = false,
  activo = true,
}: ConfigAtajosTabProps) {
  const mapa = useStore($atajos);
  const escuchando = useStore($atajoEscuchando);
  const previewTeclas = useStore($atajoPreviewTeclas);
  const rootRef = useRef<HTMLDivElement>(null);
  const [, setIdiomaTick] = useState(0);

  useEffect(() => {
    if (rootRef.current) aplicarTraduccionesLegacy(rootRef.current);
    const onIdioma = () => setIdiomaTick((n) => n + 1);
    window.addEventListener('lira:idioma-cambiado', onIdioma);
    return () => window.removeEventListener('lira:idioma-cambiado', onIdioma);
  }, []);

  const contenido = (
    <>
      <div id="listaAtajos" data-v3-atajos="true">
        {ATAJOS_CATALOGO.map((item) => {
          const enEscucha = escuchando === item.id;
          const combo = mapa[item.id] ?? item.defaultCombo;
          const textoBtn = enEscucha
            ? previewTeclas || 'Presiona teclas...'
            : formatearTecla(combo);

          return (
            <div key={item.id} class="atajo-row">
              <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <AtajoIcono accion={item.id} />
                <span style={{ lineHeight: '1.2' }}>
                  {resolverNombreAccion(item.i18nKey, item.fallbackNombre)}
                </span>
              </span>
              <button
                type="button"
                class={enEscucha ? 'btn-binder escuchando' : 'btn-binder'}
                data-accion={item.id}
                onClick={() => iniciarEscuchaAtajo(item.id)}
              >
                {textoBtn}
              </button>
            </div>
          );
        })}
      </div>
      <div
        class="control-group"
        style={{ marginTop: '25px', borderTop: '1px solid var(--ui-divider)', paddingTop: '15px' }}
      >
        <button
          type="button"
          id="btn-reset"
          class="btn-reset-sector"
          onClick={() => void restablecerAtajosBase()}
        >
          <span data-i18n="btn-reset-teclas">RESTABLECER MAPEO DE TECLAS</span>
        </button>
      </div>
    </>
  );

  if (soloContenido) {
    return (
      <div ref={rootRef} data-v3-tab="atajos">
        {contenido}
      </div>
    );
  }

  return (
    <div
      ref={rootRef}
      id="tab-atajos"
      class={activo ? 'tab-content active' : 'tab-content'}
      style={{ display: activo ? 'block' : 'none' }}
      data-v3-tab="atajos"
    >
      {contenido}
    </div>
  );
}