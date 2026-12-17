import { useEffect, useRef } from 'preact/hooks';
import { aplicarTraduccionesLegacy } from '../../core/runtime/configRuntime';
import { restablecerAudioBase } from './configAudioTabStore';
import { ConfigAudioDuckingCard } from './ConfigAudioDuckingCard';
import { ConfigAudioEqCard } from './ConfigAudioEqCard';
import { ConfigAudioLecturaTradCard } from './ConfigAudioLecturaTradCard';
import { ConfigAudioMicrofonoCard } from './ConfigAudioMicrofonoCard';
import { ConfigPocketCloneCard } from './ConfigPocketCloneCard';
import { ConfigVoiceLabCard } from './ConfigVoiceLabCard';

export interface ConfigAudioTabProps {
  soloContenido?: boolean;
  activo?: boolean;
}

export function ConfigAudioTab({
  soloContenido = false,
  activo = false,
}: ConfigAudioTabProps) {
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (rootRef.current) aplicarTraduccionesLegacy(rootRef.current);
  }, []);

  const contenido = (
    <>
      <ConfigAudioEqCard />
      <ConfigAudioDuckingCard />
      <ConfigAudioMicrofonoCard />
      <ConfigAudioLecturaTradCard />
      <ConfigPocketCloneCard />
      <ConfigVoiceLabCard />
      <div class="control-group" style={{ marginTop: '25px', borderTop: '1px solid var(--ui-divider)', paddingTop: '15px' }}>
        <button type="button" class="btn-reset-sector" onClick={() => void restablecerAudioBase()}>
          <span data-i18n="lbl-reset-audio">RESTABLECER VALORES DE AUDIO</span>
        </button>
      </div>
    </>
  );

  if (soloContenido) {
    return (
      <div ref={rootRef} data-v3-tab="audio">
        {contenido}
      </div>
    );
  }

  return (
    <div
      ref={rootRef}
      id="tab-karaoke"
      class={activo ? 'tab-content active' : 'tab-content'}
      style={{ display: activo ? 'block' : 'none' }}
      data-v3-tab="audio"
    >
      {contenido}
    </div>
  );
}