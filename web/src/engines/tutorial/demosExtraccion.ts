/* LiraLoud
 * Copyright 2026 José Pablo González Macías
 * Licensed under the Apache License, Version 2.0
 */

import { asegurarEelBridgeRecord } from '../../core/webviewBridge';
import { DEMO_EXTRACCION_POR_IDIOMA, DEMO_TRADUCCION_POR_IDIOMA } from './datos';
import { cargarTextoDemoEnVisor, crearLienzoPaginaDemoTutorial } from './demosCanvasVisor';
import { detectarIdiomaTutorialActivo } from './tutorialDatos';
import { tutorialHooks } from './tutorialHooks';
import {
  getTutorialHostWindow,
  setTimeoutTutorial,
  syncTutorialLegacy,
  tutorialState,
} from './tutorialState';
import type {
  DemoCapturaTutorial,
  DemoSubrayadoTutorial,
  PalabraDemoTutorial,
  TutorialHostWindowView,
} from './types';

type EelTutorial = NonNullable<TutorialHostWindowView['eel']>;

let origObtenerSubrayados: EelTutorial['obtener_todos_subrayados'] | null = null;
let origObtenerCapturas: EelTutorial['obtener_capturas_libro'] | null = null;
let origNotasListar: EelTutorial['notas_listar'] | null = null;

export function activarMocksTutorialExtraccion(): void {
  const eelObj = asegurarEelBridgeRecord() as EelTutorial | null;
  if (!eelObj) return;
  if (!origObtenerSubrayados && eelObj.obtener_todos_subrayados) origObtenerSubrayados = eelObj.obtener_todos_subrayados;
  if (!origObtenerCapturas && eelObj.obtener_capturas_libro) origObtenerCapturas = eelObj.obtener_capturas_libro;
  if (!origNotasListar && eelObj.notas_listar) origNotasListar = eelObj.notas_listar;

  eelObj.obtener_todos_subrayados = () => () =>
    Promise.resolve({ success: true, subrayados: getTutorialHostWindow()?.demoSubrayadosTutorial || [] });
  eelObj.obtener_capturas_libro = () => () =>
    Promise.resolve({ success: true, capturas: getTutorialHostWindow()?.demoCapturasTutorial || [] });
  eelObj.notas_listar = () => () =>
    Promise.resolve({ success: true, notas: getTutorialHostWindow()?.notasLista || [] });
}

export function desactivarMocksTutorialExtraccion(): void {
  const eelObj = getTutorialHostWindow()?.eel;
  if (!eelObj) return;
  if (origObtenerSubrayados) {
    eelObj.obtener_todos_subrayados = origObtenerSubrayados;
    origObtenerSubrayados = null;
  }
  if (origObtenerCapturas) {
    eelObj.obtener_capturas_libro = origObtenerCapturas;
    origObtenerCapturas = null;
  }
  if (origNotasListar) {
    eelObj.notas_listar = origNotasListar;
    origNotasListar = null;
  }
}

export function generarMiniaturaDiagramaDemo(): string {
  const mini = document.createElement('canvas');
  mini.width = 400;
  mini.height = 140;
  const mctx = mini.getContext('2d') as CanvasRenderingContext2D;
  mctx.fillStyle = '#f8fafc';
  mctx.fillRect(0, 0, 400, 140);
  mctx.strokeStyle = '#0284c7';
  mctx.lineWidth = 2;
  mctx.strokeRect(1, 1, 398, 138);
  mctx.fillStyle = '#0284c7';
  mctx.font = 'bold 12px system-ui, sans-serif';
  mctx.fillText('Flujo de Aprendizaje', 18, 24);

  const boxes = ['1. Lectura', '2. Análisis', '3. Retención'];
  boxes.forEach((b, i) => {
    const bx = 16 + i * 128;
    mctx.fillStyle = '#ffffff';
    mctx.strokeStyle = '#cbd5e1';
    mctx.lineWidth = 1.2;
    mctx.fillRect(bx, 42, 110, 52);
    mctx.strokeRect(bx, 42, 110, 52);
    mctx.fillStyle = '#0f172a';
    mctx.font = 'bold 11px system-ui, sans-serif';
    mctx.fillText(b, bx + 16, 72);
    if (i < 2) {
      mctx.fillStyle = '#0284c7';
      mctx.font = 'bold 14px system-ui, sans-serif';
      mctx.fillText('➔', bx + 114, 72);
    }
  });
  return mini.toDataURL('image/png');
}

function dibujarRectRedondeado(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number | number[]
): void {
  ctx.beginPath();
  if (typeof ctx.roundRect === 'function') ctx.roundRect(x, y, w, h, r);
  else ctx.rect(x, y, w, h);
}

function dibujarDiagramaExtraccion(
  ctx: CanvasRenderingContext2D,
  titulo: string,
  pasos: [string, string, string],
  sub: string
): void {
  ctx.fillStyle = '#f8fafc';
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 1.5;
  dibujarRectRedondeado(ctx, 60, 300, 680, 230, 10);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#e0f2fe';
  dibujarRectRedondeado(ctx, 60, 300, 680, 42, [10, 10, 0, 0]);
  ctx.fill();
  ctx.strokeStyle = '#bae6fd';
  ctx.stroke();

  ctx.fillStyle = '#0369a1';
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.fillText(titulo, 80, 326);

  const iconos = ['📖', '💡', '🧠'];
  pasos.forEach((cTxt, idx) => {
    const bx = 90 + idx * 210;
    const by = 365;
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 1.5;
    dibujarRectRedondeado(ctx, bx, by, 160, 95, 8);
    ctx.fill();
    ctx.stroke();
    ctx.font = '24px system-ui, sans-serif';
    ctx.fillText(iconos[idx], bx + 65, by + 40);
    ctx.fillStyle = '#1e293b';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillText(cTxt, bx + 35, by + 75);
    if (idx < 2) {
      ctx.fillStyle = '#0284c7';
      ctx.font = 'bold 20px system-ui, sans-serif';
      ctx.fillText('➔', bx + 175, by + 55);
    }
  });
  ctx.fillStyle = '#64748b';
  ctx.font = 'italic 12px system-ui, sans-serif';
  ctx.fillText(sub, 80, 505);
}

function separarPalabrasLinea(
  ctx: CanvasRenderingContext2D,
  txt: string,
  startY: number
): PalabraDemoTutorial[] {
  let curX = 60;
  return txt.split(/\s+/).map((w) => {
    const wWidth = Math.max(20, Math.round(ctx.measureText(w).width));
    const res: PalabraDemoTutorial = { texto: w, bbox: [curX, startY - 20, curX + wWidth, startY + 6] };
    curX += wWidth + 8;
    return res;
  });
}

export function cargarDemoExtraccion(subAzul = false, subRosa = false): void {
  const cfg = DEMO_EXTRACCION_POR_IDIOMA[detectarIdiomaTutorialActivo()] || DEMO_EXTRACCION_POR_IDIOMA.es;
  const { offCanvas, offCtx: ctx } = crearLienzoPaginaDemoTutorial({
    titulo: cfg.tituloDoc,
    subtitulo: cfg.subtituloDoc,
  });

  ctx.font = '17px system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.textBaseline = 'alphabetic';

  const w1 = Math.round(ctx.measureText(cfg.oracion1).width);
  if (subAzul) {
    ctx.fillStyle = 'rgba(0, 255, 255, 0.42)';
    ctx.fillRect(55, 138, Math.min(680, w1 + 10), 32);
  }
  ctx.fillStyle = '#0f172a';
  ctx.fillText(cfg.oracion1, 60, 160);

  const w2 = Math.round(ctx.measureText(cfg.oracion2).width);
  if (subRosa) {
    ctx.fillStyle = 'rgba(255, 0, 255, 0.35)';
    ctx.fillRect(55, 208, Math.min(680, w2 + 10), 32);
  }
  ctx.fillStyle = '#0f172a';
  ctx.fillText(cfg.oracion2, 60, 230);

  dibujarDiagramaExtraccion(
    ctx,
    cfg.diagramaTitulo,
    [cfg.diagramaPaso1, cfg.diagramaPaso2, cfg.diagramaPaso3],
    cfg.diagramaSub
  );

  const pals1 = separarPalabrasLinea(ctx, cfg.oracion1, 160);
  const pals2 = separarPalabrasLinea(ctx, cfg.oracion2, 230);
  const palabras = [...pals1, ...pals2];

  syncTutorialLegacy({
    datosPagina: {
      ancho_img: 800,
      alto_img: 1100,
      ancho_pagina_pdf: 800,
      alto_pagina_pdf: 1100,
      factor_zoom: 1.0,
      palabras,
      lineas: [{ palabras }],
      oraciones: [
        { texto: cfg.oracion1, rects: [[55, 138, Math.min(680, w1 + 10), 170]], indice_global: 0, palabras: pals1 },
        { texto: cfg.oracion2, rects: [[55, 208, Math.min(680, w2 + 10), 240]], indice_global: 1, palabras: pals2 },
        { texto: cfg.diagramaTitulo, rects: [[60, 300, 740, 530]], indice_global: 2, palabras: [] },
      ],
      imagen: offCanvas.toDataURL('image/png'),
    },
    cortesV: [],
    limitesH: { '0': [0, 1100] },
    zonasExcluidas: [],
  });
  getTutorialHostWindow()?.dibujar?.();
}

function actualizarBurbujaTutorial(html: string): void {
  const bubble = document.getElementById('tour-card-body')?.querySelector('.tutorial-speech-bubble');
  if (bubble) bubble.innerHTML = html;
}

function registrarSubrayadoDemoEnPanel(sObj: DemoSubrayadoTutorial): void {
  const win = getTutorialHostWindow();
  const actuales = win?.demoSubrayadosTutorial ? [...win.demoSubrayadosTutorial] : [...tutorialState.demoSubrayados];
  if (!actuales.some((s) => s.id === sObj.id)) actuales.push(sObj);
  tutorialState.demoSubrayados = actuales;
  syncTutorialLegacy({ demoSubrayadosTutorial: actuales });
  win?.appendExtractedText?.(sObj.texto, sObj.color, sObj.id, sObj.pagina);
  win?.actualizarContadoresExtraccion?.(actuales.length, (win.demoCapturasTutorial || []).length);
}

function obtenerTextoExitoSubrayado(
  esAzul: boolean,
  cfg: { exitoSubrayadoAzul?: string; exitoSubrayadoRosa?: string; exitoSubrayado?: string }
): string {
  if (esAzul) {
    return cfg.exitoSubrayadoAzul || '<span style="color:var(--ui-hover-ink); font-weight:bold;">✔ 1ª Oración Subrayada en Azul</span>';
  }
  return cfg.exitoSubrayadoRosa || cfg.exitoSubrayado || '';
}

export function simularSubrayadoDemo(color: string, siguiente?: () => void): void {
  if (color !== 'azul' && color !== 'rosa') return;
  const cfg = DEMO_EXTRACCION_POR_IDIOMA[detectarIdiomaTutorialActivo()] || DEMO_EXTRACCION_POR_IDIOMA.es;
  const esAzul = color === 'azul';
  if (esAzul) tutorialState.demoSubrayadoAzulHecho = true;
  else tutorialState.demoSubrayadoRosaHecho = true;

  cargarDemoExtraccion(true, esAzul ? tutorialState.demoSubrayadoRosaHecho : true);
  const item = esAzul
    ? { id: 'sub_demo_azul_1', texto: cfg.oracion1, color: '#00FFFF', pagina: 0 }
    : { id: 'sub_demo_rosa_2', texto: cfg.oracion2, color: '#FF00FF', pagina: 0 };
  registrarSubrayadoDemoEnPanel(item);
  tutorialHooks.removerMouseHintPaso3();
  actualizarBurbujaTutorial(obtenerTextoExitoSubrayado(esAzul, cfg));
  setTimeoutTutorial(() => { siguiente?.(); }, esAzul ? 900 : 1100);
}

function mostrarFlashCapturaDemo(): void {
  const visorEl = document.getElementById('visor-container') || document.body;
  const flash = document.createElement('div');
  flash.style.cssText = 'position:absolute;inset:0;background:var(--ui-panel-glass);z-index:99999;pointer-events:none;transition:opacity 0.4s ease;';
  visorEl.appendChild(flash);
  setTimeout(() => {
    flash.style.opacity = '0';
    setTimeout(() => flash.remove(), 400);
  }, 50);
}

export function simularCapturaDemo(siguiente?: () => void, customDataUrl?: string): void {
  tutorialHooks.removerDragHint();
  const cfg = DEMO_EXTRACCION_POR_IDIOMA[detectarIdiomaTutorialActivo()] || DEMO_EXTRACCION_POR_IDIOMA.es;
  tutorialState.demoCapturaHecha = true;
  const esValido = typeof customDataUrl === 'string' && customDataUrl.startsWith('data:image') && customDataUrl.length > 200;
  const miniDataUrl = esValido ? customDataUrl : generarMiniaturaDiagramaDemo();

  const cObj: DemoCapturaTutorial = {
    id: 'cap_demo_diagrama_1',
    titulo: cfg.diagramaTitulo,
    data_url: miniDataUrl,
    img_src: miniDataUrl,
    pagina: 0,
    fecha: new Date().toISOString(),
  };
  tutorialState.demoCapturas = [cObj];
  syncTutorialLegacy({ demoCapturasTutorial: [cObj] });
  mostrarFlashCapturaDemo();

  const win = getTutorialHostWindow();
  const cont = document.getElementById('extracted-texts');
  if (cont) win?.renderizarTarjetaCaptura?.(cObj, cont);
  win?.actualizarContadoresExtraccion?.((win.demoSubrayadosTutorial || []).length, 1);

  tutorialHooks.removerMouseHintPaso3();
  actualizarBurbujaTutorial(cfg.exitoRecorte);
  setTimeoutTutorial(() => { siguiente?.(); }, 1100);
}

function aplicarCheckboxIds(ids: string[], activa: boolean): void {
  const safeCheck = getTutorialHostWindow()?.safeCheck;
  for (const id of ids) {
    if (typeof safeCheck === 'function') safeCheck(id, activa);
    const el = document.getElementById(id) as HTMLInputElement | null;
    if (el) {
      el.checked = activa;
      el.dispatchEvent(new Event('change', { bubbles: true }));
    }
  }
}

function normalizarDestinoSelectTraduccion(codigo: string): string {
  const norm = String(codigo || '').trim();
  if (!norm) return 'es';
  if (norm.toLowerCase() === 'zh') return 'zh-CN';
  return norm;
}

function aplicarSelectIds(ids: string[], valor: string): void {
  const safeUI = getTutorialHostWindow()?.safeUI;
  for (const id of ids) {
    if (typeof safeUI === 'function') safeUI(id, valor);
    const el = document.getElementById(id) as HTMLSelectElement | null;
    if (el) {
      el.value = valor;
      el.dispatchEvent(new Event('change', { bubbles: true }));
    }
  }
}

export function configurarTraduccionTutorial(
  activa = true,
  origen = 'auto',
  destino = 'es',
  modo = 'solo_traduccion'
): void {
  const destinoNorm = normalizarDestinoSelectTraduccion(destino);
  aplicarCheckboxIds(['chk-traduccion-activa', 'main-chk-traduccion-activa', 'zen-chk-traduccion-activa'], activa);
  aplicarSelectIds(['sel-traduccion-origen', 'main-sel-traduccion-origen', 'zen-sel-traduccion-origen'], origen);
  aplicarSelectIds(['sel-traduccion-destino', 'main-sel-traduccion-destino', 'zen-sel-traduccion-destino'], destinoNorm);
  aplicarSelectIds(['sel-traduccion-modo', 'main-sel-traduccion-modo', 'zen-sel-traduccion-modo'], modo);
  if (!activa) {
    const detMain = document.getElementById('details-traduccion-main') as HTMLDetailsElement | null;
    if (detMain) detMain.open = false;
    const detZen = document.getElementById('zen-details-traduccion') as HTMLDetailsElement | null;
    if (detZen) detZen.open = false;
    getTutorialHostWindow()?.limpiarSubtitulosTraduccion?.();
  }
}

export function cargarDemoTraduccion(): void {
  const cfg = DEMO_TRADUCCION_POR_IDIOMA[detectarIdiomaTutorialActivo()] || DEMO_TRADUCCION_POR_IDIOMA.es;
  const destinoNorm = normalizarDestinoSelectTraduccion(cfg.destino);
  const win = getTutorialHostWindow();
  const cache = win?.cacheTraduccionesJS || new Map<string, { texto_traducido: string; origen_detectado: string }>();
  const resCache = { texto_traducido: cfg.textoTraducido, origen_detectado: cfg.origen };
  const destinosCache = Array.from(new Set([cfg.destino, destinoNorm]));
  for (const m of ['hibrido', 'online', 'offline', 'libre']) {
    for (const dest of destinosCache) {
      cache.set(`${cfg.origen}-->${dest}::${m}::${cfg.textoDoc.trim()}`, resCache);
      cache.set(`auto-->${dest}::${m}::${cfg.textoDoc.trim()}`, resCache);
    }
  }
  syncTutorialLegacy({ cacheTraduccionesJS: cache });

  const eelObj = asegurarEelBridgeRecord() as EelTutorial | null;
  if (eelObj && typeof eelObj.traducir_texto_backend !== 'function') {
    eelObj.traducir_texto_backend = (_txt: string, orig: string) =>
      Promise.resolve({ texto_traducido: cfg.textoTraducido, origen_detectado: orig });
  }
  configurarTraduccionTutorial(true, cfg.origen, destinoNorm, 'solo_traduccion');
  cargarTextoDemoEnVisor(cfg.textoDoc, cfg.tituloDoc, cfg.subtituloDoc);
}

export function generarImagenBase64Demo(
  ancho: number,
  alto: number,
  lineasTexto: Array<{ texto: string; x: number; y: number; color?: string; font?: string }>
): string {
  const { offCanvas, offCtx } = crearLienzoPaginaDemoTutorial({
    ancho,
    alto,
    headerHeight: 55,
    headerBg: '#f1f5f9',
    headerInset: 0,
    dividerY: 0,
    titulo: 'DOCUMENTO DE CALIBRACIÓN - LIRALOUD',
    tituloY: 34,
    tituloFont: 'bold 13px system-ui, sans-serif',
    tituloColor: '#475569',
  });
  for (const lt of lineasTexto) {
    offCtx.fillStyle = lt.color || '#0f172a';
    offCtx.font = lt.font || '16px system-ui, sans-serif';
    offCtx.fillText(lt.texto, lt.x, lt.y);
  }
  return offCanvas.toDataURL('image/png');
}
