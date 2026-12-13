export interface ColorSubrayadoDef {
  color: string;
  titulo: string;
  i18n: string;
}

export const COLORES_SUBRAYADO: ReadonlyArray<ColorSubrayadoDef> = [
  { color: '#FFFF00', titulo: 'Amarillo', i18n: 'lbl-color-amarillo' },
  { color: '#00FF00', titulo: 'Verde', i18n: 'lbl-color-verde' },
  { color: '#00FFFF', titulo: 'Cian', i18n: 'lbl-color-cian' },
  { color: '#FF00FF', titulo: 'Magenta', i18n: 'lbl-color-magenta' },
  { color: '#f1c40f', titulo: 'Dorado', i18n: 'lbl-color-dorado' },
  { color: '#e74c3c', titulo: 'Rojo', i18n: 'lbl-color-rojo' },
];
