import { atom } from 'nanostores';
import { t } from '../../i18n';
import {
  debeMostrarModalActualizacion,
  normalizarRespuestaActualizacion,
  type InfoActualizacionApp,
} from './actualizadorPure';

export type FaseActualizacion =
  | 'idle'
  | 'disponible'
  | 'descargando'
  | 'listo_reiniciar'
  | 'error';

export interface EstadoActualizadorModal {
  abierto: boolean;
  fase: FaseActualizacion;
  info: InfoActualizacionApp | null;
  progreso: number;
  bytesDescargados: number;
  bytesTotal: number;
  errorMsg: string;
  sha256Verificado: boolean;
}

const STORAGE_KEY_SKIPPED = 'liraloud_update_skipped_version';

export const $actualizadorModal = atom<EstadoActualizadorModal>({
  abierto: false,
  fase: 'idle',
  info: null,
  progreso: 0,
  bytesDescargados: 0,
  bytesTotal: 0,
  errorMsg: '',
  sha256Verificado: false,
});

interface EelActualizadorBridge {
  buscar_actualizacion_app?: (manual: boolean) => () => Promise<unknown>;
  obtener_estado_descarga_actualizacion?: () => () => Promise<{
    progreso?: number;
    bytes_descargados?: number;
    bytes_total?: number;
  }>;
  descargar_e_instalar_actualizacion_rpc?: (
    assetUrl: string,
    assetNombre: string,
    sha256Url: string
  ) => () => Promise<{
    ok?: boolean;
    instalador_iniciado?: boolean;
    sha256_verificado?: boolean;
    motivo?: string;
  }>;
  abrir_url_actualizacion_externa?: (url: string) => () => Promise<unknown>;
}

function getEel(): EelActualizadorBridge | undefined {
  return (window as { eel?: EelActualizadorBridge }).eel;
}

function notificarToast(msg: string, tipo: 'exito' | 'advertencia' | 'error' | 'info'): void {
  const fn = (window as { mostrarNotificacionToast?: (m: string, tp?: string) => void })
    .mostrarNotificacionToast;
  if (typeof fn === 'function') {
    fn(msg, tipo);
  }
}

function leerVersionOmitida(): string {
  try {
    return localStorage.getItem(STORAGE_KEY_SKIPPED) || '';
  } catch {
    return '';
  }
}

function guardarVersionOmitida(version: string): void {
  try {
    if (version) {
      localStorage.setItem(STORAGE_KEY_SKIPPED, version);
    }
  } catch {
    // Ignore storage errors
  }
}

export async function verificarActualizacionApp(
  opciones: { manual?: boolean } = {}
): Promise<void> {
  const esManual = Boolean(opciones.manual);
  const rpc = getEel()?.buscar_actualizacion_app;
  if (typeof rpc !== 'function') {
    if (esManual) {
      notificarToast(
        t('upd-err-conexion', 'No se pudo comprobar si hay actualizaciones. Revisa tu conexión.'),
        'error'
      );
    }
    return;
  }

  try {
    const raw = await rpc(esManual)();
    const info = normalizarRespuestaActualizacion(raw);
    if (!info) {
      if (esManual) {
        notificarToast(
          t('upd-err-conexion', 'No se pudo comprobar si hay actualizaciones. Revisa tu conexión.'),
          'error'
        );
      }
      return;
    }

    if (info.motivo === 'privacidad') {
      if (esManual) {
        notificarToast(
          t(
            'upd-err-privacidad',
            'Modo de privacidad estricta activo: búsqueda de actualizaciones bloqueada.'
          ),
          'advertencia'
        );
      }
      return;
    }

    if (!info.ok) {
      if (esManual) {
        notificarToast(
          t('upd-err-conexion', 'No se pudo comprobar si hay actualizaciones. Revisa tu conexión.'),
          'error'
        );
      }
      return;
    }

    if (!info.hay_actualizacion) {
      if (esManual) {
        notificarToast(
          t('upd-estado-actualizado', 'Ya tienes la última versión (v{version}).', {
            version: info.version_actual || '2.2.0',
          }),
          'exito'
        );
      }
      return;
    }

    const versionOmitida = leerVersionOmitida();
    if (debeMostrarModalActualizacion(info, versionOmitida, esManual)) {
      $actualizadorModal.set({
        abierto: true,
        fase: 'disponible',
        info,
        progreso: 0,
        bytesDescargados: 0,
        bytesTotal: info.asset_tamano || 0,
        errorMsg: '',
        sha256Verificado: false,
      });
    }
  } catch {
    if (esManual) {
      notificarToast(
        t('upd-err-conexion', 'No se pudo comprobar si hay actualizaciones. Revisa tu conexión.'),
        'error'
      );
    }
  }
}

export async function iniciarDescargaActualizacion(): Promise<void> {
  const actual = $actualizadorModal.get();
  const info = actual.info;
  if (!info || actual.fase === 'descargando') return;

  if (!info.asset_url) {
    abrirReleaseEnGithub();
    return;
  }

  const descargarRpc = getEel()?.descargar_e_instalar_actualizacion_rpc;
  if (typeof descargarRpc !== 'function') {
    abrirReleaseEnGithub();
    return;
  }

  $actualizadorModal.set({
    ...actual,
    fase: 'descargando',
    progreso: 0,
    bytesDescargados: 0,
    bytesTotal: info.asset_tamano || 0,
    errorMsg: '',
    sha256Verificado: false,
  });

  const estadoRpc = getEel()?.obtener_estado_descarga_actualizacion;
  const pollId = window.setInterval(async () => {
    if (typeof estadoRpc !== 'function') return;
    try {
      const est = await estadoRpc()();
      if (!est) return;
      const prev = $actualizadorModal.get();
      if (prev.fase !== 'descargando') return;
      $actualizadorModal.set({
        ...prev,
        progreso: typeof est.progreso === 'number' ? est.progreso : prev.progreso,
        bytesDescargados:
          typeof est.bytes_descargados === 'number' ? est.bytes_descargados : prev.bytesDescargados,
        bytesTotal: typeof est.bytes_total === 'number' ? est.bytes_total : prev.bytesTotal,
      });
    } catch {
      // Ignore polling error
    }
  }, 350);

  try {
    const res = await descargarRpc(
      info.asset_url,
      info.asset_nombre || 'LiraLoud_Setup.exe',
      info.sha256_url || ''
    )();
    const prev = $actualizadorModal.get();
    if (res?.ok && res?.instalador_iniciado) {
      $actualizadorModal.set({
        ...prev,
        fase: 'listo_reiniciar',
        progreso: 100,
        sha256Verificado: Boolean(res.sha256_verificado),
        errorMsg: '',
      });
    } else if (res?.motivo === 'sha256_mismatch') {
      $actualizadorModal.set({
        ...prev,
        fase: 'error',
        errorMsg: t(
          'upd-err-sha256',
          'La verificación de integridad SHA-256 falló. El archivo fue eliminado por seguridad.'
        ),
      });
    } else {
      $actualizadorModal.set({
        ...prev,
        fase: 'error',
        errorMsg: t(
          'upd-err-descarga',
          'Error al descargar el instalador. Puedes descargarlo manualmente desde GitHub.'
        ),
      });
    }
  } catch {
    const prev = $actualizadorModal.get();
    $actualizadorModal.set({
      ...prev,
      fase: 'error',
      errorMsg: t(
        'upd-err-descarga',
        'Error al descargar el instalador. Puedes descargarlo manualmente desde GitHub.'
      ),
    });
  } finally {
    window.clearInterval(pollId);
  }
}

export function cerrarAppParaActualizar(): void {
  window.close();
}

export function omitirVersionActualizacion(): void {
  const actual = $actualizadorModal.get();
  if (actual.info?.version_nueva) {
    guardarVersionOmitida(actual.info.version_nueva);
  }
  $actualizadorModal.set({
    ...actual,
    abierto: false,
  });
}

export function abrirReleaseEnGithub(): void {
  const actual = $actualizadorModal.get();
  const url =
    actual.info?.url_release || 'https://github.com/jpgm25342-hub/LiraLoud/releases/latest';
  const rpc = getEel()?.abrir_url_actualizacion_externa;
  if (typeof rpc === 'function') {
    void rpc(url)();
  } else {
    window.open(url, '_blank', 'noopener,noreferrer');
  }
}

export function cerrarModalActualizacion(): void {
  const actual = $actualizadorModal.get();
  if (actual.fase === 'descargando') return;
  $actualizadorModal.set({
    ...actual,
    abierto: false,
  });
}
