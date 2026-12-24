const SVG_BASE = {
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.8,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  'aria-hidden': true as const,
};

interface IconoProps {
  className?: string;
}

export function IconoTabJuntar({ className }: IconoProps) {
  const cls = className ? `svg-icon-unir-pdf ${className}` : 'svg-icon-unir-pdf';
  return (
    <svg
      className={cls}
      viewBox="0 0 24 24"
      width={18}
      height={18}
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      xmlns="http://www.w3.org/2000/svg"
    >
      <path d="M15 7V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h3" />
      <rect x="10" y="9" width="11" height="12" rx="2" />
      <line x1="15.5" y1="12.5" x2="15.5" y2="17.5" />
      <line x1="13" y1="15" x2="18" y2="15" />
    </svg>
  );
}

export function IconoTabOrdenar({ className }: IconoProps) {
  const cls = className ? `svg-icon-reordenar-paginas ${className}` : 'svg-icon-reordenar-paginas';
  return (
    <svg
      className={cls}
      viewBox="0 0 24 24"
      width={18}
      height={18}
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      xmlns="http://www.w3.org/2000/svg"
    >
      <rect x="2.5" y="4" width="6.5" height="10" rx="1.4" />
      <rect x="15" y="10" width="6.5" height="10" rx="1.4" />
      <path d="M13 6h4.5a1.5 1.5 0 0 1 1.5 1.5" />
      <polyline points="14.5 4 12.5 6 14.5 8" />
      <path d="M11 18H6.5A1.5 1.5 0 0 1 5 16.5" />
      <polyline points="9.5 16 11.5 18 9.5 20" />
    </svg>
  );
}

export function IconoAgregarPdfs({ className }: IconoProps) {
  return (
    <svg {...SVG_BASE} className={className} width={16} height={16}>
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
      <polyline points="14 2 14 8 20 8" />
      <line x1="12" y1="18" x2="12" y2="12" />
      <line x1="9" y1="15" x2="15" y2="15" />
    </svg>
  );
}

export function IconoArrastrar({ className }: IconoProps) {
  return (
    <svg {...SVG_BASE} className={className} width={16} height={16}>
      <circle cx="9" cy="6" r="1" fill="currentColor" />
      <circle cx="15" cy="6" r="1" fill="currentColor" />
      <circle cx="9" cy="12" r="1" fill="currentColor" />
      <circle cx="15" cy="12" r="1" fill="currentColor" />
      <circle cx="9" cy="18" r="1" fill="currentColor" />
      <circle cx="15" cy="18" r="1" fill="currentColor" />
    </svg>
  );
}

export function IconoEliminarPagina({ className }: IconoProps) {
  return (
    <svg {...SVG_BASE} className={className} width={15} height={15}>
      <polyline points="3 6 5 6 21 6" />
      <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
      <line x1="10" y1="11" x2="10" y2="17" />
      <line x1="14" y1="11" x2="14" y2="17" />
    </svg>
  );
}

export function IconoMoverArriba({ className }: IconoProps) {
  return (
    <svg {...SVG_BASE} className={className} width={15} height={15}>
      <polyline points="18 15 12 9 6 15" />
    </svg>
  );
}

export function IconoMoverAbajo({ className }: IconoProps) {
  return (
    <svg {...SVG_BASE} className={className} width={15} height={15}>
      <polyline points="6 9 12 15 18 9" />
    </svg>
  );
}

export function IconoMoverIzquierda({ className }: IconoProps) {
  return (
    <svg {...SVG_BASE} className={className} width={14} height={14}>
      <polyline points="15 18 9 12 15 6" />
    </svg>
  );
}

export function IconoMoverDerecha({ className }: IconoProps) {
  return (
    <svg {...SVG_BASE} className={className} width={14} height={14}>
      <polyline points="9 18 15 12 9 6" />
    </svg>
  );
}

export function IconoGuardarCopia({ className }: IconoProps) {
  return (
    <svg {...SVG_BASE} className={className} width={16} height={16}>
      <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z" />
      <polyline points="17 21 17 13 7 13 7 21" />
      <polyline points="7 3 7 8 15 8" />
    </svg>
  );
}

export function IconoAplicarPdf({ className }: IconoProps) {
  return (
    <svg {...SVG_BASE} className={className} width={16} height={16}>
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
      <polyline points="14 2 14 8 20 8" />
      <polyline points="9 15 11 17 15 13" />
    </svg>
  );
}

export function IconoRestaurar({ className }: IconoProps) {
  return (
    <svg {...SVG_BASE} className={className} width={15} height={15}>
      <polyline points="1 4 1 10 7 10" />
      <path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10" />
    </svg>
  );
}

export function IconoCerrar({ className }: IconoProps) {
  return (
    <svg {...SVG_BASE} className={className} width={18} height={18}>
      <line x1="18" y1="6" x2="6" y2="18" />
      <line x1="6" y1="6" x2="18" y2="18" />
    </svg>
  );
}

export function IconoDocumentoPdf({ className }: IconoProps) {
  return (
    <svg {...SVG_BASE} className={className} width={20} height={20}>
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
      <polyline points="14 2 14 8 20 8" />
      <line x1="8" y1="13" x2="16" y2="13" />
      <line x1="8" y1="17" x2="13" y2="17" />
    </svg>
  );
}

export function IconoAdvertencia({ className }: IconoProps) {
  return (
    <svg {...SVG_BASE} className={className} width={16} height={16}>
      <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
      <line x1="12" y1="9" x2="12" y2="13" />
      <line x1="12" y1="17" x2="12.01" y2="17" />
    </svg>
  );
}

export function IconoAbrirArchivo({ className }: IconoProps) {
  return (
    <svg {...SVG_BASE} className={className} width={15} height={15}>
      <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
      <polyline points="15 3 21 3 21 9" />
      <line x1="10" y1="14" x2="21" y2="3" />
    </svg>
  );
}
