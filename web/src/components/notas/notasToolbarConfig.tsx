import { useStore } from '@nanostores/preact';
import { traducirTextoLegacy } from '../../core/runtime/uiRuntimeOps';
import {
  $dictadoEstadoPorBoton,
  CONFIG_UI_DICTADO,
  toggleDictadoVoz,
} from './notasDictado';
import { aplicarFormatoNota } from './notasFormato';
import {
  $iaEstadoPorTipo,
  $menuIANotaAbierto,
  ejecutarAccionIANota,
  toggleMenuIANota,
  type AccionIANota,
  type EstadoBtnIANota,
  type TipoMenuIANota,
} from './notasIA';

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
  accion: AccionIANota;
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
  idSufijo: TipoMenuIANota;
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

export function BotonDictadoNotas({
  btnId,
  editorId,
  iconSize,
  titleKey,
}: {
  btnId: string;
  editorId: string;
  iconSize: number;
  titleKey: string;
}) {
  const estados = useStore($dictadoEstadoPorBoton);
  const estado = estados[btnId] ?? 'inactivo';
  const cfg = CONFIG_UI_DICTADO[estado];
  const label =
    estado === 'inactivo'
      ? traducirTextoLegacy('btn-dictar', cfg.texto)
      : cfg.texto;

  return (
    <button
      type="button"
      className={cfg.grabando ? 'notas-btn-mic grabando' : 'notas-btn-mic'}
      id={btnId}
      disabled={estado === 'procesando'}
      onClick={() => void toggleDictadoVoz(editorId, btnId)}
      title={estado === 'inactivo' ? traducirTextoLegacy(titleKey, cfg.title) : cfg.title}
      data-i18n-title={titleKey}
    >
      <svg viewBox="0 0 24 24" width={iconSize} height={iconSize} fill="currentColor" aria-hidden="true">
        <path d="M12 14c1.66 0 3-1.34 3-3V5c0-1.66-1.34-3-3-3S9 3.34 9 5v6c0 1.66 1.34 3 3 3z" />
        <path d="M17 11c0 2.76-2.24 5-5 5s-5-2.24-5-5H5c0 3.53 2.61 6.43 6 6.92V21h2v-3.08c3.39-.49 6-3.39 6-6.92h-2z" />
      </svg>
      <span className="btn-mic-txt">{label}</span>
    </button>
  );
}

function BotonIALabel({
  tipo,
  estado,
}: {
  tipo: TipoMenuIANota;
  estado: EstadoBtnIANota;
}) {
  if (estado === 'procesando') return <>⏳ Procesando...</>;
  if (estado === 'listo') return <>✅ ¡Listo!</>;
  if (tipo === 'rapida') {
    return <>{traducirTextoLegacy('notas-btn-ia', '✨ IA')}</>;
  }
  return (
    <>
      <svg viewBox="0 0 24 24" width="13" height="13" fill="currentColor" aria-hidden="true">
        <path d="M12 2l1.9 5.6L19.5 9.5l-5.6 1.9L12 17l-1.9-5.6L4.5 9.5l5.6-1.9L12 2zm7 12l1 3 3 1-3 1-1 3-1-3-3-1 3-1 1-3zM5 15l.8 2.2L8 18l-2.2.8L5 21l-.8-2.2L2 18l2.2-.8L5 15z" />
      </svg>
      <span>{traducirTextoLegacy('btn-ia-nota', 'IA')}</span>
    </>
  );
}

export function MenuIANotas({
  tipo,
  editorId,
  tituloId,
  titleKey,
}: {
  tipo: TipoMenuIANota;
  editorId: string;
  tituloId: string;
  titleKey: string;
}) {
  const menuAbierto = useStore($menuIANotaAbierto);
  const estados = useStore($iaEstadoPorTipo);
  const estado = estados[tipo] ?? 'idle';

  return (
    <div style="position:relative; margin-left:auto;">
      <button
        type="button"
        className="notas-btn-ia"
        id={`btn-ia-nota-${tipo}`}
        disabled={estado === 'procesando'}
        onClick={() => toggleMenuIANota(tipo)}
        title={traducirTextoLegacy(titleKey, 'Opciones de Inteligencia Artificial para esta nota')}
        data-i18n-title={titleKey}
        style={tipo === 'general' ? 'display:inline-flex; align-items:center; gap:5px;' : undefined}
      >
        <BotonIALabel tipo={tipo} estado={estado} />
      </button>

      <div
        id={`menu-ia-nota-${tipo}`}
        className="menu-ia-nota-popup"
        style={`display:${menuAbierto === tipo ? 'flex' : 'none'};`}
      >
        {ACCIONES_IA_NOTAS.map((item) => (
          <button
            key={item.accion}
            type="button"
            className="menu-ia-nota-item"
            onClick={() => void ejecutarAccionIANota(item.accion, editorId, tituloId)}
            style={tipo === 'general' ? 'display:flex; align-items:center; gap:7px;' : undefined}
          >
            <span>{item.iconoEmoji}</span>{' '}
            <span data-i18n={item.i18nKey}>
              {traducirTextoLegacy(item.i18nKey, item.fallback)}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}
