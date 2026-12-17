import { useEffect } from 'preact/hooks';
import { TraduccionProgresoModal } from './TraduccionProgresoModal';
import { TraduccionRangoModal } from './TraduccionRangoModal';
import { registrarCallbacksTraduccionDoc } from './traduccionDocStore';

export function TraduccionDocModales() {
  useEffect(() => {
    registrarCallbacksTraduccionDoc();
  }, []);

  return (
    <>
      <TraduccionRangoModal />
      <TraduccionProgresoModal />
    </>
  );
}
