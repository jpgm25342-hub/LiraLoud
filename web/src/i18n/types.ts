export type CodigoIdioma =
  | 'es'
  | 'en'
  | 'fr'
  | 'de'
  | 'zh'
  | 'pt'
  | 'ru'
  | 'ar'
  | 'hi'
  | 'bn';

export type DiccionarioI18n = Record<string, string>;

export type MapaDiccionariosI18n = Record<CodigoIdioma, DiccionarioI18n>;

export type ParametrosI18n = Record<
  string,
  string | number | boolean | null | undefined
>;

export interface I18nEngineBridgeCallbacks {
  LIRA_I18N: MapaDiccionariosI18n;
  currentLanguage: CodigoIdioma;
  t: (
    key: string,
    fallbackOrParams?: string | ParametrosI18n,
    params?: ParametrosI18n
  ) => string;
  translateDynamicText: (
    key: string,
    fallbackOrParams?: string | ParametrosI18n,
    params?: ParametrosI18n
  ) => string;
  toggleIdioma: () => void;
  toggleIdiomaDrop: (nuevoIdioma: string) => void;
  applyTranslations: (root?: ParentNode) => void;
  getCurrentLanguage: () => CodigoIdioma;
}
