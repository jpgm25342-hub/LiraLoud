import { useEffect, useState } from 'preact/hooks';
import { useStore } from '@nanostores/preact';
import { $secuenciaVinietas } from '../../engines/audio/secuenciaVinietasEngine';
import {
  $editorVinietas,
  cerrarEditorVinietas,
  eliminarSeleccionEditor,
  establecerHerramientaEditor,
  guardarLayoutEditor,
  mostrarAvisoEditorVinietas,
  restaurarLayoutEditor,
  type HerramientaEditorVinietas,
} from '../../engines/comic/editorVinietasEngine';
import { globosDeVinieta } from '../../engines/comic/editorVinietasPure';
import { $idiomaActual, t } from '../../i18n';
import { $leyendo } from '../../store';
import { EditorVinietasAudioPopover } from './EditorVinietasAudioPopover';

interface BotonHerramientaDef {
  id: HerramientaEditorVinietas;
  i18n: string;
  texto: string;
  i18nTitle: string;
  titulo: string;
}

const HERRAMIENTAS: ReadonlyArray<BotonHerramientaDef> = [
  {
    id: 'seleccionar',
    i18n: 'btn-vinietas-seleccionar',
    texto: 'Mover / Ajustar',
    i18nTitle: 'ttl-vinietas-seleccionar',
    titulo: 'Seleccionar, mover, redimensionar o arrastrar números para cambiar el orden',
  },
  {
    id: 'vinieta',
    i18n: 'btn-vinieta-agregar',
    texto: '+ Viñeta',
    i18nTitle: 'ttl-vinieta-agregar',
    titulo: 'Dibujar una nueva viñeta (línea roja) sobre la página',
  },
  {
    id: 'globo',
    i18n: 'btn-globo-agregar',
    texto: '+ Globo',
    i18nTitle: 'ttl-globo-agregar',
    titulo: 'Dibujar un nuevo globo de texto sobre la página',
  },
  {
    id: 'renumerar',
    i18n: 'btn-vinietas-renumerar',
    texto: 'Renumerar',
    i18nTitle: 'ttl-vinietas-renumerar',
    titulo: 'Haz clic en los globitos numéricos en el orden deseado',
  },
];

function textoAyudaHerramienta(herramienta: HerramientaEditorVinietas, siguienteVinieta: number): string {
  if (herramienta === 'vinieta') {
    return t('ayuda-vinieta-dibujar', 'Arrastra sobre el lienzo para crear una viñeta roja.');
  }
  if (herramienta === 'globo') {
    return t('ayuda-globo-dibujar', 'Arrastra sobre el lienzo para agregar un globo de texto.');
  }
  if (herramienta === 'renumerar') {
    return t(
      'ayuda-vinietas-renumerar',
      'Haz clic en los números en orden (siguiente viñeta: {siguiente}).',
      { siguiente: siguienteVinieta }
    );
  }
  return t(
    'ayuda-vinietas-seleccionar',
    'Arrastra las esquinas para adaptar a cortes diagonales, los bordes para margen o un número sobre otro para reordenar.'
  );
}

interface BarraEstadoProps {
  cargando: boolean;
  guardando: boolean;
  totalVinietas: number;
  totalGlobos: number;
  error: string;
  herramienta: HerramientaEditorVinietas;
  siguienteVinieta: number;
}

function BarraEstadoEditor(props: BarraEstadoProps) {
  const conteo = props.cargando
    ? t('lbl-vinietas-detectando', 'Detectando viñetas...')
    : t('lbl-vinietas-conteo', '{vinietas} viñetas · {globos} globos', {
        vinietas: props.totalVinietas,
        globos: props.totalGlobos,
      });
  const ayuda = props.error || textoAyudaHerramienta(props.herramienta, props.siguienteVinieta);
  return (
    <div className="editor-vinietas-estado">
      {props.guardando && (
        <span className="editor-vinietas-ayuda" data-i18n="lbl-vinietas-guardando-cambios">
          {t('lbl-vinietas-guardando-cambios', 'Guardando cambios...')}
        </span>
      )}
      <span className="editor-vinietas-conteo">{conteo}</span>
      <span className="editor-vinietas-ayuda">{ayuda}</span>
    </div>
  );
}

interface AccionesEditorProps {
  ocupado: boolean;
  guardando: boolean;
  sucio: boolean;
  haySeleccion: boolean;
  audioActivo: boolean;
  conteoAudiosSel: number;
  onAlternarAudio: () => void;
}

function GrupoAccionesEditor(p: AccionesEditorProps) {
  const etiquetaAudio = p.conteoAudiosSel > 0
    ? t('btn-vinietas-audio-conteo', '♪ Audio ({count})', { count: p.conteoAudiosSel })
    : t('btn-vinietas-insertar-audio', 'Insertar audio');
  return (
    <div className="editor-vinietas-grupo">
      <button
        type="button"
        id="btn-ed-audio"
        className={`editor-vinietas-btn${p.audioActivo ? ' activo' : ''}`}
        disabled={p.ocupado}
        onClick={p.onAlternarAudio}
        title={t('ttl-vinietas-audio', 'Insertar efecto de sonido (SFX) en la viñeta seleccionada')}
        data-i18n-title="ttl-vinietas-audio"
      >
        <span data-i18n={p.conteoAudiosSel > 0 ? undefined : 'btn-vinietas-insertar-audio'}>
          {etiquetaAudio}
        </span>
      </button>
      <button
        type="button"
        id="btn-ed-eliminar"
        className="editor-vinietas-btn"
        disabled={p.ocupado || !p.haySeleccion}
        onClick={() => eliminarSeleccionEditor()}
        title={t('ttl-vinietas-eliminar', 'Eliminar la viñeta o globo seleccionado (Supr)')}
        data-i18n-title="ttl-vinietas-eliminar"
      >
        <span data-i18n="btn-vinietas-eliminar">{t('btn-vinietas-eliminar', 'Eliminar')}</span>
      </button>
      <button
        type="button"
        id="btn-ed-guardar"
        className={`editor-vinietas-btn${p.sucio ? ' primario' : ''}`}
        disabled={p.ocupado}
        onClick={() => { void guardarLayoutEditor(); }}
        title={t('ttl-vinietas-guardar', 'Guardar cambios y actualizar la lectura (Ctrl+S)')}
        data-i18n-title="ttl-vinietas-guardar"
      >
        <span data-i18n={p.guardando ? 'btn-vinietas-guardando' : 'btn-vinietas-guardar'}>
          {p.guardando ? t('btn-vinietas-guardando', 'Guardando...') : t('btn-vinietas-guardar', 'Guardar')}
        </span>
      </button>
      <button
        type="button"
        id="btn-ed-restaurar"
        className="editor-vinietas-btn"
        disabled={p.ocupado}
        onClick={() => { void restaurarLayoutEditor(); }}
        title={t('ttl-vinietas-restaurar', 'Restaurar autodetección automática en esta página')}
        data-i18n-title="ttl-vinietas-restaurar"
      >
        <span data-i18n="btn-vinietas-restaurar">{t('btn-vinietas-restaurar', 'Restaurar')}</span>
      </button>
      <button
        type="button"
        id="btn-ed-cerrar"
        className="editor-vinietas-btn cerrar"
        disabled={p.guardando}
        onClick={() => { void cerrarEditorVinietas(); }}
        title={t('ttl-vinietas-cerrar', 'Cerrar editor de viñetas')}
        data-i18n-title="ttl-vinietas-cerrar"
      >
        <span data-i18n="btn-vinietas-cerrar">{t('btn-vinietas-cerrar', 'Cerrar')}</span>
      </button>
    </div>
  );
}

function resolverVinietaSeleccionada(
  st: ReturnType<typeof $editorVinietas.get>
) {
  if (st.seleccion?.tipo !== 'vinieta') return null;
  return st.layout.vinietas.find((v) => v.id === st.seleccion?.id) ?? null;
}

function contarAudiosVinieta(vinieta: ReturnType<typeof resolverVinietaSeleccionada>): number {
  if (!vinieta) return 0;
  if (Array.isArray(vinieta.audios_sfx) && vinieta.audios_sfx.length > 0) return vinieta.audios_sfx.length;
  return vinieta.audio_sfx?.archivo ? 1 : 0;
}

export function EditorVinietasBar() {
  useStore($idiomaActual);
  const st = useStore($editorVinietas);
  const leyendo = useStore($leyendo);
  const secuencia = useStore($secuenciaVinietas);
  const [audioAbierto, setAudioAbierto] = useState(false);
  const vinietaSel = resolverVinietaSeleccionada(st);

  useEffect(() => {
    if (!vinietaSel) setAudioAbierto(false);
  }, [vinietaSel]);

  if (!st.activo || leyendo || secuencia.activo) return null;

  const ocupado = st.cargando || st.guardando;
  const conteoAudiosSel = contarAudiosVinieta(vinietaSel);

  const manejarClickAudio = () => {
    if (!vinietaSel) {
      mostrarAvisoEditorVinietas(t('msg-vinietas-selecciona-para-audio', 'Selecciona una viñeta antes de insertar audio'));
      return;
    }
    setAudioAbierto((v) => !v);
  };

  return (
    <aside
      id="editor-vinietas-bar"
      className="editor-vinietas-bar"
      role="toolbar"
      aria-label={t('aria-editor-vinietas', 'Editor de viñetas y globos')}
      data-i18n-aria-label="aria-editor-vinietas"
    >
      {audioAbierto && vinietaSel && (
        <EditorVinietasAudioPopover
          vinieta={vinietaSel}
          numeroVinieta={vinietaSel.orden + 1}
          globosVinieta={globosDeVinieta(st.layout, vinietaSel.id)}
          onCerrar={() => setAudioAbierto(false)}
        />
      )}

      <div className="editor-vinietas-grupo">
        {HERRAMIENTAS.map((h) => (
          <button
            key={h.id}
            type="button"
            id={`btn-ed-tool-${h.id}`}
            className={`editor-vinietas-btn${st.herramienta === h.id ? ' activo' : ''}`}
            disabled={ocupado}
            onClick={() => establecerHerramientaEditor(h.id)}
            title={t(h.i18nTitle, h.titulo)}
            data-i18n-title={h.i18nTitle}
            aria-pressed={st.herramienta === h.id}
          >
            <span data-i18n={h.i18n}>{t(h.i18n, h.texto)}</span>
          </button>
        ))}
      </div>

      <span className="editor-vinietas-sep" aria-hidden="true" />

      <GrupoAccionesEditor
        ocupado={ocupado}
        guardando={st.guardando}
        sucio={st.sucio}
        haySeleccion={Boolean(st.seleccion)}
        audioActivo={audioAbierto || conteoAudiosSel > 0}
        conteoAudiosSel={conteoAudiosSel}
        onAlternarAudio={manejarClickAudio}
      />

      <BarraEstadoEditor
        cargando={st.cargando}
        guardando={st.guardando}
        totalVinietas={st.layout.vinietas.length}
        totalGlobos={st.layout.globos.length}
        error={st.error}
        herramienta={st.herramienta}
        siguienteVinieta={st.siguienteRenumerarVinieta}
      />
    </aside>
  );
}
