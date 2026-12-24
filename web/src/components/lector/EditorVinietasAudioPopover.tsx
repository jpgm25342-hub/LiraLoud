import { useEffect, useState } from 'preact/hooks';
import {
  eliminarAudioSfxComicBridge,
  listarAudiosSfxComicBridge,
  seleccionarEImportarAudioSfxComicBridge,
} from '../../core/webviewBridge';
import { detenerAudioSfxActivo, reproducirAudioSfxVinieta } from '../../engines/audio/secuenciaSfxPlayer';
import {
  actualizarPasoGloboEditor,
  actualizarSecuenciaAudioSeleccion,
} from '../../engines/comic/editorVinietasEngine';
import { obtenerAudiosSfxVinieta } from '../../engines/comic/editorVinietasPure';
import type { AudioSfxItem, AudioSfxVinieta, GloboEditable, VinietaEditable } from '../../types/bridge';

const OPCIONES_PASO = [1, 2, 3, 4, 5, 6, 7, 8] as const;

interface PropsPopoverAudio {
  vinieta: VinietaEditable;
  numeroVinieta: number;
  globosVinieta: GloboEditable[];
  onCerrar: () => void;
}

interface PropsSecuencia {
  numeroVinieta: number;
  globosVinieta: GloboEditable[];
  audios: AudioSfxVinieta[];
  onCambiarPasoGlobo: (globoId: string, paso: number) => void;
  onActualizarItem: (idx: number, parcial: Partial<AudioSfxVinieta>) => void;
  onQuitarItem: (idx: number) => void;
}

function SecuenciaVinietaLista({
  numeroVinieta, globosVinieta, audios, onCambiarPasoGlobo, onActualizarItem, onQuitarItem,
}: PropsSecuencia) {
  const sinElementos = globosVinieta.length === 0 && audios.length === 0;
  return (
    <div className="editor-sfx-secuencia">
      <div className="editor-sfx-subtitulo">
        <span>Secuencia de la viñeta</span>
        <small>Mismo número = suenan juntos · siguiente = después</small>
      </div>

      {sinElementos && (
        <p className="editor-sfx-vacio">Esta viñeta no tiene globos ni efectos todavía. Añade uno abajo.</p>
      )}

      {globosVinieta.map((g, i) => (
        <div key={g.id} className="editor-sfx-seq-row voz">
          <select
            className="editor-sfx-paso-select"
            value={g.paso ?? i + 1}
            aria-label={`Paso del globo ${numeroVinieta}.${i + 1}`}
            onChange={(e) => onCambiarPasoGlobo(g.id, Number((e.currentTarget as HTMLSelectElement).value))}
          >
            {OPCIONES_PASO.map((n) => <option key={n} value={n}>Paso {n}</option>)}
          </select>
          <span className="editor-sfx-seq-nombre">💬 Globo {numeroVinieta}.{i + 1} (diálogo)</span>
        </div>
      ))}

      {audios.map((sfx, idx) => {
        const volPct = Math.round((sfx.volumen ?? 0.7) * 100);
        return (
          <div key={`${sfx.archivo}-${idx}`} className="editor-sfx-seq-row">
            <select
              className="editor-sfx-paso-select"
              value={sfx.paso ?? 1}
              aria-label={`Paso de ${sfx.nombre}`}
              onChange={(e) => onActualizarItem(idx, { paso: Number((e.currentTarget as HTMLSelectElement).value) })}
            >
              {OPCIONES_PASO.map((n) => <option key={n} value={n}>Paso {n}</option>)}
            </select>
            <span className="editor-sfx-seq-nombre" title={sfx.nombre}>♪ {sfx.nombre}</span>
            <input
              type="range"
              className="editor-sfx-vol-inline"
              min="0"
              max="1"
              step="0.05"
              value={sfx.volumen ?? 0.7}
              aria-label={`Volumen de ${sfx.nombre}`}
              onInput={(e) => onActualizarItem(idx, { volumen: Number((e.currentTarget as HTMLInputElement).value) })}
            />
            <span className="editor-sfx-vol-pct">{volPct}%</span>
            <button
              type="button"
              className="editor-sfx-mini"
              title="Probar sonido"
              onClick={() => { void reproducirAudioSfxVinieta(sfx); }}
            >
              ▶
            </button>
            <button
              type="button"
              className="editor-sfx-mini danger"
              title="Quitar de esta viñeta"
              onClick={() => onQuitarItem(idx)}
            >
              ×
            </button>
          </div>
        );
      })}
    </div>
  );
}

interface PropsBiblioteca {
  audios: AudioSfxItem[];
  onAgregar: (item: AudioSfxItem) => void;
  onBorrar: (archivo: string) => void;
}

function BibliotecaSfxLista({ audios, onAgregar, onBorrar }: PropsBiblioteca) {
  if (audios.length === 0) {
    return <p className="editor-sfx-vacio">Todavía no importaste efectos. Usa &quot;+ Importar audio&quot;.</p>;
  }
  return (
    <div className="editor-sfx-bib-wrap">
      <div className="editor-sfx-subtitulo">
        <span>Biblioteca reutilizable</span>
        <small>Haz clic para añadir a la viñeta</small>
      </div>
      <ul className="editor-sfx-lista">
        {audios.map((item) => (
          <li key={item.archivo} className="editor-sfx-item">
            <button type="button" className="editor-sfx-item-btn" onClick={() => onAgregar(item)}>
              <span className="editor-sfx-item-nombre">+ {item.nombre}</span>
              <span className="editor-sfx-item-kb">{item.tamano_kb} KB</span>
            </button>
            <button
              type="button"
              className="editor-sfx-mini"
              title="Probar sonido"
              onClick={() => { void reproducirAudioSfxVinieta({ archivo: item.archivo, nombre: item.nombre, volumen: 0.7 }); }}
            >
              ▶
            </button>
            <button
              type="button"
              className="editor-sfx-mini danger"
              title="Eliminar de la biblioteca"
              onClick={() => onBorrar(item.archivo)}
            >
              ×
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function EditorVinietasAudioPopover({ vinieta, numeroVinieta, globosVinieta, onCerrar }: PropsPopoverAudio) {
  const [biblioteca, setBiblioteca] = useState<AudioSfxItem[]>([]);
  const [importando, setImportando] = useState(false);
  const [error, setError] = useState('');
  const asignados = obtenerAudiosSfxVinieta(vinieta);

  useEffect(() => {
    void listarAudiosSfxComicBridge().then((res) => {
      if (res?.ok && Array.isArray(res.audios)) setBiblioteca(res.audios);
    });
    return () => detenerAudioSfxActivo();
  }, []);

  const agregarAVinieta = (archivo: string, nombre: string) => {
    const nuevo: AudioSfxVinieta = { archivo, nombre, volumen: 0.7, paso: 1 };
    actualizarSecuenciaAudioSeleccion([...asignados, nuevo]);
  };

  const importarNuevo = async () => {
    setImportando(true);
    setError('');
    const res = await seleccionarEImportarAudioSfxComicBridge();
    setImportando(false);
    if (!res || res.cancelado) return;
    if (!res.ok || !res.archivo) {
      setError(res.error || 'No se pudo importar el audio.');
      return;
    }
    if (Array.isArray(res.audios)) setBiblioteca(res.audios);
    agregarAVinieta(res.archivo, res.nombre || res.archivo);
  };

  const actualizarItem = (idx: number, parcial: Partial<AudioSfxVinieta>) => {
    actualizarSecuenciaAudioSeleccion(asignados.map((item, i) => (i === idx ? { ...item, ...parcial } : item)));
  };

  const quitarItem = (idx: number) => {
    actualizarSecuenciaAudioSeleccion(asignados.filter((_, i) => i !== idx));
  };

  const borrarDeBiblioteca = async (archivo: string) => {
    const res = await eliminarAudioSfxComicBridge(archivo);
    if (res?.ok && Array.isArray(res.audios)) setBiblioteca(res.audios);
    const filtrados = asignados.filter((a) => a.archivo !== archivo);
    if (filtrados.length !== asignados.length) actualizarSecuenciaAudioSeleccion(filtrados);
  };

  return (
    <div id="editor-sfx-popover" className="editor-sfx-popover" role="dialog" aria-label="Insertar efectos de sonido">
      <div className="editor-sfx-head">
        <strong>Audios y Secuencia · Viñeta {numeroVinieta}</strong>
        <button type="button" className="editor-sfx-mini" onClick={onCerrar} title="Cerrar panel de audio">×</button>
      </div>

      <div className="editor-sfx-acciones">
        <button type="button" className="editor-vinietas-btn primario" disabled={importando} onClick={() => { void importarNuevo(); }}>
          {importando ? 'Importando...' : '+ Importar audio'}
        </button>
        <button type="button" id="btn-sfx-detener" className="editor-vinietas-btn" onClick={() => detenerAudioSfxActivo()}>
          ■ Detener audio
        </button>
        {asignados.length > 0 && (
          <button type="button" className="editor-vinietas-btn" onClick={() => actualizarSecuenciaAudioSeleccion([])}>
            Quitar efectos
          </button>
        )}
      </div>

      {error && <p className="editor-sfx-error">{error}</p>}

      <SecuenciaVinietaLista
        numeroVinieta={numeroVinieta}
        globosVinieta={globosVinieta}
        audios={asignados}
        onCambiarPasoGlobo={(id, paso) => actualizarPasoGloboEditor(id, paso)}
        onActualizarItem={actualizarItem}
        onQuitarItem={quitarItem}
      />

      <BibliotecaSfxLista
        audios={biblioteca}
        onAgregar={(item) => agregarAVinieta(item.archivo, item.nombre)}
        onBorrar={(archivo) => { void borrarDeBiblioteca(archivo); }}
      />
    </div>
  );
}
