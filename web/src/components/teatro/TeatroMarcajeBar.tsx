import { useStore } from '@nanostores/preact';
import { $idiomaActual, t } from '../../i18n';
import { $modoLectura } from '../../store';
import { esModoTeatroComic } from './teatroMarcajePure';
import {
  $avisoMarcajeTeatro,
  $colorMarcajeActivo,
  $herramientaMarcajeTeatro,
  $inicioMarcajePendiente,
  $modoMarcajeTeatroActivo,
  $personajeMarcajeActivo,
  descartarBorradorMarcajeTeatro,
  guardarBorradorMarcajeTeatro,
  seleccionarHerramientaMarcaje,
} from './teatroMarcajeStore';

export function TeatroMarcajeBar() {
  useStore($idiomaActual);
  const activo = useStore($modoMarcajeTeatroActivo);
  const herramienta = useStore($herramientaMarcajeTeatro);
  const personaje = useStore($personajeMarcajeActivo);
  const color = useStore($colorMarcajeActivo);
  const inicioPendiente = useStore($inicioMarcajePendiente);
  const aviso = useStore($avisoMarcajeTeatro);
  const esComic = esModoTeatroComic(useStore($modoLectura));

  if (!activo) return null;

  const textoGuia = esComic
    ? herramienta === 'borrar'
      ? t('teatro-marcaje-guia-borrar-globo', 'Haz clic sobre un globo marcado para borrarlo')
      : t('teatro-marcaje-guia-marcar-globo', 'Haz clic sobre los globos de diálogo de este personaje')
    : herramienta === 'borrar'
      ? t('teatro-marcaje-guia-borrar-bloque', 'Haz clic sobre un bloque marcado para borrarlo')
      : inicioPendiente === null
        ? t('teatro-marcaje-guia-inicio', 'Clic en la palabra de Inicio')
        : t('teatro-marcaje-guia-fin', 'Ahora clic en la palabra de Fin');

  return (
    <div
      id="teatro-marcaje-bar"
      data-testid="teatro-marcaje-bar"
      className="teatro-marcaje-bar"
      role="toolbar"
      aria-label={t('teatro-marcaje-aria', 'Marcaje de personaje en modo teatro')}
      style={`--teatro-actor-color: ${color};`}
    >
      <div className="teatro-marcaje-card">
        <span className="teatro-marcaje-actor">
          <span className="teatro-marcaje-dot" aria-hidden="true" />
          <span>{personaje || 'Personaje'}</span>
        </span>

        <span className="teatro-marcaje-guia">{textoGuia}</span>

        <button
          type="button"
          data-testid="btn-teatro-marcaje-marcar"
          className={`teatro-marcaje-btn teatro-marcaje-btn--marcar${herramienta === 'marcar' ? ' is-active' : ''}`}
          onClick={() => seleccionarHerramientaMarcaje('marcar')}
        >
          {t('teatro-marcaje-btn-marcar', 'Marcar')}
        </button>

        <button
          type="button"
          data-testid="btn-teatro-marcaje-borrar"
          className={`teatro-marcaje-btn teatro-marcaje-btn--borrar${herramienta === 'borrar' ? ' is-active' : ''}`}
          onClick={() => seleccionarHerramientaMarcaje('borrar')}
        >
          {t('teatro-marcaje-btn-borrar', 'Borrar')}
        </button>

        <button
          type="button"
          data-testid="btn-teatro-marcaje-guardar"
          className="teatro-marcaje-btn teatro-marcaje-btn--guardar"
          title={t('teatro-marcaje-ttl-guardar', 'Guardar marcas y volver al Cásting de Voces')}
          onClick={() => void guardarBorradorMarcajeTeatro()}
        >
          ✓
        </button>

        <button
          type="button"
          data-testid="btn-teatro-marcaje-descartar"
          className="teatro-marcaje-btn teatro-marcaje-btn--descartar"
          title={t('teatro-marcaje-ttl-descartar', 'Descartar cambios y volver al Cásting de Voces')}
          onClick={() => descartarBorradorMarcajeTeatro()}
        >
          ✕
        </button>
      </div>

      {aviso && (
        <div
          role="alert"
          data-testid="teatro-marcaje-aviso"
          className="teatro-marcaje-aviso"
        >
          {aviso}
        </div>
      )}
    </div>
  );
}
