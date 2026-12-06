import ar from './ar.json';
import bn from './bn.json';
import de from './de.json';
import en from './en.json';
import es from './es.json';
import fr from './fr.json';
import hi from './hi.json';
import pt from './pt.json';
import ru from './ru.json';
import zh from './zh.json';
import type { CodigoIdioma, MapaDiccionariosI18n } from '../types';

export const IDIOMAS_SOPORTADOS: readonly CodigoIdioma[] = [
  'es', 'en', 'fr', 'de', 'zh', 'pt', 'ru', 'ar', 'hi', 'bn',
];

export const LOCALES_I18N: MapaDiccionariosI18n = {
  es: { ...es },
  en: { ...en },
  fr: { ...fr },
  de: { ...de },
  zh: { ...zh },
  pt: { ...pt },
  ru: { ...ru },
  ar: { ...ar },
  hi: { ...hi },
  bn: { ...bn },
};
