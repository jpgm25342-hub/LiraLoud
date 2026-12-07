import { DuckingFlotantePanel } from './DuckingFlotantePanel';
import { SubrayadorExtraccionesModal } from './SubrayadorExtraccionesModal';
import { ZenPanelMenu } from './ZenPanelMenu';
import { ZenPanelVoz } from './ZenPanelVoz';

export function ZenYHerramientasPaneles() {
  return (
    <>
      <SubrayadorExtraccionesModal />
      <DuckingFlotantePanel />
      <ZenPanelVoz />
      <ZenPanelMenu />
    </>
  );
}
