/* LiraLoud
 * Copyright 2026 José Pablo González Macías
 * Licensed under the Apache License, Version 2.0
 */

export interface DatosComicDemoIdioma {
  titulo: string;
  kai: string;
  luna: string;
  sfx: string;
  p1a: string;
  p1b: string;
  p2: string;
  p3: string;
}

export interface DatosCalibracionIdioma {
  tituloDoc: string;
  subtituloDoc: string;
  texto: string;
  palabraInicio: string;
  badgeInicio: string;
  palabraSalto: string;
  badgeSalto: string;
  instruccionSalto: string;
  saltoExito: string;
}

export interface DatosPaso4Idioma {
  tituloDoc: string;
  encabezado: string;
  col1Titulo: string;
  col1Texto: string;
  col2Titulo: string;
  col2Texto: string;
  col3Titulo: string;
  col3Texto: string;
  anuncioTitulo: string;
  anuncioTexto: string;
  pieTexto: string;
}

export interface DatosAbreviaturasIdioma {
  tituloDoc: string;
  subtituloDoc: string;
  texto: string;
  siglaEjemplo: string;
  significadoEjemplo: string;
  siglaExtra: string;
  significadoExtra: string;
  textoExpandido: string;
}

export interface DatosTeatroIdioma {
  tituloDoc: string;
  subtituloDoc: string;
  actorPreRegistrado: string;
  actorEjemploSinDosPuntos: string;
  actorEjemplo: string;
  lineas: string[];
}

export interface DatosIaIdioma {
  chatTitulo: string;
  chatInstruccion: string;
  chatDetalle: string;
  solicitudesTitulo: string;
  solicitudesInstruccion: string;
  solicitudesDetalle: string;
  fuentesTitulo: string;
  fuentesInstruccion: string;
  fuentesDetalle: string;
  modelosTitulo: string;
  modelosInstruccion: string;
  modelosDetalle: string;
}

export interface DatosTraduccionIdioma {
  origen: string;
  destino: string;
  tituloDoc: string;
  subtituloDoc: string;
  textoDoc: string;
  textoTraducido: string;
  tituloPaso1: string;
  instPaso1Normal: string;
  instPaso1ZenMenu: string;
  instPaso1ZenTrad: string;
  detallePaso1: string;
  tituloActivar: string;
  instActivar: string;
  detalleActivar: string;
  tituloOrigen: string;
  instOrigen: string;
  detalleOrigen: string;
  tituloDestino: string;
  instDestino: string;
  detalleDestino: string;
  tituloModos: string;
  instModos: string;
  detalleModos: string;
  tituloPaso2: string;
  instPaso2: string;
  detallePaso2: string;
  btnDemo: string;
  badgeMouse: string;
  exito: string;
}

export interface DatosExtraccionIdioma {
  tituloDoc: string;
  subtituloDoc: string;
  oracion1: string;
  oracion2: string;
  diagramaTitulo: string;
  diagramaPaso1: string;
  diagramaPaso2: string;
  diagramaPaso3: string;
  diagramaSub: string;
  tituloSubrayadoAzul: string;
  instSubrayadoAzul: string;
  detalleSubrayadoAzul: string;
  btnSubrayarAzul: string;
  badgeMouseAzul: string;
  exitoSubrayadoAzul?: string;
  tituloSubrayadoRosa: string;
  instSubrayadoRosa: string;
  detalleSubrayadoRosa: string;
  btnSubrayarRosa: string;
  badgeMouseRosa: string;
  exitoSubrayadoRosa?: string;
  exitoSubrayado?: string;
  tituloRecorte: string;
  instRecorte: string;
  detalleRecorte: string;
  btnRecortar: string;
  badgeMouseRecorte: string;
  exitoRecorte: string;
  tituloAbrirGestor: string;
  instAbrirGestor: string;
  detalleAbrirGestor: string;
  btnAbrirGestor: string;
  badgeMouseAbrirGestor: string;
  tituloGestor: string;
  instGestor: string;
  detalleGestor: string;
  btnGestorSiguiente: string;
  tituloNotaRapida: string;
  instNotaRapida: string;
  detalleNotaRapida: string;
  btnAbrirNotaRapida: string;
  btnNotaRapidaSiguiente: string;
  tituloCuaderno: string;
  instCuaderno: string;
  detalleCuaderno: string;
  btnCuadernoContinuar: string;
  demoNotaTitulo: string;
  demoNotaContenido: string;
  tituloOCR: string;
  instOCR: string;
  detalleOCR: string;
  btnOCRSiguiente: string;
  tituloDescarga: string;
  instDescarga: string;
  detalleDescarga: string;
  btnDescargaContinuar: string;
}
