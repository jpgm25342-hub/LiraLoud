/* LiraLoud
 * Copyright 2026 José Pablo González Macías
 * Licensed under the Apache License, Version 2.0
 */

import { establecerModoLecturaUI } from '../audio/karaokeControles';
import type { EscenaVinieta, PdfBBox } from '../../types/bridge';
import {
  $dbTeatro,
  $obraActualTeatro,
} from '../../components/teatro/teatroState';
import {
  $marcasTeatroBorrador,
  $marcasTeatroGuardadas,
  $modoMarcajeTeatroActivo,
  $personajeMarcajeActivo,
} from '../../components/teatro/teatroMarcajeStore';
import {
  establecerLayoutDemoComicTutorial,
  registrarOnCambioEditorComicTutorial,
} from '../comic/editorVinietasEngine';
import type { LayoutEditorComic } from '../comic/editorVinietasPure';
import { COMIC_DEMO_POR_IDIOMA } from './datos';
import { publicarDatosPaginaDemo } from './demosCanvasVisor';
import { detectarIdiomaTutorialActivo } from './tutorialDatos';
import type { DatosComicDemoIdioma } from './datosTypes';

export type EscenarioDemoComic =
  | 'base'
  | 'margen_recortado'
  | 'globo_sobrante'
  | 'falta_globo'
  | 'orden_invertido';

const ANCHO_PAGINA = 800;
const ALTO_PAGINA = 1100;

export function evaluarEjercicioComicPure(
  escenario: EscenarioDemoComic,
  layoutInicial: LayoutEditorComic,
  layoutActual: LayoutEditorComic,
): boolean {
  if (!layoutInicial || !layoutActual) return false;
  if (escenario === 'margen_recortado') {
    const v0 = layoutInicial.vinietas[0]?.bbox_norm;
    const v1 = layoutActual.vinietas[0]?.bbox_norm;
    if (!v0 || !v1) return false;
    return Math.abs(v1[2] - v0[2]) >= 0.04 || Math.abs(v1[0] - v0[0]) >= 0.04;
  }
  if (escenario === 'globo_sobrante') {
    const tieneExtra = layoutActual.globos.some((g) => g.id === 'g_extra');
    return !tieneExtra || layoutActual.globos.length < layoutInicial.globos.length;
  }
  if (escenario === 'falta_globo') {
    return layoutActual.globos.length > layoutInicial.globos.length;
  }
  if (escenario === 'orden_invertido') {
    const g1 = layoutActual.globos.find((g) => g.id === 'g1');
    const g1Ini = layoutInicial.globos.find((g) => g.id === 'g1');
    if (!g1 || !g1Ini) return false;
    return g1.orden === 0 || g1.orden !== g1Ini.orden;
  }
  return false;
}

export function crearLayoutDemoComicPure(escenario: EscenarioDemoComic): LayoutEditorComic {
  const v1Bbox: [number, number, number, number] = escenario === 'margen_recortado'
    ? [0.06, 0.10, 0.62, 0.40]
    : [0.06, 0.10, 0.94, 0.40];
  const vinietas: LayoutEditorComic['vinietas'] = [
    { id: 'v1', orden: 0, bbox_norm: v1Bbox, audio_sfx: null },
    { id: 'v2', orden: 1, bbox_norm: [0.06, 0.44, 0.48, 0.90], audio_sfx: null },
    { id: 'v3', orden: 2, bbox_norm: [0.52, 0.44, 0.94, 0.90], audio_sfx: null },
  ];
  const globos: LayoutEditorComic['globos'] = [
    { id: 'g1', vinieta_id: 'v1', orden: escenario === 'orden_invertido' ? 1 : 0, bbox_norm: [0.09, 0.12, 0.46, 0.23] },
    { id: 'g2', vinieta_id: 'v1', orden: escenario === 'orden_invertido' ? 0 : 1, bbox_norm: [0.54, 0.12, 0.91, 0.23] },
  ];
  if (escenario === 'globo_sobrante') {
    globos.push({ id: 'g_extra', vinieta_id: 'v1', orden: 2, bbox_norm: [0.77, 0.33, 0.92, 0.39] });
  }
  if (escenario !== 'falta_globo') {
    globos.push({ id: 'g3', vinieta_id: 'v2', orden: 0, bbox_norm: [0.09, 0.47, 0.45, 0.59] });
  }
  globos.push({ id: 'g4', vinieta_id: 'v3', orden: 0, bbox_norm: [0.55, 0.47, 0.91, 0.59] });
  return { vinietas, globos };
}

function dibujarGloboComic(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  texto: string,
): void {
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 3;
  ctx.beginPath();
  if (typeof ctx.roundRect === 'function') ctx.roundRect(x, y, w, h, 16);
  else ctx.rect(x, y, w, h);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 16px sans-serif';
  const palabras = texto.split(' ');
  let linea = '';
  let py = y + 28;
  for (const pal of palabras) {
    const prueba = linea ? `${linea} ${pal}` : pal;
    if (ctx.measureText(prueba).width > w - 26 && linea) {
      ctx.fillText(linea, x + 13, py);
      linea = pal;
      py += 21;
    } else {
      linea = prueba;
    }
  }
  if (linea) ctx.fillText(linea, x + 13, py);
}

function dibujarPersonajeComic(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  color: string,
  nombre: string,
): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(cx, cy, 24, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(cx - 18, cy + 26, 36, 52);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 13px sans-serif';
  ctx.fillText(nombre, cx - 15, cy + 5);
}

function dibujarPanel1(ctx: CanvasRenderingContext2D, cfg: DatosComicDemoIdioma): void {
  ctx.fillStyle = '#e0f2fe';
  ctx.fillRect(48, 110, 704, 330);
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(48, 375, 704, 65);
  ctx.fillStyle = '#94a3b8';
  ctx.fillRect(90, 315, 70, 60);
  ctx.fillRect(620, 305, 80, 70);
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 4;
  ctx.strokeRect(48, 110, 704, 330);
  dibujarPersonajeComic(ctx, 200, 325, '#2563eb', cfg.kai);
  dibujarPersonajeComic(ctx, 560, 325, '#7c3aed', cfg.luna);
  dibujarGloboComic(ctx, 72, 132, 296, 121, cfg.p1a);
  dibujarGloboComic(ctx, 432, 132, 296, 121, cfg.p1b);
  ctx.fillStyle = '#475569';
  ctx.font = 'bold 14px monospace';
  ctx.fillText(cfg.sfx, 624, 405);
}

function dibujarPanel2(ctx: CanvasRenderingContext2D, cfg: DatosComicDemoIdioma): void {
  ctx.fillStyle = '#dcfce7';
  ctx.fillRect(48, 484, 336, 506);
  ctx.fillStyle = '#86efac';
  ctx.fillRect(48, 860, 336, 130);
  ctx.fillStyle = '#fde047';
  ctx.beginPath();
  ctx.arc(330, 535, 22, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#15803d';
  ctx.beginPath();
  ctx.arc(105, 760, 38, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 4;
  ctx.strokeRect(48, 484, 336, 506);
  dibujarPersonajeComic(ctx, 165, 825, '#2563eb', cfg.kai);
  dibujarPersonajeComic(ctx, 265, 825, '#7c3aed', cfg.luna);
  dibujarGloboComic(ctx, 72, 517, 288, 132, cfg.p2);
}

function dibujarPanel3(ctx: CanvasRenderingContext2D, cfg: DatosComicDemoIdioma): void {
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(416, 484, 336, 506);
  ctx.fillStyle = '#94a3b8';
  ctx.fillRect(416, 860, 336, 130);
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 2;
  for (let i = 0; i < 6; i++) {
    const rx = 440 + i * 52;
    ctx.beginPath();
    ctx.moveTo(rx, 670);
    ctx.lineTo(rx - 14, 720);
    ctx.stroke();
  }
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 4;
  ctx.strokeRect(416, 484, 336, 506);
  dibujarPersonajeComic(ctx, 530, 825, '#2563eb', cfg.kai);
  dibujarPersonajeComic(ctx, 630, 825, '#7c3aed', cfg.luna);
  dibujarGloboComic(ctx, 440, 517, 288, 132, cfg.p3);
}

function dibujarBadgePanel(ctx: CanvasRenderingContext2D, x: number, y: number, num: string): void {
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  if (typeof ctx.roundRect === 'function') ctx.roundRect(x, y, 26, 22, 6);
  else ctx.rect(x, y, 26, 22);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 13px sans-serif';
  ctx.fillText(num, x + 9, y + 15);
}

function crearLienzoComicDemo(cfg: DatosComicDemoIdioma): HTMLCanvasElement {
  const off = document.createElement('canvas');
  off.width = ANCHO_PAGINA;
  off.height = ALTO_PAGINA;
  const ctx = off.getContext('2d');
  if (!ctx) return off;

  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, ANCHO_PAGINA, ALTO_PAGINA);
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 24px sans-serif';
  ctx.fillText(cfg.titulo, 48, 66);

  dibujarPanel1(ctx, cfg);
  dibujarPanel2(ctx, cfg);
  dibujarPanel3(ctx, cfg);
  dibujarBadgePanel(ctx, 56, 118, '1');
  dibujarBadgePanel(ctx, 56, 492, '2');
  dibujarBadgePanel(ctx, 424, 492, '3');
  return off;
}

function construirPalabrasYOracionesComic(cfg: DatosComicDemoIdioma) {
  const segmentos = [
    { texto: cfg.p1a, etiqueta: '1.1', bbox: [72, 132, 368, 253] as [number, number, number, number] },
    { texto: cfg.p1b, etiqueta: '1.2', bbox: [432, 132, 728, 253] as [number, number, number, number] },
    { texto: cfg.p2, etiqueta: '2.1', bbox: [72, 517, 360, 649] as [number, number, number, number] },
    { texto: cfg.p3, etiqueta: '3.1', bbox: [440, 517, 728, 649] as [number, number, number, number] },
  ];
  const palabras: Array<{ texto: string; bbox: [number, number, number, number] }> = [];
  const oraciones: Array<{
    texto: string;
    indice_global: number;
    etiqueta_globo: string;
    rects: [number, number, number, number][];
    palabras: Array<{ texto: string; bbox: [number, number, number, number] }>;
  }> = [];
  for (let sIdx = 0; sIdx < segmentos.length; sIdx++) {
    const seg = segmentos[sIdx];
    const toks = seg.texto.split(/\s+/).filter(Boolean);
    const pasoX = (seg.bbox[2] - seg.bbox[0] - 20) / Math.max(1, toks.length);
    const segPalabras: Array<{ texto: string; bbox: [number, number, number, number] }> = [];
    for (let i = 0; i < toks.length; i++) {
      const rx = seg.bbox[0] + 10 + i * pasoX;
      const p = { texto: toks[i], bbox: [rx, seg.bbox[1] + 20, rx + pasoX - 4, seg.bbox[1] + 55] as [number, number, number, number] };
      palabras.push(p);
      segPalabras.push(p);
    }
    oraciones.push({
      texto: seg.texto,
      indice_global: sIdx,
      etiqueta_globo: seg.etiqueta,
      rects: [seg.bbox],
      palabras: segPalabras,
    });
  }
  return { palabras, oraciones };
}

function elegirVozDistintaLuna(idioma: string, vozKai: string): string {
  const selVoz = document.getElementById('sel-voz') as HTMLSelectElement | null;
  const opciones = selVoz ? Array.from(selVoz.options) : [];
  const distinta = opciones.find((o) => o.value && o.value !== vozKai);
  if (distinta) return distinta.value;
  return idioma.startsWith('en') ? 'en-US-JennyNeural' : 'es-MX-DaliaNeural';
}

export function asegurarActoresComicTutorial(): void {
  const idioma = detectarIdiomaTutorialActivo();
  const selVoz = document.getElementById('sel-voz') as HTMLSelectElement | null;
  const vozKai = selVoz?.value || (idioma.startsWith('en') ? 'en-US-GuyNeural' : 'es-MX-JorgeNeural');
  const vozLuna = elegirVozDistintaLuna(idioma, vozKai);

  const db = $dbTeatro.get();
  const obraKey = $obraActualTeatro.get() || Object.keys(db)[0] || 'Cuento General';
  const actors = { ...(db[obraKey]?.actors || {}) };
  delete actors['Sofía'];
  actors.Kai = { voz: vozKai, on: true };
  actors.Luna = { voz: vozLuna, on: true };
  $dbTeatro.set({
    ...db,
    [obraKey]: { active: true, actors },
  });
  $obraActualTeatro.set(obraKey);

  const chk = document.getElementById('chk-teatro-global') as HTMLInputElement | null;
  if (chk && !chk.checked) chk.checked = true;

  $personajeMarcajeActivo.set('Luna');
  $modoMarcajeTeatroActivo.set(false);
  $marcasTeatroBorrador.set({});
  $marcasTeatroGuardadas.set({});
}

export function construirEscenasDemoComicTutorial(
  dbTeatro?: ReturnType<typeof $dbTeatro.get> | null,
  _obraActiva?: string | null,
): EscenaVinieta[] {
  const idioma = detectarIdiomaTutorialActivo();
  const cfg = COMIC_DEMO_POR_IDIOMA[idioma] || COMIC_DEMO_POR_IDIOMA.es;
  const db = dbTeatro || $dbTeatro.get();
  const obraKey = _obraActiva || $obraActualTeatro.get() || Object.keys(db)[0] || 'Cuento General';
  const actores = db?.[obraKey]?.actors || {};
  const vozKai = actores.Kai?.voz || null;
  const vozLuna = actores.Luna?.voz || null;
  const marcas = $marcasTeatroGuardadas.get() || {};
  const tieneMarcasLuna = Object.values(marcas).some((arr) =>
    Array.isArray(arr) && arr.some((m) => m.personaje === 'Luna'),
  );
  const vozBubbleLuna = tieneMarcasLuna && vozLuna ? vozLuna : null;

  const toPx = (norm: PdfBBox): PdfBBox => [
    Math.round(norm[0] * ANCHO_PAGINA),
    Math.round(norm[1] * ALTO_PAGINA),
    Math.round(norm[2] * ANCHO_PAGINA),
    Math.round(norm[3] * ALTO_PAGINA),
  ];

  return [
    {
      indice: 0,
      bbox_norm: [0.06, 0.10, 0.94, 0.40],
      bbox: toPx([0.06, 0.10, 0.94, 0.40]),
      texto: `${cfg.p1a} ${cfg.p1b}`,
      tiene_texto: true,
      espera_silencio_ms: 0,
      textos: [cfg.p1a, cfg.p1b],
      globos_bboxes: [toPx([0.09, 0.12, 0.46, 0.23]), toPx([0.54, 0.12, 0.91, 0.23])],
      voces_textos: [vozKai, vozBubbleLuna],
      personajes_textos: ['Kai', vozBubbleLuna ? 'Luna' : null],
      audio_sfx: null,
    },
    {
      indice: 1,
      bbox_norm: [0.06, 0.44, 0.48, 0.90],
      bbox: toPx([0.06, 0.44, 0.48, 0.90]),
      texto: cfg.p2,
      tiene_texto: true,
      espera_silencio_ms: 0,
      textos: [cfg.p2],
      globos_bboxes: [toPx([0.09, 0.47, 0.45, 0.59])],
      voces_textos: [vozBubbleLuna],
      personajes_textos: [vozBubbleLuna ? 'Luna' : null],
      audio_sfx: null,
    },
    {
      indice: 2,
      bbox_norm: [0.52, 0.44, 0.94, 0.90],
      bbox: toPx([0.52, 0.44, 0.94, 0.90]),
      texto: cfg.p3,
      tiene_texto: true,
      espera_silencio_ms: 0,
      textos: [cfg.p3],
      globos_bboxes: [toPx([0.55, 0.47, 0.91, 0.59])],
      voces_textos: [vozKai],
      personajes_textos: ['Kai'],
      audio_sfx: null,
    },
  ];
}

export function cargarDemoComicTutorial(escenario: EscenarioDemoComic = 'base'): LayoutEditorComic {
  const idioma = detectarIdiomaTutorialActivo();
  const cfg = COMIC_DEMO_POR_IDIOMA[idioma] || COMIC_DEMO_POR_IDIOMA.es;
  const layout = crearLayoutDemoComicPure(escenario);
  establecerLayoutDemoComicTutorial(layout, layout);

  establecerModoLecturaUI('comic', { silencioso: true, persistirPreferencia: false });
  document.body.classList.add('modo-comic-activo');

  const off = crearLienzoComicDemo(cfg);
  const bienvenida = document.getElementById('lira-bienvenida');
  if (bienvenida) bienvenida.style.display = 'none';
  const lanzador = document.getElementById('lira-lanzador-overlay');
  if (lanzador) lanzador.classList.remove('activo');
  const { palabras, oraciones } = construirPalabrasYOracionesComic(cfg);
  publicarDatosPaginaDemo({
    ancho_img: ANCHO_PAGINA,
    alto_img: ALTO_PAGINA,
    ancho_pagina_pdf: ANCHO_PAGINA,
    alto_pagina_pdf: ALTO_PAGINA,
    factor_zoom: 1,
    lineas: [{ palabras }],
    imagen: off.toDataURL('image/png'),
    palabras,
    oraciones,
  });
  return layout;
}

export function limpiarDemoComicTutorial(): void {
  establecerLayoutDemoComicTutorial(null, null);
  registrarOnCambioEditorComicTutorial(null);
}
