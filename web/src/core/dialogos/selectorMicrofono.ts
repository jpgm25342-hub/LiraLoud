import { crearBotonDialogo, montarDialogoModalBase } from './dialogosDom';

const STORAGE_KEY_MICROFONO = 'lira_microfono_id';
const STORAGE_KEY_MICROFONO_CONFIRMADO = 'lira_microfono_confirmado';

export interface OpcionMicrofono {
  deviceId: string;
  label: string;
}

export function leerMicrofonoGuardado(): string {
  try {
    return localStorage.getItem(STORAGE_KEY_MICROFONO) ?? '';
  } catch {
    return '';
  }
}

export function guardarMicrofonoSeleccionado(deviceId: string): void {
  try {
    if (deviceId) {
      localStorage.setItem(STORAGE_KEY_MICROFONO, deviceId);
    } else {
      localStorage.removeItem(STORAGE_KEY_MICROFONO);
    }
    localStorage.setItem(STORAGE_KEY_MICROFONO_CONFIRMADO, '1');
  } catch {
    // Ignorar si localStorage no está disponible
  }
}

function estaMicrofonoConfirmado(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY_MICROFONO_CONFIRMADO) === '1';
  } catch {
    return false;
  }
}

function limpiarConfirmacionMicrofono(): void {
  try {
    localStorage.removeItem(STORAGE_KEY_MICROFONO_CONFIRMADO);
  } catch {
    // Ignorar
  }
}

async function desbloquearEtiquetasMicrofonos(): Promise<void> {
  if (!navigator.mediaDevices?.getUserMedia) return;
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    stream.getTracks().forEach((t) => t.stop());
  } catch {
    // Si el usuario rechaza o falla, enumerateDevices seguirá sin etiquetas
  }
}

export async function listarMicrofonosDisponibles(solicitarPermiso = false): Promise<OpcionMicrofono[]> {
  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.enumerateDevices) {
    return [];
  }
  try {
    let dispositivos = await navigator.mediaDevices.enumerateDevices();
    let entradas = dispositivos.filter((d) => d.kind === 'audioinput');
    const faltanEtiquetas = entradas.length === 0 || entradas.some((d) => !d.label.trim());
    if (solicitarPermiso && faltanEtiquetas) {
      await desbloquearEtiquetasMicrofonos();
      dispositivos = await navigator.mediaDevices.enumerateDevices();
      entradas = dispositivos.filter((d) => d.kind === 'audioinput');
    }
    return entradas.map((d, idx) => ({
      deviceId: d.deviceId,
      label: d.label.trim() || `Micrófono ${idx + 1}`,
    }));
  } catch {
    return [];
  }
}

function crearSelectorMicrofonoDOM(opciones: OpcionMicrofono[], seleccionado: string): {
  contenedor: HTMLDivElement;
  select: HTMLSelectElement;
} {
  const contenedor = document.createElement('div');
  contenedor.className = 'lira-dialog-mic-wrap';

  const label = document.createElement('label');
  label.className = 'lira-dialog-mic-label';
  label.htmlFor = 'lira-dialog-mic-select';
  label.textContent = 'Micrófono de entrada';

  const select = document.createElement('select');
  select.id = 'lira-dialog-mic-select';
  select.className = 'lira-dialog-select';

  const optDefault = document.createElement('option');
  optDefault.value = '';
  optDefault.textContent = 'Predeterminado del sistema';
  select.appendChild(optDefault);

  const idsVistos = new Set<string>();
  for (const op of opciones) {
    if (!op.deviceId || idsVistos.has(op.deviceId)) continue;
    idsVistos.add(op.deviceId);
    const option = document.createElement('option');
    option.value = op.deviceId;
    option.textContent = op.label;
    select.appendChild(option);
  }

  if (seleccionado && idsVistos.has(seleccionado)) {
    select.value = seleccionado;
  }

  contenedor.appendChild(label);
  contenedor.appendChild(select);
  return { contenedor, select };
}

function obtenerConstraintsMicrofono(deviceId: string): MediaStreamConstraints {
  return deviceId ? { audio: { deviceId: { exact: deviceId } } } : { audio: true };
}

/**
 * Muestra un diálogo con la estética global de LiraLoud la primera vez para elegir
 * el micrófono y lo marca como preestablecido. En usos posteriores reutiliza el
 * micrófono guardado sin volver a mostrar el popup.
 */
export async function solicitarStreamMicrofono(): Promise<MediaStream | null> {
  const guardado = leerMicrofonoGuardado();
  if (estaMicrofonoConfirmado()) {
    try {
      return await navigator.mediaDevices.getUserMedia(obtenerConstraintsMicrofono(guardado));
    } catch {
      limpiarConfirmacionMicrofono();
    }
  }

  const opciones = await listarMicrofonosDisponibles(true);
  const { contenedor, select } = crearSelectorMicrofonoDOM(opciones, guardado);

  const btnCancel = crearBotonDialogo('lira-dialog-cancel', 'lira-dialog-btn lira-dialog-btn-cancel', 'Cancelar');
  const btnOk = crearBotonDialogo('lira-dialog-ok', 'lira-dialog-btn lira-dialog-btn-ok', 'Aceptar');

  const deviceIdElegido = await montarDialogoModalBase<string | null>({
    clave: 'mic',
    texto: 'Selecciona el micrófono que deseas usar para grabar audio.',
    extraNode: contenedor,
    btnCancel,
    btnOk,
    valorCancel: null,
    onAccept: () => select.value,
    onEnter: () => select.value,
    onFocus: () => select.focus(),
  });

  if (deviceIdElegido === null) {
    return null;
  }

  guardarMicrofonoSeleccionado(deviceIdElegido);
  return navigator.mediaDevices.getUserMedia(obtenerConstraintsMicrofono(deviceIdElegido));
}
