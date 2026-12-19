import base64
import json
import os
import tempfile
import pymupdf as fitz

from backend.core.gestor_archivos import ARCHIVO_BIBLIOTECA
from backend.documento.edicion_pdf import asegurar_permiso_escritura


def asegurar_extension_pdf(ruta: str) -> str:
    ruta_limpia = str(ruta or "").strip()
    if not ruta_limpia:
        return ""
    if not ruta_limpia.lower().endswith(".pdf"):
        return f"{ruta_limpia}.pdf"
    return ruta_limpia


def parsear_buffer_multiselect_win32(buffer_str: str) -> list[str]:
    if not buffer_str:
        return []
    segmentos = [seg for seg in buffer_str.split("\x00") if seg]
    if not segmentos:
        return []
    if len(segmentos) == 1:
        return [segmentos[0]]
    directorio = segmentos[0]
    return [os.path.join(directorio, nombre) for nombre in segmentos[1:]]


def renderizar_miniatura_pagina(page, ancho_objetivo: int = 180) -> tuple[str, int, int]:
    rect = page.rect
    escala = float(ancho_objetivo) / max(float(rect.width), 1.0)
    matriz = fitz.Matrix(escala, escala)
    pix = page.get_pixmap(matrix=matriz, alpha=False)
    jpg_bytes = pix.tobytes("jpeg")
    b64 = base64.b64encode(jpg_bytes).decode("ascii")
    return f"data:image/jpeg;base64,{b64}", int(pix.width), int(pix.height)


def obtener_info_pdf_para_unir(ruta: str) -> dict:
    ruta_abs = os.path.abspath(str(ruta or "").strip())
    if not ruta_abs or not os.path.isfile(ruta_abs):
        raise FileNotFoundError(f"Archivo PDF no encontrado: {ruta}")

    doc = fitz.open(ruta_abs)
    try:
        total_paginas = len(doc)
        if total_paginas <= 0:
            raise ValueError(f"El PDF no tiene páginas: {ruta_abs}")
        miniatura, _, _ = renderizar_miniatura_pagina(doc[0], ancho_objetivo=180)
        return {
            "ruta": ruta_abs,
            "nombre": os.path.basename(ruta_abs),
            "total_paginas": total_paginas,
            "miniatura": miniatura,
            "tamano_bytes": os.path.getsize(ruta_abs),
        }
    finally:
        doc.close()


def _validar_indice_pagina(idx, total_paginas: int, vistos: set[int]) -> int:
    if isinstance(idx, bool) or not isinstance(idx, int):
        raise ValueError(f"Índice de página inválido: {idx}")
    if idx < 0 or idx >= total_paginas:
        raise ValueError(f"Índice de página fuera de rango: {idx}")
    if idx in vistos:
        raise ValueError(f"Índice de página duplicado: {idx}")
    return idx


def validar_orden_indices(orden_indices: list[int], total_paginas: int) -> list[int]:
    if not isinstance(orden_indices, list) or not orden_indices:
        raise ValueError("El orden de páginas no puede estar vacío.")
    if total_paginas <= 0:
        raise ValueError("El documento no tiene páginas.")

    vistos: set[int] = set()
    resultado: list[int] = []
    for idx in orden_indices:
        valido = _validar_indice_pagina(idx, total_paginas, vistos)
        vistos.add(valido)
        resultado.append(valido)
    return resultado


def _crear_temp_pdf_en_directorio(directorio: str) -> str:
    fd, tmp_path = tempfile.mkstemp(prefix=".lira_org_", suffix=".tmp", dir=directorio)
    os.close(fd)
    return tmp_path


def _limpiar_archivo_temp(ruta_temp: str | None) -> None:
    if ruta_temp and os.path.exists(ruta_temp):
        try:
            os.remove(ruta_temp)
        except OSError:
            pass


def _guardar_doc_en_temp_seguro(doc, directorio_destino: str) -> str:
    tmp_path = _crear_temp_pdf_en_directorio(directorio_destino)
    try:
        doc.save(tmp_path, garbage=2, deflate=True)
        if not os.path.isfile(tmp_path) or os.path.getsize(tmp_path) <= 0:
            raise IOError("El archivo PDF generado quedó vacío.")
        return tmp_path
    except Exception:
        _limpiar_archivo_temp(tmp_path)
        raise


def construir_pdf_reordenado_en_temp(
    ruta_origen: str,
    orden_indices: list[int],
    directorio_destino: str,
) -> tuple[str, int]:
    doc_origen = fitz.open(ruta_origen)
    try:
        indices_validos = validar_orden_indices(orden_indices, len(doc_origen))
        doc_origen.select(indices_validos)
        tmp_path = _guardar_doc_en_temp_seguro(doc_origen, directorio_destino)
        return tmp_path, len(doc_origen)
    finally:
        doc_origen.close()


def construir_pdf_reordenado(
    ruta_origen: str,
    orden_indices: list[int],
    ruta_destino: str,
) -> int:
    destino_final = asegurar_extension_pdf(ruta_destino)
    directorio = os.path.dirname(os.path.abspath(destino_final))
    os.makedirs(directorio, exist_ok=True)
    tmp_path, total = construir_pdf_reordenado_en_temp(
        ruta_origen, orden_indices, directorio
    )
    try:
        if os.path.exists(destino_final):
            asegurar_permiso_escritura(destino_final)
        os.replace(tmp_path, destino_final)
        return total
    except Exception:
        _limpiar_archivo_temp(tmp_path)
        raise


def _validar_rutas_para_unir(rutas_ordenadas: list[str]) -> list[str]:
    if not isinstance(rutas_ordenadas, list) or len(rutas_ordenadas) < 2:
        raise ValueError("Se requieren al menos 2 archivos PDF para juntar.")

    rutas_validas = []
    for ruta in rutas_ordenadas:
        ruta_abs = os.path.abspath(str(ruta or "").strip())
        if not ruta_abs or not os.path.isfile(ruta_abs):
            raise FileNotFoundError(f"Archivo PDF no encontrado: {ruta}")
        rutas_validas.append(ruta_abs)
    return rutas_validas


def construir_pdf_unido_en_temp(
    rutas_ordenadas: list[str],
    directorio_destino: str,
) -> tuple[str, int, int]:
    rutas_validas = _validar_rutas_para_unir(rutas_ordenadas)
    doc_nuevo = fitz.open()
    try:
        for ruta in rutas_validas:
            try:
                doc_src = fitz.open(ruta)
            except Exception as exc:
                raise ValueError(f"PDF inválido o corrupto: {ruta}") from exc
            try:
                if len(doc_src) == 0:
                    raise ValueError(f"El PDF no tiene páginas: {ruta}")
                doc_nuevo.insert_pdf(doc_src)
            finally:
                doc_src.close()
        tmp_path = _guardar_doc_en_temp_seguro(doc_nuevo, directorio_destino)
        return tmp_path, len(doc_nuevo), len(rutas_validas)
    finally:
        doc_nuevo.close()


def juntar_pdfs_en_archivo(rutas_ordenadas: list[str], ruta_destino: str) -> dict:
    destino_final = asegurar_extension_pdf(ruta_destino)
    directorio = os.path.dirname(os.path.abspath(destino_final))
    os.makedirs(directorio, exist_ok=True)
    tmp_path, total_paginas, archivos_unidos = construir_pdf_unido_en_temp(
        rutas_ordenadas, directorio
    )
    try:
        if os.path.exists(destino_final):
            asegurar_permiso_escritura(destino_final)
        os.replace(tmp_path, destino_final)
        return {
            "ruta": destino_final,
            "total_paginas": total_paginas,
            "archivos_unidos": archivos_unidos,
        }
    except Exception:
        _limpiar_archivo_temp(tmp_path)
        raise


def _leer_biblioteca_json(ruta_bib: str) -> dict | None:
    if not ruta_bib or not os.path.isfile(ruta_bib):
        return None
    try:
        with open(ruta_bib, "r", encoding="utf-8") as f:
            datos = json.load(f)
        return datos if isinstance(datos, dict) else None
    except Exception:
        return None


def _actualizar_entrada_biblioteca(
    entrada: dict,
    orden_indices: list[int] | None,
) -> bool:
    if orden_indices is None:
        entrada["layouts"] = {}
        entrada["ultima_pagina"] = 0
        return True

    sin_cambios = {
        nuevo_idx
        for nuevo_idx, orig_idx in enumerate(orden_indices)
        if nuevo_idx == orig_idx
    }
    layouts_actuales = entrada.get("layouts")
    if isinstance(layouts_actuales, dict):
        entrada["layouts"] = {
            k: v
            for k, v in layouts_actuales.items()
            if str(k).isdigit() and int(k) in sin_cambios
        }
    ultima = int(entrada.get("ultima_pagina", 0) or 0)
    entrada["ultima_pagina"] = max(0, min(ultima, len(orden_indices) - 1))
    return True


def _escribir_biblioteca_atomica(ruta_bib: str, datos: dict) -> None:
    directorio = os.path.dirname(os.path.abspath(ruta_bib))
    os.makedirs(directorio, exist_ok=True)
    fd, tmp_path = tempfile.mkstemp(prefix=".lira_bib_", suffix=".tmp", dir=directorio)
    try:
        with os.fdopen(fd, "w", encoding="utf-8") as f:
            json.dump(datos, f, ensure_ascii=False, indent=2)
        os.replace(tmp_path, ruta_bib)
    except Exception:
        _limpiar_archivo_temp(tmp_path)
        raise


def limpiar_layouts_paginas_reordenadas(
    ruta_pdf: str,
    orden_indices: list[int] | None = None,
    ruta_biblioteca: str | None = None,
) -> bool:
    ruta_bib = ruta_biblioteca or ARCHIVO_BIBLIOTECA
    datos = _leer_biblioteca_json(ruta_bib)
    if datos is None:
        return False

    objetivo = os.path.normcase(os.path.abspath(str(ruta_pdf or "")))
    modificado = False
    for clave, entrada in datos.items():
        if not isinstance(entrada, dict):
            continue
        if os.path.normcase(os.path.abspath(str(clave))) == objetivo:
            if _actualizar_entrada_biblioteca(entrada, orden_indices):
                modificado = True

    if modificado:
        _escribir_biblioteca_atomica(ruta_bib, datos)
    return modificado
