import { useEffect, useRef, useState } from 'preact/hooks';
import { useStore } from '@nanostores/preact';
import { $modoPrivacidad } from '../../store';
import { $estadoTraduccion } from '../config/configState';
import {
  IDIOMAS_BASE_TRADUCCION,
  IDIOMAS_EXTENDIDOS_TRADUCCION,
  filtrarIdiomasTraduccion,
} from './idiomasTraduccionCatalog';

let cacheIdiomasOffline: string[] | null = null;

async function cargarIdiomasOfflineDesdeBackend(forzar = false): Promise<string[] | null> {
  if (!forzar && cacheIdiomasOffline !== null) return cacheIdiomasOffline;
  try {
    const eelObj = (window as unknown as { eel?: Record<string, (() => () => Promise<{ success?: boolean; idiomas?: string[] }>) | undefined> }).eel;
    const fn = eelObj?.obtener_idiomas_offline_traduccion;
    if (typeof fn !== 'function') return cacheIdiomasOffline;
    const res = await fn()();
    if (res?.success && Array.isArray(res.idiomas)) {
      cacheIdiomasOffline = res.idiomas;
      return cacheIdiomasOffline;
    }
  } catch {
    // Fallback silencioso si no hay Argos instalado
  }
  return cacheIdiomasOffline;
}

export interface SelectorIdiomaTraduccionProps {
  id: string;
  value?: string;
  defaultValue?: string;
  incluirAuto?: boolean;
  selectClassName?: string;
  idiomasOffline?: ReadonlyArray<string> | null;
  onChange: (nuevoValor: string) => void;
}

const OPCION_AUTO = { value: 'auto', label: '🌐 Autodetectar' } as const;

function resolverEtiquetaIdioma(codigo: string, incluirAuto: boolean): string {
  if (incluirAuto && codigo === 'auto') return OPCION_AUTO.label;
  const encontrada =
    IDIOMAS_BASE_TRADUCCION.find((i) => i.value === codigo) ??
    IDIOMAS_EXTENDIDOS_TRADUCCION.find((i) => i.value === codigo);
  return encontrada?.label ?? codigo;
}

function IconoDescargaOffline() {
  return (
    <svg
      className="trad-combo-dl-icon"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-label="Requiere descarga"
    >
      <path d="M12 3v12" />
      <path d="M7 10l5 5 5-5" />
      <path d="M5 20h14" />
    </svg>
  );
}

interface ListaDesplegableIdiomasProps {
  opciones: ReturnType<typeof filtrarIdiomasTraduccion>['opciones'];
  valorActivo: string;
  incluirAuto: boolean;
  editando: boolean;
  busqueda: string;
  mostrarMas: boolean;
  hayMasDisponibles: boolean;
  totalExtendidos: number;
  onSeleccionar: (val: string) => void;
  onToggleMostrarMas: () => void;
}

function ListaDesplegableIdiomas({
  opciones,
  valorActivo,
  incluirAuto,
  editando,
  busqueda,
  mostrarMas,
  hayMasDisponibles,
  totalExtendidos,
  onSeleccionar,
  onToggleMostrarMas,
}: ListaDesplegableIdiomasProps) {
  const mostrarAuto =
    incluirAuto &&
    (!editando || !busqueda.trim() || 'autodetectar auto'.includes(busqueda.toLowerCase()));

  return (
    <div
      className={mostrarMas ? 'trad-combo-list expandida' : 'trad-combo-list'}
      role="listbox"
    >
      {mostrarAuto && (
        <button
          type="button"
          role="option"
          aria-selected={valorActivo === 'auto'}
          className={valorActivo === 'auto' ? 'trad-combo-item activo' : 'trad-combo-item'}
          onMouseDown={(ev) => {
            ev.preventDefault();
            onSeleccionar('auto');
          }}
        >
          {OPCION_AUTO.label}
        </button>
      )}
      {opciones.map((opt) => (
        <button
          key={opt.value}
          type="button"
          role="option"
          aria-selected={valorActivo === opt.value}
          className={valorActivo === opt.value ? 'trad-combo-item activo' : 'trad-combo-item'}
          title={opt.necesitaDescarga ? 'Modelo offline disponible para descarga automática' : undefined}
          onMouseDown={(ev) => {
            ev.preventDefault();
            onSeleccionar(opt.value);
          }}
        >
          <span className="trad-combo-item-label">{opt.label}</span>
          {opt.necesitaDescarga && <IconoDescargaOffline />}
        </button>
      ))}
      {opciones.length === 0 && (
        <div className="trad-combo-vacio">Sin coincidencias</div>
      )}
      {hayMasDisponibles && (
        <button
          type="button"
          className="trad-combo-more"
          onMouseDown={(ev) => {
            ev.preventDefault();
            onToggleMostrarMas();
          }}
        >
          {mostrarMas ? '▲ Mostrar menos' : `▼ Mostrar más (+${totalExtendidos})`}
        </button>
      )}
    </div>
  );
}

export function SelectorIdiomaTraduccion({
  id,
  value,
  defaultValue,
  incluirAuto = false,
  selectClassName = '',
  idiomasOffline = null,
  onChange,
}: SelectorIdiomaTraduccionProps) {
  const modoPrivacidad = useStore($modoPrivacidad);
  const estadoTrad = useStore($estadoTraduccion);
  const [offlineCargados, setOfflineCargados] = useState<string[] | null>(cacheIdiomasOffline);
  const [valorInterno, setValorInterno] = useState(
    value ?? defaultValue ?? (incluirAuto ? 'auto' : 'es')
  );
  const [abierto, setAbierto] = useState(false);
  const [editando, setEditando] = useState(false);
  const [busqueda, setBusqueda] = useState('');
  const [mostrarMas, setMostrarMas] = useState(false);
  const contenedorRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const valorActivo = value !== undefined ? value : valorInterno;
  const esSoloOffline = modoPrivacidad || estadoTrad.motor === 'offline';

  useEffect(() => {
    if (!esSoloOffline || idiomasOffline !== null) return;
    if (!abierto && offlineCargados !== null) return;
    let cancelado = false;
    void cargarIdiomasOfflineDesdeBackend(abierto).then((lista) => {
      if (!cancelado && lista) setOfflineCargados([...lista]);
    });
    return () => {
      cancelado = true;
    };
  }, [esSoloOffline, abierto, idiomasOffline]);

  useEffect(() => {
    if (!abierto) return;
    const onDocClick = (ev: MouseEvent) => {
      if (contenedorRef.current && !contenedorRef.current.contains(ev.target as Node)) {
        setAbierto(false);
        setEditando(false);
        setBusqueda('');
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [abierto]);

  const { opciones, hayMasDisponibles, totalExtendidos } = filtrarIdiomasTraduccion({
    busqueda: editando ? busqueda : '',
    mostrarMas,
    valorActual: valorActivo,
    modoPrivacidad,
    motor: estadoTrad.motor,
    idiomasOffline: idiomasOffline ?? offlineCargados,
  });

  const seleccionarValor = (nuevoVal: string): void => {
    if (value === undefined) setValorInterno(nuevoVal);
    setAbierto(false);
    setEditando(false);
    setBusqueda('');
    onChange(nuevoVal);
  };

  const manejarTeclaInput = (ev: KeyboardEvent): void => {
    if (ev.key === 'Escape') {
      setAbierto(false);
      setEditando(false);
      setBusqueda('');
      inputRef.current?.blur();
    } else if (ev.key === 'Enter' && opciones.length > 0) {
      ev.preventDefault();
      seleccionarValor(opciones[0].value);
    }
  };

  const textoInput = editando ? busqueda : resolverEtiquetaIdioma(valorActivo, incluirAuto);
  const clasesSelect = selectClassName
    ? `trad-combo-native-select ${selectClassName}`
    : 'trad-combo-native-select';

  return (
    <div
      ref={contenedorRef}
      className="trad-combo"
      onClick={(ev) => ev.stopPropagation()}
    >
      <div className="trad-combo-box">
        <input
          ref={inputRef}
          type="text"
          className="trad-combo-input"
          value={textoInput}
          aria-label="Idioma de traducción"
          onFocus={() => {
            setEditando(true);
            setBusqueda('');
            setAbierto(true);
          }}
          onInput={(ev) => {
            setEditando(true);
            setBusqueda(ev.currentTarget.value);
            setAbierto(true);
          }}
          onKeyDown={manejarTeclaInput}
        />
        <button
          type="button"
          className="trad-combo-arrow"
          tabIndex={-1}
          aria-label="Desplegar idiomas"
          aria-expanded={abierto}
          onClick={() => {
            setEditando(false);
            setBusqueda('');
            setAbierto((prev) => !prev);
          }}
        >
          ▾
        </button>
      </div>

      {abierto && (
        <ListaDesplegableIdiomas
          opciones={opciones}
          valorActivo={valorActivo}
          incluirAuto={incluirAuto}
          editando={editando}
          busqueda={busqueda}
          mostrarMas={mostrarMas}
          hayMasDisponibles={hayMasDisponibles}
          totalExtendidos={totalExtendidos}
          onSeleccionar={seleccionarValor}
          onToggleMostrarMas={() => setMostrarMas((prev) => !prev)}
        />
      )}

      {/* Select nativo oculto sincronizado para compatibilidad con helpers DOM existentes */}
      <select
        id={id}
        className={clasesSelect}
        tabIndex={-1}
        aria-hidden="true"
        value={valorActivo}
        onChange={(ev) => seleccionarValor(ev.currentTarget.value)}
      >
        {incluirAuto && (
          <option value="auto" data-i18n="opt-auto-detect">
            {OPCION_AUTO.label}
          </option>
        )}
        {opciones.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
    </div>
  );
}
