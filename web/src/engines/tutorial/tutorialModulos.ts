/* LiraLoud
 * Copyright 2026 José Pablo González Macías
 * Licensed under the Apache License, Version 2.0
 */

import type {
  ModuloTutorialDef,
  ModoEjecucionTutorial,
  ProgresoTutorialData,
  ResumenProgresoTutorial,
  SubmoduloTutorialDef,
} from './types';

export const MODULOS_TUTORIAL: ModuloTutorialDef[] = [
  {
    id: 'm1',
    numero: 1,
    icono: 'archivo',
    tituloKey: 'tour-mod-m1-titulo',
    tituloFallback: 'Primeros pasos y Lectura',
    descKey: 'tour-mod-m1-desc',
    descFallback: 'Abre documentos, controla la lectura y elige entre modo Libro, Sin lectura o Cómic.',
    submodulos: [
      {
        id: 'm1_que_es',
        moduloId: 'm1',
        codigo: '1.1',
        tituloKey: 'tour-sub-m1-que-es-titulo',
        tituloFallback: '¿Qué es LiraLoud?',
        descKey: 'tour-sub-m1-que-es-desc',
        descFallback: 'Conoce qué es LiraLoud y todos los formatos que puedes escuchar.',
        formato: 'animacion',
        pasoIds: ['paso_1a_que_es_liraloud'],
        bootstrap: 'lanzador',
      },
      {
        id: 'm1_abrir',
        moduloId: 'm1',
        codigo: '1.2',
        tituloKey: 'tour-sub-m1-abrir-titulo',
        tituloFallback: 'Abrir tu primer documento',
        descKey: 'tour-sub-m1-abrir-desc',
        descFallback: 'Usa el explorador de práctica para abrir el documento preparado.',
        formato: 'practica',
        pasoIds: ['paso_1_lanzador'],
        bootstrap: 'lanzador',
      },
      {
        id: 'm1_lectura_filtros',
        moduloId: 'm1',
        codigo: '1.3',
        tituloKey: 'tour-sub-m1-lectura-titulo',
        tituloFallback: 'Leer, pausar y Filtros de lectura',
        descKey: 'tour-sub-m1-lectura-desc',
        descFallback: 'Reproduce, salta con un clic y descubre qué pasa con paréntesis, enlaces o citas.',
        formato: 'mixto',
        pasoIds: ['paso_3_leer_y_pausar', 'paso_3b_filtros_escenarios', 'paso_3c_aplicar_filtros'],
        bootstrap: 'demo_texto',
      },
      {
        id: 'm1_modos_lectura',
        moduloId: 'm1',
        codigo: '1.4',
        tituloKey: 'tour-sub-m1-modos-titulo',
        tituloFallback: 'Modos: Libro, Sin lectura y Cómic',
        descKey: 'tour-sub-m1-modos-desc',
        descFallback: 'Cambia con un botón entre lectura continua, lectura visual silenciosa o modo Cómic.',
        formato: 'animacion',
        pasoIds: ['paso_modos_escenarios', 'paso_modos_lectura'],
        bootstrap: 'demo_texto',
      },
    ],
  },
  {
    id: 'm2',
    numero: 2,
    icono: 'audio',
    tituloKey: 'tour-mod-m2-titulo',
    tituloFallback: 'Voces, Motores y Tienda',
    descKey: 'tour-mod-m2-desc',
    descFallback: 'Entiende los distintos motores de voz, cambia de voz en vivo y explora la Tienda y Clonación.',
    submodulos: [
      {
        id: 'm2_motores_voz',
        moduloId: 'm2',
        codigo: '2.1',
        tituloKey: 'tour-sub-m2-motores-titulo',
        tituloFallback: 'Por qué existen distintos motores de voz',
        descKey: 'tour-sub-m2-motores-desc',
        descFallback: 'Compara nube vs. modelos locales rápidos y neuronales según la potencia de tu PC.',
        formato: 'animacion',
        pasoIds: ['paso_modelos_voz_intro', 'paso_modelos_voz_anim'],
        bootstrap: 'demo_texto',
      },
      {
        id: 'm2_idioma_voz',
        moduloId: 'm2',
        codigo: '2.2',
        tituloKey: 'tour-sub-m2-idioma-titulo',
        tituloFallback: 'Cambiar idioma, voz y velocidad',
        descKey: 'tour-sub-m2-idioma-desc',
        descFallback: 'Filtra por idioma, prueba voces en vivo y ajusta la velocidad de lectura.',
        formato: 'practica',
        pasoIds: ['paso_2_idioma_y_voz'],
        bootstrap: 'demo_texto',
      },
      {
        id: 'm2_tienda_clonacion',
        moduloId: 'm2',
        codigo: '2.3',
        tituloKey: 'tour-sub-m2-tienda-titulo',
        tituloFallback: 'Tienda de Voces, VoiceLab y Clonación',
        descKey: 'tour-sub-m2-tienda-desc',
        descFallback: 'Descarga voces offline, mezcla voces Kokoro, clona tu voz y calibra Ducking/EQ.',
        formato: 'mixto',
        pasoIds: ['paso_tienda_ubicacion', 'paso_audio_eq_ducking', 'paso_tienda_voicelab'],
        bootstrap: 'config_audio',
      },
    ],
  },
  {
    id: 'm3',
    numero: 3,
    icono: 'columnas',
    tituloKey: 'tour-mod-m3-titulo',
    tituloFallback: 'Control de Página y Márgenes',
    descKey: 'tour-mod-m3-desc',
    descFallback: 'Domina columnas, márgenes automáticos ajustables y exclusión de bloques.',
    submodulos: [
      {
        id: 'm3_columnas',
        moduloId: 'm3',
        codigo: '3.1',
        tituloKey: 'tour-sub-m3-columnas-titulo',
        tituloFallback: 'Ajuste automático y columnas (límites verticales)',
        descKey: 'tour-sub-m3-columnas-desc',
        descFallback: 'Entiende el ajuste automático con clic derecho y divide varias columnas manualmente.',
        formato: 'mixto',
        pasoIds: ['paso_m3_auto_limites', 'paso_4a_limites_columnas'],
        bootstrap: 'demo_limites',
      },
      {
        id: 'm3_margenes',
        moduloId: 'm3',
        codigo: '3.2',
        tituloKey: 'tour-sub-m3-margenes-titulo',
        tituloFallback: 'Márgenes automáticos, encabezados y pies',
        descKey: 'tour-sub-m3-margenes-desc',
        descFallback: 'LiraLoud detecta márgenes automáticamente: aprende a ajustarlos o desactivar el ajuste.',
        formato: 'mixto',
        pasoIds: ['paso_4b_limites_horizontales'],
        bootstrap: 'demo_limites',
      },
      {
        id: 'm3_excluir',
        moduloId: 'm3',
        codigo: '3.3',
        tituloKey: 'tour-sub-m3-excluir-titulo',
        tituloFallback: 'Excluir texto puntual (Alt+Clic)',
        descKey: 'tour-sub-m3-excluir-desc',
        descFallback: 'Censura tablas, pies o recuadros específicos que no quieres escuchar.',
        formato: 'practica',
        pasoIds: ['paso_4c_excluir_texto'],
        bootstrap: 'demo_limites',
      },
    ],
  },
  {
    id: 'm4',
    numero: 4,
    icono: 'teatro',
    tituloKey: 'tour-mod-m4-titulo',
    tituloFallback: 'Pronunciación y Modo Teatro',
    descKey: 'tour-mod-m4-desc',
    descFallback: 'Personaliza siglas y dale voces distintas a cada personaje de tus diálogos.',
    submodulos: [
      {
        id: 'm4_diccionario',
        moduloId: 'm4',
        codigo: '4.1',
        tituloKey: 'tour-sub-m4-dicc-titulo',
        tituloFallback: 'Diccionario de abreviaturas',
        descKey: 'tour-sub-m4-dicc-desc',
        descFallback: 'Define cómo se pronuncian siglas, pruébalas en vivo y actívalas o desactívalas.',
        formato: 'mixto',
        pasoIds: [
          'paso_m4_abrev_intro',
          'paso_6_abrir_abreviaturas',
          'paso_7a_campo_sigla',
          'paso_7b_campo_significado',
          'paso_8_leer_abreviatura',
          'paso_8b_desactivar_abreviatura',
          'paso_8c_comprobar_desactivado',
        ],
        bootstrap: 'demo_diccionario',
      },
      {
        id: 'm4_teatro',
        moduloId: 'm4',
        codigo: '4.2',
        tituloKey: 'tour-sub-m4-teatro-titulo',
        tituloFallback: 'Modo Teatro multi-voz',
        descKey: 'tour-sub-m4-teatro-desc',
        descFallback: 'Usa la sintaxis Personaje: diálogo, asigna voces por actor y escucha el resultado.',
        formato: 'mixto',
        pasoIds: [
          'paso_m4_teatro_intro',
          'paso_9a_abrir_teatro',
          'paso_9b_explicar_dos_puntos',
          'paso_9c_asignar_voz_teatro',
          'paso_9d_probar_teatro',
        ],
        bootstrap: 'demo_teatro',
      },
      {
        id: 'm4_teatro_brocha',
        moduloId: 'm4',
        codigo: '4.3',
        tituloKey: 'tour-sub-m4-brocha-titulo',
        tituloFallback: 'Modo Brocha (Marcaje)',
        descKey: 'tour-sub-m4-brocha-desc',
        descFallback: 'Pinta diálogos con guiones directamente en la página y escucha el cambio de voz.',
        formato: 'practica',
        pasoIds: [
          'paso_m4_brocha_activar',
          'paso_m4_brocha_pintar',
          'paso_m4_brocha_probar',
        ],
        bootstrap: 'demo_teatro_brocha',
      },
    ],
  },
  {
    id: 'm5',
    numero: 5,
    icono: 'ia',
    tituloKey: 'tour-mod-m5-titulo',
    tituloFallback: 'Lira AI y Traducción',
    descKey: 'tour-mod-m5-desc',
    descFallback: 'Consulta tu libro con IA (local o nube) y traduce en vivo mientras escuchas.',
    submodulos: [
      {
        id: 'm5_ia',
        moduloId: 'm5',
        codigo: '5.1',
        tituloKey: 'tour-sub-m5-ia-titulo',
        tituloFallback: 'Lira AI: Chat, Solicitudes y Fuentes RAG',
        descKey: 'tour-sub-m5-ia-desc',
        descFallback: 'Chatea con el PDF, elige tus fuentes (notas/subrayados) y conecta Ollama o APIs.',
        formato: 'mixto',
        pasoIds: [
          'paso_m5_ia_intro',
          'paso_10a_abrir_ia',
          'paso_10b_chat_ia',
          'paso_10c_solicitudes_ia',
          'paso_10d_fuentes_ia',
          'paso_10e_modelos_ia',
        ],
        bootstrap: 'demo_ia',
      },
      {
        id: 'm5_traductor',
        moduloId: 'm5',
        codigo: '5.2',
        tituloKey: 'tour-sub-m5-trad-titulo',
        tituloFallback: 'Traductor en vivo y de documentos',
        descKey: 'tour-sub-m5-trad-desc',
        descFallback: 'Motores Google y Argos offline, traducción en vivo y traducción de páginas completas.',
        formato: 'mixto',
        pasoIds: [
          'paso_m5_trad_motores',
          'paso_10f_abrir_traductor',
          'paso_10g_trad_activar',
          'paso_10h_trad_origen',
          'paso_10i_trad_destino',
          'paso_10j_trad_modos',
          'paso_10k_probar_traductor',
          'paso_m5_trad_documento',
        ],
        bootstrap: 'demo_traduccion',
      },
    ],
  },
  {
    id: 'm6',
    numero: 6,
    icono: 'nota',
    tituloKey: 'tour-mod-m6-titulo',
    tituloFallback: 'Subrayados, Recortes y Notas',
    descKey: 'tour-mod-m6-desc',
    descFallback: 'Resalta pasajes clave, captura gráficas o imágenes y organiza tus notas sin salir de la lectura.',
    submodulos: [
      {
        id: 'm6_subrayado',
        moduloId: 'm6',
        codigo: '6.1',
        tituloKey: 'tour-sub-m6-subrayar-titulo',
        tituloFallback: 'Subrayado por colores',
        descKey: 'tour-sub-m6-subrayar-desc',
        descFallback: 'Marca ideas clave por color directamente sobre las páginas del documento.',
        formato: 'practica',
        pasoIds: ['paso_m6_extraccion_intro', 'paso_10l_subrayar_azul', 'paso_10m_subrayar_rosa'],
        bootstrap: 'demo_extraccion',
      },
      {
        id: 'm6_recortes',
        moduloId: 'm6',
        codigo: '6.2',
        tituloKey: 'tour-sub-m6-recortes-titulo',
        tituloFallback: 'Recortes y Gestor de extracciones',
        descKey: 'tour-sub-m6-recortes-desc',
        descFallback: 'Captura gráficos o tablas con recorte rectangular y expórtalos desde el gestor.',
        formato: 'practica',
        pasoIds: [
          'paso_m6_recorte_gesto',
          'paso_10n_capturar_recorte',
          'paso_10o_abrir_gestor',
          'paso_10p_explorar_gestor',
        ],
        bootstrap: 'demo_extraccion',
      },
      {
        id: 'm6_notas',
        moduloId: 'm6',
        codigo: '6.3',
        tituloKey: 'tour-sub-m6-notas-titulo',
        tituloFallback: 'Notas rápidas y Cuaderno',
        descKey: 'tour-sub-m6-notas-desc',
        descFallback: 'Crea notas flotantes con Alt+N y gestiona el cuaderno completo con N.',
        formato: 'practica',
        pasoIds: ['paso_m6_notas_intro', 'paso_10q_nota_rapida', 'paso_10r_cuaderno_apuntes'],
        bootstrap: 'demo_notas',
      },
    ],
  },
  {
    id: 'm7',
    numero: 7,
    icono: 'ocr',
    tituloKey: 'tour-mod-m7-titulo',
    tituloFallback: 'OCR y Exportación (Audio y PDF)',
    descKey: 'tour-mod-m7-desc',
    descFallback: 'Convierte imágenes y escaneos en texto legible y descarga tus documentos en PDF o en audio MP3.',
    submodulos: [
      {
        id: 'm7_ocr',
        moduloId: 'm7',
        codigo: '7.1',
        tituloKey: 'tour-sub-m7-ocr-titulo',
        tituloFallback: 'Reconocimiento OCR',
        descKey: 'tour-sub-m7-ocr-desc',
        descFallback: 'Escanea páginas que son imagen para poder leerlas, subrayarlas y buscar texto.',
        formato: 'animacion',
        pasoIds: ['paso_m7_ocr_imagen_intro', 'paso_m7_ocr_modos'],
        bootstrap: 'demo_texto',
      },
      {
        id: 'm7_mp3',
        moduloId: 'm7',
        codigo: '7.2',
        tituloKey: 'tour-sub-m7-mp3-titulo',
        tituloFallback: 'Exportar Audio y Documentos (PDF)',
        descKey: 'tour-sub-m7-mp3-desc',
        descFallback: 'Genera archivos de audio MP3/WAV o descarga tus documentos PDF con subrayados y ediciones.',
        formato: 'animacion',
        pasoIds: ['paso_m7_exportar_intro', 'paso_10t_descargar_audio'],
        bootstrap: 'demo_texto',
      },
    ],
  },
  {
    id: 'm8',
    numero: 8,
    icono: 'comic',
    tituloKey: 'tour-mod-m8-titulo',
    tituloFallback: 'Modo Cómic y Manga',
    descKey: 'tour-mod-m8-desc',
    descFallback: 'Crea viñetas y globos propios, reproduce en secuencia o solo lectura y combínalo con Teatro.',
    submodulos: [
      {
        id: 'm8_modo_y_direccion',
        moduloId: 'm8',
        codigo: '8.1',
        tituloKey: 'tour-sub-m8-modo-dir-titulo',
        tituloFallback: 'Por qué Modo Cómic y dirección de lectura',
        descKey: 'tour-sub-m8-modo-dir-desc',
        descFallback: 'Entiende por qué los cómics necesitan otro formato y cambia entre Cómic y Manga.',
        formato: 'animacion',
        pasoIds: ['paso_m8_comic_porque', 'paso_m8_comic_direccion'],
        bootstrap: 'demo_comic',
      },
      {
        id: 'm8_editar_vinietas',
        moduloId: 'm8',
        codigo: '8.2',
        tituloKey: 'tour-sub-m8-editar-titulo',
        tituloFallback: 'Ajustar márgenes de una viñeta',
        descKey: 'tour-sub-m8-editar-desc',
        descFallback: 'Usa el editor de viñetas para corregir un borde recortado en vivo.',
        formato: 'mixto',
        pasoIds: ['paso_comic_vinietas', 'paso_m8_practica_margen_vinieta'],
        bootstrap: 'demo_comic',
      },
      {
        id: 'm8_globos_texto',
        moduloId: 'm8',
        codigo: '8.3',
        tituloKey: 'tour-sub-m8-globos-titulo',
        tituloFallback: 'Borrar y crear globos de texto',
        descKey: 'tour-sub-m8-globos-desc',
        descFallback: 'Elimina globos sobrantes y dibuja nuevos globos sobre el cómic.',
        formato: 'practica',
        pasoIds: ['paso_m8_practica_borrar_globo', 'paso_m8_practica_crear_globo'],
        bootstrap: 'demo_comic',
      },
      {
        id: 'm8_orden_lectura',
        moduloId: 'm8',
        codigo: '8.4',
        tituloKey: 'tour-sub-m8-orden-titulo',
        tituloFallback: 'Cambiar el orden de viñetas y globos',
        descKey: 'tour-sub-m8-orden-desc',
        descFallback: 'Corrige la secuencia de lectura cuando dos cuadros están invertidos.',
        formato: 'practica',
        pasoIds: ['paso_m8_practica_orden'],
        bootstrap: 'demo_comic',
      },
      {
        id: 'm8_teatro_y_secuencia',
        moduloId: 'm8',
        codigo: '8.5',
        tituloKey: 'tour-sub-m8-teatro-seq-titulo',
        tituloFallback: 'Modo Teatro en Cómic, Secuencia y extras',
        descKey: 'tour-sub-m8-teatro-seq-desc',
        descFallback: 'Asigna voces a los globos, reproduce en secuencia y añade efectos de sonido.',
        formato: 'mixto',
        pasoIds: ['paso_comic_secuencia_teatro', 'paso_m8_practica_teatro_comic', 'paso_m8_practica_secuencia'],
        bootstrap: 'demo_comic',
      },
    ],
  },
  {
    id: 'm9',
    numero: 9,
    icono: 'estilo',
    tituloKey: 'tour-mod-m9-titulo',
    tituloFallback: 'Estilo, Modo Zen y Preferencias',
    descKey: 'tour-mod-m9-desc',
    descFallback: 'Personaliza temas, presencia de botones, resaltado de palabras, atajos, rendimiento e idioma.',
    submodulos: [
      {
        id: 'm9_temas_colores',
        moduloId: 'm9',
        codigo: '9.1',
        tituloKey: 'tour-sub-m9-temas-titulo',
        tituloFallback: 'Temas, colores y aspecto de página',
        descKey: 'tour-sub-m9-temas-desc',
        descFallback: 'Elige paletas visuales, modo noche y apariencia del documento.',
        formato: 'mixto',
        pasoIds: ['paso_m9_estilo_intro', 'paso_m9_estilo_temas_vivo'],
        bootstrap: 'config_estilo',
      },
      {
        id: 'm9_zen_botones',
        moduloId: 'm9',
        codigo: '9.2',
        tituloKey: 'tour-sub-m9-zen-titulo',
        tituloFallback: 'Modo Zen y presencia de botones',
        descKey: 'tour-sub-m9-zen-desc',
        descFallback: 'Despeja la barra superior y decide qué botones mostrar.',
        formato: 'mixto',
        pasoIds: ['paso_estilo_zen', 'paso_m9_botones_vivo'],
        bootstrap: 'config_estilo',
      },
      {
        id: 'm9_resaltado_palabras',
        moduloId: 'm9',
        codigo: '9.3',
        tituloKey: 'tour-sub-m9-resaltado-titulo',
        tituloFallback: 'Resaltado de palabras y subtítulos',
        descKey: 'tour-sub-m9-resaltado-desc',
        descFallback: 'Ajusta el color, modo y espaciado del resaltado y subtítulos.',
        formato: 'mixto',
        pasoIds: ['paso_m9_resaltado_intro', 'paso_m9_resaltado_vivo'],
        bootstrap: 'config_estilo',
      },
      {
        id: 'm9_preferencias_avanzadas',
        moduloId: 'm9',
        codigo: '9.4',
        tituloKey: 'tour-sub-m9-prefs-titulo',
        tituloFallback: 'Atajos, Rendimiento e Idioma',
        descKey: 'tour-sub-m9-prefs-desc',
        descFallback: 'Configura atajos de teclado, privacidad offline, rendimiento e idioma.',
        formato: 'mixto',
        pasoIds: ['paso_m9_atajos_vivo', 'paso_m9_rendimiento_vivo', 'paso_estilo_temas_atajos'],
        bootstrap: 'config_estilo',
      },
    ],
  },
];

function deduplicarIds(ids: unknown): string[] {
  if (!Array.isArray(ids)) return [];
  const vistos = new Set<string>();
  const out: string[] = [];
  for (const item of ids) {
    if (typeof item === 'string') {
      const limpio = item.trim();
      if (limpio && !vistos.has(limpio)) {
        vistos.add(limpio);
        out.push(limpio);
      }
    }
  }
  return out;
}

export function normalizarProgresoTutorial(raw?: Partial<ProgresoTutorialData> | null): ProgresoTutorialData {
  return {
    completado: Boolean(raw?.completado),
    modulos_completados: deduplicarIds(raw?.modulos_completados),
    submodulos_completados: deduplicarIds(raw?.submodulos_completados),
  };
}

export function obtenerModuloPorId(moduloId: string | null | undefined): ModuloTutorialDef | null {
  if (!moduloId) return null;
  return MODULOS_TUTORIAL.find((m) => m.id === moduloId) || null;
}

export function obtenerSubmoduloPorId(submoduloId: string | null | undefined): SubmoduloTutorialDef | null {
  if (!submoduloId) return null;
  for (const mod of MODULOS_TUTORIAL) {
    const found = mod.submodulos.find((s) => s.id === submoduloId);
    if (found) return found;
  }
  return null;
}

export function obtenerModuloDeSubmodulo(submoduloId: string | null | undefined): ModuloTutorialDef | null {
  const sub = obtenerSubmoduloPorId(submoduloId);
  return sub ? obtenerModuloPorId(sub.moduloId) : null;
}

export function obtenerSubmoduloPorPasoId(pasoId: string | null | undefined): SubmoduloTutorialDef | null {
  if (!pasoId) return null;
  for (const mod of MODULOS_TUTORIAL) {
    for (const sub of mod.submodulos) {
      if (sub.pasoIds.includes(pasoId)) return sub;
    }
  }
  return null;
}

export function obtenerSiguienteModulo(moduloId: string | null | undefined): ModuloTutorialDef | null {
  if (!moduloId) return MODULOS_TUTORIAL[0] || null;
  const idx = MODULOS_TUTORIAL.findIndex((m) => m.id === moduloId);
  if (idx === -1 || idx >= MODULOS_TUTORIAL.length - 1) return null;
  return MODULOS_TUTORIAL[idx + 1];
}

export function obtenerSiguienteSubmodulo(submoduloId: string | null | undefined): SubmoduloTutorialDef | null {
  const todos = MODULOS_TUTORIAL.flatMap((m) => m.submodulos);
  if (!submoduloId) return todos[0] || null;
  const idx = todos.findIndex((s) => s.id === submoduloId);
  if (idx === -1 || idx >= todos.length - 1) return null;
  return todos[idx + 1];
}

export function obtenerPasoIdsDeModulo(moduloId: string): string[] {
  const mod = obtenerModuloPorId(moduloId);
  if (!mod) return [];
  return mod.submodulos.flatMap((s) => s.pasoIds);
}

export function obtenerPasoIdsParaEjecucion(
  modo: ModoEjecucionTutorial,
  objetivoId: string
): string[] {
  if (modo === 'modulo') return obtenerPasoIdsDeModulo(objetivoId);
  if (modo === 'submodulo') return obtenerSubmoduloPorId(objetivoId)?.pasoIds.slice() || [];
  return [];
}

export function marcarSubmoduloCompletadoPure(
  progresoActual: Partial<ProgresoTutorialData> | null | undefined,
  submoduloId: string
): ProgresoTutorialData {
  const base = normalizarProgresoTutorial(progresoActual);
  const sub = obtenerSubmoduloPorId(submoduloId);
  if (!sub) return base;

  const subSet = new Set(base.submodulos_completados);
  subSet.add(sub.id);

  const modSet = new Set(base.modulos_completados);
  const moduloPadre = obtenerModuloPorId(sub.moduloId);
  if (moduloPadre && moduloPadre.submodulos.every((s) => subSet.has(s.id))) {
    modSet.add(moduloPadre.id);
  }

  const todosCompletos = MODULOS_TUTORIAL.every((m) => modSet.has(m.id));
  return {
    completado: base.completado || todosCompletos,
    modulos_completados: MODULOS_TUTORIAL.map((m) => m.id).filter((id) => modSet.has(id)),
    submodulos_completados: MODULOS_TUTORIAL.flatMap((m) => m.submodulos.map((s) => s.id)).filter(
      (id) => subSet.has(id)
    ),
  };
}

export function marcarModuloCompletadoPure(
  progresoActual: Partial<ProgresoTutorialData> | null | undefined,
  moduloId: string
): ProgresoTutorialData {
  const mod = obtenerModuloPorId(moduloId);
  if (!mod) return normalizarProgresoTutorial(progresoActual);
  let res = normalizarProgresoTutorial(progresoActual);
  for (const sub of mod.submodulos) {
    res = marcarSubmoduloCompletadoPure(res, sub.id);
  }
  return res;
}

export function calcularProgresoTutorial(
  progresoActual: Partial<ProgresoTutorialData> | null | undefined
): ResumenProgresoTutorial {
  const norm = normalizarProgresoTutorial(progresoActual);
  const modSet = new Set(norm.modulos_completados);
  const subSet = new Set(norm.submodulos_completados);

  const totalModulos = MODULOS_TUTORIAL.length;
  const totalSubmodulos = MODULOS_TUTORIAL.reduce((acc, m) => acc + m.submodulos.length, 0);
  const modulosCompletados = MODULOS_TUTORIAL.filter((m) => modSet.has(m.id)).length;
  const submodulosCompletados = MODULOS_TUTORIAL.flatMap((m) => m.submodulos).filter((s) =>
    subSet.has(s.id)
  ).length;
  const porcentaje =
    totalSubmodulos > 0 ? Math.round((submodulosCompletados / totalSubmodulos) * 100) : 0;

  const primerPendiente = MODULOS_TUTORIAL.find((m) => !modSet.has(m.id));
  const siguienteModuloRecomendadoId = primerPendiente ? primerPendiente.id : MODULOS_TUTORIAL[0].id;

  return {
    modulosCompletados,
    totalModulos,
    submodulosCompletados,
    totalSubmodulos,
    porcentaje,
    siguienteModuloRecomendadoId,
  };
}
