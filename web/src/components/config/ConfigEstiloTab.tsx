import { useEffect, useRef } from 'preact/hooks';
import { aplicarTraduccionesLegacy } from '../../compat/configLegacyHelpers';
import { ConfigEstiloKaraokeSubCard } from './ConfigEstiloKaraokeSubCard';
import { ConfigEstiloPdfCard } from './ConfigEstiloPdfCard';
import { ConfigEstiloTemaZenCard } from './ConfigEstiloTemaZenCard';

export interface ConfigEstiloTabProps {
  soloContenido?: boolean;
  activo?: boolean;
}

export function ConfigEstiloTab({
  soloContenido = false,
  activo = false,
}: ConfigEstiloTabProps) {
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (rootRef.current) aplicarTraduccionesLegacy(rootRef.current);
  }, []);

  const contenido = (
    <>
      <ConfigEstiloTemaZenCard />
      <ConfigEstiloKaraokeSubCard />
      <ConfigEstiloPdfCard />
    </>
  );

  if (soloContenido) {
    return (
      <div ref={rootRef} data-v3-tab="estilo">
        {contenido}
      </div>
    );
  }

  return (
    <div
      ref={rootRef}
      id="tab-estilo"
      class={activo ? 'tab-content active' : 'tab-content'}
      style={{ display: activo ? 'block' : 'none' }}
      data-v3-tab="estilo"
    >
      {contenido}
    </div>
  );
}
