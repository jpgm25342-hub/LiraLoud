import { SegmentacionManualBar } from '../../zenPaneles';
import { cambiarComicSoloGlobos, cambiarFiltro, cambiarSangriaMain, guardarAjustes } from './barraAcciones';

interface FiltroDef {
  id: string;
  i18n: string;
  texto: string;
  marcado: boolean;
  resegmentar: boolean;
  titulo?: string;
  i18nTitulo?: string;
}

const FILTROS: ReadonlyArray<FiltroDef> = [
  { id: 'chk-urls', i18n: 'lbl-no-links', texto: 'No Links', marcado: true, resegmentar: true },
  { id: 'chk-paren', i18n: 'lbl-no-paren', texto: 'No (...)', marcado: true, resegmentar: true },
  { id: 'chk-corch', i18n: 'lbl-no-corch', texto: 'No [...]', marcado: true, resegmentar: true },
  { id: 'chk-llaves', i18n: 'lbl-no-llaves', texto: 'No {...}', marcado: true, resegmentar: true },
  { id: 'chk-superindices', i18n: 'lbl-no-sup', texto: 'No Sup.²', marcado: true, resegmentar: true },
  { id: 'chk-subindices', i18n: 'lbl-no-sub', texto: 'No Sub.₂', marcado: false, resegmentar: true },
  { id: 'chk-auto-avance', i18n: 'lbl-auto-avance-chk', texto: 'Auto-avance', marcado: true, resegmentar: false, titulo: 'Avanza automáticamente a la siguiente página cuando termina de leer', i18nTitulo: 'ttl-auto-avance' },
  { id: 'chk-seguimiento', i18n: 'lbl-seguir-texto', texto: 'Seguir texto', marcado: true, resegmentar: false },
];

function FiltroCheck({ id, i18n, texto, marcado, resegmentar, titulo, i18nTitulo }: FiltroDef) {
  return (
    <label title={titulo} data-i18n-title={i18nTitulo}>
      <input type="checkbox" id={id} defaultChecked={marcado} onChange={() => (resegmentar ? cambiarFiltro(true) : guardarAjustes())} />{' '}
      <span data-i18n={i18n}>{texto}</span>
    </label>
  );
}

export function FiltrosLectura() {
  return (
    <div className="fila-filtros" style="font-size: 12px; color: var(--ui-ink-muted);">
      {FILTROS.map((f) => <FiltroCheck key={f.id} {...f} />)}
      <label
        title="En modo Cómic/Manga, ignora texto libre del fondo y lee solo globos de diálogo"
        data-i18n-title="ttl-solo-globos"
        id="lbl-solo-globos-wrap"
      >
        <input
          type="checkbox"
          id="chk-solo-globos"
          defaultChecked
          onChange={(ev) => cambiarComicSoloGlobos(ev.currentTarget.checked)}
        />{' '}
        <span data-i18n="lbl-solo-globos">Solo globos</span>
      </label>
      <label title="Corta párrafos si el texto empieza muy separado del margen" data-i18n-title="ttl-sangria" id="lbl-sangria-main" style="display:none;">
        <input type="checkbox" id="chk-detectar-sangria-main" defaultChecked onChange={(ev) => cambiarSangriaMain(ev.currentTarget.checked)} />
        <span style="color:var(--ui-ink-muted);" data-i18n="lbl-sangria">Sangría</span>
      </label>
      <SegmentacionManualBar />
    </div>
  );
}
