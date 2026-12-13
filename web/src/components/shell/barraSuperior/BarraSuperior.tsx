import { BarraNavegacion } from './BarraNavegacion';
import { BotonesGlobales } from './BotonesGlobales';
import { ControlesLectura } from './ControlesLectura';
import { FiltrosLectura } from './FiltrosLectura';
import { HerramientasEdicion } from './HerramientasEdicion';

export function BarraSuperior() {
  return (
    <div id="banner-container">
      <div className="fila-top">
        <BarraNavegacion />
        <HerramientasEdicion />
        <BotonesGlobales />
      </div>
      <ControlesLectura />
      <FiltrosLectura />
    </div>
  );
}
