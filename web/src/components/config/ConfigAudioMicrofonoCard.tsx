import { useEffect, useState } from 'preact/hooks';
import {
  guardarMicrofonoSeleccionado,
  leerMicrofonoGuardado,
  listarMicrofonosDisponibles,
  type OpcionMicrofono,
} from '../../core/dialogos/selectorMicrofono';

export function ConfigAudioMicrofonoCard() {
  const [opciones, setOpciones] = useState<OpcionMicrofono[]>([]);
  const [seleccionado, setSeleccionado] = useState<string>(() => leerMicrofonoGuardado());

  useEffect(() => {
    let activo = true;
    void listarMicrofonosDisponibles().then((lista) => {
      if (!activo) return;
      setOpciones(lista);
    });
    return () => {
      activo = false;
    };
  }, []);

  const manejarCambio = (deviceId: string) => {
    setSeleccionado(deviceId);
    guardarMicrofonoSeleccionado(deviceId);
  };

  return (
    <div class="grupo-calibracion">
      <h4>
        <svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <rect x="9" y="2" width="6" height="11" rx="3" />
          <path d="M5 10v2a7 7 0 0 0 14 0v-2" />
          <line x1="12" y1="19" x2="12" y2="22" />
          <line x1="8" y1="22" x2="16" y2="22" />
        </svg>
        <span data-i18n="lbl-microfono-titulo">Micrófono</span>
      </h4>

      <div class="control-group">
        <div class="control-label">
          <span data-i18n="lbl-microfono-entrada">Micrófono de entrada</span>
        </div>
        <select
          id="sel-microfono-entrada"
          class="select-moderno"
          value={seleccionado}
          onChange={(e) => manejarCambio((e.currentTarget as HTMLSelectElement).value)}
        >
          <option value="" data-i18n="lbl-microfono-predeterminado">
            Predeterminado del sistema
          </option>
          {opciones.map((op) => (
            <option key={op.deviceId} value={op.deviceId}>
              {op.label}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}
