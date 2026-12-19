import copy
import json
import os
import tempfile
import threading

from backend.core.estado_global import estado_app

RUTA_MEMORIA_TRADUCCION = os.path.join(estado_app.base_dir, "traduccion_doc_memoria.json")
_lock_memoria = threading.Lock()


def _normalizar_clave(pdf_path, destino):
    if not pdf_path:
        return None, None
    norm_path = os.path.normcase(os.path.abspath(str(pdf_path)))
    norm_dest = (destino or "").strip().lower()
    if not norm_dest:
        return None, None
    return norm_path, norm_dest


def _cargar_memoria(ruta):
    if not ruta or not os.path.exists(ruta):
        return {}
    try:
        with open(ruta, "r", encoding="utf-8") as fh:
            data = json.load(fh)
        return data if isinstance(data, dict) else {}
    except Exception:
        return {}


def _guardar_memoria_atomica(ruta, data):
    carpeta = os.path.dirname(os.path.abspath(ruta)) or "."
    os.makedirs(carpeta, exist_ok=True)
    fd, tmp_path = tempfile.mkstemp(prefix=".trad_mem_", suffix=".tmp", dir=carpeta)
    try:
        with os.fdopen(fd, "w", encoding="utf-8") as fh:
            json.dump(data, fh, ensure_ascii=False, indent=2)
        os.replace(tmp_path, ruta)
    except Exception:
        if os.path.exists(tmp_path):
            try:
                os.remove(tmp_path)
            except OSError:
                pass
        raise


def _normalizar_lista_paginas(paginas):
    validas = {int(p) for p in (paginas or []) if isinstance(p, int) and not isinstance(p, bool) and p >= 1}
    return sorted(validas)


def obtener_paginas_traducidas_pdf(pdf_path, destino, ruta_memoria=None) -> list[int]:
    """Devuelve la lista ordenada de páginas (1-based) ya traducidas para (pdf_path, destino)."""
    norm_path, norm_dest = _normalizar_clave(pdf_path, destino)
    if not norm_path or not norm_dest:
        return []
    ruta = ruta_memoria or RUTA_MEMORIA_TRADUCCION
    with _lock_memoria:
        data = _cargar_memoria(ruta)
        registro = data.get(norm_path, {}).get(norm_dest, {})
        paginas = registro.get("paginas", []) if isinstance(registro, dict) else []
        return _normalizar_lista_paginas(paginas)


def esta_pagina_traducida_pdf(pdf_path, pagina_num, destino, ruta_memoria=None) -> bool:
    """Indica si una página (1-based) ya fue traducida al idioma destino."""
    try:
        pag = int(pagina_num)
    except (TypeError, ValueError):
        return False
    if pag < 1:
        return False
    return pag in obtener_paginas_traducidas_pdf(pdf_path, destino, ruta_memoria=ruta_memoria)


def registrar_paginas_traducidas_pdf(
    pdf_path, paginas, destino, origen="auto", ruta_memoria=None
) -> list[int]:
    """Registra una o más páginas (1-based) traducidas para (pdf_path, destino)."""
    norm_path, norm_dest = _normalizar_clave(pdf_path, destino)
    if not norm_path or not norm_dest:
        return []
    nuevas = _normalizar_lista_paginas(paginas)
    if not nuevas:
        return obtener_paginas_traducidas_pdf(pdf_path, destino, ruta_memoria=ruta_memoria)
    ruta = ruta_memoria or RUTA_MEMORIA_TRADUCCION
    with _lock_memoria:
        data = _cargar_memoria(ruta)
        por_pdf = data.setdefault(norm_path, {})
        nuevas_set = set(nuevas)
        for otro_idioma, otra_entrada in list(por_pdf.items()):
            if otro_idioma == norm_dest or not isinstance(otra_entrada, dict):
                continue
            restantes = [
                p for p in _normalizar_lista_paginas(otra_entrada.get("paginas", []))
                if p not in nuevas_set
            ]
            if restantes:
                otra_entrada["paginas"] = restantes
            else:
                por_pdf.pop(otro_idioma, None)
        entrada = por_pdf.get(norm_dest) if isinstance(por_pdf.get(norm_dest), dict) else {}
        existentes = _normalizar_lista_paginas(entrada.get("paginas", []))
        combinadas = sorted(set(existentes) | nuevas_set)
        por_pdf[norm_dest] = {
            "paginas": combinadas,
            "origen": (origen or "auto").strip().lower(),
        }
        _guardar_memoria_atomica(ruta, data)
        return combinadas


def registrar_pagina_traducida_pdf(
    pdf_path, pagina_num, destino, origen="auto", ruta_memoria=None
) -> list[int]:
    """Registra una única página (1-based) traducida para (pdf_path, destino)."""
    try:
        pag = int(pagina_num)
    except (TypeError, ValueError):
        return obtener_paginas_traducidas_pdf(pdf_path, destino, ruta_memoria=ruta_memoria)
    return registrar_paginas_traducidas_pdf(
        pdf_path, [pag], destino, origen=origen, ruta_memoria=ruta_memoria
    )


def obtener_snapshot_memoria_pdf(pdf_path, ruta_memoria=None) -> dict | None:
    """Devuelve una copia profunda de la entrada de memoria para pdf_path (o None si no existe)."""
    if not pdf_path:
        return None
    norm_path = os.path.normcase(os.path.abspath(str(pdf_path)))
    ruta = ruta_memoria or RUTA_MEMORIA_TRADUCCION
    with _lock_memoria:
        data = _cargar_memoria(ruta)
        entrada = data.get(norm_path)
        return copy.deepcopy(entrada) if isinstance(entrada, dict) else None


def restaurar_snapshot_memoria_pdf(pdf_path, snapshot, ruta_memoria=None) -> None:
    """Restaura la entrada de memoria de pdf_path a snapshot (o la elimina si snapshot es None)."""
    if not pdf_path:
        return
    norm_path = os.path.normcase(os.path.abspath(str(pdf_path)))
    ruta = ruta_memoria or RUTA_MEMORIA_TRADUCCION
    with _lock_memoria:
        data = _cargar_memoria(ruta)
        if snapshot is None:
            data.pop(norm_path, None)
        else:
            data[norm_path] = copy.deepcopy(snapshot)
        _guardar_memoria_atomica(ruta, data)
