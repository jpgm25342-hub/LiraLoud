/* LiraLoud
 * Copyright 2026 José Pablo González Macías
 * Licensed under the Apache License, Version 2.0
 */

import type { PasoTour } from '../types';
import { PASOS_HERR_CUADERNO } from './pasosHerrCuaderno';
import { PASOS_HERR_EDICION } from './pasosHerrEdicion';
import { PASOS_HERR_EXTRACCION } from './pasosHerrExtraccion';
import { PASOS_HERR_IA } from './pasosHerrIa';
import { PASOS_HERR_NOTAS } from './pasosHerrNotas';
import { PASOS_HERR_OCR_CONFIG } from './pasosHerrOcrConfig';
import { PASOS_HERR_TRAD } from './pasosHerrTrad';
import { PASOS_LECTURA_DICCIONARIO } from './pasosLecturaDiccionario';
import { PASOS_LECTURA_DICCIONARIO_EXT } from './pasosLecturaDiccionarioExt';
import { PASOS_LECTURA_INICIO } from './pasosLecturaInicio';
import { PASOS_LECTURA_LIMITES } from './pasosLecturaLimites';
import { PASOS_LECTURA_REPRODUCCION } from './pasosLecturaReproduccion';
import { PASOS_LECTURA_TEATRO } from './pasosLecturaTeatro';
import { PASOS_MODULOS_NUEVOS } from './pasosModulosNuevos';

export { PASOS_HERR_OCR_CONFIG, PASOS_MODULOS_NUEVOS };

export const PASOS_LECTURA: PasoTour[] = [
  ...PASOS_LECTURA_INICIO,
  ...PASOS_LECTURA_REPRODUCCION,
  ...PASOS_LECTURA_LIMITES,
  ...PASOS_LECTURA_DICCIONARIO,
  ...PASOS_LECTURA_DICCIONARIO_EXT,
  ...PASOS_LECTURA_TEATRO,
];

export const PASOS_HERRAMIENTAS: PasoTour[] = [
  ...PASOS_HERR_IA,
  ...PASOS_HERR_TRAD,
  ...PASOS_HERR_EDICION,
  ...PASOS_HERR_EXTRACCION,
  ...PASOS_HERR_NOTAS,
  ...PASOS_HERR_CUADERNO,
  ...PASOS_MODULOS_NUEVOS,
  ...PASOS_HERR_OCR_CONFIG,
];

export const PASOS_TOUR_GUI: PasoTour[] = [
  ...PASOS_LECTURA,
  ...PASOS_HERRAMIENTAS,
];
