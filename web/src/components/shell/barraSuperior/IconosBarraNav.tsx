const FLECHA_NAV_D =
  'M405.284,201.188L130.804,13.28C118.128,4.596,105.356,0,94.74,0C74.216,0,61.52,16.472,61.52,44.044v406.124 c0,27.54,12.68,43.98,33.156,43.98c10.632,0,23.2-4.6,35.904-13.308l274.608-187.904c17.66-12.104,27.44-28.392,27.44-45.884 C432.632,229.572,422.964,213.288,405.284,201.188z';

const TRAZO_BASE = {
  fill: 'none',
  stroke: 'currentColor',
  'stroke-width': '2',
  'stroke-linecap': 'round',
  'stroke-linejoin': 'round',
} as const;

export function IconoVozOn() {
  return (
    <svg className="svg-icon icon-voz-on" viewBox="0 0 24 24" width="16" height="16" {...TRAZO_BASE} aria-hidden="true">
      <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
      <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
      <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
    </svg>
  );
}

export function IconoVozOff() {
  return (
    <svg className="svg-icon icon-voz-off" viewBox="0 0 24 24" width="16" height="16" {...TRAZO_BASE} aria-hidden="true" style="display:none;">
      <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
      <line x1="23" y1="9" x2="17" y2="15" />
      <line x1="17" y1="9" x2="23" y2="15" />
    </svg>
  );
}

export function IconoBocinaTache() {
  return (
    <svg
      className="svg-icon icon-voz-off"
      viewBox="0 0 24 24"
      width="16"
      height="16"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      style={{ display: 'none', fill: 'none', stroke: 'currentColor' }}
    >
      <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" style={{ fill: 'none', stroke: 'currentColor' }} />
      <line x1="23" y1="9" x2="17" y2="15" />
      <line x1="17" y1="9" x2="23" y2="15" />
    </svg>
  );
}

export function IconoTeatroAviso() {
  return (
    <svg viewBox="0 -64 640 640" width="18" height="18" fill="currentColor" aria-hidden="true">
      <path d="M206.86 245.15c-35.88 10.45-59.95 41.2-57.53 74.1 11.4-12.72 28.81-23.7 49.9-30.92l7.63-43.18zM95.81 295L64.08 115.49c-.29-1.62.28-2.62.24-2.65 57.76-32.06 123.12-49.01 189.01-49.01 1.61 0 3.23.17 4.85.19 13.95-13.47 31.73-22.83 51.59-26 18.89-3.02 38.05-4.55 57.18-5.32-9.99-13.95-24.48-24.23-41.77-27C301.27 1.89 277.24 0 253.32 0 176.66 0 101.02 19.42 33.2 57.06 9.03 70.48-3.92 98.48 1.05 126.58l31.73 179.51c14.23 80.52 136.33 142.08 204.45 142.08 3.59 0 6.75-.46 10.01-.8-13.52-17.08-28.94-40.48-39.5-67.58-47.61-12.98-106.06-51.62-111.93-84.79zm97.55-137.46c-.73-4.12-2.23-7.87-4.07-11.4-8.25 8.91-20.67 15.75-35.32 18.32-14.65 2.58-28.67.4-39.48-5.17-.52 3.94-.64 7.98.09 12.1 3.84 21.7 24.58 36.19 46.34 32.37 21.75-3.82 36.28-24.52 32.44-46.22zM606.8 120.9c-88.98-49.38-191.43-67.41-291.98-51.35-27.31 4.36-49.08 26.26-54.04 54.36l-31.73 179.51c-15.39 87.05 95.28 196.27 158.31 207.35 63.03 11.09 204.47-53.79 219.86-140.84l31.73-179.51c4.97-28.11-7.98-56.11-32.15-69.52zm-273.24 96.8c3.84-21.7 24.58-36.19 46.34-32.36 21.76 3.83 36.28 24.52 32.45 46.22-.73 4.12-2.23 7.87-4.07 11.4-8.25-8.91-20.67-15.75-35.32-18.32-14.65-2.58-28.67-.4-39.48 5.17-.53-3.95-.65-7.99.08-12.11zm70.47 198.76c-55.68-9.79-93.52-59.27-89.04-112.9 20.6 25.54 56.21 46.17 99.49 53.78 43.28 7.61 83.82.37 111.93-16.6-14.18 51.94-66.71 85.51-122.38 75.72zm130.3-151.34c-8.25-8.91-20.68-15.75-35.33-18.32-14.65-2.58-28.67-.4-39.48 5.17-.52-3.94-.64-7.98.09-12.1 3.84-21.7 24.58-36.19 46.34-32.37 21.75 3.83 36.28 24.52 32.45 46.22-.73 4.13-2.23 7.88-4.07 11.4z" />
    </svg>
  );
}

export function IconoArchivoPdf() {
  return (
    <svg className="svg-icon" viewBox="0 -2 20 20" fill="currentColor">
      <g fill-rule="evenodd" fill="none">
        <g transform="translate(-260.000000, -1519.000000)" fill="currentColor">
          <g transform="translate(56.000000, 160.000000)">
            <path d="M222,1373.0005 L206,1373.0005 L206,1361.0005 L216,1361.0005 L216,1367.0005 L222,1367.0005 L222,1373.0005 Z M218,1359.0005 L204,1359.0005 L204,1375.0005 L224,1375.0005 L224,1365.2095 L218,1359.0005 Z" />
          </g>
        </g>
      </g>
    </svg>
  );
}

interface FlechaNavProps {
  invertida?: boolean;
}

export function IconoFlechaNav({ invertida = false }: FlechaNavProps) {
  return (
    <svg
      fill="currentColor"
      height="20"
      width="20"
      viewBox="0 0 494.148 494.148"
      transform={invertida ? 'matrix(-1, 0, 0, -1, 0, 0)' : undefined}
    >
      <path d={FLECHA_NAV_D} />
    </svg>
  );
}

export function IconoRobotLayout() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" {...TRAZO_BASE} className="svg-robot">
      <rect x="3" y="11" width="18" height="10" rx="2" />
      <circle cx="12" cy="5" r="2" />
      <path d="M12 7v4" />
      <line x1="8" y1="16" x2="8.01" y2="16" stroke-width="3" />
      <line x1="16" y1="16" x2="16.01" y2="16" stroke-width="3" />
    </svg>
  );
}

export function IconoPlay() {
  return (
    <svg viewBox="0 0 24 24" fill="none" width="20" height="20" className="svg-icon">
      <path d="M21.4086 9.35258C23.5305 10.5065 23.5305 13.4935 21.4086 14.6474L8.59662 21.6145C6.53435 22.736 4 21.2763 4 18.9671L4 5.0329C4 2.72368 6.53435 1.26402 8.59661 2.38548L21.4086 9.35258Z" fill="currentColor" />
    </svg>
  );
}

export function IconoStop() {
  return (
    <svg fill="currentColor" viewBox="-2 -3.5 24 24" preserveAspectRatio="xMinYMin" className="jam jam-rectangle-f svg-icon" stroke="currentColor" width="20" height="20">
      <path d="M3 .565h14a3 3 0 0 1 3 3v10a3 3 0 0 1-3 3H3a3 3 0 0 1-3-3v-10a3 3 0 0 1 3-3z" />
    </svg>
  );
}

export function IconoZenVoz() {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor">
      <path d="M14 8.5C14 6.01 11.99 4 9.5 4S5 6.01 5 8.5 7.01 13 9.5 13 14 10.99 14 8.5zm5.34-3.83c-.8-.8-2.1-.8-2.9 0l-1.07 1.07c.56 1 .86 2.15.86 3.36 0 1.21-.3 2.36-.86 3.36l1.07 1.07c.8.8 2.1.8 2.9 0 2.22-2.22 2.22-5.83 0-8.86z" />
      <path d="M9.5 15c-2.83 0-8.5 1.42-8.5 4.25V22h17v-2.75c0-2.83-5.67-4.25-8.5-4.25z" />
    </svg>
  );
}

export function IconoZenMenuHamburguesa() {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor">
      <path d="M3 18h18v-2H3v2zm0-5h18v-2H3v2zm0-7v2h18V6H3z" />
    </svg>
  );
}
