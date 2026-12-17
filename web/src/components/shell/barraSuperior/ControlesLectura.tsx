import {
  abrirComboLive,
  detenerLectura,
  filtrarComboLive,
  seleccionarComboLive,
  sincronizarInput,
  sincronizarSlider,
  togglePinVoz,
  togglePlayPause,
} from '../../../engines/audio';
import { toggleZenMenu, toggleZenVoz } from '../../../engines/herramientas';
import { IconoPlay, IconoStop, IconoZenMenuHamburguesa, IconoZenVoz } from './IconosBarraNav';
import { ZenEdicionBar } from './ZenEdicionBar';

const ESTILO_INPUT_COMBO =
  'width:100%; padding:6px; border: 1px solid var(--ui-divider); border-radius: 4px; font-size: 12px; box-sizing: border-box; background: var(--ui-input-bg); color: var(--ui-ink);';
const ESTILO_SELECT_COMBO =
  'display:none; position:absolute; width:100%; z-index:2000; background:var(--ui-panel); color:var(--ui-ink); border:1px solid var(--ui-divider);';
const ESTILO_BTN_REPRODUCTOR = 'display:flex; align-items:center; justify-content:center;';

interface SliderDef {
  tipo: string;
  titulo: string;
  i18nTitulo: string;
  etiqueta: string;
  i18nEtiqueta: string;
  rango: string;
  numero: string;
  min: string;
  max: string;
  step: string;
  valor: string;
  unidad?: string;
}

const SLIDERS: ReadonlyArray<SliderDef> = [
  { tipo: 'velocidad', titulo: 'Velocidad (Q/W)', i18nTitulo: 'ttl-velocidad-barra', etiqueta: 'Vel:', i18nEtiqueta: 'lbl-vel', rango: 'rng-velocidad', numero: 'num-velocidad', min: '0.5', max: '10.0', step: '0.1', valor: '1.0' },
  { tipo: 'tono', titulo: 'Tono de voz (A/S)', i18nTitulo: 'ttl-tono-barra', etiqueta: 'Tono:', i18nEtiqueta: 'lbl-tono', rango: 'rng-tono', numero: 'num-tono', min: '0.5', max: '2.0', step: '0.1', valor: '1.0' },
  { tipo: 'pausa', titulo: 'Pausa entre oraciones (Z/X)', i18nTitulo: 'ttl-pausa-barra', etiqueta: 'Pausa:', i18nEtiqueta: 'lbl-pausa-barra', rango: 'rng-pausa', numero: 'num-pausa', min: '0', max: '1000', step: '10', valor: '0', unidad: 'ms' },
];

function ComboIdioma() {
  return (
    <div className="combo-contenedor" style="width: 140px; position: relative;">
      <div style="position: relative;">
        <input
          type="text"
          id="busqueda-idioma-live"
          onKeyDown={(ev) => { if (ev.key === 'Enter') seleccionarComboLive('idioma'); }}
          placeholder="Idioma..."
          data-i18n-placeholder="ph-idioma-live"
          onInput={() => filtrarComboLive('idioma')}
          onClick={() => abrirComboLive('idioma')}
          style={ESTILO_INPUT_COMBO}
        />
        <span style="position: absolute; right: 8px; top: 6px; color: var(--ui-ink-muted); pointer-events: none; font-size: 10px;">▼</span>
      </div>
      <select id="filtro-idioma" className="opcion-combo" size={5} onChange={() => seleccionarComboLive('idioma')} onClick={() => seleccionarComboLive('idioma')} style={ESTILO_SELECT_COMBO} />
    </div>
  );
}

function ComboVoz() {
  return (
    <div className="combo-contenedor" style="width: 250px; position: relative;">
      <div style="display: flex; gap: 2px; align-items: center; position: relative;">
        <input
          type="text"
          id="busqueda-voz-live"
          placeholder="Voz (Raul, Dalia...)"
          data-i18n-placeholder="ph-voz-live"
          onInput={() => filtrarComboLive('voz')}
          onClick={() => abrirComboLive('voz')}
          style={ESTILO_INPUT_COMBO}
        />
        <span style="position: absolute; right: 55px; top: 6px; color: var(--ui-ink-muted); pointer-events: none; font-size: 10px;">▼</span>
        <button type="button" id="btn-pin-voz" onClick={() => { void togglePinVoz(); }} title="Favoritos" data-i18n-title="ttl-favoritos" style="background:none; border:none; cursor:pointer;">☆</button>
      </div>
      <select id="selector-voz-live" className="opcion-combo" size={8} onChange={() => seleccionarComboLive('voz')} onClick={() => seleccionarComboLive('voz')} style={ESTILO_SELECT_COMBO} />
    </div>
  );
}

function ControlSlider({ tipo, titulo, i18nTitulo, etiqueta, i18nEtiqueta, rango, numero, min, max, step, valor, unidad }: SliderDef) {
  return (
    <div className="box-columnas" title={titulo} data-i18n-title={i18nTitulo}>
      <span style="font-size:11px;" data-i18n={i18nEtiqueta}>{etiqueta}</span>
      <input type="range" id={rango} min={min} max={max} step={step} defaultValue={valor} onInput={() => sincronizarSlider(tipo)} style="width:60px;" />
      <input type="number" id={numero} min={min} max={max} step={step} defaultValue={valor} className="input-valor" onChange={() => sincronizarInput(tipo)} />
      {unidad ? <span style="font-size:9px;">{unidad}</span> : null}
    </div>
  );
}

export function ControlesLectura() {
  return (
    <div className="fila-ajustes" style="display: flex; align-items: center; gap: 15px; background: var(--ui-canvas); padding: 10px; border-bottom: 2px solid var(--ui-divider);">
      <div id="texto-lectura" style="display: none !important;" data-i18n="lbl-listo">Listo.</div>
      <ComboIdioma />
      <ComboVoz />
      {SLIDERS.map((s) => <ControlSlider key={s.tipo} {...s} />)}
      <div className="fila-controles" style="display: flex; align-items: center; gap: 10px;">
        <button type="button" className="btn-reproductor" id="btn-play" onClick={() => togglePlayPause()} title="Leer" data-i18n-title="btn-leer" style={ESTILO_BTN_REPRODUCTOR}>
          <IconoPlay />
        </button>
        <button type="button" className="btn-reproductor" id="btn-stop" onClick={() => detenerLectura()} title="Detener" data-i18n-title="btn-detener" style={ESTILO_BTN_REPRODUCTOR}>
          <IconoStop />
        </button>
        <ZenEdicionBar />
        <button type="button" className="btn-zen-only" id="btn-zen-voz" onClick={() => toggleZenVoz()} title="Ajustes de Voz" data-i18n-title="lbl-ajustes-voz">
          <IconoZenVoz />
        </button>
        <button type="button" className="btn-zen-only" id="btn-zen-menu" onClick={() => toggleZenMenu()} title="Menú Principal" data-i18n-title="ttl-menu-principal">
          <IconoZenMenuHamburguesa />
        </button>
      </div>
    </div>
  );
}
