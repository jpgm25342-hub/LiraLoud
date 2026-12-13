import { useStore } from '@nanostores/preact';
import { traducirTextoLegacy } from '../../core/runtime/uiRuntimeOps';
import { $ayudaTiendaVocesAbierta } from './tiendaVocesStore';

const IDIOMAS_AYUDA_PIPER: ReadonlyArray<readonly [string, string]> = [
  ['Español', 'es'],
  ['English', 'en'],
  ['Français', 'fr'],
  ['Português', 'pt'],
  ['Italiano', 'it'],
  ['Deutsch', 'de'],
  ['Català', 'ca'],
  ['Euskara', 'eu'],
  ['Русский', 'ru'],
  ['中文', 'zh'],
  ['日本語', 'ja'],
  ['한국어', 'ko'],
  ['العربية', 'ar'],
  ['Nederlands', 'nl'],
  ['Polski', 'pl'],
  ['Svenska', 'sv'],
  ['Norsk', 'no'],
  ['Dansk', 'da'],
  ['Suomi', 'fi'],
  ['Ελληνικά', 'el'],
  ['Čeština', 'cs'],
  ['Magyar', 'hu'],
  ['Română', 'ro'],
  ['Türkçe', 'tr'],
  ['Українська', 'uk'],
  ['हिन्दी', 'hi'],
  ['עברית', 'he'],
  ['فارسی', 'fa'],
  ['Tiếng Việt', 'vi'],
  ['Bahasa Indonesia', 'id'],
  ['ไทย', 'th'],
  ['Български', 'bg'],
  ['Српски', 'sr'],
  ['Slovenčina', 'sk'],
  ['Slovenščina', 'sl'],
  ['Shqip', 'sq'],
  ['Eesti', 'et'],
  ['Latviešu', 'lv'],
  ['Lietuvių', 'lt'],
  ['Íslenska', 'is'],
  ['Cymraeg', 'cy'],
  ['Lëtzebuergesch', 'lb'],
  ['ქართული', 'ka'],
  ['Հայերեն', 'hy'],
  ['Қазақша', 'kk'],
  ['Kurdî', 'ku'],
  ['বাংলা', 'bn'],
  ['മലയാളം', 'ml'],
  ['मराठी', 'mr'],
  ['नेपाली', 'ne'],
  ['తెలుగు', 'te'],
  ['اردو', 'ur'],
  ['Kiswahili', 'sw'],
];

export function TiendaVocesAyudaPanel() {
  const abierta = useStore($ayudaTiendaVocesAbierta);

  return (
    <div
      id="ayuda-tienda-voces"
      className="ayuda-tienda-voces"
      style={`display:${abierta ? 'block' : 'none'};`}
    >
      <b className="ayuda-tienda-voces-titulo">
        <svg
          className="lira-inline-svg"
          viewBox="0 0 24 24"
          width="15"
          height="15"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M9 18h6" />
          <path d="M10 22h4" />
          <path d="M15.09 14c.18-.98.65-1.74 1.41-2.5A4.65 4.65 0 0 0 18 8 6 6 0 0 0 6 8c0 1 .23 2.23 1.5 3.5A4.61 4.61 0 0 1 8.91 14" />
        </svg>{' '}
        <span data-i18n="lbl-ayuda-tienda-voces-titulo">
          {traducirTextoLegacy(
            'lbl-ayuda-tienda-voces-titulo',
            '¿Cómo buscar voces por idioma (formato Rhasspy / Piper)?'
          )}
        </span>
      </b>
      <br />
      <span data-i18n="lbl-ayuda-tienda-voces-desc">
        Los modelos usan una abreviatura de 2 letras al inicio (<code>idioma = abreviatura</code>) o combinada con país (ej. <code>es_MX</code>, <code>es_ES</code>, <code>en_US</code>). Escribe cualquiera en el buscador:
      </span>
      <br />
      <div style="display:grid; grid-template-columns:repeat(auto-fill, minmax(135px, 1fr)); gap:4px 10px; margin-top:6px;">
        {IDIOMAS_AYUDA_PIPER.map(([nombre, codigo]) => (
          <span key={codigo}>
            • {nombre} = <code>{codigo}</code>
          </span>
        ))}
      </div>
    </div>
  );
}
