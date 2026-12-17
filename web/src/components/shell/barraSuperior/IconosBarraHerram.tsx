const GLIFO_T_D =
  'M8.25 15.5C8.25 15.9142 8.58579 16.25 9 16.25C9.41421 16.25 9.75 15.9142 9.75 15.5H8.25ZM11.6643 8.75249L12.1624 8.19186L12.1624 8.19186L11.6643 8.75249ZM11.25 10.425C11.25 10.8392 11.5858 11.175 12 11.175C12.4142 11.175 12.75 10.8392 12.75 10.425H11.25ZM11.7475 8.83575L12.3081 8.33756L12.3081 8.33756L11.7475 8.83575ZM6.33575 8.75249L5.83756 8.19186L5.83756 8.19186L6.33575 8.75249ZM5.25 10.425C5.25 10.8392 5.58579 11.175 6 11.175C6.41421 11.175 6.75 10.8392 6.75 10.425H5.25ZM6.25249 8.83575L5.69186 8.33756L5.69186 8.33756L6.25249 8.83575ZM7 14.75C6.58579 14.75 6.25 15.0858 6.25 15.5C6.25 15.9142 6.58579 16.25 7 16.25V14.75ZM11 16.25C11.4142 16.25 11.75 15.9142 11.75 15.5C11.75 15.0858 11.4142 14.75 11 14.75V16.25ZM7.925 9.25H9V7.75H7.925V9.25ZM9 9.25H10.075V7.75H9V9.25ZM9.75 15.5V8.5H8.25V15.5H9.75ZM10.075 9.25C10.5295 9.25 10.8007 9.25137 10.9965 9.27579C11.1739 9.29792 11.1831 9.3283 11.1661 9.31312L12.1624 8.19186C11.8612 7.92419 11.5109 7.82832 11.1822 7.78733C10.8719 7.74863 10.4905 7.75 10.075 7.75V9.25ZM12.75 10.425C12.75 10.0095 12.7514 9.62806 12.7127 9.31782C12.6717 8.98915 12.5758 8.63878 12.3081 8.33756L11.1869 9.33394C11.1717 9.31686 11.2021 9.32608 11.2242 9.50348C11.2486 9.69931 11.25 9.97047 11.25 10.425H12.75ZM11.1661 9.31312C11.1734 9.31964 11.1804 9.32659 11.1869 9.33394L12.3081 8.33756C12.2625 8.28617 12.2138 8.23752 12.1624 8.19186L11.1661 9.31312ZM7.925 7.75C7.50946 7.75 7.12806 7.74863 6.81782 7.78733C6.48914 7.82832 6.13878 7.92419 5.83756 8.19186L6.83394 9.31312C6.81686 9.3283 6.82608 9.29792 7.00348 9.27579C7.19931 9.25137 7.47047 9.25 7.925 9.25V7.75ZM6.75 10.425C6.75 9.97047 6.75137 9.69931 6.77579 9.50348C6.79792 9.32608 6.8283 9.31686 6.81312 9.33394L5.69186 8.33756C5.42419 8.63878 5.32832 8.98915 5.28733 9.31782C5.24863 9.62806 5.25 10.0095 5.25 10.425H6.75ZM5.83756 8.19186C5.78617 8.23752 5.73752 8.28617 5.69186 8.33756L6.81312 9.33394C6.81965 9.3266 6.8266 9.31965 6.83394 9.31312L5.83756 8.19186ZM7 16.25H11V14.75H7V16.25Z';

interface IconoProps {
  size?: number;
  color?: string;
}

function estiloTam(size: number): string {
  return `width:${size}px;height:${size}px;`;
}

export function IconoSubrayador({ size = 18 }: IconoProps) {
  return (
    <svg fill="currentColor" viewBox="0 0 1024 1024" style={estiloTam(size)}>
      <path className="dynamic-ink" fill="currentColor" d="M957.6 507.4L603.2 158.2a7.9 7.9 0 0 0-11.2 0L353.3 393.4a8.03 8.03 0 0 0-.1 11.3l.1.1 40 39.4-117.2 115.3a8.03 8.03 0 0 0-.1 11.3l.1.1 39.5 38.9-189.1 187H72.1c-4.4 0-8.1 3.6-8.1 8V860c0 4.4 3.6 8 8 8h344.9c2.1 0 4.1-.8 5.6-2.3l76.1-75.6 40.4 39.8a7.9 7.9 0 0 0 11.2 0l117.1-115.6 40.1 39.5a7.9 7.9 0 0 0 11.2 0l238.7-235.2c3.4-3 3.4-8 .3-11.2zM389.8 796.2H229.6l134.4-133 80.1 78.9-54.3 54.1zm154.8-62.1L373.2 565.2l68.6-67.6 171.4 168.9-68.6 67.6zM713.1 658L450.3 399.1 597.6 254l262.8 259-147.3 145z" />
    </svg>
  );
}

export function IconoBorrador({ size = 18 }: IconoProps) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" style={estiloTam(size)}>
      <path fill-rule="nonzero" d="M15.8698693,2.66881311 L20.838395,7.63733874 C21.7170746,8.5160184 21.7170746,9.9406396 20.838395,10.8193193 L12.1565953,19.4998034 L18.25448,19.5 C18.6341758,19.5 18.947971,19.7821539 18.9976334,20.1482294 L19.00448,20.25 C19.00448,20.6296958 18.7223262,20.943491 18.3562506,20.9931534 L18.25448,21 L9.84446231,21.0012505 C9.22825282,21.0348734 8.60085192,20.8163243 8.13013068,20.345603 L3.16160505,15.3770774 C2.28292539,14.4983977 2.28292539,13.0737765 3.16160505,12.1950969 L12.6878888,2.66881311 C13.5665685,1.79013346 14.9911897,1.79013346 15.8698693,2.66881311 Z M5.70859531,11.7678034 L4.22226522,13.255757 C3.929372,13.5486503 3.929372,14.023524 4.22226522,14.3164172 L9.19079085,19.2849428 C9.33723746,19.4313895 9.5291792,19.5046128 9.72112094,19.5046128 L9.75,19.5 L9.78849588,19.5015989 C9.95740385,19.4864544 10.1221581,19.4142357 10.251451,19.2849428 L11.7375953,17.7978034 L5.70859531,11.7678034 Z M13.748549,3.72947329 L6.76959531,10.7068034 L12.7985953,16.7368034 L19.7777348,9.75865909 C20.070628,9.46576587 20.070628,8.99089214 19.7777348,8.69799892 L14.8092091,3.72947329 C14.5163159,3.43658007 14.0414422,3.43658007 13.748549,3.72947329 Z" />
    </svg>
  );
}

export function IconoEditorTexto({ size = 18, color = 'currentColor' }: IconoProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" style={estiloTam(size)}>
      <path d={GLIFO_T_D} fill={color} />
      <path d="M22 12C22 15.7712 22 17.6569 20.8284 18.8284C19.7653 19.8915 18.1143 19.99 15 19.9991M12 4H10C6.22876 4 4.34315 4 3.17157 5.17157C2 6.34315 2 8.22876 2 12C2 15.7712 2 17.6569 3.17157 18.8284C4.34315 20 6.22876 20 10 20H12M15 4.00093C18.1143 4.01004 19.7653 4.10848 20.8284 5.17157C21.4816 5.82475 21.7706 6.69989 21.8985 8" stroke={color} stroke-width="1.5" stroke-linecap="round" />
      <path d="M15 2V22" stroke={color} stroke-width="1.5" stroke-linecap="round" />
    </svg>
  );
}

export function IconoCuadroTexto({ size = 18 }: IconoProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" style={estiloTam(size)}>
      <path d="M22 12C22 15.7712 22 17.6569 20.8284 18.8284C19.6569 20 17.7712 20 14 20H10C6.22876 20 4.34315 20 3.17157 18.8284C2 17.6569 2 15.7712 2 12C2 8.22876 2 6.34315 3.17157 5.17157C4.34315 4 6.22876 4 10 4H14C17.7712 4 19.6569 4 20.8284 5.17157C21.4816 5.82475 21.7706 6.69989 21.8985 8" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" />
      <path d={GLIFO_T_D} fill="currentColor" />
    </svg>
  );
}

export function IconoRecorte({ size = 18, color = 'currentColor' }: IconoProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" style={estiloTam(size)}>
      <path d="M4 8V6C4 4.89543 4.89543 4 6 4H8" stroke={color} stroke-width="2" stroke-linecap="round" />
      <path d="M16 4H18C19.1046 4 20 4.89543 20 6V8" stroke={color} stroke-width="2" stroke-linecap="round" />
      <path d="M20 16V18C20 19.1046 19.1046 20 18 20H16" stroke={color} stroke-width="2" stroke-linecap="round" />
      <path d="M8 20H6C4.89543 20 4 19.1046 4 18V16" stroke={color} stroke-width="2" stroke-linecap="round" />
      <circle cx="12" cy="12" r="3" stroke={color} stroke-width="1.8" />
    </svg>
  );
}

export function IconoGestorExtraccion({ size = 18, color = 'currentColor' }: IconoProps) {
  return (
    <svg fill={color} viewBox="0 0 512 512" style={estiloTam(size)}>
      <path d="M400,0H176a64.11,64.11,0,0,0-62,48H342a74,74,0,0,1,74,74V426.89l22,17.6a16,16,0,0,0,19.34.5A16.41,16.41,0,0,0,464,431.57V64A64,64,0,0,0,400,0Z" />
      <path d="M320,80H112a64,64,0,0,0-64,64V495.62A16.36,16.36,0,0,0,54.6,509a16,16,0,0,0,19.71-.71L216,388.92,357.69,508.24a16,16,0,0,0,19.6.79A16.4,16.4,0,0,0,384,495.59V144A64,64,0,0,0,320,80Z" />
    </svg>
  );
}

export function IconoNotaRapida() {
  return (
    <svg viewBox="0 0 24 24" fill="none" style="width:18px;height:18px; color:currentColor;">
      <path d="M11 4H4C3.44772 4 3 4.44772 3 5V20C3 20.5523 3.44772 21 4 21H19C19.5523 21 20 20.5523 20 20V13" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" />
      <path d="M18.5 2.5C19.3284 1.67157 20.6716 1.67157 21.5 2.5C22.3284 3.32843 22.3284 4.67157 21.5 5.5L12 15L8 16L9 12L18.5 2.5Z" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" />
    </svg>
  );
}

const LINEAS_GESTOR_NOTAS: ReadonlyArray<string> = ['M9 7H15', 'M9 11H15', 'M9 15H13', 'M5 6H3', 'M5 10H3', 'M5 14H3', 'M5 18H3'];

export function IconoGestorNotas() {
  return (
    <svg viewBox="0 0 24 24" fill="none" style="width:18px;height:18px; color:currentColor;">
      <path d="M7 3H17C18.1046 3 19 3.89543 19 5V19C19 20.1046 18.1046 21 17 21H7C5.89543 21 5 20.1046 5 19V5C5 3.89543 5.89543 3 7 3Z" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" />
      {LINEAS_GESTOR_NOTAS.map((d) => (
        <path key={d} d={d} stroke="currentColor" stroke-width="1.5" stroke-linecap="round" />
      ))}
    </svg>
  );
}

export function IconoMoverElementos({ size = 18 }: IconoProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" style={estiloTam(size)} aria-hidden="true">
      <rect x="3.5" y="3.5" width="17" height="17" rx="1.5" stroke="currentColor" stroke-width="1.5" stroke-dasharray="3 2" />
      <path d="M12 6.5V17.5M6.5 12H17.5" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" />
      <path d="M10 8.5L12 6.5L14 8.5M10 15.5L12 17.5L14 15.5M8.5 10L6.5 12L8.5 14M15.5 10L17.5 12L15.5 14" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" />
    </svg>
  );
}

export function IconoAnadirFigura({ size = 18, zen = false }: IconoProps & { zen?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" style={estiloTam(size)} aria-hidden="true">
      {zen ? (
        <>
          <rect x="3" y="3" width="9" height="9" rx="1.2" stroke="currentColor" stroke-width="1.6" />
          <circle cx="16" cy="16" r="4.5" stroke="currentColor" stroke-width="1.6" />
        </>
      ) : (
        <>
          <rect x="3" y="3" width="10" height="10" rx="1.5" stroke="currentColor" stroke-width="1.6" />
          <circle cx="16.5" cy="16.5" r="5" stroke="currentColor" stroke-width="1.6" />
        </>
      )}
    </svg>
  );
}
