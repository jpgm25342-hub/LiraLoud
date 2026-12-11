import type { EelBridge } from '../../types/bridge';

export interface ZenModeBridgeCallbacks {
  toggleModoZen: (isActive: boolean) => void;
  toggleZenVoz: () => void;
  toggleZenMenu: (forceClose?: boolean) => void;
  sincronizarTraduccionDesdeZen: (checked: boolean) => void;
  sincronizarSelectTraduccion: (tipo: string, valor: string) => void;
  cerrarOtrasFuncionesPrincipales: (excepto?: string) => void;
  toggleEtiquetasZen: (mostrar: boolean) => void;
  toggleUnirSoloLecturaZen: (unir: boolean) => void;
}

export interface ZenLegacyWindowView extends Partial<ZenModeBridgeCallbacks> {
  eel?: Partial<EelBridge>;
  safeCheck?: (id: string, val: boolean) => void;
  safeUI?: (id: string, val: string | number) => void;
  guardarTodosAjustes?: (forceRamReload?: boolean) => Promise<void> | void;
  actualizarFiltrosSnapshot?: (resegmentar?: boolean) => Promise<void> | void;
  aplicarZoomDinamico?: (valor: number | string) => number;
  nivelZoomPDF?: number;
  modoMoverElementosActivo?: boolean;
  toggleModoMoverElementos?: (activo?: boolean) => void;
  sincronizarIndicadorTeatroZen?: () => void;
  actualizarVisibilidadBtnTraduccion?: () => void;
  cerrarTeatro?: () => void;
  cerrarDiccionario?: () => void;
  cerrarModalTraduccion?: () => void;
  cerrarModalIA?: () => void;
  cerrarModalNotas?: () => void;
  cerrarPanelNotaRapida?: () => void;
  cerrarPanelSubrayados?: () => void;
  aplicarFiltrosSubrayados?: () => void;
  limpiarFiltrosSubrayados?: () => void;
}
