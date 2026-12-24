import { useStore } from '@nanostores/preact';
import { useEffect, useRef } from 'preact/hooks';
import { abrirLegalExternoLegacy } from '../../core/runtime/herramientasRuntime';
import { $idiomaActual, t } from '../../i18n';
import {
  CATEGORIAS_ICONOS_CREDITOS,
  CATEGORIAS_SBOM_CREDITOS,
  CREDITOS_COPYRIGHT,
  DISCLAIMERS_CREDITOS,
} from './creditosCatalogo';
import { $creditosModal, cerrarModalCreditos, type EstadoCargaCreditos } from './creditosStore';

function EnlacesCreditos({ urls }: { urls: string[] }) {
  return (
    <>
      {urls.map((url, idx) => (
        <span key={url}>
          {idx > 0 ? ' / ' : ''}
          <a href={url} target="_blank" rel="noopener noreferrer" className="creditos-link">
            {url}
          </a>
        </span>
      ))}
    </>
  );
}

function CuerpoCreditos({ estado }: { estado: EstadoCargaCreditos }) {
  if (estado === 'error') {
    return (
      <p className="creditos-p">
        {t(
          'creditos-error',
          'No se pudo cargar CREDITS.txt dentro de la ventana. Usa el botón "Abrir CREDITS.txt" abajo.'
        )}
      </p>
    );
  }
  if (estado !== 'listo') {
    return (
      <div className="modal-creditos-loading">
        {t('creditos-cargando', 'Cargando créditos...')}
      </div>
    );
  }

  const lblLicencia = t('creditos-lbl-licencia', 'Licencia:');
  const lblProyecto = t('creditos-lbl-proyecto', 'Proyecto:');
  const lblModelos = t('creditos-lbl-modelos', 'Modelos:');
  const lblPor = t('creditos-por', 'por');

  return (
    <>
      <div className="creditos-banner">
        {t('creditos-banner-titulo', 'LIRALOUD 2.2 - CRÉDITOS Y AVISO LEGAL')}
      </div>

      <h4 className="creditos-h4">
        {t('creditos-sec1-titulo', '1. ATRIBUCIÓN DE DESARROLLO Y AUTORÍA')}
      </h4>
      <p className="creditos-p">
        {t(
          'creditos-sec1-intro',
          'Este software es una aplicación de escritorio de código abierto creada mediante un proceso de desarrollo iterativo y colaborativo entre:'
        )}
      </p>
      <div className="creditos-item">
        {t('creditos-sec1-arquitecto', 'Arquitecto Principal: José Pablo González Macías')}
      </div>
      <div className="creditos-item">
        {t('creditos-sec1-ia', 'Asistentes de IA: Gemini / Antigravity / Gentle Pi (Ingeniería de Software Colaborativa)')}
      </div>
      <p className="creditos-p">
        {t(
          'creditos-sec1-derechos',
          'Todos los derechos morales sobre la autoría e integridad del código fuente original quedan reservados al autor conforme a los marcos internacionales de propiedad intelectual y la legislación civil aplicable.'
        )}
      </p>

      <h4 className="creditos-h4">
        {t('creditos-sec2-titulo', '2. LISTA DE MATERIALES DE SOFTWARE (SBOM) Y DEPENDENCIAS')}
      </h4>
      <p className="creditos-p">
        {t(
          'creditos-sec2-intro',
          'LiraLoud se construye sobre e integra las siguientes bibliotecas, motores y modelos de código abierto de terceros. Su distribución y modificación están sujetas a sus respectivas licencias:'
        )}
      </p>

      {CATEGORIAS_SBOM_CREDITOS.map((cat) => (
        <div key={cat.tituloKey}>
          <h5 className="creditos-h5">{t(cat.tituloKey, cat.tituloKey)}</h5>
          {cat.items.map((item) => (
            <div key={item.nombre}>
              <div className="creditos-item">
                {item.nombre} ({t(item.descKey, item.descKey)})
              </div>
              <div className="creditos-subitem">
                {lblLicencia} {item.licencia}
              </div>
              {item.proyectos && item.proyectos.length > 0 && (
                <div className="creditos-subitem">
                  {lblProyecto} <EnlacesCreditos urls={item.proyectos} />
                </div>
              )}
              {item.modelos && item.modelos.length > 0 && (
                <div className="creditos-subitem">
                  {lblModelos} <EnlacesCreditos urls={item.modelos} />
                </div>
              )}
            </div>
          ))}
        </div>
      ))}

      <h4 className="creditos-h4">
        {t('creditos-sec3-titulo', '3. ATRIBUCIÓN DE ICONOS SVG Y RECURSOS VISUALES')}
      </h4>
      <p className="creditos-p">
        {t(
          'creditos-sec3-intro',
          'LiraLoud utiliza iconos SVG y recursos vectoriales de los siguientes creadores y colecciones bajo sus respectivas licencias abiertas:'
        )}
      </p>

      {CATEGORIAS_ICONOS_CREDITOS.map((cat) => (
        <div key={cat.tituloKey}>
          <h5 className="creditos-h5">{t(cat.tituloKey, cat.tituloKey)}</h5>
          {cat.items.map((icono) => (
            <div key={icono.coleccion}>
              <div className="creditos-item">
                {icono.coleccion} {lblPor} {icono.autor}
              </div>
              <div className="creditos-subitem">
                <a href={icono.url} target="_blank" rel="noopener noreferrer" className="creditos-link">
                  {icono.url}
                </a>
              </div>
            </div>
          ))}
        </div>
      ))}

      <h4 className="creditos-h4">
        {t('creditos-sec4-titulo', '4. AVISO LEGAL Y LIMITACIÓN DE RESPONSABILIDAD')}
      </h4>
      <p className="creditos-p">
        {t(
          'creditos-sec4-intro',
          'LiraLoud es un lector de documentos de propósito general, editor de PDF y herramienta de accesibilidad proporcionada estrictamente "TAL CUAL" ("AS IS").'
        )}
      </p>
      {DISCLAIMERS_CREDITOS.map((disc) => (
        <div key={disc.tituloKey} className="creditos-item">
          <strong>{t(disc.tituloKey, disc.tituloKey)}</strong>{' '}
          {t(disc.textoKey, disc.textoKey)}
        </div>
      ))}

      <h4 className="creditos-h4">
        {t('creditos-sec5-titulo', '5. MARCO DE LICENCIA')}
      </h4>
      <div className="creditos-banner">
        {t('creditos-sec5-banner', 'GNU General Public License v3 (GPL v3)')}
      </div>
      <p className="creditos-p">
        {t(
          'creditos-sec5-texto',
          "LiraLoud está licenciado bajo la Licencia Pública General de GNU v3 (GPL v3). Los términos y condiciones completos se encuentran en el archivo 'LICENSE' en el directorio raíz de esta instalación. Cualquier redistribución o derivación debe cumplir con las disposiciones copyleft de la GPL v3."
        )}
      </p>
      <p className="creditos-p">
        {t(
          'creditos-sec5-agregacion',
          'Los modelos de IA y pesos neuronales incluidos o descargados por separado (como Supertonic bajo OpenRAIL-M o Meta MMS-TTS bajo CC-BY-NC 4.0) conservan sus respectivas licencias de terceros y se distribuyen o invocan bajo mera agregación, fuera de los términos de la GPL v3. Asimismo, los componentes licenciados bajo GNU AGPL v3 (como PyMuPDF y los pesos derivados de YOLO) conservan íntegramente los términos de la AGPL v3.'
        )}
      </p>

      <div className="creditos-banner">{CREDITOS_COPYRIGHT}</div>
    </>
  );
}

function IconoInfoCreditos() {
  return (
    <span className="modal-creditos-badge" aria-hidden="true">
      <svg className="lira-svg-icon" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="12" r="10" />
        <line x1="12" y1="16" x2="12" y2="12" />
        <line x1="12" y1="8" x2="12.01" y2="8" />
      </svg>
    </span>
  );
}

export function CreditosModal() {
  const estado = useStore($creditosModal);
  useStore($idiomaActual);
  const bodyRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!estado.abierto) return;
    if (bodyRef.current) bodyRef.current.scrollTop = 0;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') cerrarModalCreditos();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [estado.abierto]);

  return (
    <div
      id="modal-creditos"
      data-testid="modal-creditos"
      data-v3-modal="true"
      className="overlay-bloqueante modal-creditos-overlay"
      style={{ display: estado.abierto ? 'flex' : 'none' }}
      onClick={(e) => { if (e.target === e.currentTarget) cerrarModalCreditos(); }}
    >
      <div className="modal-creditos-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-creditos-header">
          <div className="modal-creditos-title-wrap">
            <IconoInfoCreditos />
            <div>
              <h3 className="modal-creditos-title" data-i18n="lbl-credits">
                {t('lbl-credits', 'Créditos y Aviso Legal')}
              </h3>
              <span className="modal-creditos-sub">LiraLoud 2.2 • GNU GPL v3</span>
            </div>
          </div>
          <button
            type="button"
            className="modal-creditos-close"
            onClick={cerrarModalCreditos}
            title={t('ttl-cerrar', 'Cerrar')}
            aria-label={t('ttl-cerrar', 'Cerrar')}
          >
            ✕
          </button>
        </div>

        <div ref={bodyRef} id="creditos-contenido" className="modal-creditos-body">
          <CuerpoCreditos estado={estado.estado} />
        </div>

        <div className="modal-creditos-footer">
          <button type="button" className="modal-creditos-btn-sec" onClick={() => abrirLegalExternoLegacy('CREDITS.txt', true)}>
            {t('creditos-btn-abrir-txt', 'Abrir CREDITS.txt')}
          </button>
          <button type="button" className="btn-principal btn-listo-config" onClick={cerrarModalCreditos} data-i18n="btn-listo">
            {t('btn-listo', 'Listo')}
          </button>
        </div>
      </div>
    </div>
  );
}
