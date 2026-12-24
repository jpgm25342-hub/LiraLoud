/* LiraLoud
 * Copyright 2026 José Pablo González Macías
 * Licensed under the Apache License, Version 2.0
 */

import abreviaturasJson from './datosAbreviaturas.json';
import comicDemoJson from './comicDemoPorIdioma.json';
import calibracionJson from './calibracion.json';
import extraccionEsItJson from './extraccionEsIt.json';
import extraccionZhBnJson from './extraccionZhBn.json';
import iaJson from './ia.json';
import paso4Json from './paso4.json';
import teatroJson from './datosTeatro.json';
import traduccionJson from './traduccion.json';
import type {
  DatosAbreviaturasIdioma,
  DatosCalibracionIdioma,
  DatosExtraccionIdioma,
  DatosIaIdioma,
  DatosPaso4Idioma,
  DatosTeatroIdioma,
  DatosTraduccionIdioma,
} from '../types';
import type { DatosComicDemoIdioma } from '../datosTypes';

export const CALIBRACION_POR_IDIOMA: Record<string, DatosCalibracionIdioma> = calibracionJson;
export const DEMO_PASO4_POR_IDIOMA: Record<string, DatosPaso4Idioma> = paso4Json;
export const DEMO_ABREVIATURAS_POR_IDIOMA: Record<string, DatosAbreviaturasIdioma> = abreviaturasJson;
export const DEMO_TEATRO_POR_IDIOMA: Record<string, DatosTeatroIdioma> = teatroJson;
export const DEMO_IA_POR_IDIOMA: Record<string, DatosIaIdioma> = iaJson;
export const DEMO_TRADUCCION_POR_IDIOMA: Record<string, DatosTraduccionIdioma> = traduccionJson;
export const DEMO_EXTRACCION_POR_IDIOMA: Record<string, DatosExtraccionIdioma> = {
  ...extraccionEsItJson,
  ...extraccionZhBnJson,
};
export const COMIC_DEMO_POR_IDIOMA: Record<string, DatosComicDemoIdioma> = comicDemoJson;
