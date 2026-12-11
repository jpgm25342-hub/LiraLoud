import {
  invocarServicioBootstrap,
  leerEstadoBootstrapRuntime,
} from '../runtime/bootstrapRuntime';

const CONTROLES_AJUSTE_RAPIDO: ReadonlyArray<string> = [
  'color-resaltado',
  'rng-pad-karaoke',
  'color-guia-oracion',
  'rng-pad-guia',
  'rng-recorte-pdf',
  'rng-zoom-pdf',
  'chk-llenado-fluido',
  'chk-seguimiento',
  'chk-paren',
  'chk-corch',
  'chk-llaves',
  'chk-urls',
  'rng-velocidad',
  'num-velocidad',
  'rng-tono',
  'num-tono',
  'rng-pausa',
  'num-pausa',
  'rng-volumen-master',
  'num-volumen-master',
  'chk-teatro-global',
];

function sincronizarControlAudio(id: string, el: HTMLElement): void {
  if (id.includes('velocidad')) invocarServicioBootstrap('sincronizarInput', 'velocidad');
  else if (id.includes('tono')) invocarServicioBootstrap('sincronizarInput', 'tono');
  else if (id.includes('pausa')) invocarServicioBootstrap('sincronizarInput', 'pausa');
  else if (id.includes('volumen') && el instanceof HTMLInputElement) {
    invocarServicioBootstrap('sincronizarVolumen', el.value);
  }
}

function cerrarCombosSiClickExterno(e: MouseEvent): void {
  if (typeof document === 'undefined') return;
  const target = e.target;
  if (!(target instanceof Element)) return;
  if (
    target.closest('.opcion-combo') ||
    target.id.includes('busqueda-') ||
    target.closest('option')
  ) {
    return;
  }
  const idio = document.getElementById('modal-filtro-idioma');
  const voz = document.getElementById('modal-voz');
  if (idio) idio.style.display = 'none';
  if (voz) voz.style.display = 'none';
}

export function vincularEventosBootstrap(
  guardarTodosAjustes: (forceRamReload?: boolean) => Promise<void>,
  signal: AbortSignal
): void {
  if (typeof document !== 'undefined') {
    for (const id of CONTROLES_AJUSTE_RAPIDO) {
      const el = document.getElementById(id);
      if (!el) continue;
      el.addEventListener(
        'change',
        () => {
          sincronizarControlAudio(id, el);
          void guardarTodosAjustes();
          invocarServicioBootstrap('dibujar');
        },
        { signal }
      );
    }

    document.addEventListener('mousedown', cerrarCombosSiClickExterno, { signal });
  }

  if (typeof window !== 'undefined') {
    window.addEventListener(
      'beforeunload',
      () => {
        if (leerEstadoBootstrapRuntime().rutaPDFActual) {
          invocarServicioBootstrap('guardarEstadoPaginaActual');
        }
      },
      { signal }
    );
  }
}
