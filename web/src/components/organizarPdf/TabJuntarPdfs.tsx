import { type Dispatch, type StateUpdater } from 'preact/hooks';
import { t } from '../../i18n';
import {
  IconoAgregarPdfs,
  IconoAplicarPdf,
  IconoArrastrar,
  IconoDocumentoPdf,
  IconoEliminarPagina,
  IconoGuardarCopia,
  IconoMoverAbajo,
  IconoMoverArriba,
} from './OrganizarPdfIconos';
import {
  moverElementoLista,
  PdfOrganizadorItem,
  reordenarPorIndices,
} from './organizarPdfPure';
import { useArrastreReordenar } from './useArrastreReordenar';

interface TabJuntarPdfsProps {
  pdfs: PdfOrganizadorItem[];
  onActualizarPdfs: Dispatch<StateUpdater<PdfOrganizadorItem[]>>;
  rutaPdfAbierto: string;
  procesando: boolean;
  onAgregarPdfs: () => void;
  onIncluirPdfAbierto: () => void;
  onJuntarCopia: () => void;
  onAplicarPdfAbierto: () => void;
}

export function TabJuntarPdfs({
  pdfs,
  onActualizarPdfs,
  rutaPdfAbierto,
  procesando,
  onAgregarPdfs,
  onIncluirPdfAbierto,
  onJuntarCopia,
  onAplicarPdfAbierto,
}: TabJuntarPdfsProps) {
  const { arrastreActivo, ghostRef, iniciarArrastre } = useArrastreReordenar({
    eje: 'vertical',
    deshabilitado: procesando,
    total: pdfs.length,
    onReordenar: (desde, hacia) =>
      onActualizarPdfs((prev) => reordenarPorIndices(prev, desde, hacia)),
  });

  const totalPaginas = pdfs.reduce((acc, item) => acc + item.total_paginas, 0);
  const puedeJuntar = pdfs.length >= 2 && !procesando;
  const pdfAbiertoYaIncluido =
    Boolean(rutaPdfAbierto) &&
    pdfs.some((p) => p.ruta.trim().toLowerCase() === rutaPdfAbierto.trim().toLowerCase());
  const pdfFantasma = arrastreActivo ? pdfs[arrastreActivo.desdeIdx] : null;

  return (
    <div className="org-tab-panel" data-testid="org-panel-juntar">
      <div className="org-toolbar">
        <div className="org-toolbar-grupo">
          <button
            type="button"
            id="btn-org-agregar-pdfs"
            className="org-btn org-btn-primario"
            onClick={onAgregarPdfs}
            disabled={procesando}
          >
            <IconoAgregarPdfs />
            <span>{t('org-pdf-btn-agregar', 'Agregar PDFs')}</span>
          </button>
          {rutaPdfAbierto && !pdfAbiertoYaIncluido && (
            <button
              type="button"
              id="btn-org-incluir-abierto"
              className="org-btn org-btn-secundario"
              onClick={onIncluirPdfAbierto}
              disabled={procesando}
            >
              <IconoDocumentoPdf />
              <span>{t('org-pdf-btn-incluir-abierto', 'Incluir PDF abierto')}</span>
            </button>
          )}
        </div>
        {pdfs.length > 0 && (
          <button
            type="button"
            id="btn-org-limpiar-lista"
            className="org-btn org-btn-texto"
            onClick={() => onActualizarPdfs([])}
            disabled={procesando}
          >
            <span>{t('org-pdf-btn-limpiar', 'Limpiar lista')}</span>
          </button>
        )}
      </div>

      {pdfs.length === 0 ? (
        <div className="org-vacio" data-testid="org-juntar-vacio">
          <IconoDocumentoPdf className="org-vacio-icono" />
          <p className="org-vacio-titulo">
            {t('org-pdf-juntar-vacio-titulo', 'Agrega dos o más PDFs para unirlos')}
          </p>
          <p className="org-vacio-desc">
            {t(
              'org-pdf-juntar-vacio-desc',
              'Arrastra las tarjetas hacia arriba o abajo para elegir qué documento va primero.'
            )}
          </p>
        </div>
      ) : (
        <ul className="org-lista-pdfs" id="org-lista-pdfs">
          {pdfs.map((pdf, idx) => (
              <li
                key={pdf.ruta}
                className="org-pdf-item"
                data-testid="org-pdf-item"
                data-org-drag-grupo="pdfs"
                data-org-drag-idx={idx}
                onPointerDown={(e) => iniciarArrastre(idx, e)}
              >
                <span className="org-drag-grip" aria-hidden="true">
                  <IconoArrastrar />
                </span>
                <span className="org-orden-badge">{idx + 1}</span>
                <div className="org-pdf-miniatura">
                  {pdf.miniatura ? (
                    <img src={pdf.miniatura} alt={pdf.nombre} draggable={false} />
                  ) : (
                    <IconoDocumentoPdf />
                  )}
                </div>
                <div className="org-pdf-meta">
                  <strong className="org-pdf-nombre" title={pdf.ruta}>
                    {pdf.nombre}
                  </strong>
                  <span className="org-pdf-paginas">
                    {pdf.total_paginas} {t('org-pdf-paginas-sufijo', 'páginas')}
                  </span>
                </div>
                <div className="org-pdf-acciones">
                  <button
                    type="button"
                    className="org-btn-icono"
                    data-testid="btn-org-pdf-subir"
                    aria-label={t('org-pdf-mover-arriba', 'Subir')}
                    title={t('org-pdf-mover-arriba', 'Subir')}
                    disabled={idx === 0 || procesando}
                    onClick={() => onActualizarPdfs((prev) => moverElementoLista(prev, idx, -1))}
                  >
                    <IconoMoverArriba />
                  </button>
                  <button
                    type="button"
                    className="org-btn-icono"
                    data-testid="btn-org-pdf-bajar"
                    aria-label={t('org-pdf-mover-abajo', 'Bajar')}
                    title={t('org-pdf-mover-abajo', 'Bajar')}
                    disabled={idx === pdfs.length - 1 || procesando}
                    onClick={() => onActualizarPdfs((prev) => moverElementoLista(prev, idx, 1))}
                  >
                    <IconoMoverAbajo />
                  </button>
                  <button
                    type="button"
                    className="org-btn-icono org-btn-icono-peligro"
                    data-testid="btn-org-pdf-quitar"
                    aria-label={t('org-pdf-quitar-lista', 'Quitar de la lista')}
                    title={t('org-pdf-quitar-lista', 'Quitar de la lista')}
                    disabled={procesando}
                    onClick={() =>
                      onActualizarPdfs((prev) => prev.filter((_, i) => i !== idx))
                    }
                  >
                    <IconoEliminarPagina />
                  </button>
                </div>
              </li>
          ))}
        </ul>
      )}

      {arrastreActivo && pdfFantasma && (
        <div
          ref={ghostRef}
          className="org-drag-ghost-item"
          style={{
            transform: `translate3d(${arrastreActivo.initX}px, ${arrastreActivo.initY}px, 0)`,
            width: `${arrastreActivo.width}px`,
            height: `${arrastreActivo.height}px`,
          }}
        >
          <span className="org-orden-badge">{arrastreActivo.desdeIdx + 1}</span>
          <div className="org-pdf-meta">
            <strong className="org-pdf-nombre">{pdfFantasma.nombre}</strong>
            <span className="org-pdf-paginas">
              {pdfFantasma.total_paginas} {t('org-pdf-paginas-sufijo', 'páginas')}
            </span>
          </div>
        </div>
      )}

      <div className="org-footer">
        <div className="org-resumen">
          <span>
            {pdfs.length} {t('org-pdf-archivos-sufijo', 'archivos')} · {totalPaginas}{' '}
            {t('org-pdf-paginas-sufijo', 'páginas')}
          </span>
        </div>
        <div className="org-footer-acciones">
          <button
            type="button"
            id="btn-org-juntar-copia"
            className="org-btn org-btn-primario"
            disabled={!puedeJuntar}
            onClick={onJuntarCopia}
          >
            <IconoGuardarCopia />
            <span>{t('org-pdf-btn-juntar-copia', 'Juntar y guardar copia')}</span>
          </button>
          {rutaPdfAbierto && (
            <button
              type="button"
              id="btn-org-juntar-aplicar"
              className="org-btn org-btn-secundario"
              disabled={!puedeJuntar}
              onClick={onAplicarPdfAbierto}
            >
              <IconoAplicarPdf />
              <span>{t('org-pdf-btn-aplicar-abierto', 'Aplicar al PDF abierto')}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
