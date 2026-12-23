/* LiraLoud
 * Copyright 2026 José Pablo González Macías
 * Licensed under the Apache License, Version 2.0
 */

import {
  CALIBRACION_POR_IDIOMA,
  DEMO_ABREVIATURAS_POR_IDIOMA,
  DEMO_PASO4_POR_IDIOMA,
  DEMO_TEATRO_POR_IDIOMA,
} from './datos';
import { detectarIdiomaTutorialActivo } from './tutorialDatos';
import { getTutorialHostWindow, syncTutorialLegacy } from './tutorialState';
import type {
  DatosPaginaDemoTutorial,
  OracionDemoTutorial,
  PalabraDemoTutorial,
} from './types';

export interface OpcionesLienzoDemo {
  ancho?: number;
  alto?: number;
  headerHeight?: number;
  headerBg?: string;
  headerInset?: number;
  dividerY?: number;
  titulo?: string;
  tituloY?: number;
  tituloFont?: string;
  tituloColor?: string;
  subtitulo?: string;
}

const DEFAULTS_LIENZO: Required<OpcionesLienzoDemo> = {
  ancho: 800,
  alto: 1100,
  headerHeight: 48,
  headerBg: '#f8fafc',
  headerInset: 2,
  dividerY: 50,
  titulo: '',
  tituloY: 31,
  tituloFont: 'bold 13px system-ui, -apple-system, sans-serif',
  tituloColor: '#64748b',
  subtitulo: '',
};

export function crearLienzoPaginaDemoTutorial(opts: OpcionesLienzoDemo = {}): {
  offCanvas: HTMLCanvasElement;
  offCtx: CanvasRenderingContext2D;
} {
  const cfg = { ...DEFAULTS_LIENZO, ...opts };
  const offCanvas = document.createElement('canvas');
  offCanvas.width = cfg.ancho;
  offCanvas.height = cfg.alto;
  const offCtx = offCanvas.getContext('2d') as CanvasRenderingContext2D;

  offCtx.fillStyle = '#ffffff';
  offCtx.fillRect(0, 0, cfg.ancho, cfg.alto);
  offCtx.strokeStyle = '#cbd5e1';
  offCtx.lineWidth = 2;
  offCtx.strokeRect(2, 2, cfg.ancho - 4, cfg.alto - 4);

  offCtx.fillStyle = cfg.headerBg;
  offCtx.fillRect(cfg.headerInset, cfg.headerInset, cfg.ancho - cfg.headerInset * 2, cfg.headerHeight);
  if (cfg.dividerY) {
    offCtx.strokeStyle = '#e2e8f0';
    offCtx.beginPath();
    offCtx.moveTo(cfg.headerInset, cfg.dividerY);
    offCtx.lineTo(cfg.ancho - cfg.headerInset, cfg.dividerY);
    offCtx.stroke();
  }
  if (cfg.titulo) {
    offCtx.fillStyle = cfg.tituloColor;
    offCtx.font = cfg.tituloFont;
    offCtx.fillText(cfg.titulo, 40, cfg.tituloY);
  }
  if (cfg.subtitulo) {
    offCtx.fillStyle = '#0284c7';
    offCtx.font = 'bold 15px system-ui, -apple-system, sans-serif';
    offCtx.fillText(cfg.subtitulo, 60, 95);
  }
  return { offCanvas, offCtx };
}

function calcularRectGrupo(pals: PalabraDemoTutorial[]): [number, number, number, number] {
  return [
    Math.min(...pals.map((p) => p.bbox[0])),
    Math.min(...pals.map((p) => p.bbox[1])),
    Math.max(...pals.map((p) => p.bbox[2])),
    Math.max(...pals.map((p) => p.bbox[3])),
  ];
}

function construirOracionesCalibracion(
  palabras: PalabraDemoTutorial[],
  texto: string,
  curY: number
): OracionDemoTutorial[] {
  const idxPunto = palabras.findIndex((p) => p.texto.includes('.'));
  if (idxPunto !== -1 && idxPunto < palabras.length - 1) {
    const p1 = palabras.slice(0, idxPunto + 1);
    const p2 = palabras.slice(idxPunto + 1);
    return [
      { texto: p1.map((p) => p.texto).join(' '), rects: [calcularRectGrupo(p1)], indice_global: 0, palabras: p1 },
      { texto: p2.map((p) => p.texto).join(' '), rects: [calcularRectGrupo(p2)], indice_global: 1, palabras: p2 },
    ];
  }
  return [{ texto, rects: [[60, 140, 740, curY + 15]], indice_global: 0, palabras }];
}

export function publicarDatosPaginaDemo(
  datos: DatosPaginaDemoTutorial,
  cortesV: number[] = [],
  limitesH: Record<string, [number, number]> = { '0': [0, 1100] },
  limpiarZonas = true
): void {
  syncTutorialLegacy({
    datosPagina: datos,
    cortesV,
    limitesH,
    ...(limpiarZonas ? { zonasExcluidas: [] } : {}),
  });
  getTutorialHostWindow()?.dibujar?.();
}

export function cargarTextoDemoEnVisor(
  textoOpcional: string | null = null,
  tituloOpcional: string | null = null,
  subtituloOpcional: string | null = null
): void {
  const langIso = detectarIdiomaTutorialActivo();
  const cfg = CALIBRACION_POR_IDIOMA[langIso] || CALIBRACION_POR_IDIOMA.es;
  const texto = textoOpcional || cfg.texto;

  const { offCanvas, offCtx } = crearLienzoPaginaDemoTutorial({
    titulo: tituloOpcional || cfg.tituloDoc,
    subtitulo: subtituloOpcional || cfg.subtituloDoc,
  });

  const fontTexto = '18px system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  offCtx.font = fontTexto;
  offCtx.textBaseline = 'alphabetic';

  const palabras: PalabraDemoTutorial[] = [];
  let curX = 60;
  let curY = 165;
  const spaceWidth = Math.round(offCtx.measureText(' ').width);

  for (const p of texto.split(/\s+/).filter(Boolean)) {
    const wordWidth = Math.max(20, Math.round(offCtx.measureText(p).width));
    if (curX + wordWidth > 720) {
      curX = 60;
      curY += 40;
    }
    offCtx.fillStyle = '#0f172a';
    offCtx.font = fontTexto;
    offCtx.fillText(p, curX, curY);
    palabras.push({ texto: p, bbox: [curX, curY - 19, curX + wordWidth, curY + 5] });
    curX += wordWidth + spaceWidth;
  }

  publicarDatosPaginaDemo({
    ancho_img: 800,
    alto_img: 1100,
    ancho_pagina_pdf: 800,
    alto_pagina_pdf: 1100,
    factor_zoom: 1.0,
    palabras,
    lineas: [{ palabras }],
    oraciones: construirOracionesCalibracion(palabras, texto, curY),
    imagen: offCanvas.toDataURL('image/png'),
  });
}

const CJK_DEMO_RE = /[\u3040-\u30FF\u3400-\u4DBF\u4E00-\u9FFF\uF900-\uFAFF]/;

function tokenizarTextoConCJK(
  ctx: CanvasRenderingContext2D,
  texto: string,
  maxWidth: number
): Array<{ t: string; cjk: boolean }> {
  const tokens: Array<{ t: string; cjk: boolean }> = [];
  for (const parte of String(texto || '').split(/\s+/).filter(Boolean)) {
    if (CJK_DEMO_RE.test(parte) && ctx.measureText(parte).width > maxWidth) {
      for (const ch of Array.from(parte)) tokens.push({ t: ch, cjk: true });
    } else {
      tokens.push({ t: parte, cjk: false });
    }
  }
  return tokens;
}

interface OpcionesBloqueTokens {
  x0: number;
  x1: number;
  y0: number;
  lineHeight: number;
  topPad: number;
  botPad: number;
  gap: number;
}

function pintarBloqueTokensDemo(
  ctx: CanvasRenderingContext2D,
  texto: string,
  opts: OpcionesBloqueTokens,
  todasPalabras: PalabraDemoTutorial[]
): PalabraDemoTutorial[] {
  const pals: PalabraDemoTutorial[] = [];
  let curX = opts.x0;
  let curY = opts.y0;
  for (const { t: p, cjk } of tokenizarTextoConCJK(ctx, texto, opts.x1 - opts.x0)) {
    const measured = Math.round(ctx.measureText(p).width);
    const w = cjk ? Math.max(6, measured) : Math.max(14, measured);
    if (curX + w > opts.x1) {
      curX = opts.x0;
      curY += opts.lineHeight;
    }
    ctx.fillText(p, curX, curY);
    const objPal: PalabraDemoTutorial = {
      texto: p,
      bbox: [curX, curY - opts.topPad, curX + w, curY + opts.botPad],
    };
    todasPalabras.push(objPal);
    pals.push(objPal);
    curX += w + (cjk ? 1 : opts.gap);
  }
  return pals;
}

function dibujarColumnaPaso4(
  ctx: CanvasRenderingContext2D,
  titulo: string,
  texto: string,
  colX0: number,
  colX1: number,
  todasPalabras: PalabraDemoTutorial[]
): { pals: PalabraDemoTutorial[]; rect: [number, number, number, number] } {
  ctx.fillStyle = '#0284c7';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText(titulo, colX0, 100);
  ctx.fillStyle = '#0f172a';
  ctx.font = '14px system-ui, sans-serif';
  const palsCol = pintarBloqueTokensDemo(
    ctx,
    texto,
    { x0: colX0, x1: colX1, y0: 128, lineHeight: 24, topPad: 14, botPad: 5, gap: 6 },
    todasPalabras
  );
  const minY = palsCol.length > 0 ? Math.min(...palsCol.map((w) => w.bbox[1])) : 110;
  const maxY = palsCol.length > 0 ? Math.max(...palsCol.map((w) => w.bbox[3])) : 420;
  return { pals: palsCol, rect: [colX0 - 4, minY - 4, colX1 + 4, maxY + 4] };
}

function resolverLimitesFasePaso4(fase: 'columnas' | 'horizontales' | 'excluir'): {
  v: number[];
  h: Record<string, [number, number]>;
} {
  if (fase === 'horizontales') {
    return { v: [275, 525], h: { '0': [0, 1100], '1': [0, 1100], '2': [0, 1100] } };
  }
  if (fase === 'excluir') {
    return { v: [275, 525], h: { '0': [75, 990], '1': [75, 990], '2': [75, 990] } };
  }
  return { v: [], h: { '0': [0, 1100] } };
}

export function cargarDemoPaso4Limites(fase: 'columnas' | 'horizontales' | 'excluir' = 'columnas'): void {
  const cfg = DEMO_PASO4_POR_IDIOMA[detectarIdiomaTutorialActivo()] || DEMO_PASO4_POR_IDIOMA.es;
  const { offCanvas, offCtx: ctx } = crearLienzoPaginaDemoTutorial({
    headerHeight: 55,
    headerInset: 4,
    dividerY: 60,
    titulo: cfg.encabezado,
    tituloY: 36,
    tituloFont: 'bold 13px system-ui, sans-serif',
  });

  ctx.strokeStyle = '#f1f5f9';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(275, 75);
  ctx.lineTo(275, 975);
  ctx.moveTo(525, 75);
  ctx.lineTo(525, 975);
  ctx.stroke();

  const todasPalabras: PalabraDemoTutorial[] = [];
  cfg.encabezado.split(/\s+/).forEach((p, idx) => {
    todasPalabras.push({ texto: p, bbox: [40 + idx * 55, 20, 90 + idx * 55, 45] });
  });

  const col1 = dibujarColumnaPaso4(ctx, cfg.col1Titulo, cfg.col1Texto, 40, 260, todasPalabras);
  const col2 = dibujarColumnaPaso4(ctx, cfg.col2Titulo, cfg.col2Texto, 290, 510, todasPalabras);
  const col3 = dibujarColumnaPaso4(ctx, cfg.col3Titulo, cfg.col3Texto, 540, 760, todasPalabras);

  ctx.fillStyle = '#fffbeb';
  ctx.fillRect(538, 430, 222, 95);
  ctx.strokeStyle = '#fde68a';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(538, 430, 222, 95);
  ctx.fillStyle = '#b45309';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillText(`📢 ${cfg.anuncioTitulo}`, 546, 452);
  ctx.fillStyle = '#78350f';
  ctx.font = '12px system-ui, sans-serif';
  pintarBloqueTokensDemo(
    ctx,
    cfg.anuncioTexto,
    { x0: 546, x1: 750, y0: 474, lineHeight: 20, topPad: 12, botPad: 4, gap: 5 },
    todasPalabras
  );

  ctx.strokeStyle = '#e2e8f0';
  ctx.beginPath();
  ctx.moveTo(4, 1000);
  ctx.lineTo(796, 1000);
  ctx.stroke();
  ctx.fillStyle = '#94a3b8';
  ctx.font = 'italic 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(cfg.pieTexto, 400, 1032);
  ctx.textAlign = 'start';
  cfg.pieTexto.split(/\s+/).forEach((p, idx) => {
    todasPalabras.push({ texto: p, bbox: [320 + idx * 40, 1018, 355 + idx * 40, 1042] });
  });

  const lims = resolverLimitesFasePaso4(fase);
  publicarDatosPaginaDemo(
    {
      ancho_img: 800,
      alto_img: 1100,
      ancho_pagina_pdf: 800,
      alto_pagina_pdf: 1100,
      factor_zoom: 1.0,
      palabras: todasPalabras,
      lineas: [{ palabras: todasPalabras }],
      oraciones: [
        { texto: cfg.col1Texto, rects: [col1.rect], indice_global: 0, palabras: col1.pals },
        { texto: cfg.col2Texto, rects: [col2.rect], indice_global: 1, palabras: col2.pals },
        { texto: cfg.col3Texto, rects: [col3.rect], indice_global: 2, palabras: col3.pals },
      ],
      imagen: offCanvas.toDataURL('image/png'),
    },
    lims.v,
    lims.h,
    fase !== 'excluir'
  );
}

export function cargarDemoAbreviaturas(): void {
  const cfg = DEMO_ABREVIATURAS_POR_IDIOMA[detectarIdiomaTutorialActivo()] || DEMO_ABREVIATURAS_POR_IDIOMA.es;
  cargarTextoDemoEnVisor(cfg.texto);
}

export function cargarDemoTeatro(): void {
  const cfg = DEMO_TEATRO_POR_IDIOMA[detectarIdiomaTutorialActivo()] || DEMO_TEATRO_POR_IDIOMA.es;
  const { offCanvas, offCtx } = crearLienzoPaginaDemoTutorial({
    titulo: cfg.tituloDoc,
    subtitulo: cfg.subtituloDoc,
  });

  const fontNormal = '18px system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  const fontActor = 'bold 18px system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  const coloresActores = ['#5b4db8', '#0284c7', '#059669'];

  const palabrasTodas: PalabraDemoTutorial[] = [];
  const oraciones: OracionDemoTutorial[] = [];
  let curY = 175;

  cfg.lineas.forEach((lin, lIdx) => {
    let curX = 60;
    const linPalabras: PalabraDemoTutorial[] = [];
    const startY = curY - 22;

    lin.split(/\s+/).filter(Boolean).forEach((p, pIdx) => {
      const esNombreActor = pIdx === 0 && p.endsWith(':');
      offCtx.font = esNombreActor ? fontActor : fontNormal;
      offCtx.fillStyle = esNombreActor ? coloresActores[lIdx % coloresActores.length] : '#0f172a';
      const wordWidth = Math.max(20, Math.round(offCtx.measureText(p).width));
      const spaceWidth = Math.round(offCtx.measureText(' ').width);
      if (curX + wordWidth > 720) {
        curX = 60;
        curY += 38;
      }
      offCtx.fillText(p, curX, curY);
      const objPal: PalabraDemoTutorial = { texto: p, bbox: [curX, curY - 19, curX + wordWidth, curY + 5] };
      palabrasTodas.push(objPal);
      linPalabras.push(objPal);
      curX += wordWidth + spaceWidth;
    });

    oraciones.push({
      texto: lin,
      rects: [[56, startY, 740, curY + 10]],
      indice_global: lIdx,
      palabras: linPalabras.length > 1 ? linPalabras.slice(1) : linPalabras,
    });
    curY += 68;
  });

  publicarDatosPaginaDemo({
    ancho_img: 800,
    alto_img: 1100,
    ancho_pagina_pdf: 800,
    alto_pagina_pdf: 1100,
    factor_zoom: 1.0,
    palabras: palabrasTodas,
    lineas: [{ palabras: palabrasTodas }],
    oraciones,
    imagen: offCanvas.toDataURL('image/png'),
  });
}
