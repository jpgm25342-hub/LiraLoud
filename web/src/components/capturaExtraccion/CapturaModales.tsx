import { CapturaGuardarModal } from './CapturaGuardarModal';
import { CapturaVerModal } from './CapturaVerModal';
import { MenuContextualVisor } from './MenuContextualVisor';

export function CapturaModales() {
  return (
    <>
      <MenuContextualVisor />
      <CapturaGuardarModal />
      <CapturaVerModal />
    </>
  );
}
