import type { DiccionarioData, SeccionDiccionario, TerminoDiccionario } from '../../types/bridge';
import type {
  ClaseLogCarga,
  ResultadoNormalizacionDiccionario,
  ResultadoProgresoInterpolado,
} from './types';

export function clasificarClaseLogCarga(mensaje: string): ClaseLogCarga {
  const texto = String(mensaje ?? '');
  if (texto.includes('Error') || texto.includes('❌')) return 'log-error';
  if (texto.includes('¡Todos') || texto.includes('éxito')) return 'log-exito';
  if (texto.includes('Cargando')) return 'log-cargando';
  return 'log-info';
}

export function calcularPrecargaHojasSegura(valor: number): number {
  if (!Number.isFinite(valor)) return 2;
  return Math.max(0, Math.min(5, Math.trunc(valor)));
}

function normalizarTermino(
  termino: TerminoDiccionario | string
): { valor: TerminoDiccionario; modificado: boolean } {
  if (typeof termino === 'string') {
    return { valor: { val: termino, on: true }, modificado: true };
  }
  return { valor: { ...termino }, modificado: false };
}

function normalizarSeccionDiccionario(
  seccion: SeccionDiccionario | undefined
): { seccionNorm: SeccionDiccionario; huboCambios: boolean } {
  const origenTerms = seccion?.terms ?? {};
  const terms: Record<string, TerminoDiccionario> = {};
  let huboCambios = false;
  for (const clave of Object.keys(origenTerms)) {
    const res = normalizarTermino(origenTerms[clave]);
    terms[clave] = res.valor;
    if (res.modificado) huboCambios = true;
  }
  return {
    seccionNorm: { ...seccion, active: seccion?.active ?? true, terms },
    huboCambios,
  };
}

export function normalizarDiccionarioLegacy(
  db: DiccionarioData | null | undefined
): ResultadoNormalizacionDiccionario {
  if (!db || typeof db !== 'object') {
    return { normalizado: { General: { active: true, terms: {} } }, huboCambios: false };
  }
  const claves = Object.keys(db);
  if (claves.length === 0) {
    return { normalizado: { General: { active: true, terms: {} } }, huboCambios: false };
  }
  const normalizado: DiccionarioData = {};
  let huboCambios = false;
  for (const sec of claves) {
    const res = normalizarSeccionDiccionario(db[sec]);
    normalizado[sec] = res.seccionNorm;
    if (res.huboCambios) huboCambios = true;
  }
  return { normalizado, huboCambios };
}

export function calcularProgresoVisualInterpolado(
  progresoActual: number,
  incrementoPorPaso: number,
  paso: number,
  total: number,
  ruidoAleatorio = 0
): ResultadoProgresoInterpolado {
  const progresoSiguiente = progresoActual + incrementoPorPaso;
  let visualRealista = progresoSiguiente + ruidoAleatorio;
  if (visualRealista > 99.1 && paso < total) {
    visualRealista = 99.1;
  }
  if (visualRealista < 0) {
    visualRealista = 0;
  }
  return { progresoSiguiente, visualRealista };
}

export function calcularNuevoTamanoLetra(actual: number, deltaY: number): number {
  const base = Number.isFinite(actual) ? actual : 14;
  const paso = deltaY < 0 ? 2 : -2;
  return Math.max(10, Math.min(60, base + paso));
}

export function calcularNuevoZoomRueda(zoomActual: number, deltaY: number): number {
  const base = Number.isFinite(zoomActual) && zoomActual > 0 ? zoomActual : 1;
  const delta = deltaY < 0 ? 10 : -10;
  return Math.max(50, Math.min(250, Math.round(base * 100 + delta)));
}
