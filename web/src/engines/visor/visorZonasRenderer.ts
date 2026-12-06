import { leerEstadoZonasVisor } from '../../compat/visorLegacyHelpers';

interface EstiloZonaExclusion {
  fondo: string; rayado: string; rayadoAncho: number;
  borde: string; bordeAncho: number; dash: number[];
  sombra: { color: string; blur: number } | null;
}

const ESTILOS_ZONA_EXCLUSION: Record<'temp' | 'hover' | 'normal', EstiloZonaExclusion> = {
  temp: {
    fondo: 'rgba(30, 41, 59, 0.22)', rayado: 'rgba(51, 65, 85, 0.60)', rayadoAncho: 1.3,
    borde: 'rgba(15, 23, 42, 0.95)', bordeAncho: 1.5, dash: [6, 4], sombra: null,
  },
  hover: {
    fondo: 'rgba(15, 23, 42, 0.28)', rayado: 'rgba(51, 65, 85, 0.70)', rayadoAncho: 1.6,
    borde: 'rgba(15, 23, 42, 1.0)', bordeAncho: 2.0, dash: [7, 3],
    sombra: { color: 'rgba(15, 23, 42, 0.40)', blur: 5 },
  },
  normal: {
    fondo: 'rgba(15, 23, 42, 0.16)', rayado: 'rgba(71, 85, 105, 0.45)', rayadoAncho: 1.3,
    borde: 'rgba(15, 23, 42, 0.85)', bordeAncho: 1.5, dash: [6, 4], sombra: null,
  },
};

const ESTILOS_BTN_TACHE = {
  hover: {
    radio: 9.5, sombraColor: 'rgba(239, 68, 68, 0.55)', sombraBlur: 8,
    fill: 'rgba(225, 29, 72, 0.96)', stroke: 'rgba(255, 255, 255, 0.90)',
    strokeW: 1.2, xColor: '#ffffff', xW: 1.8, arm: 3.5,
  },
  normal: {
    radio: 8.0, sombraColor: 'rgba(0, 0, 0, 0.40)', sombraBlur: 4,
    fill: 'rgba(15, 23, 42, 0.92)', stroke: 'rgba(255, 255, 255, 0.28)',
    strokeW: 1.0, xColor: 'rgba(226, 232, 240, 0.92)', xW: 1.5, arm: 2.8,
  },
};

function dibujarFondoYRayadoExclusion(
  ctx: CanvasRenderingContext2D, bx0: number, by0: number, bw: number, bh: number, estilo: EstiloZonaExclusion
): void {
  ctx.save();
  ctx.beginPath(); ctx.rect(bx0, by0, bw, bh); ctx.clip();
  ctx.fillStyle = estilo.fondo;
  ctx.fillRect(bx0, by0, bw, bh);
  ctx.strokeStyle = estilo.rayado;
  ctx.lineWidth = estilo.rayadoAncho;
  ctx.setLineDash([]);
  for (let lx = bx0 - bh; lx < bx0 + bw + 12; lx += 12) {
    ctx.beginPath(); ctx.moveTo(lx, by0 + bh); ctx.lineTo(lx + bh, by0); ctx.stroke();
  }
  ctx.restore();
}

function dibujarBordeExclusion(
  ctx: CanvasRenderingContext2D, bx0: number, by0: number, bw: number, bh: number, estilo: EstiloZonaExclusion
): void {
  ctx.save();
  if (estilo.sombra) { ctx.shadowColor = estilo.sombra.color; ctx.shadowBlur = estilo.sombra.blur; }
  ctx.strokeStyle = estilo.borde;
  ctx.lineWidth = estilo.bordeAncho;
  ctx.setLineDash(estilo.dash);
  ctx.strokeRect(bx0 + 0.5, by0 + 0.5, bw, bh);
  ctx.restore();
}

function dibujarManijasExclusion(
  ctx: CanvasRenderingContext2D, bx0: number, by0: number, bw: number, bh: number, esHoverRecuadro: boolean
): void {
  const hSize = esHoverRecuadro ? 6.5 : 5.5;
  const half = hSize / 2;
  const puntos: ReadonlyArray<readonly [number, number]> = [
    [bx0, by0], [bx0 + bw / 2, by0], [bx0 + bw, by0], [bx0 + bw, by0 + bh / 2],
    [bx0 + bw, by0 + bh], [bx0 + bw / 2, by0 + bh], [bx0, by0 + bh], [bx0, by0 + bh / 2],
  ];
  ctx.save();
  if (esHoverRecuadro) { ctx.shadowColor = 'rgba(0, 0, 0, 0.35)'; ctx.shadowBlur = 3; }
  ctx.fillStyle = esHoverRecuadro ? '#ffffff' : '#f8fafc';
  ctx.strokeStyle = esHoverRecuadro ? 'rgba(15, 23, 42, 0.95)' : 'rgba(15, 23, 42, 0.75)';
  ctx.lineWidth = esHoverRecuadro ? 1.3 : 1.1;
  for (const [hx, hy] of puntos) {
    ctx.fillRect(hx - half, hy - half, hSize, hSize);
    ctx.strokeRect(hx - half, hy - half, hSize, hSize);
  }
  ctx.restore();
}

function dibujarBotonEliminarExclusion(
  ctx: CanvasRenderingContext2D, bx0: number, by0: number, bw: number, esHoverTache: boolean
): void {
  const cfg = esHoverTache ? ESTILOS_BTN_TACHE.hover : ESTILOS_BTN_TACHE.normal;
  const [cx, cy] = [bx0 + bw - 11, by0 + 11];
  ctx.save();
  ctx.shadowColor = cfg.sombraColor; ctx.shadowBlur = cfg.sombraBlur;
  ctx.shadowOffsetX = 0; ctx.shadowOffsetY = 1;
  ctx.fillStyle = cfg.fill;
  ctx.beginPath(); ctx.arc(cx, cy, cfg.radio, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = cfg.stroke; ctx.lineWidth = cfg.strokeW; ctx.stroke();
  ctx.restore();
  ctx.save();
  ctx.strokeStyle = cfg.xColor; ctx.lineWidth = cfg.xW; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - cfg.arm, cy - cfg.arm); ctx.lineTo(cx + cfg.arm, cy + cfg.arm);
  ctx.moveTo(cx + cfg.arm, cy - cfg.arm); ctx.lineTo(cx - cfg.arm, cy + cfg.arm);
  ctx.stroke();
  ctx.restore();
}

function resolverIndicesHoverExclusion(
  hoverRecuadro?: number, hoverTache?: number
): { idxHover: number; idxTache: number } {
  if (hoverRecuadro !== undefined && hoverTache !== undefined) return { idxHover: hoverRecuadro, idxTache: hoverTache };
  const estado = leerEstadoZonasVisor();
  return { idxHover: hoverRecuadro ?? estado.hoverIndex, idxTache: hoverTache ?? estado.hoverTache };
}

function resolverEstiloExclusion(esTemp: boolean, esHover: boolean): EstiloZonaExclusion {
  if (esTemp) return ESTILOS_ZONA_EXCLUSION.temp;
  return esHover ? ESTILOS_ZONA_EXCLUSION.hover : ESTILOS_ZONA_EXCLUSION.normal;
}

function dibujarControlesExclusion(
  ctx: CanvasRenderingContext2D, bx0: number, by0: number, bw: number, bh: number,
  esHoverRecuadro: boolean, esHoverTache: boolean
): void {
  if (bw >= 16 && bh >= 16) dibujarManijasExclusion(ctx, bx0, by0, bw, bh, esHoverRecuadro);
  if (bw >= 24 && bh >= 18) dibujarBotonEliminarExclusion(ctx, bx0, by0, bw, esHoverTache);
}

export function dibujarRecuadroExclusion(
  ctx: CanvasRenderingContext2D, bx0: number, by0: number, bw: number, bh: number,
  esTemp = false, indiceZona = -1, hoverRecuadro?: number, hoverTache?: number
): void {
  if (bw <= 0 || bh <= 0) return;
  const { idxHover, idxTache } = resolverIndicesHoverExclusion(hoverRecuadro, hoverTache);
  const esHoverRecuadro = !esTemp && idxHover === indiceZona;
  const estilo = resolverEstiloExclusion(esTemp, esHoverRecuadro);
  dibujarFondoYRayadoExclusion(ctx, bx0, by0, bw, bh, estilo);
  dibujarBordeExclusion(ctx, bx0, by0, bw, bh, estilo);
  if (!esTemp) dibujarControlesExclusion(ctx, bx0, by0, bw, bh, esHoverRecuadro, idxTache === indiceZona);
}

export function dibujarLinea(
  ctx: CanvasRenderingContext2D, x1: number, y1: number, x2: number, y2: number, color: string, punteada: boolean
): void {
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2);
  ctx.strokeStyle = color; ctx.lineWidth = 3;
  ctx.setLineDash(punteada ? [10, 5] : []);
  ctx.stroke();
  ctx.setLineDash([]);
}

export function crearDibujarLineaLegacy(
  getCtx: () => CanvasRenderingContext2D | null
): (x1: number, y1: number, x2: number, y2: number, color: string, punteada: boolean) => void {
  return (x1, y1, x2, y2, color, punteada) => {
    const ctx = getCtx();
    if (ctx) dibujarLinea(ctx, x1, y1, x2, y2, color, punteada);
  };
}
