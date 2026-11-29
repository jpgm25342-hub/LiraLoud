// ============================================================================
// ENSAMBLADOR DE PASOS_HERRAMIENTAS
// ============================================================================

const PASOS_HERRAMIENTAS = [
    ...PASOS_HERR_IA_TRAD,
    ...PASOS_HERR_EDICION,
    ...PASOS_HERR_EXTRACCION,
    ...PASOS_HERR_NOTAS,
    ...PASOS_HERR_CUADERNO,
    ...PASOS_HERR_OCR_CONFIG,
];
window.PASOS_HERRAMIENTAS = PASOS_HERRAMIENTAS;
const PASOS_TOUR_GUI = [...PASOS_LECTURA, ...PASOS_HERRAMIENTAS];
window.PASOS_TOUR_GUI = PASOS_TOUR_GUI;
