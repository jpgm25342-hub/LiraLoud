import { useEffect, useState } from 'preact/hooks';
import { obtenerEelHerramientasLegacy } from '../../core/runtime/herramientasRuntime';
import type { LibroCatalogo } from '../../engines/herramientas';

const cachePortadas = new Map<string, string>();
const solicitudesEnVuelo = new Map<string, Promise<string | null>>();

function clavePortada(url: string, ruta: string): string {
  return `${url}|${ruta}`;
}

function requiereProxyBackend(url: string): boolean {
  return url.startsWith('https://uploads.mangadex.org/');
}

async function resolverPortadaEnBackend(url: string, ruta: string): Promise<string | null> {
  const clave = clavePortada(url, ruta);
  const enCache = cachePortadas.get(clave);
  if (enCache) return enCache;

  const existente = solicitudesEnVuelo.get(clave);
  if (existente) return existente;

  const eel = obtenerEelHerramientasLegacy();
  if (!eel?.obtener_portada_biblioteca) return null;

  const tarea = (async (): Promise<string | null> => {
    try {
      const res = await eel.obtener_portada_biblioteca(url, ruta)();
      if (res?.ok && res.data_url) {
        cachePortadas.set(clave, res.data_url);
        return res.data_url;
      }
      return null;
    } catch {
      return null;
    } finally {
      solicitudesEnVuelo.delete(clave);
    }
  })();

  solicitudesEnVuelo.set(clave, tarea);
  return tarea;
}

export function usePortadaBiblioteca(libro: LibroCatalogo): {
  srcPortada: string;
  manejarErrorPortada: () => void;
} {
  const url = String(libro.portada_url || '').trim();
  const ruta = String(libro.ruta_local || '').trim();
  const clave = clavePortada(url, ruta);
  const inicialCache = cachePortadas.get(clave) || '';
  const necesitaProxy = Boolean(url && requiereProxyBackend(url));
  const necesitaLocal = Boolean(!url && ruta);

  const [src, setSrc] = useState<string>(() => {
    if (inicialCache) return inicialCache;
    if (necesitaProxy || necesitaLocal) return '';
    return url;
  });
  const [proxyIntentado, setProxyIntentado] = useState<boolean>(false);

  useEffect(() => {
    let cancelado = false;
    const cached = cachePortadas.get(clave);
    if (cached) {
      setSrc(cached);
      setProxyIntentado(true);
      return;
    }
    if (!necesitaProxy && !necesitaLocal) {
      setSrc(url);
      setProxyIntentado(false);
      return;
    }
    setProxyIntentado(true);
    void resolverPortadaEnBackend(url, ruta).then((dataUrl) => {
      if (cancelado) return;
      if (dataUrl) setSrc(dataUrl);
      else if (url) setSrc(url);
    });
    return () => {
      cancelado = true;
    };
  }, [clave, necesitaProxy, necesitaLocal, url, ruta]);

  const manejarErrorPortada = () => {
    if (proxyIntentado) {
      setSrc('');
      return;
    }
    setProxyIntentado(true);
    void resolverPortadaEnBackend(url, ruta).then((dataUrl) => {
      setSrc(dataUrl || '');
    });
  };

  return { srcPortada: src, manejarErrorPortada };
}
