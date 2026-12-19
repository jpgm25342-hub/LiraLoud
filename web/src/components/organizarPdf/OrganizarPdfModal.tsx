import { useCallback, useEffect, useRef, useState } from 'preact/hooks';
import { t } from '../../i18n';
import {
  abrirDocumentoDesdeRutaHerramientasLegacy,
  obtenerEelHerramientasLegacy,
} from '../../core/runtime/herramientasRuntime';
import { leerEstadoPdfLegacy } from '../../core/runtime/pdfRuntime';
import { IconoZenOrganizarPdf } from '../zenPaneles/ZenPanelMenuIconos';
import {
  IconoAbrirArchivo,
  IconoAdvertencia,
  IconoCerrar,
  IconoTabJuntar,
  IconoTabOrdenar,
} from './OrganizarPdfIconos';
import {
  calcularSiguienteLoteMiniaturas,
  extraerOrdenIndices,
  normalizarListaPdfsSinDuplicados,
  PaginaOrganizadorItem,
  PdfOrganizadorItem,
} from './organizarPdfPure';
import { TabJuntarPdfs } from './TabJuntarPdfs';
import { TabOrdenarPaginas } from './TabOrdenarPaginas';

type TabActiva = 'juntar' | 'ordenar';

interface EstadoMensaje {
  tipo: 'exito' | 'error';
  texto: string;
  rutaCopia?: string;
}

let establecerAbiertoExterno: ((abierto: boolean) => void) | null = null;

export function abrirModalOrganizarPdf(): void {
  establecerAbiertoExterno?.(true);
}

export function cerrarModalOrganizarPdf(): void {
  establecerAbiertoExterno?.(false);
}

function agregarLoteSinDuplicados(
  prev: PaginaOrganizadorItem[],
  nuevas: PaginaOrganizadorItem[]
): PaginaOrganizadorItem[] {
  const existentes = new Set(prev.map((p) => p.indice));
  const filtradas = nuevas.filter((p) => !existentes.has(p.indice));
  return filtradas.length > 0 ? [...prev, ...filtradas] : prev;
}

export function OrganizarPdfModal() {
  const [abierto, setAbierto] = useState(false);
  const [tab, setTab] = useState<TabActiva>('juntar');
  const [procesando, setProcesando] = useState(false);
  const [mensaje, setMensaje] = useState<EstadoMensaje | null>(null);

  const [rutaPdfAbierto, setRutaPdfAbierto] = useState('');
  const [pdfsJuntar, setPdfsJuntar] = useState<PdfOrganizadorItem[]>([]);

  const [rutaOrdenar, setRutaOrdenar] = useState('');
  const [nombreOrdenar, setNombreOrdenar] = useState('');
  const [paginasOriginales, setPaginasOriginales] = useState<PaginaOrganizadorItem[]>([]);
  const [paginasOrdenar, setPaginasOrdenar] = useState<PaginaOrganizadorItem[]>([]);
  const [totalOriginal, setTotalOriginal] = useState(0);
  const [cargandoMiniaturas, setCargandoMiniaturas] = useState(false);

  const tokenCargaRef = useRef(0);

  useEffect(() => {
    establecerAbiertoExterno = setAbierto;
    return () => {
      if (establecerAbiertoExterno === setAbierto) {
        establecerAbiertoExterno = null;
      }
    };
  }, []);

  const cargarMiniaturasEnLotes = useCallback(async (rutaObjetivo: string) => {
    const eel = obtenerEelHerramientasLegacy();
    if (!eel?.obtener_miniaturas_organizador) return;

    const token = ++tokenCargaRef.current;
    setCargandoMiniaturas(true);
    setPaginasOriginales([]);
    setPaginasOrdenar([]);
    setTotalOriginal(0);

    try {
      let cargadas = 0;
      let total = 1;

      while (cargadas < total) {
        if (tokenCargaRef.current !== token) return;
        const lote = calcularSiguienteLoteMiniaturas(cargadas, cargadas === 0 ? 1 : total, 24);
        const resp = await eel.obtener_miniaturas_organizador(rutaObjetivo, lote.inicio, 24)();
        if (tokenCargaRef.current !== token) return;
        if (!resp?.ok) {
          setMensaje({ tipo: 'error', texto: resp?.error || t('org-pdf-err-miniaturas', 'No se pudieron cargar las miniaturas del PDF.') });
          return;
        }
        total = resp.total_paginas;
        setRutaOrdenar(resp.ruta);
        setNombreOrdenar(resp.nombre);
        setTotalOriginal(total);
        setPaginasOriginales((prev) => agregarLoteSinDuplicados(prev, resp.paginas));
        setPaginasOrdenar((prev) => agregarLoteSinDuplicados(prev, resp.paginas));
        cargadas += resp.paginas.length;
        if (resp.paginas.length === 0) break;
      }
    } finally {
      if (tokenCargaRef.current === token) {
        setCargandoMiniaturas(false);
      }
    }
  }, []);

  const incluirPdfAbiertoEnLista = useCallback(async () => {
    const eel = obtenerEelHerramientasLegacy();
    if (!eel?.obtener_info_pdf_organizador) return;
    const resp = await eel.obtener_info_pdf_organizador('')();
    if (resp?.ok && resp.archivo) {
      setPdfsJuntar((prev) => normalizarListaPdfsSinDuplicados(prev, [resp.archivo!]));
    }
  }, []);

  useEffect(() => {
    if (!abierto) {
      tokenCargaRef.current += 1;
      return;
    }
    setMensaje(null);
    const rutaActual = leerEstadoPdfLegacy().rutaPDFActual ?? '';
    setRutaPdfAbierto(rutaActual);

    if (rutaActual) {
      void cargarMiniaturasEnLotes('');
      if (pdfsJuntar.length === 0) {
        void incluirPdfAbiertoEnLista();
      }
    } else {
      setRutaOrdenar('');
      setNombreOrdenar('');
      setPaginasOriginales([]);
      setPaginasOrdenar([]);
      setTotalOriginal(0);
    }
  }, [abierto, cargarMiniaturasEnLotes, incluirPdfAbiertoEnLista]);

  const manejarAgregarPdfs = async () => {
    const eel = obtenerEelHerramientasLegacy();
    if (!eel?.seleccionar_pdfs_multiples) return;
    setMensaje(null);
    const resp = await eel.seleccionar_pdfs_multiples()();
    if (resp?.ok && resp.archivos?.length) {
      setPdfsJuntar((prev) => normalizarListaPdfsSinDuplicados(prev, resp.archivos!));
    } else if (resp && !resp.cancelado && resp.error) {
      setMensaje({ tipo: 'error', texto: resp.error });
    }
  };

  const manejarElegirPdfParaOrdenar = async () => {
    const eel = obtenerEelHerramientasLegacy();
    if (!eel?.seleccionar_pdfs_multiples) return;
    setMensaje(null);
    const resp = await eel.seleccionar_pdfs_multiples()();
    if (resp?.ok && resp.archivos?.[0]) {
      await cargarMiniaturasEnLotes(resp.archivos[0].ruta);
    }
  };

  const manejarJuntarCopia = async () => {
    const eel = obtenerEelHerramientasLegacy();
    if (!eel?.juntar_pdfs_como_copia) return;
    setProcesando(true);
    setMensaje(null);
    try {
      const resp = await eel.juntar_pdfs_como_copia(pdfsJuntar.map((p) => p.ruta))();
      if (resp?.ok && resp.ruta) {
        setMensaje({
          tipo: 'exito',
          texto: t('org-pdf-ok-juntar-copia', 'PDF combinado guardado como copia.'),
          rutaCopia: resp.ruta,
        });
      } else if (resp && !resp.cancelado) {
        setMensaje({ tipo: 'error', texto: resp.error || t('org-pdf-err-juntar', 'No se pudieron juntar los PDFs.') });
      }
    } finally {
      setProcesando(false);
    }
  };

  const manejarAplicarFusion = async () => {
    const eel = obtenerEelHerramientasLegacy();
    if (!eel?.aplicar_fusion_pdf_actual) return;
    setProcesando(true);
    setMensaje(null);
    try {
      const resp = await eel.aplicar_fusion_pdf_actual(pdfsJuntar.map((p) => p.ruta))();
      if (resp?.ok && resp.ruta) {
        await abrirDocumentoDesdeRutaHerramientasLegacy(resp.ruta);
        setMensaje({
          tipo: 'exito',
          texto: t('org-pdf-ok-aplicar-fusion', 'Fusión aplicada al PDF abierto con respaldo de Guardado Seguro.'),
        });
        await cargarMiniaturasEnLotes('');
      } else {
        setMensaje({ tipo: 'error', texto: resp?.error || t('org-pdf-err-aplicar', 'No se pudo aplicar al PDF abierto.') });
      }
    } finally {
      setProcesando(false);
    }
  };

  const manejarGuardarOrdenCopia = async () => {
    const eel = obtenerEelHerramientasLegacy();
    if (!eel?.guardar_orden_paginas_como_copia) return;
    setProcesando(true);
    setMensaje(null);
    try {
      const orden = extraerOrdenIndices(paginasOrdenar);
      const resp = await eel.guardar_orden_paginas_como_copia(rutaOrdenar, orden)();
      if (resp?.ok && resp.ruta) {
        setMensaje({
          tipo: 'exito',
          texto: t('org-pdf-ok-orden-copia', 'PDF reorganizado guardado como copia.'),
          rutaCopia: resp.ruta,
        });
      } else if (resp && !resp.cancelado) {
        setMensaje({ tipo: 'error', texto: resp.error || t('org-pdf-err-orden', 'No se pudo guardar el nuevo orden.') });
      }
    } finally {
      setProcesando(false);
    }
  };

  const manejarAplicarOrdenAbierto = async () => {
    const eel = obtenerEelHerramientasLegacy();
    if (!eel?.aplicar_orden_paginas_pdf_actual) return;
    setProcesando(true);
    setMensaje(null);
    try {
      const orden = extraerOrdenIndices(paginasOrdenar);
      const resp = await eel.aplicar_orden_paginas_pdf_actual(orden)();
      if (resp?.ok && resp.ruta) {
        await abrirDocumentoDesdeRutaHerramientasLegacy(resp.ruta);
        setMensaje({
          tipo: 'exito',
          texto: t('org-pdf-ok-aplicar-orden', 'Cambios aplicados al PDF abierto con respaldo de Guardado Seguro.'),
        });
        await cargarMiniaturasEnLotes('');
      } else {
        setMensaje({ tipo: 'error', texto: resp?.error || t('org-pdf-err-aplicar', 'No se pudo aplicar al PDF abierto.') });
      }
    } finally {
      setProcesando(false);
    }
  };

  const abrirCopiaEnLector = async (ruta: string) => {
    await abrirDocumentoDesdeRutaHerramientasLegacy(ruta);
    setAbierto(false);
  };

  useEffect(() => {
    if (!abierto || typeof document === 'undefined') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !procesando) {
        setAbierto(false);
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [abierto, procesando]);

  if (!abierto) return null;

  const esPdfAbierto =
    Boolean(rutaPdfAbierto) &&
    Boolean(rutaOrdenar) &&
    rutaPdfAbierto.trim().toLowerCase() === rutaOrdenar.trim().toLowerCase();

  return (
    <div
      id="modal-organizar-pdf"
      data-v3-modal="true"
      className="org-modal-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="org-modal-titulo"
      style={{ display: 'flex' }}
      onClick={(e) => {
        if (e.target === e.currentTarget && !procesando) setAbierto(false);
      }}
    >
      <div className="org-modal-caja" onClick={(e) => e.stopPropagation()}>
        <header className="org-modal-header">
          <div className="org-modal-titulo-wrap">
            <span className="org-modal-icono" aria-hidden="true">
              <IconoZenOrganizarPdf />
            </span>
            <div>
              <h2 id="org-modal-titulo" className="org-modal-titulo">
                {t('org-pdf-titulo', 'Organizar PDF')}
              </h2>
              <p className="org-modal-subtitulo">
                {t('org-pdf-subtitulo', 'Une documentos o reordena y elimina páginas visualmente')}
              </p>
            </div>
          </div>
          <button
            type="button"
            id="btn-cerrar-organizar-pdf"
            className="org-btn-cerrar"
            aria-label={t('org-pdf-cerrar', 'Cerrar')}
            title={t('org-pdf-cerrar', 'Cerrar')}
            onClick={() => setAbierto(false)}
          >
            <IconoCerrar />
          </button>
        </header>

        <nav className="org-tabs" aria-label={t('org-pdf-tabs-aria', 'Modos de organización')}>
          <button
            type="button"
            id="tab-org-juntar"
            className={`org-tab-btn${tab === 'juntar' ? ' is-active' : ''}`}
            onClick={() => setTab('juntar')}
          >
            <IconoTabJuntar />
            <span>{t('org-pdf-tab-juntar', 'Juntar PDF')}</span>
          </button>
          <button
            type="button"
            id="tab-org-ordenar"
            className={`org-tab-btn${tab === 'ordenar' ? ' is-active' : ''}`}
            onClick={() => setTab('ordenar')}
          >
            <IconoTabOrdenar />
            <span>{t('org-pdf-tab-ordenar', 'Ordenar páginas')}</span>
          </button>
        </nav>

        {mensaje && (
          <div className={`org-banner org-banner-${mensaje.tipo}`} data-testid="org-banner-estado">
            <div className="org-banner-texto">
              {mensaje.tipo === 'error' && <IconoAdvertencia />}
              <span>{mensaje.texto}</span>
            </div>
            {mensaje.rutaCopia && (
              <button
                type="button"
                className="org-btn org-btn-secundario org-btn-sm"
                data-testid="btn-org-abrir-copia"
                onClick={() => void abrirCopiaEnLector(mensaje.rutaCopia!)}
              >
                <IconoAbrirArchivo />
                <span>{t('org-pdf-btn-abrir-copia', 'Abrir copia en el lector')}</span>
              </button>
            )}
          </div>
        )}

        <div className="org-modal-cuerpo">
          {tab === 'juntar' ? (
            <TabJuntarPdfs
              pdfs={pdfsJuntar}
              onActualizarPdfs={setPdfsJuntar}
              rutaPdfAbierto={rutaPdfAbierto}
              procesando={procesando}
              onAgregarPdfs={() => void manejarAgregarPdfs()}
              onIncluirPdfAbierto={() => void incluirPdfAbiertoEnLista()}
              onJuntarCopia={() => void manejarJuntarCopia()}
              onAplicarPdfAbierto={() => void manejarAplicarFusion()}
            />
          ) : (
            <TabOrdenarPaginas
              rutaOrigen={rutaOrdenar}
              nombreOrigen={nombreOrdenar}
              esPdfAbierto={esPdfAbierto}
              paginas={paginasOrdenar}
              totalCargadas={paginasOriginales.length}
              totalOriginal={totalOriginal}
              cargandoMiniaturas={cargandoMiniaturas}
              procesando={procesando}
              onActualizarPaginas={setPaginasOrdenar}
              onRestaurarOrden={() => setPaginasOrdenar([...paginasOriginales])}
              onElegirPdf={() => void manejarElegirPdfParaOrdenar()}
              onGuardarCopia={() => void manejarGuardarOrdenCopia()}
              onAplicarPdfAbierto={() => void manejarAplicarOrdenAbierto()}
            />
          )}
        </div>
      </div>
    </div>
  );
}
