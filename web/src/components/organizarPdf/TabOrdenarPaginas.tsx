import { useState, type Dispatch, type StateUpdater } from 'preact/hooks';
import { t } from '../../i18n';
import {
  IconoAgregarPdfs,
  IconoAplicarPdf,
  IconoDocumentoPdf,
  IconoEliminarPagina,
  IconoGuardarCopia,
  IconoMoverDerecha,
  IconoMoverIzquierda,
  IconoRestaurar,
} from './OrganizarPdfIconos';
import {
  calcularPaginasEliminadas,
  eliminarPaginaLista,
  hayCambiosEnPaginas,
  moverElementoLista,
  PaginaOrganizadorItem,
  reordenarPorIndices,
  resolverDestinoPosicionPagina,
} from './organizarPdfPure';
import { useArrastreReordenar } from './useArrastreReordenar';

interface InputPosicionPaginaProps {
  idx: number;
  total: number;
  disabled: boolean;
  onMoverA: (destinoIdx: number) => void;
}

function InputPosicionPagina({
  idx,
  total,
  disabled,
  onMoverA,
}: InputPosicionPaginaProps) {
  const [borrador, setBorrador] = useState<string | null>(null);
  const valor = borrador ?? String(idx + 1);
  const etiqueta = `${t('org-pdf-ir-posicion', 'Mover a posición')} (1–${total})`;

  const confirmar = () => {
    const destino =
      borrador !== null ? resolverDestinoPosicionPagina(borrador, idx, total) : null;
    setBorrador(null);
    if (destino !== null) onMoverA(destino);
  };

  return (
    <label className="org-pagina-num" title={etiqueta}>
      <span aria-hidden="true">#</span>
      <input
        type="text"
        inputMode="numeric"
        className="org-pagina-num-input"
        data-testid="input-org-pagina-pos"
        aria-label={etiqueta}
        value={valor}
        disabled={disabled}
        onPointerDown={(e) => e.stopPropagation()}
        onFocus={(e) => {
          setBorrador(String(idx + 1));
          e.currentTarget.select();
        }}
        onInput={(e) => setBorrador(e.currentTarget.value)}
        onBlur={confirmar}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            e.currentTarget.blur();
          } else if (e.key === 'Escape') {
            e.stopPropagation();
            setBorrador(null);
            e.currentTarget.blur();
          }
        }}
      />
    </label>
  );
}

interface TabOrdenarPaginasProps {
  rutaOrigen: string;
  nombreOrigen: string;
  esPdfAbierto: boolean;
  paginas: PaginaOrganizadorItem[];
  totalCargadas: number;
  totalOriginal: number;
  cargandoMiniaturas: boolean;
  procesando: boolean;
  onActualizarPaginas: Dispatch<StateUpdater<PaginaOrganizadorItem[]>>;
  onRestaurarOrden: () => void;
  onElegirPdf: () => void;
  onGuardarCopia: () => void;
  onAplicarPdfAbierto: () => void;
}

interface TarjetaPaginaOrdenarProps {
  pagina: PaginaOrganizadorItem;
  idx: number;
  total: number;
  procesando: boolean;
  bloqueadoEliminar: boolean;
  onIniciarArrastre: (idx: number, e: PointerEvent) => void;
  onActualizarPaginas: Dispatch<StateUpdater<PaginaOrganizadorItem[]>>;
}

function TarjetaPaginaOrdenar({
  pagina,
  idx,
  total,
  procesando,
  bloqueadoEliminar,
  onIniciarArrastre,
  onActualizarPaginas,
}: TarjetaPaginaOrdenarProps) {
  return (
    <div
      className="org-pagina-card"
      data-testid="org-pagina-card"
      data-org-drag-grupo="paginas"
      data-org-drag-idx={idx}
      onPointerDown={(e) => onIniciarArrastre(idx, e)}
    >
      <div className="org-pagina-cabecera">
        <InputPosicionPagina
          idx={idx}
          total={total}
          disabled={procesando}
          onMoverA={(destino) =>
            onActualizarPaginas((prev) => reordenarPorIndices(prev, idx, destino))
          }
        />
        {pagina.indice !== idx && (
          <span className="org-pagina-orig">
            ({t('org-pdf-orig-abr', 'orig.')} {pagina.indice + 1})
          </span>
        )}
        <div className="org-pagina-flechas">
          <button
            type="button"
            className="org-btn-icono-sm"
            data-testid="btn-org-pagina-izq"
            aria-label={t('org-pdf-mover-izq', 'Mover a la izquierda')}
            title={t('org-pdf-mover-izq', 'Mover a la izquierda')}
            disabled={idx === 0 || procesando}
            onClick={() => onActualizarPaginas((prev) => moverElementoLista(prev, idx, -1))}
          >
            <IconoMoverIzquierda />
          </button>
          <button
            type="button"
            className="org-btn-icono-sm"
            data-testid="btn-org-pagina-der"
            aria-label={t('org-pdf-mover-der', 'Mover a la derecha')}
            title={t('org-pdf-mover-der', 'Mover a la derecha')}
            disabled={idx === total - 1 || procesando}
            onClick={() => onActualizarPaginas((prev) => moverElementoLista(prev, idx, 1))}
          >
            <IconoMoverDerecha />
          </button>
        </div>
      </div>

      <div className="org-pagina-miniatura">
        {pagina.miniatura ? (
          <img
            src={pagina.miniatura}
            alt={`${t('org-pdf-pagina-alt', 'Página')} ${pagina.indice + 1}`}
            draggable={false}
          />
        ) : (
          <IconoDocumentoPdf />
        )}
      </div>

      <button
        type="button"
        className="org-btn-eliminar-pagina"
        data-testid="btn-org-eliminar-pagina"
        disabled={bloqueadoEliminar}
        title={
          total <= 1
            ? t('org-pdf-minimo-una-pagina', 'El PDF debe conservar al menos 1 página')
            : t('org-pdf-eliminar-pagina', 'Eliminar')
        }
        onClick={() => onActualizarPaginas((prev) => eliminarPaginaLista(prev, idx))}
      >
        <IconoEliminarPagina />
        <span>{t('org-pdf-eliminar-pagina', 'Eliminar')}</span>
      </button>
    </div>
  );
}

function FooterOrdenarPaginas({
  esPdfAbierto,
  sinPaginas,
  sinCambios,
  ocupado,
  onGuardarCopia,
  onAplicarPdfAbierto,
}: {
  esPdfAbierto: boolean;
  sinPaginas: boolean;
  sinCambios: boolean;
  ocupado: boolean;
  onGuardarCopia: () => void;
  onAplicarPdfAbierto: () => void;
}) {
  return (
    <div className="org-footer org-footer-columna">
      {esPdfAbierto && (
        <p className="org-nota-guardado">
          {t(
            'org-pdf-nota-guardado-seguro',
            'Al aplicar al PDF abierto, se conservará respaldo de Guardado Seguro hasta que confirmes al cerrar o cambiar de archivo.'
          )}
        </p>
      )}
      <div className="org-footer-acciones">
        <button
          type="button"
          id="btn-org-ordenar-copia"
          className={`org-btn ${esPdfAbierto ? 'org-btn-secundario' : 'org-btn-primario'}`}
          disabled={sinPaginas || ocupado}
          onClick={onGuardarCopia}
        >
          <IconoGuardarCopia />
          <span>{t('org-pdf-btn-guardar-copia', 'Guardar como copia')}</span>
        </button>
        {esPdfAbierto && (
          <button
            type="button"
            id="btn-org-ordenar-aplicar"
            className="org-btn org-btn-primario"
            disabled={sinCambios || ocupado}
            onClick={onAplicarPdfAbierto}
          >
            <IconoAplicarPdf />
            <span>{t('org-pdf-btn-aplicar-abierto', 'Aplicar al PDF abierto')}</span>
          </button>
        )}
      </div>
    </div>
  );
}

export function TabOrdenarPaginas({
  rutaOrigen,
  nombreOrigen,
  esPdfAbierto,
  paginas,
  totalCargadas,
  totalOriginal,
  cargandoMiniaturas,
  procesando,
  onActualizarPaginas,
  onRestaurarOrden,
  onElegirPdf,
  onGuardarCopia,
  onAplicarPdfAbierto,
}: TabOrdenarPaginasProps) {
  const { arrastreActivo, ghostRef, iniciarArrastre } = useArrastreReordenar({
    eje: 'horizontal',
    deshabilitado: procesando,
    total: paginas.length,
    onReordenar: (desde, hacia) =>
      onActualizarPaginas((prev) => reordenarPorIndices(prev, desde, hacia)),
  });

  const hayCambios = hayCambiosEnPaginas(paginas, totalCargadas);
  const eliminadas = calcularPaginasEliminadas(totalCargadas, paginas.length);
  const bloqueadoEliminar = paginas.length <= 1 || procesando;
  const paginaFantasma = arrastreActivo ? paginas[arrastreActivo.desdeIdx] : null;

  if (!rutaOrigen) {
    return (
      <div className="org-tab-panel" data-testid="org-panel-ordenar">
        <div className="org-vacio" data-testid="org-ordenar-vacio">
          <IconoDocumentoPdf className="org-vacio-icono" />
          <p className="org-vacio-titulo">
            {t('org-pdf-ordenar-vacio-titulo', 'No hay ningún PDF abierto')}
          </p>
          <p className="org-vacio-desc">
            {t(
              'org-pdf-ordenar-vacio-desc',
              'Abre un documento en el lector o selecciona un PDF para reordenar o eliminar sus páginas.'
            )}
          </p>
          <button
            type="button"
            id="btn-org-elegir-pdf-ordenar"
            className="org-btn org-btn-primario"
            onClick={onElegirPdf}
            disabled={procesando}
          >
            <IconoAgregarPdfs />
            <span>{t('org-pdf-btn-elegir-pdf', 'Elegir PDF')}</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="org-tab-panel" data-testid="org-panel-ordenar">
      <div className="org-toolbar">
        <div className="org-ordenar-info">
          <strong className="org-ordenar-nombre" title={rutaOrigen}>
            {nombreOrigen}
          </strong>
          <span className="org-ordenar-contador">
            {paginas.length} / {totalOriginal} {t('org-pdf-paginas-sufijo', 'páginas')}
          </span>
          {eliminadas > 0 && (
            <span className="org-badge-eliminadas">
              -{eliminadas} {t('org-pdf-eliminadas-sufijo', 'eliminadas')}
            </span>
          )}
          {cargandoMiniaturas && (
            <span className="org-cargando-texto">
              {t('org-pdf-cargando-miniaturas', 'Cargando miniaturas...')} ({totalCargadas}/{totalOriginal})
            </span>
          )}
        </div>
        <button
          type="button"
          id="btn-org-restaurar-orden"
          className="org-btn org-btn-secundario"
          disabled={!hayCambios || procesando}
          onClick={onRestaurarOrden}
        >
          <IconoRestaurar />
          <span>{t('org-pdf-btn-restaurar', 'Restaurar')}</span>
        </button>
      </div>

      <div className="org-paginas-grid" id="org-paginas-grid">
        {paginas.map((pagina, idx) => (
          <TarjetaPaginaOrdenar
            key={pagina.indice}
            pagina={pagina}
            idx={idx}
            total={paginas.length}
            procesando={procesando}
            bloqueadoEliminar={bloqueadoEliminar}
            onIniciarArrastre={iniciarArrastre}
            onActualizarPaginas={onActualizarPaginas}
          />
        ))}
      </div>

      {arrastreActivo && paginaFantasma && (
        <div
          ref={ghostRef}
          className="org-drag-ghost"
          style={{
            transform: `translate3d(${arrastreActivo.initX}px, ${arrastreActivo.initY}px, 0)`,
            width: `${arrastreActivo.width}px`,
            height: `${arrastreActivo.height}px`,
          }}
        >
          <div className="org-pagina-cabecera">
            <span className="org-pagina-num">#{arrastreActivo.desdeIdx + 1}</span>
          </div>
          <div className="org-pagina-miniatura">
            {paginaFantasma.miniatura ? (
              <img src={paginaFantasma.miniatura} alt="" draggable={false} />
            ) : (
              <IconoDocumentoPdf />
            )}
          </div>
        </div>
      )}

      <FooterOrdenarPaginas
        esPdfAbierto={esPdfAbierto}
        sinPaginas={paginas.length === 0}
        sinCambios={!hayCambios}
        ocupado={procesando || cargandoMiniaturas}
        onGuardarCopia={onGuardarCopia}
        onAplicarPdfAbierto={onAplicarPdfAbierto}
      />
    </div>
  );
}
