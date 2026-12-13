export type ClaveIconoDialogo =
  | 'info'
  | 'advertencia'
  | 'error'
  | 'exito'
  | 'pregunta'
  | 'borrar'
  | 'guardar'
  | 'audio'
  | 'mic'
  | 'archivo'
  | 'teclado'
  | 'diccionario'
  | 'etiqueta'
  | 'teatro'
  | 'ia'
  | 'traduccion'
  | 'estilo'
  | 'buscar'
  | 'portapapeles'
  | 'reiniciar'
  | 'objetivo'
  | 'detener'
  | 'reloj'
  | 'editar'
  | 'graduacion'
  | 'descarga'
  | 'reproducir'
  | 'pausar'
  | 'rayo'
  | 'imagen'
  | 'prohibido'
  | 'idea'
  | 'cursor'
  | 'configuracion';

export interface ResultadoEmojiLimpio {
  texto: string;
  clave: ClaveIconoDialogo | null;
}

export interface ConfigDialogoModal<T> {
  clave: ClaveIconoDialogo;
  texto: string;
  extraNode?: HTMLElement;
  btnCancel?: HTMLButtonElement;
  btnOk: HTMLButtonElement;
  valorCancel: T;
  focusDelayMs?: number;
  onAccept: () => T;
  onEnter: () => T;
  onFocus: () => void;
}

export interface DialogosBridgeCallbacks {
  liraAlert: (msg: string, icono?: string, iconoTercerArg?: string) => Promise<void>;
  liraConfirm: (msg: string, icono?: string) => Promise<boolean>;
  liraPrompt: (
    msg: string,
    valorPorDefecto?: string,
    icono?: string
  ) => Promise<string | null>;
  mostrarToast: (mensaje: string, icono?: string, duracionMs?: number) => void;
  ICONOS_DIALOGO_SVG: Record<string, string>;
  obtenerIconoDialogoSVG: (iconoOClave?: string, extraClass?: string) => string;
  limpiarTextoEmoji: (texto: string) => ResultadoEmojiLimpio;
  escapeHtml: (str: unknown) => string;
}

export interface DialogosCoreAPI {
  liraAlert: (msg: string, icono?: string, iconoTercerArg?: string) => Promise<void>;
  liraConfirm: (msg: string, icono?: string) => Promise<boolean>;
  liraPrompt: (
    msg: string,
    valorPorDefecto?: string,
    icono?: string
  ) => Promise<string | null>;
  mostrarToast: (mensaje: string, icono?: string, duracionMs?: number) => void;
  obtenerIconoDialogoSVG: (iconoOClave?: string, extraClass?: string) => string;
  limpiarTextoEmoji: (texto: string) => ResultadoEmojiLimpio;
  escapeHtml: (str: unknown) => string;
  destroy: () => void;
  dispose: () => void;
}
