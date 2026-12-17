export interface IdiomaTraduccionZenItem {
  value: string;
  label: string;
}

export const IDIOMAS_TRADUCCION_ZEN: readonly IdiomaTraduccionZenItem[] = [
  { value: 'en', label: 'Inglés (English)' },
  { value: 'es', label: 'Español (Spanish)' },
  { value: 'fr', label: 'Francés (Français)' },
  { value: 'de', label: 'Alemán (Deutsch)' },
  { value: 'it', label: 'Italiano (Italiano)' },
  { value: 'pt', label: 'Portugués (Português)' },
  { value: 'ru', label: 'Ruso (Русский)' },
  { value: 'zh-CN', label: 'Chino (中文)' },
  { value: 'ja', label: 'Japonés (日本語)' },
  { value: 'ko', label: 'Coreano (한국어)' },
  { value: 'ar', label: 'Árabe (العربية)' },
  { value: 'hi', label: 'Hindi (हिन्दी)' },
  { value: 'bn', label: 'Bengalí (বাংলা)' },
];

export const IconoZenDescarga = () => (
  <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path fillRule="evenodd" clipRule="evenodd" d="M5.25 11.25L6 10.5L9.74999 10.5L9.74999 12L6.75 12L6.75 18L17.25 18L17.25 12L14.25 12L14.25 10.5L18 10.5L18.75 11.25L18.75 18.75L18 19.5L6 19.5L5.25 18.75L5.25 11.25ZM12.75 7.06064L12.75 15L11.25 15L11.25 7.06075L9.53039 8.78037L8.46973 7.71971L12.0001 4.18937L15.5304 7.71971L14.4697 8.78037L12.75 7.06064Z" fill="currentColor" />
  </svg>
);

export const IconoZenTeatro = () => (
  <svg fill="currentColor" viewBox="0 -64 640 640" xmlns="http://www.w3.org/2000/svg" stroke="currentColor">
    <path d="M206.86 245.15c-35.88 10.45-59.95 41.2-57.53 74.1 11.4-12.72 28.81-23.7 49.9-30.92l7.63-43.18zM95.81 295L64.08 115.49c-.29-1.62.28-2.62.24-2.65 57.76-32.06 123.12-49.01 189.01-49.01 1.61 0 3.23.17 4.85.19 13.95-13.47 31.73-22.83 51.59-26 18.89-3.02 38.05-4.55 57.18-5.32-9.99-13.95-24.48-24.23-41.77-27C301.27 1.89 277.24 0 253.32 0 176.66 0 101.02 19.42 33.2 57.06 9.03 70.48-3.92 98.48 1.05 126.58l31.73 179.51c14.23 80.52 136.33 142.08 204.45 142.08 3.59 0 6.75-.46 10.01-.8-13.52-17.08-28.94-40.48-39.5-67.58-47.61-12.98-106.06-51.62-111.93-84.79zm97.55-137.46c-.73-4.12-2.23-7.87-4.07-11.4-8.25 8.91-20.67 15.75-35.32 18.32-14.65 2.58-28.67.4-39.48-5.17-.52 3.94-.64 7.98.09 12.1 3.84 21.7 24.58 36.19 46.34 32.37 21.75-3.82 36.28-24.52 32.44-46.22zM606.8 120.9c-88.98-49.38-191.43-67.41-291.98-51.35-27.31 4.36-49.08 26.26-54.04 54.36l-31.73 179.51c-15.39 87.05 95.28 196.27 158.31 207.35 63.03 11.09 204.47-53.79 219.86-140.84l31.73-179.51c4.97-28.11-7.98-56.11-32.15-69.52zm-273.24 96.8c3.84-21.7 24.58-36.19 46.34-32.36 21.76 3.83 36.28 24.52 32.45 46.22-.73 4.12-2.23 7.87-4.07 11.4-8.25-8.91-20.67-15.75-35.32-18.32-14.65-2.58-28.67-.4-39.48 5.17-.53-3.95-.65-7.99.08-12.11zm70.47 198.76c-55.68-9.79-93.52-59.27-89.04-112.9 20.6 25.54 56.21 46.17 99.49 53.78 43.28 7.61 83.82.37 111.93-16.6-14.18 51.94-66.71 85.51-122.38 75.72zm130.3-151.34c-8.25-8.91-20.68-15.75-35.33-18.32-14.65-2.58-28.67-.4-39.48 5.17-.52-3.94-.64-7.98.09-12.1 3.84-21.7 24.58-36.19 46.34-32.37 21.75 3.83 36.28 24.52 32.45 46.22-.73 4.13-2.23 7.88-4.07 11.4z" />
  </svg>
);

export const IconoZenDiccionario = () => (
  <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" stroke="currentColor">
    <path d="M10 22C7.17157 22 5.75736 22 4.87868 21.1213C4 20.2426 4 18.8284 4 16V8C4 5.17157 4 3.75736 4.87868 2.87868C5.75736 2 7.17157 2 10 2H14C16.8284 2 18.2426 2 19.1213 2.87868C20 3.75736 20 5.17157 20 8M14 22C16.8284 22 18.2426 22 19.1213 21.1213C20 20.2426 20 18.8284 20 16V12" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    <path d="M19.8978 16H7.89778C6.96781 16 6.50282 16 6.12132 16.1022C5.08604 16.3796 4.2774 17.1883 4 18.2235" stroke="currentColor" strokeWidth="1.5" />
    <path d="M7 16V9M7 2.5V5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    <path d="M13 16V19.5309C13 19.8065 13 19.9443 12.9051 20C12.8103 20.0557 12.6729 20.0076 12.3981 19.9115L10 19.0722" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
  </svg>
);

export const IconoZenOcr = () => (
  <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" stroke="currentColor">
    <path d="M20 12H4M16 4H18C19.1046 4 20 4.89543 20 6V8M8 20L6 20C4.89543 20 4 19.1046 4 18L4 16M20 16V18C20 19.1046 19.1046 20 18 20H16M4 8L4 6C4 4.89543 4.89543 4 6 4L8 4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const IconoZenOcrForzar = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <polyline points="23 4 23 10 17 10" />
    <path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10" />
  </svg>
);

export const IconoZenOcrRango = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M4 5v14" />
    <path d="M20 5v14" />
    <path d="M8 12h8" />
    <polyline points="11 9 8 12 11 15" />
    <polyline points="13 9 16 12 13 15" />
  </svg>
);

export const IconoZenOcrTodo = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
    <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
    <path d="M9 8h7" />
    <path d="M9 12h7" />
  </svg>
);

export const IconoZenOcrAuto = () => (
  <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
  </svg>
);

export const IconoZenOcrPrecision = () => (
  <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
    <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.8" />
    <circle cx="12" cy="12" r="5" stroke="currentColor" strokeWidth="1.8" />
    <circle cx="12" cy="12" r="1.6" fill="currentColor" />
  </svg>
);

export const IconoZenTraduccion = () => (
  <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M12.87 15.07l-2.54-2.51.03-.03c1.74-1.94 2.98-4.17 3.71-6.53H17V4h-7V2H8v2H1v1.99h11.17C11.5 7.92 10.44 9.75 9 11.35 8.07 10.32 7.3 9.19 6.69 8h-2c.73 1.63 1.73 3.17 2.98 4.56l-5.09 5.02L4 19l5-5 3.11 3.11.76-2.04zM18.5 10h-2L12 22h2l1.12-3h4.75L21 22h2l-4.5-12zm-2.62 7l1.62-4.33L19.12 17h-3.24z" fill="currentColor" />
  </svg>
);

export const IconoZenIa = () => (
  <svg viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg" fill="currentColor">
    <path d="M208,512a24.84,24.84,0,0,1-23.34-16l-39.84-103.6a16.06,16.06,0,0,0-9.19-9.19L32,343.34a25,25,0,0,1,0-46.68l103.6-39.84a16.06,16.06,0,0,0,9.19-9.19L184.66,144a25,25,0,0,1,46.68,0l39.84,103.6a16.06,16.06,0,0,0,9.19,9.19l103,39.63A25.49,25.49,0,0,1,400,320.52a24.82,24.82,0,0,1-16,22.82l-103.6,39.84a16.06,16.06,0,0,0-9.19,9.19L231.34,496A24.84,24.84,0,0,1,208,512Zm66.85-254.84h0Z" />
    <path d="M88,176a14.67,14.67,0,0,1-13.69-9.4L57.45,122.76a7.28,7.28,0,0,0-4.21-4.21L9.4,101.69a14.67,14.67,0,0,1,0-27.38L53.24,57.45a7.31,7.31,0,0,0,4.21-4.21L74.16,9.79A15,15,0,0,1,86.23.11,14.67,14.67,0,0,1,101.69,9.4l16.86,43.84a7.31,7.31,0,0,0,4.21,4.21L166.6,74.31a14.67,14.67,0,0,1,0,27.38l-43.84,16.86a7.28,7.28,0,0,0-4.21,4.21L101.69,166.6A14.67,14.67,0,0,1,88,176Z" />
    <path d="M400,256a16,16,0,0,1-14.93-10.26l-22.84-59.37a8,8,0,0,0-4.6-4.6l-59.37-22.84a16,16,0,0,1,0-29.86l59.37-22.84a8,8,0,0,0,4.6-4.6L384.9,42.68a16.45,16.45,0,0,1,13.17-10.57,16,16,0,0,1,16.86,10.15l22.84,59.37a8,8,0,0,0,4.6,4.6l59.37,22.84a16,16,0,0,1,0,29.86l-59.37,22.84a8,8,0,0,0-4.6,4.6l-22.84,59.37A16,16,0,0,1,400,256Z" />
  </svg>
);

export const IconoZenCrearNota = () => (
  <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" stroke="currentColor">
    <path d="M11 4H4C3.44772 4 3 4.44772 3 5V20C3 20.5523 3.44772 21 4 21H19C19.5523 21 20 20.5523 20 20V13" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M18.5 2.5C19.3284 1.67157 20.6716 1.67157 21.5 2.5C22.3284 3.32843 22.3284 4.67157 21.5 5.5L12 15L8 16L9 12L18.5 2.5Z" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const IconoZenGestorNotas = () => (
  <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" stroke="currentColor">
    <path d="M7 3H17C18.1046 3 19 3.89543 19 5V19C19 20.1046 18.1046 21 17 21H7C5.89543 21 5 20.1046 5 19V5C5 3.89543 5.89543 3 7 3Z" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M9 7H15M9 11H15M9 15H13M5 6H3M5 10H3M5 14H3M5 18H3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
  </svg>
);

export const IconoZenFiltros = () => (
  <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M19 3H5C3.58579 3 2.87868 3 2.43934 3.4122C2 3.8244 2 4.48782 2 5.81466V6.50448C2 7.54232 2 8.06124 2.2596 8.49142C2.5192 8.9216 2.99347 9.18858 3.94202 9.72255L6.85504 11.3624C7.49146 11.7206 7.80967 11.8998 8.03751 12.0976C8.51199 12.5095 8.80408 12.9935 8.93644 13.5872C9 13.8722 9 14.2058 9 14.8729L9 17.5424C9 18.452 9 18.9067 9.25192 19.2613C9.50385 19.6158 9.95128 19.7907 10.8462 20.1406C12.7248 20.875 13.6641 21.2422 14.3321 20.8244C15 20.4066 15 19.4519 15 17.5424V14.8729C15 14.2058 15 13.8722 15.0636 13.5872C15.1959 12.9935 15.488 12.5095 15.9625 12.0976C16.1903 11.8998 16.5085 11.7206 17.145 11.3624L20.058 9.72255C21.0065 9.18858 21.4808 8.9216 21.7404 8.49142C22 8.06124 22 7.54232 22 6.50448V5.81466C22 4.48782 22 3.8244 21.5607 3.4122C21.1213 3 20.4142 3 19 3Z" fill="currentColor" />
  </svg>
);

export const IconoZenLimites = () => (
  <svg fill="currentColor" viewBox="0 0 56 56" xmlns="http://www.w3.org/2000/svg">
    <path d="M 12.1211 26.2656 L 15.6601 26.2656 L 15.6601 9.1797 C 15.6367 7.2812 16.7383 6.1328 18.8242 6.1328 L 37.1523 6.1328 C 39.2383 6.1328 40.3633 7.2812 40.3633 9.1797 L 40.3633 11.0078 L 43.8789 11.0078 L 43.8789 8.6875 C 43.8789 5.1719 41.4414 2.7110 37.6211 2.7110 L 18.3555 2.7110 C 14.5352 2.7110 12.0977 5.1719 12.0977 8.6875 Z M 34.6211 13.8906 C 33.6836 13.8906 33.1679 14.6406 33.1679 15.3906 C 33.1679 16.1406 33.6836 16.9141 34.6914 16.9141 L 38.3477 16.9141 L 41.1601 16.75 L 38.4648 19.2812 L 34.7852 22.9141 C 34.4336 23.2890 34.2930 23.6875 34.2930 24.0625 C 34.2930 25 35.1367 25.8437 36.0742 25.8437 C 36.4492 25.8437 36.8477 25.7031 37.1992 25.3516 L 40.8320 21.6953 L 43.3398 19 L 43.1992 21.7656 L 43.1992 25.5156 C 43.1992 26.5469 43.9726 27.0625 44.7461 27.0625 C 45.4726 27.0625 46.2226 26.5703 46.2226 25.5859 L 46.2226 15.8359 C 46.2226 14.5703 45.5195 13.8906 44.3008 13.8906 Z M 11.7226 42.1094 L 21.3789 42.1094 C 22.3633 42.1094 22.8555 41.3359 22.8555 40.5859 C 22.8555 39.8125 22.3633 39.0625 21.3086 39.0625 L 17.6523 39.0625 L 14.8633 39.2266 L 17.5586 36.6953 L 21.2148 33.0625 C 21.5898 32.7110 21.7305 32.3125 21.7305 31.9141 C 21.7305 30.9766 20.8633 30.1563 19.9258 30.1563 C 19.5508 30.1563 19.1758 30.2734 18.8242 30.6250 L 15.1679 34.3047 L 12.6601 36.9766 L 12.8242 34.2110 L 12.8242 30.4610 C 12.8242 29.4297 12.0508 28.9141 11.2774 28.9141 C 10.5274 28.9141 9.7774 29.4063 9.7774 30.3906 L 9.7774 40.1406 C 9.7774 41.4063 10.4805 42.1094 11.7226 42.1094 Z M 18.3789 53.2890 L 37.6445 53.2890 C 41.4648 53.2890 43.9023 50.8047 43.9023 47.2891 L 43.9023 29.7110 L 40.3867 29.7110 L 40.3867 46.7969 C 40.3867 48.7188 39.2617 49.8672 37.1758 49.8672 L 18.8477 49.8672 C 16.7617 49.8672 15.6601 48.7188 15.6601 46.7969 L 15.6601 44.9688 L 12.1211 44.9688 L 12.1211 47.2891 C 12.1211 50.8047 14.5586 53.2890 18.3789 53.2890 Z" />
  </svg>
);

export const IconoZenZoom = ({ tipo }: { tipo?: 'menos' | 'mas' }) => (
  <svg viewBox="0 0 24 24" width={tipo ? 15 : undefined} height={tipo ? 15 : undefined} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" xmlns="http://www.w3.org/2000/svg">
    <circle cx="11" cy="11" r="7" />
    <line x1="21" y1="21" x2="16.65" y2="16.65" />
    {tipo !== 'menos' && <line x1="11" y1="8" x2="11" y2="14" />}
    <line x1="8" y1="11" x2="14" y2="11" />
  </svg>
);

export const IconoZenBuscar = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" xmlns="http://www.w3.org/2000/svg">
    <circle cx="11" cy="11" r="7" />
    <line x1="21" y1="21" x2="16.65" y2="16.65" />
  </svg>
);

export const IconoZenBiblioteca = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" xmlns="http://www.w3.org/2000/svg">
    <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
    <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
    <path d="M9 7h7" />
    <path d="M9 11h5" />
  </svg>
);
