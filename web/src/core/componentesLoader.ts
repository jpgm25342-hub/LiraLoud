export function esRutaComponenteLocalSegura(url: string): boolean {
  if (typeof url !== 'string') return false;
  const limpia = url.trim();
  if (!limpia) return false;
  if (/^[a-z][a-z0-9+.-]*:/i.test(limpia)) return false;
  if (limpia.includes('//') || limpia.includes('\\\\')) return false;
  if (limpia.includes('..')) return false;
  return true;
}

function esRespuestaComponenteValida(status: number): boolean {
  return status === 200 || status === 0 || (status > 200 && status < 300);
}

function cargarElementoComponente(el: Element): boolean {
  const ruta = el.getAttribute('data-componente');
  if (!ruta || !esRutaComponenteLocalSegura(ruta)) return false;
  try {
    const xhr = new XMLHttpRequest();
    xhr.open('GET', ruta, false);
    xhr.send(null);
    if (!esRespuestaComponenteValida(xhr.status)) return false;
    const frag = document.createRange().createContextualFragment(xhr.responseText);
    el.replaceWith(frag);
    return true;
  } catch (err: unknown) {
    console.error(`Error cargando componente ${ruta}:`, err);
    return false;
  }
}

export function cargarComponentesHTML(): void {
  if (typeof document === 'undefined') return;
  let iter = 0;
  while (iter < 5) {
    const placeholders = document.querySelectorAll('[data-componente]');
    if (!placeholders.length) break;
    let cargoAlguno = false;
    placeholders.forEach((el) => {
      if (cargarElementoComponente(el)) cargoAlguno = true;
    });
    if (!cargoAlguno) break;
    iter++;
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event('lira:componentes-cargados'));
  }
}
