import { traducirTextoLegacy } from '../../compat/tutorialBridge';
import { aplicarFormatoNota } from './notasFormato';

export interface FormatoBtnSpec {
  suffix: string;
  cmd: string;
  arg: string | null;
  titleKey: string;
  titleFallback: string;
  label: string;
  tag: 'b' | 'i' | 'u' | 's' | 'text';
  preventMouseDown?: boolean;
}

export const FORMATOS_BASICOS: ReadonlyArray<FormatoBtnSpec> = [
  { suffix: 'bold', cmd: 'bold', arg: null, titleKey: 'ttl-negrita', titleFallback: 'Negrita (B)', label: 'B', tag: 'b' },
  { suffix: 'italic', cmd: 'italic', arg: null, titleKey: 'ttl-cursiva', titleFallback: 'Cursiva (I)', label: 'I', tag: 'i' },
  { suffix: 'underline', cmd: 'underline', arg: null, titleKey: 'ttl-subrayado', titleFallback: 'Subrayado (U)', label: 'U', tag: 'u' },
  { suffix: 'strike', cmd: 'strikeThrough', arg: null, titleKey: 'ttl-tachado', titleFallback: 'Tachado', label: 'S', tag: 's' },
];

export const FORMATOS_ENCABEZADO: ReadonlyArray<FormatoBtnSpec> = [
  { suffix: 'h1', cmd: 'heading', arg: '<h1>', titleKey: 'ttl-h1', titleFallback: 'Encabezado 1', label: 'H1', tag: 'text', preventMouseDown: true },
  { suffix: 'h2', cmd: 'heading', arg: '<h2>', titleKey: 'ttl-h2', titleFallback: 'Encabezado 2', label: 'H2', tag: 'text', preventMouseDown: true },
  { suffix: 'h3', cmd: 'heading', arg: '<h3>', titleKey: 'ttl-h3', titleFallback: 'Encabezado 3', label: 'H3', tag: 'text', preventMouseDown: true },
];

export interface AccionIANotaSpec {
  accion: 'mejorar' | 'ortografia' | 'expandir' | 'custom';
  i18nKey: string;
  fallback: string;
  iconoEmoji: string;
}

export const ACCIONES_IA_NOTAS: ReadonlyArray<AccionIANotaSpec> = [
  { accion: 'mejorar', i18nKey: 'btn-ia-mejorar', fallback: 'Mejorar redacción', iconoEmoji: '✍️' },
  { accion: 'ortografia', i18nKey: 'btn-ia-ortografia', fallback: 'Corregir ortografía', iconoEmoji: '🔤' },
  { accion: 'expandir', i18nKey: 'btn-ia-expandir', fallback: 'Explicar conceptos', iconoEmoji: '💡' },
  { accion: 'custom', i18nKey: 'btn-ia-custom', fallback: 'Petición personalizada...', iconoEmoji: '🎯' },
];

function renderEtiquetaFormato(tag: FormatoBtnSpec['tag'], label: string) {
  if (tag === 'b') return <b>{label}</b>;
  if (tag === 'i') return <i>{label}</i>;
  if (tag === 'u') return <u>{label}</u>;
  if (tag === 's') return <s>{label}</s>;
  return label;
}

export function GrupoBotonesFormato({
  items,
  idSufijo,
  editorId,
}: {
  items: ReadonlyArray<FormatoBtnSpec>;
  idSufijo: 'rapida' | 'general';
  editorId: string;
}) {
  return (
    <>
      {items.map((btn) => (
        <button
          key={btn.suffix}
          type="button"
          className="notas-fmt-btn"
          id={`btn-fmt-${btn.suffix}-${idSufijo}`}
          onMouseDown={btn.preventMouseDown ? (e) => e.preventDefault() : undefined}
          onClick={() => aplicarFormatoNota(btn.cmd, btn.arg, editorId)}
          title={traducirTextoLegacy(btn.titleKey, btn.titleFallback)}
          data-i18n-title={btn.titleKey}
        >
          {renderEtiquetaFormato(btn.tag, btn.label)}
        </button>
      ))}
    </>
  );
}
