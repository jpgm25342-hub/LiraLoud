import {
  agregarCorteVHerramientasLegacy,
  cambiarPaginaHerramientasLegacy,
  toggleModoBorradorHerramientasLegacy,
  toggleModoSubrayadorHerramientasLegacy,
} from '../../../core/runtime/herramientasRuntime';
import { irAPaginaDirectaBuscadorLegacy } from '../../../core/runtime/buscadorOcrRuntime';
import { invocarFuncionWindowPorNombre } from '../../../core/runtime/uiRuntimeOps';
import {
  invocarActualizarFiltrosZenLegacy,
  invocarGuardarAjustesZenLegacy,
} from '../../../core/runtime/zenRuntime';
import {
  alternarDireccionComicUI,
  establecerModoLecturaUI,
  siguienteModoLectura,
} from '../../../engines/audio/karaokeControles';
import { detenerLectura } from '../../../engines/audio';
import {
  activarModoCuadroTexto,
  toggleModoFiguras,
  toggleModoMoverElementos,
} from '../../../engines/herramientas';
import { inicializarMotorSubrayador } from '../../../engines/subrayador';
import { toggleModoRecorteExtraccion } from '../../capturaExtraccion';
import { toggleAutoLayoutClic } from '../../ocr';

export type HerramientaId =
  | 'subrayador'
  | 'borrador'
  | 'editor'
  | 'cuadro'
  | 'mover'
  | 'figuras'
  | 'recorte'
  | 'gestor';

interface AccionHerramienta {
  ejecutar: () => void;
  guardar: boolean;
}

export function guardarAjustes(): void {
  void invocarGuardarAjustesZenLegacy();
}

export function cerrarEdicionZen(): void {
  const detalles = document.getElementById('zen-details-edicion-bar');
  if (detalles instanceof HTMLDetailsElement) detalles.open = false;
}

const ACCIONES_HERRAMIENTA: Readonly<Record<HerramientaId, AccionHerramienta>> = {
  subrayador: { ejecutar: toggleModoSubrayadorHerramientasLegacy, guardar: true },
  borrador: { ejecutar: toggleModoBorradorHerramientasLegacy, guardar: true },
  editor: { ejecutar: () => invocarFuncionWindowPorNombre('toggleModoEditorTexto'), guardar: true },
  cuadro: { ejecutar: () => activarModoCuadroTexto(), guardar: true },
  mover: { ejecutar: () => toggleModoMoverElementos(), guardar: true },
  figuras: { ejecutar: () => toggleModoFiguras(), guardar: false },
  recorte: { ejecutar: () => toggleModoRecorteExtraccion(), guardar: false },
  gestor: { ejecutar: () => invocarFuncionWindowPorNombre('mostrarPanelSubrayados'), guardar: false },
};

export function ejecutarHerramienta(id: HerramientaId, cerrarZen = false): void {
  const accion = ACCIONES_HERRAMIENTA[id];
  accion.ejecutar();
  if (accion.guardar) guardarAjustes();
  if (cerrarZen) cerrarEdicionZen();
}

export function elegirColorSubrayado(color: string, cerrarZen = false): void {
  inicializarMotorSubrayador().callbacks.setSubrayadoColor(color);
  if (cerrarZen) cerrarEdicionZen();
}

export function alternarPaletaColores(): void {
  const paleta = document.getElementById('color-palette');
  if (!paleta) return;
  paleta.classList.toggle('hidden');
  if (paleta.style.display === 'none') paleta.style.display = '';
}

export function alternarSoloLectura(): void {
  const siguiente = siguienteModoLectura();
  establecerModoLecturaUI(siguiente, {
    silencioso: false,
    persistirPreferencia: siguiente !== 'comic',
    detenerLecturaFn: detenerLectura,
  });
  guardarAjustes();
}

export function alternarDireccionComic(): void {
  alternarDireccionComicUI(detenerLectura);
}

export function irAPagina(delta: number): void {
  cambiarPaginaHerramientasLegacy(delta);
}

export function irAPaginaDirecta(): void {
  irAPaginaDirectaBuscadorLegacy();
}

export function agregarCorteV(): void {
  agregarCorteVHerramientasLegacy();
}

export function quitarCorteV(): void {
  invocarFuncionWindowPorNombre('quitarCorteV');
}

export function restablecerLimitesH(): void {
  invocarFuncionWindowPorNombre('restablecerLimitesHorizontales');
}

export function clicAutoLayout(ev: MouseEvent): void {
  if (ev.ctrlKey || ev.shiftKey) toggleAutoLayoutClic();
  else invocarFuncionWindowPorNombre('autoDetectarLayoutActual');
}

export function menuContextualAutoLayout(ev: MouseEvent): void {
  ev.preventDefault();
  toggleAutoLayoutClic();
}

export function cambiarFiltro(resegmentar: boolean): void {
  if (resegmentar) void invocarActualizarFiltrosZenLegacy(false);
  guardarAjustes();
}

export function cambiarSangriaMain(marcado: boolean): void {
  const chkConfig = document.getElementById('chk-detectar-sangria');
  if (chkConfig instanceof HTMLInputElement) chkConfig.checked = marcado;
  void invocarGuardarAjustesZenLegacy(true).then(() => invocarActualizarFiltrosZenLegacy(true));
}
