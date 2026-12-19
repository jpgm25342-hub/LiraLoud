# LiraLoud
# Copyright 2026 José Pablo González Macías
# Licensed under the Apache License, Version 2.0

"""Gestor RPC de Biblioteca visual por carriles (catálogo unificado, caché offline y descarga segura)."""

import base64
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from datetime import date, datetime, timezone
import hashlib
import ipaddress
import json
import os
import re
import tempfile
import threading
import time
from typing import Any, Callable, Dict, List, Optional, Tuple
from urllib.parse import urljoin, urlparse
import webbrowser

import fitz
import requests

from backend.core.estado_global import estado_app
from backend.core.logger_config import logger
from backend.core.webview_bridge import eel
from backend.estudio import biblioteca_apis, biblioteca_apis_extra, biblioteca_apis_globales

_LOCK_BIBLIOTECA = threading.RLock()

_MAX_BYTES_DESCARGA = 50 * 1024 * 1024  # 50 MB
_HOSTS_DESCARGA_PERMITIDOS = (
    "gutenberg.org",
    "gutendex.com",
    "archive.org",
    "openlibrary.org",
    "ws-export.wmcloud.org",
    "standardebooks.org",
    "arxiv.org",
    *biblioteca_apis_globales.HOSTS_PDF_ACADEMICOS_PERMITIDOS,
)
_HOSTS_EXTERNOS_PERMITIDOS = (
    "gutenberg.org",
    "openlibrary.org",
    "archive.org",
    "mangadex.org",
    "wikisource.org",
    "standardebooks.org",
    "arxiv.org",
    *biblioteca_apis_globales.HOSTS_PDF_ACADEMICOS_PERMITIDOS,
)
_HOSTS_MANGADEX_PERMITIDOS = (
    "mangadex.network",
    "mangadex.org",
    "uploads.mangadex.org",
)
_HOSTS_PORTADAS_PERMITIDOS = (
    "uploads.mangadex.org",
    "archive.org",
    "covers.openlibrary.org",
    "gutenberg.org",
    "standardebooks.org",
)
_MAX_BYTES_PORTADA = 5 * 1024 * 1024  # 5 MB
_EXTENSIONES_PORTADA_LOCAL = {".pdf", ".epub", ".cbz", ".xps"}
_MAX_PAGINAS_MANGADEX = 120
_UUID_RE = re.compile(r"^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$")
_EXTENSIONES_PERMITIDAS = {"epub", "pdf", "txt"}


def _ruta_catalogo() -> str:
    return os.path.join(estado_app.base_dir, "catalogo_biblioteca.json")


def _ruta_biblioteca_local() -> str:
    return os.path.join(estado_app.base_dir, "biblioteca.json")


def _dir_libros_biblioteca() -> str:
    return os.path.join(estado_app.base_dir, "libros_biblioteca")


def _estado_inicial() -> Dict[str, Any]:
    return {
        "favoritos": [],
        "leidos": [],
        "cache_catalogo": {},
        "perfil_usuario": {"temas": [], "autores": [], "idiomas": []},
        "actualizado_en": "",
        "filtro_explicito": True,
        "etiquetas_personalizadas": [],
        "etiquetas_libros": {},
        "libros_etiquetados": {},
    }


def _normalizar_etiqueta(raw: Any) -> str:
    limpia = re.sub(r"\s+", " ", str(raw or "").strip())
    return limpia[:40]


def _cargar_estado() -> Dict[str, Any]:
    ruta = _ruta_catalogo()
    if not os.path.exists(ruta):
        return _estado_inicial()
    try:
        with open(ruta, "r", encoding="utf-8") as f:
            data = json.load(f)
        if not isinstance(data, dict):
            return _estado_inicial()
        base = _estado_inicial()
        base["favoritos"] = list(data.get("favoritos") or [])
        base["leidos"] = list(data.get("leidos") or [])
        base["cache_catalogo"] = dict(data.get("cache_catalogo") or {})
        base["perfil_usuario"] = dict(data.get("perfil_usuario") or base["perfil_usuario"])
        base["actualizado_en"] = str(data.get("actualizado_en") or "")
        base["filtro_explicito"] = bool(data.get("filtro_explicito", True))
        etiquetas_raw = data.get("etiquetas_personalizadas") or []
        base["etiquetas_personalizadas"] = [
            e for e in (_normalizar_etiqueta(x) for x in etiquetas_raw) if e
        ] if isinstance(etiquetas_raw, list) else []
        etiquetas_libros_raw = data.get("etiquetas_libros") or {}
        if isinstance(etiquetas_libros_raw, dict):
            base["etiquetas_libros"] = {
                str(k): [e for e in (_normalizar_etiqueta(x) for x in (v or [])) if e]
                for k, v in etiquetas_libros_raw.items()
                if isinstance(v, list)
            }
        libros_etiq_raw = data.get("libros_etiquetados") or {}
        if isinstance(libros_etiq_raw, dict):
            base["libros_etiquetados"] = {
                str(k): dict(v) for k, v in libros_etiq_raw.items() if isinstance(v, dict)
            }
        return base
    except Exception as exc:
        logger.warning(f"[Biblioteca] No se pudo leer catalogo_biblioteca.json: {exc}")
        return _estado_inicial()


def validar_mayoria_edad_fecha(
    fecha_nacimiento: str,
    hoy: Optional[date] = None,
) -> Tuple[bool, int, str]:
    texto = str(fecha_nacimiento or "").strip()
    if not re.match(r"^\d{4}-\d{2}-\d{2}$", texto):
        return False, -1, "fecha_invalida"
    try:
        dob = datetime.strptime(texto, "%Y-%m-%d").date()
    except ValueError:
        return False, -1, "fecha_invalida"

    referencia = hoy or datetime.now().date()
    if dob.year < 1900 or dob > referencia:
        return False, -1, "fecha_invalida"

    edad = referencia.year - dob.year - ((referencia.month, referencia.day) < (dob.month, dob.day))
    if edad < 18:
        return False, edad, "menor_de_edad"
    return True, edad, ""


def _guardar_estado(estado: Dict[str, Any]) -> None:
    ruta = _ruta_catalogo()
    tmp = f"{ruta}.tmp"
    os.makedirs(os.path.dirname(ruta), exist_ok=True)
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(estado, f, ensure_ascii=False, indent=2)
    os.replace(tmp, ruta)


def _leer_libros_locales_solo_lectura(incluir_no_disponibles: bool = False) -> List[Dict[str, Any]]:
    ruta = _ruta_biblioteca_local()
    if not os.path.exists(ruta):
        return []
    try:
        with open(ruta, "r", encoding="utf-8") as f:
            raw = json.load(f)
    except Exception as exc:
        logger.warning(f"[Biblioteca] No se pudo leer biblioteca.json: {exc}")
        return []

    if not isinstance(raw, dict):
        return []

    libros: List[Dict[str, Any]] = []
    for path_libro, meta in raw.items():
        if not isinstance(path_libro, str) or not path_libro.strip():
            continue
        existe_en_pc = os.path.isfile(path_libro)
        if not existe_en_pc and not incluir_no_disponibles:
            continue
        meta_dict = meta if isinstance(meta, dict) else {}
        titulo = str(meta_dict.get("titulo") or os.path.basename(path_libro)).strip()
        try:
            pag_raw = meta_dict.get("ultima_pagina")
            if pag_raw is None:
                pag_raw = meta_dict.get("pagina")
            ultima_pagina = int(pag_raw or 0)
        except (TypeError, ValueError):
            ultima_pagina = 0
        sha = hashlib.sha1(path_libro.encode("utf-8", errors="ignore")).hexdigest()[:12]
        libros.append({
            "id": f"local:{sha}",
            "fuente": "local",
            "categoria": "libro",
            "titulo": titulo,
            "autores": ["Biblioteca local"],
            "idiomas": [],
            "temas": [],
            "portada_url": "",
            "sinopsis": "",
            "anio": None,
            "descargas": 0,
            "leible_en_app": existe_en_pc,
            "formato_descarga": "local" if existe_en_pc else "",
            "url_descarga": "",
            "url_externa": "",
            "ruta_local": path_libro if existe_en_pc else "",
            "ultima_pagina": ultima_pagina,
            "es_favorito": False,
            "en_leidos": True,
            "archivo_disponible": existe_en_pc,
        })
    return libros


def _calcular_perfil(estado: Dict[str, Any], idioma_ui: str = "es", modo_offline: bool = False) -> Dict[str, Any]:
    temas_cnt: Counter = Counter()
    autores_cnt: Counter = Counter()
    idiomas_cnt: Counter = Counter()

    actividad = list(estado.get("favoritos") or []) + list(estado.get("leidos") or [])
    for libro in actividad:
        if not isinstance(libro, dict):
            continue
        for t in libro.get("temas") or []:
            if t:
                temas_cnt[str(t)] += 1
        for a in libro.get("autores") or []:
            if a and a != "Autor desconocido":
                autores_cnt[str(a)] += 1
        for i in libro.get("idiomas") or []:
            if i:
                idiomas_cnt[str(i)] += 1

    temas = [t for t, _ in temas_cnt.most_common(5)]
    autores = [a for a, _ in autores_cnt.most_common(5)]
    idiomas = [i for i, _ in idiomas_cnt.most_common(3)]

    if actividad:
        tipo = "actividad"
    elif modo_offline:
        tipo = "cache"
    else:
        tipo = "idioma"

    if not idiomas and idioma_ui:
        idiomas = [idioma_ui[:2].lower()]

    return {
        "temas": temas,
        "autores": autores,
        "idiomas": idiomas,
        "razon_personalizacion": {
            "tipo": tipo,
            "temas": temas,
            "autores": autores,
            "idiomas": idiomas,
        },
    }


def _es_descargable_o_local(libro: Dict[str, Any]) -> bool:
    return bool(libro.get("ruta_local") or libro.get("leible_en_app"))


def _priorizar_descargables(libros: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    descargables = [b for b in libros if _es_descargable_o_local(b)]
    referencia = [b for b in libros if not _es_descargable_o_local(b)]
    return descargables + referencia


def _lista_texto_segura(valor: Any) -> List[str]:
    if not isinstance(valor, list):
        return []
    return [str(v).strip() for v in valor if v is not None and str(v).strip()]


def _normalizar_libro_salida(libro: Dict[str, Any]) -> Dict[str, Any]:
    copia = dict(libro)
    copia["id"] = str(copia.get("id") or "")
    copia["fuente"] = str(copia.get("fuente") or "local")
    copia["categoria"] = str(copia.get("categoria") or "libro")
    copia["titulo"] = str(copia.get("titulo") or "Sin título")
    copia["autores"] = _lista_texto_segura(copia.get("autores"))
    copia["idiomas"] = _lista_texto_segura(copia.get("idiomas"))
    copia["temas"] = _lista_texto_segura(copia.get("temas"))
    copia["portada_url"] = str(copia.get("portada_url") or "")
    copia["sinopsis"] = str(copia.get("sinopsis") or "")
    copia["formato_descarga"] = str(copia.get("formato_descarga") or "")
    copia["url_descarga"] = str(copia.get("url_descarga") or "")
    copia["url_externa"] = str(copia.get("url_externa") or "")
    copia["ruta_local"] = str(copia.get("ruta_local") or "")
    copia["leible_en_app"] = bool(copia.get("leible_en_app") or copia["ruta_local"])
    try:
        copia["ultima_pagina"] = int(copia.get("ultima_pagina") or 0)
    except (TypeError, ValueError):
        copia["ultima_pagina"] = 0
    try:
        copia["descargas"] = int(copia.get("descargas") or 0)
    except (TypeError, ValueError):
        copia["descargas"] = 0
    return copia


def _enriquecer_flags(libros: List[Dict[str, Any]], estado: Dict[str, Any]) -> List[Dict[str, Any]]:
    fav_ids = {str(x.get("id")) for x in estado.get("favoritos") or [] if isinstance(x, dict)}
    leidos_ids = {str(x.get("id")) for x in estado.get("leidos") or [] if isinstance(x, dict)}
    etiquetas_libros = estado.get("etiquetas_libros") or {}
    salida: List[Dict[str, Any]] = []
    for libro in libros:
        if not isinstance(libro, dict):
            continue
        copia = _normalizar_libro_salida(libro)
        lid = copia["id"]
        copia["es_favorito"] = lid in fav_ids
        copia["en_leidos"] = lid in leidos_ids
        copia["etiquetas_usuario"] = list(etiquetas_libros.get(lid) or [])
        salida.append(copia)
    return salida


def _construir_seguir_leyendo_mis_libros(estado: Dict[str, Any]) -> List[Dict[str, Any]]:
    leidos = [x for x in (estado.get("leidos") or []) if isinstance(x, dict)]
    locales_todos = _leer_libros_locales_solo_lectura(incluir_no_disponibles=True)
    enriquecidos = _enriquecer_flags(biblioteca_apis.deduplicar_libros(leidos + locales_todos), estado)
    for item in enriquecidos:
        item["en_leidos"] = True
    return _priorizar_descargables(enriquecidos)


def _construir_mis_libros(estado: Dict[str, Any]) -> List[Dict[str, Any]]:
    locales = _leer_libros_locales_solo_lectura(incluir_no_disponibles=True)
    leidos = [x for x in (estado.get("leidos") or []) if isinstance(x, dict)]
    favoritos = [x for x in (estado.get("favoritos") or []) if isinstance(x, dict)]
    etiquetados = [
        v for v in (estado.get("libros_etiquetados") or {}).values() if isinstance(v, dict)
    ]

    vistos = set()
    combinados: List[Dict[str, Any]] = []
    for libro in locales + leidos + favoritos + etiquetados:
        lid = str(libro.get("id") or "")
        if not lid or lid in vistos:
            continue
        vistos.add(lid)
        combinados.append(libro)
    return _enriquecer_flags(combinados, estado)


def _es_host_permitido(url: str, hosts_permitidos: Tuple[str, ...]) -> Tuple[bool, str]:
    try:
        parsed = urlparse(str(url or "").strip())
    except Exception:
        return False, "URL inválida"

    if parsed.scheme.lower() != "https":
        return False, "Solo se permiten enlaces HTTPS"

    host = (parsed.hostname or "").lower().rstrip(".")
    if not host:
        return False, "Host vacío en URL"

    if host == "localhost" or host.endswith(".localhost"):
        return False, "Host local no permitido"

    try:
        ipaddress.ip_address(host)
        return False, "No se permiten direcciones IP literales"
    except ValueError:
        pass

    for permitido in hosts_permitidos:
        if host == permitido or host.endswith("." + permitido):
            return True, ""

    return False, f"Host no permitido: {host}"


def _nombre_archivo_seguro(libro: Dict[str, Any], formato: str) -> str:
    lid = str(libro.get("id") or "libro")
    titulo = str(libro.get("titulo") or "libro")
    base = re.sub(r"[^a-zA-Z0-9_-]+", "_", f"{lid}_{titulo}").strip("_")
    if not base:
        base = "libro"
    base = base[:80]
    ext = formato if formato in _EXTENSIONES_PERMITIDAS else "epub"
    return f"{base}.{ext}"


@eel.expose
def obtener_catalogo_biblioteca(idioma_ui: str = "es", forzar_refresco: bool = False) -> Dict[str, Any]:
    with _LOCK_BIBLIOTECA:
        estado = _cargar_estado()
        errores_api: List[str] = []
        cache = dict(estado.get("cache_catalogo") or {})
        tiene_cache = bool(
            cache.get("version") == 11
            and cache.get("famosos")
            and cache.get("comics_gratis")
            and cache.get("manga_manhwa")
            and (
                cache.get("genero_accion_aventura")
                or cache.get("genero_misterio")
                or cache.get("genero_terror")
                or cache.get("genero_superacion")
                or cache.get("genero_ciencia")
                or cache.get("genero_filosofia")
                or cache.get("genero_historia")
                or cache.get("genero_comedia")
                or cache.get("genero_ciencia_ficcion")
                or cache.get("genero_romance")
                or cache.get("genero_psicologia")
            )
        )

        famosos_desc: List[Dict[str, Any]] = []
        dominio_pub: List[Dict[str, Any]] = []
        sugerencias_desc: List[Dict[str, Any]] = []
        accion_desc: List[Dict[str, Any]] = []
        misterio_desc: List[Dict[str, Any]] = []
        terror_desc: List[Dict[str, Any]] = []
        superacion_desc: List[Dict[str, Any]] = []
        ciencia_desc: List[Dict[str, Any]] = []
        filosofia_desc: List[Dict[str, Any]] = []
        historia_desc: List[Dict[str, Any]] = []
        comedia_desc: List[Dict[str, Any]] = []
        scifi_desc: List[Dict[str, Any]] = []
        romance_desc: List[Dict[str, Any]] = []
        psicologia_desc: List[Dict[str, Any]] = []
        comics_desc: List[Dict[str, Any]] = []
        comics_accion_desc: List[Dict[str, Any]] = []
        comics_misterio_desc: List[Dict[str, Any]] = []
        comics_scifi_desc: List[Dict[str, Any]] = []
        comics_super_desc: List[Dict[str, Any]] = []
        comics_comedia_desc: List[Dict[str, Any]] = []
        comics_romance_desc: List[Dict[str, Any]] = []
        manga_desc: List[Dict[str, Any]] = []
        manga_accion_desc: List[Dict[str, Any]] = []
        manga_misterio_desc: List[Dict[str, Any]] = []
        manga_comedia_desc: List[Dict[str, Any]] = []
        manga_scifi_desc: List[Dict[str, Any]] = []
        manga_fantasia_desc: List[Dict[str, Any]] = []
        manga_romance_desc: List[Dict[str, Any]] = []
        manga_sol_desc: List[Dict[str, Any]] = []
        manga_deportes_desc: List[Dict[str, Any]] = []
        manhwa_desc: List[Dict[str, Any]] = []
        catalogo_externo: List[Dict[str, Any]] = []

        if forzar_refresco or not tiene_cache:
            perfil_previo = _calcular_perfil(estado, idioma_ui=idioma_ui)
            tema_pref = (perfil_previo["temas"][0] if perfil_previo["temas"] else "fiction")

            def _cargar_gutendex_secuencial() -> Tuple[List[Dict[str, Any]], Optional[str], List[Dict[str, Any]], Optional[str]]:
                pop, err_p = biblioteca_apis.obtener_famosos_gutendex(idioma_ui)
                if tema_pref == "fiction" and pop:
                    return pop, err_p, list(pop), None
                sug, err_s = biblioteca_apis.buscar_por_tema_gutendex(tema_pref, idioma_ui)
                return pop, err_p, sug, err_s

            with ThreadPoolExecutor(max_workers=12) as pool:
                fut_gut = pool.submit(_cargar_gutendex_secuencial)
                fut_ol_trend = pool.submit(biblioteca_apis.obtener_trending_openlibrary)
                fut_ol_sug = pool.submit(biblioteca_apis.buscar_por_tema_openlibrary, tema_pref)
                fut_accion = pool.submit(biblioteca_apis_extra.obtener_libros_genero_archive, "accion_aventura", 14)
                fut_misterio = pool.submit(biblioteca_apis_extra.obtener_libros_genero_archive, "misterio", 14)
                fut_terror = pool.submit(biblioteca_apis_extra.obtener_libros_genero_archive, "terror", 14)
                fut_superacion = pool.submit(biblioteca_apis_extra.obtener_libros_genero_archive, "superacion", 14)
                fut_ciencia = pool.submit(biblioteca_apis_extra.obtener_libros_genero_archive, "ciencia", 10)
                fut_arxiv = pool.submit(biblioteca_apis_globales.obtener_ciencia_arxiv, 8)
                fut_epmc = pool.submit(biblioteca_apis_globales.obtener_medicina_europepmc, 8)
                fut_openalex = pool.submit(biblioteca_apis_globales.obtener_revistas_openalex, idioma_ui, 10)
                fut_openalex_intl = pool.submit(biblioteca_apis_globales.obtener_ciencia_internacional_openalex, 10)
                fut_filosofia = pool.submit(biblioteca_apis_extra.obtener_libros_genero_archive, "filosofia", 14)
                fut_historia = pool.submit(biblioteca_apis_extra.obtener_libros_genero_archive, "historia", 14)
                fut_comedia = pool.submit(biblioteca_apis_extra.obtener_libros_genero_archive, "comedia", 14)
                fut_scifi = pool.submit(biblioteca_apis_extra.obtener_libros_genero_archive, "ciencia_ficcion", 14)
                fut_romance = pool.submit(biblioteca_apis_extra.obtener_libros_genero_archive, "romance", 14)
                fut_psicologia = pool.submit(biblioteca_apis_extra.obtener_libros_genero_archive, "psicologia", 14)
                fut_se = pool.submit(biblioteca_apis_globales.obtener_standardebooks_recientes, 12)
                fut_comics = pool.submit(biblioteca_apis_extra.obtener_comics_archive, 1, 14)
                fut_comics_acc = pool.submit(biblioteca_apis_extra.obtener_comics_subcategoria_archive, "accion_aventura", 14)
                fut_comics_mis = pool.submit(biblioteca_apis_extra.obtener_comics_subcategoria_archive, "misterio_terror", 14)
                fut_comics_sci = pool.submit(biblioteca_apis_extra.obtener_comics_subcategoria_archive, "ciencia_ficcion", 14)
                fut_comics_sup = pool.submit(biblioteca_apis_extra.obtener_comics_subcategoria_archive, "superheroes", 14)
                fut_comics_com = pool.submit(biblioteca_apis_extra.obtener_comics_subcategoria_archive, "comedia", 14)
                fut_comics_rom = pool.submit(biblioteca_apis_extra.obtener_comics_subcategoria_archive, "romance", 14)
                fut_manga = pool.submit(biblioteca_apis_extra.obtener_mangadex_populares, idioma_ui, 16)
                fut_manga_acc = pool.submit(biblioteca_apis_extra.obtener_mangadex_subcategoria, "accion_aventura", idioma_ui=idioma_ui, limite=14)
                fut_manga_mis = pool.submit(biblioteca_apis_extra.obtener_mangadex_subcategoria, "misterio_terror", idioma_ui=idioma_ui, limite=14)
                fut_manga_com = pool.submit(biblioteca_apis_extra.obtener_mangadex_subcategoria, "comedia", idioma_ui=idioma_ui, limite=14)
                fut_manga_sci = pool.submit(biblioteca_apis_extra.obtener_mangadex_subcategoria, "ciencia_ficcion", idioma_ui=idioma_ui, limite=14)
                fut_manga_fan = pool.submit(biblioteca_apis_extra.obtener_mangadex_subcategoria, "fantasia", idioma_ui=idioma_ui, limite=14)
                fut_manga_rom = pool.submit(biblioteca_apis_extra.obtener_mangadex_subcategoria, "romance", idioma_ui=idioma_ui, limite=14)
                fut_manga_sol = pool.submit(biblioteca_apis_extra.obtener_mangadex_subcategoria, "slice_of_life", idioma_ui=idioma_ui, limite=14)
                fut_manga_dep = pool.submit(biblioteca_apis_extra.obtener_mangadex_subcategoria, "deportes", idioma_ui=idioma_ui, limite=14)
                fut_manhwa = pool.submit(biblioteca_apis_extra.obtener_mangadex_subcategoria, "manhwa", idioma_ui=idioma_ui, limite=14)

                gut_pop, err_gut, gut_sug, err_gut_sug = fut_gut.result()
                ol_trend, err_ol = fut_ol_trend.result()
                ol_sug, err_sug = fut_ol_sug.result()
                accion_raw, err_accion = fut_accion.result()
                misterio_raw, err_misterio = fut_misterio.result()
                terror_raw, err_terror = fut_terror.result()
                superacion_raw, err_superacion = fut_superacion.result()
                ciencia_raw, err_ciencia = fut_ciencia.result()
                arxiv_raw, err_arxiv = fut_arxiv.result()
                epmc_raw, err_epmc = fut_epmc.result()
                openalex_raw, err_openalex = fut_openalex.result()
                openalex_intl_raw, err_openalex_intl = fut_openalex_intl.result()
                filosofia_raw, err_filosofia = fut_filosofia.result()
                historia_raw, err_historia = fut_historia.result()
                comedia_raw, err_comedia = fut_comedia.result()
                scifi_raw, err_scifi = fut_scifi.result()
                romance_raw, err_romance = fut_romance.result()
                psicologia_raw, err_psicologia = fut_psicologia.result()
                se_raw, err_se = fut_se.result()
                comics_raw, err_comics = fut_comics.result()
                comics_acc_raw, err_c_acc = fut_comics_acc.result()
                comics_mis_raw, err_c_mis = fut_comics_mis.result()
                comics_sci_raw, err_c_sci = fut_comics_sci.result()
                comics_sup_raw, err_c_sup = fut_comics_sup.result()
                comics_com_raw, err_c_com = fut_comics_com.result()
                comics_rom_raw, err_c_rom = fut_comics_rom.result()
                manga_raw, err_manga = fut_manga.result()
                manga_acc_raw, err_m_acc = fut_manga_acc.result()
                manga_mis_raw, err_m_mis = fut_manga_mis.result()
                manga_com_raw, err_m_com = fut_manga_com.result()
                manga_sci_raw, err_m_sci = fut_manga_sci.result()
                manga_fan_raw, err_m_fan = fut_manga_fan.result()
                manga_rom_raw, err_m_rom = fut_manga_rom.result()
                manga_sol_raw, err_m_sol = fut_manga_sol.result()
                manga_dep_raw, err_m_dep = fut_manga_dep.result()
                manhwa_raw, err_manhwa = fut_manhwa.result()

            for err in (
                err_gut, err_gut_sug, err_ol, err_sug,
                err_accion, err_misterio, err_terror, err_superacion,
                err_ciencia, err_arxiv, err_epmc, err_openalex, err_openalex_intl, err_filosofia, err_historia,
                err_comedia, err_scifi, err_romance, err_psicologia, err_se,
                err_comics, err_c_acc, err_c_mis, err_c_sci,
                err_c_sup, err_c_com, err_c_rom,
                err_manga, err_m_acc, err_m_mis,
                err_m_com, err_m_sci, err_m_fan, err_m_rom, err_m_sol, err_m_dep, err_manhwa,
            ):
                if err:
                    errores_api.append(err)

            sfw = biblioteca_apis.filtrar_contenido_apto
            pool_descargables = sfw(biblioteca_apis.deduplicar_libros(
                [b for b in (gut_pop + gut_sug + se_raw + ol_trend + ol_sug) if _es_descargable_o_local(b)]
            ))
            famosos_desc = sfw([b for b in gut_pop if _es_descargable_o_local(b)]) or sfw(list(se_raw))
            sugerencias_desc = sfw([b for b in gut_sug if _es_descargable_o_local(b)]) or list(famosos_desc)
            dominio_pub = sfw(biblioteca_apis.deduplicar_libros(list(se_raw) + list(famosos_desc[10:]))) or list(pool_descargables)
            accion_desc = sfw([b for b in accion_raw if _es_descargable_o_local(b)]) or sfw(list(cache.get("genero_accion_aventura") or []))
            misterio_desc = sfw([b for b in misterio_raw if _es_descargable_o_local(b)]) or sfw(list(cache.get("genero_misterio") or []))
            terror_desc = sfw([b for b in terror_raw if _es_descargable_o_local(b)]) or sfw(list(cache.get("genero_terror") or []))
            superacion_desc = sfw([b for b in superacion_raw if _es_descargable_o_local(b)]) or sfw(list(cache.get("genero_superacion") or []))
            ciencia_desc = sfw(biblioteca_apis.deduplicar_libros(
                [b for b in (ciencia_raw + arxiv_raw) if _es_descargable_o_local(b)]
            )) or sfw(list(cache.get("genero_ciencia") or []))
            revistas_combinadas = sorted(
                biblioteca_apis.deduplicar_libros(
                    [b for b in (openalex_raw + openalex_intl_raw + epmc_raw) if _es_descargable_o_local(b)]
                ),
                key=biblioteca_apis_globales._prioridad_pdf_academico,
            )
            revistas_cientificas_desc = sfw(revistas_combinadas) or sfw(list(cache.get("revistas_cientificas") or []))
            filosofia_desc = sfw([b for b in filosofia_raw if _es_descargable_o_local(b)]) or sfw(list(cache.get("genero_filosofia") or []))
            historia_desc = sfw([b for b in historia_raw if _es_descargable_o_local(b)]) or sfw(list(cache.get("genero_historia") or []))
            comedia_desc = sfw([b for b in comedia_raw if _es_descargable_o_local(b)]) or sfw(list(cache.get("genero_comedia") or []))
            scifi_desc = sfw([b for b in scifi_raw if _es_descargable_o_local(b)]) or sfw(list(cache.get("genero_ciencia_ficcion") or []))
            romance_desc = sfw([b for b in romance_raw if _es_descargable_o_local(b)]) or sfw(list(cache.get("genero_romance") or []))
            psicologia_desc = sfw([b for b in psicologia_raw if _es_descargable_o_local(b)]) or sfw(list(cache.get("genero_psicologia") or []))
            comics_desc = sfw(list(comics_raw)) or sfw(list(cache.get("comics_gratis") or []))
            comics_accion_desc = sfw(list(comics_acc_raw)) or sfw(list(cache.get("comics_accion_aventura") or []))
            comics_misterio_desc = sfw(list(comics_mis_raw)) or sfw(list(cache.get("comics_misterio_terror") or []))
            comics_scifi_desc = sfw(list(comics_sci_raw)) or sfw(list(cache.get("comics_ciencia_ficcion") or []))
            comics_super_desc = sfw(list(comics_sup_raw)) or sfw(list(cache.get("comics_superheroes") or []))
            comics_comedia_desc = sfw(list(comics_com_raw)) or sfw(list(cache.get("comics_comedia") or []))
            comics_romance_desc = sfw(list(comics_rom_raw)) or sfw(list(cache.get("comics_romance") or []))
            manga_desc = sfw(list(manga_raw)) or sfw(list(cache.get("manga_manhwa") or []))
            manga_accion_desc = sfw(list(manga_acc_raw)) or sfw(list(cache.get("manga_accion_aventura") or []))
            manga_misterio_desc = sfw(list(manga_mis_raw)) or sfw(list(cache.get("manga_misterio_terror") or []))
            manga_comedia_desc = sfw(list(manga_com_raw)) or sfw(list(cache.get("manga_comedia") or []))
            manga_scifi_desc = sfw(list(manga_sci_raw)) or sfw(list(cache.get("manga_ciencia_ficcion") or []))
            manga_fantasia_desc = sfw(list(manga_fan_raw)) or sfw(list(cache.get("manga_fantasia") or []))
            manga_romance_desc = sfw(list(manga_rom_raw)) or sfw(list(cache.get("manga_romance") or []))
            manga_sol_desc = sfw(list(manga_sol_raw)) or sfw(list(cache.get("manga_slice_of_life") or []))
            manga_deportes_desc = sfw(list(manga_dep_raw)) or sfw(list(cache.get("manga_deportes") or []))
            manhwa_desc = sfw(list(manhwa_raw)) or sfw(list(cache.get("manhwa_destacados") or []))
            catalogo_externo = sfw(biblioteca_apis.deduplicar_libros(
                [b for b in (ol_trend + ol_sug + gut_pop + gut_sug) if not _es_descargable_o_local(b)]
            ))

            if pool_descargables or catalogo_externo or comics_desc or manga_desc or ciencia_desc or revistas_cientificas_desc or filosofia_desc or historia_desc or comedia_desc or scifi_desc or romance_desc or psicologia_desc:
                estado["cache_catalogo"] = {
                    "version": 11,
                    "famosos": famosos_desc,
                    "dominio_publico": dominio_pub,
                    "sugerencias": sugerencias_desc,
                    "genero_accion_aventura": accion_desc,
                    "genero_misterio": misterio_desc,
                    "genero_terror": terror_desc,
                    "genero_superacion": superacion_desc,
                    "genero_ciencia": ciencia_desc,
                    "revistas_cientificas": revistas_cientificas_desc,
                    "genero_filosofia": filosofia_desc,
                    "genero_historia": historia_desc,
                    "genero_comedia": comedia_desc,
                    "genero_ciencia_ficcion": scifi_desc,
                    "genero_romance": romance_desc,
                    "genero_psicologia": psicologia_desc,
                    "comics_gratis": comics_desc,
                    "comics_accion_aventura": comics_accion_desc,
                    "comics_misterio_terror": comics_misterio_desc,
                    "comics_ciencia_ficcion": comics_scifi_desc,
                    "comics_superheroes": comics_super_desc,
                    "comics_comedia": comics_comedia_desc,
                    "comics_romance": comics_romance_desc,
                    "manga_manhwa": manga_desc,
                    "manga_accion_aventura": manga_accion_desc,
                    "manga_misterio_terror": manga_misterio_desc,
                    "manga_comedia": manga_comedia_desc,
                    "manga_ciencia_ficcion": manga_scifi_desc,
                    "manga_fantasia": manga_fantasia_desc,
                    "manga_romance": manga_romance_desc,
                    "manga_slice_of_life": manga_sol_desc,
                    "manga_deportes": manga_deportes_desc,
                    "manhwa_destacados": manhwa_desc,
                    "catalogo_externo": catalogo_externo,
                }
                estado["actualizado_en"] = datetime.now(timezone.utc).isoformat()
            else:
                famosos_desc = sfw([b for b in (cache.get("famosos") or []) if _es_descargable_o_local(b)])
                dominio_pub = sfw([b for b in (cache.get("dominio_publico") or []) if _es_descargable_o_local(b)])
                sugerencias_desc = sfw([b for b in (cache.get("sugerencias") or []) if _es_descargable_o_local(b)])
                accion_desc = sfw(list(cache.get("genero_accion_aventura") or []))
                misterio_desc = sfw(list(cache.get("genero_misterio") or []))
                terror_desc = sfw(list(cache.get("genero_terror") or []))
                superacion_desc = sfw(list(cache.get("genero_superacion") or []))
                ciencia_desc = sfw(list(cache.get("genero_ciencia") or []))
                revistas_cientificas_desc = sfw(list(cache.get("revistas_cientificas") or []))
                filosofia_desc = sfw(list(cache.get("genero_filosofia") or []))
                historia_desc = sfw(list(cache.get("genero_historia") or []))
                comedia_desc = sfw(list(cache.get("genero_comedia") or []))
                scifi_desc = sfw(list(cache.get("genero_ciencia_ficcion") or []))
                romance_desc = sfw(list(cache.get("genero_romance") or []))
                psicologia_desc = sfw(list(cache.get("genero_psicologia") or []))
                comics_desc = sfw(list(cache.get("comics_gratis") or []))
                comics_accion_desc = sfw(list(cache.get("comics_accion_aventura") or []))
                comics_misterio_desc = sfw(list(cache.get("comics_misterio_terror") or []))
                comics_scifi_desc = sfw(list(cache.get("comics_ciencia_ficcion") or []))
                comics_super_desc = sfw(list(cache.get("comics_superheroes") or []))
                comics_comedia_desc = sfw(list(cache.get("comics_comedia") or []))
                comics_romance_desc = sfw(list(cache.get("comics_romance") or []))
                manga_desc = sfw(list(cache.get("manga_manhwa") or []))
                manga_accion_desc = sfw(list(cache.get("manga_accion_aventura") or []))
                manga_misterio_desc = sfw(list(cache.get("manga_misterio_terror") or []))
                manga_comedia_desc = sfw(list(cache.get("manga_comedia") or []))
                manga_scifi_desc = sfw(list(cache.get("manga_ciencia_ficcion") or []))
                manga_fantasia_desc = sfw(list(cache.get("manga_fantasia") or []))
                manga_romance_desc = sfw(list(cache.get("manga_romance") or []))
                manga_sol_desc = sfw(list(cache.get("manga_slice_of_life") or []))
                manga_deportes_desc = sfw(list(cache.get("manga_deportes") or []))
                manhwa_desc = sfw(list(cache.get("manhwa_destacados") or []))
                catalogo_externo = sfw(list(cache.get("catalogo_externo") or []))
        else:
            sfw = biblioteca_apis.filtrar_contenido_apto
            famosos_desc = sfw([b for b in (cache.get("famosos") or []) if _es_descargable_o_local(b)])
            dominio_pub = sfw([b for b in (cache.get("dominio_publico") or []) if _es_descargable_o_local(b)])
            sugerencias_desc = sfw([b for b in (cache.get("sugerencias") or []) if _es_descargable_o_local(b)])
            accion_desc = sfw(list(cache.get("genero_accion_aventura") or []))
            misterio_desc = sfw(list(cache.get("genero_misterio") or []))
            terror_desc = sfw(list(cache.get("genero_terror") or []))
            superacion_desc = sfw(list(cache.get("genero_superacion") or []))
            ciencia_desc = sfw(list(cache.get("genero_ciencia") or []))
            revistas_cientificas_desc = sfw(list(cache.get("revistas_cientificas") or []))
            filosofia_desc = sfw(list(cache.get("genero_filosofia") or []))
            historia_desc = sfw(list(cache.get("genero_historia") or []))
            comedia_desc = sfw(list(cache.get("genero_comedia") or []))
            scifi_desc = sfw(list(cache.get("genero_ciencia_ficcion") or []))
            romance_desc = sfw(list(cache.get("genero_romance") or []))
            psicologia_desc = sfw(list(cache.get("genero_psicologia") or []))
            comics_desc = sfw(list(cache.get("comics_gratis") or []))
            comics_accion_desc = sfw(list(cache.get("comics_accion_aventura") or []))
            comics_misterio_desc = sfw(list(cache.get("comics_misterio_terror") or []))
            comics_scifi_desc = sfw(list(cache.get("comics_ciencia_ficcion") or []))
            comics_super_desc = sfw(list(cache.get("comics_superheroes") or []))
            comics_comedia_desc = sfw(list(cache.get("comics_comedia") or []))
            comics_romance_desc = sfw(list(cache.get("comics_romance") or []))
            manga_desc = sfw(list(cache.get("manga_manhwa") or []))
            manga_accion_desc = sfw(list(cache.get("manga_accion_aventura") or []))
            manga_misterio_desc = sfw(list(cache.get("manga_misterio_terror") or []))
            manga_comedia_desc = sfw(list(cache.get("manga_comedia") or []))
            manga_scifi_desc = sfw(list(cache.get("manga_ciencia_ficcion") or []))
            manga_fantasia_desc = sfw(list(cache.get("manga_fantasia") or []))
            manga_romance_desc = sfw(list(cache.get("manga_romance") or []))
            manga_sol_desc = sfw(list(cache.get("manga_slice_of_life") or []))
            manga_deportes_desc = sfw(list(cache.get("manga_deportes") or []))
            manhwa_desc = sfw(list(cache.get("manhwa_destacados") or []))
            catalogo_externo = sfw(list(cache.get("catalogo_externo") or []))

        modo_offline = bool(errores_api) and not (
            famosos_desc or dominio_pub or sugerencias_desc or catalogo_externo or comics_desc or manga_desc
        )
        if len(errores_api) >= 3 and not (famosos_desc or sugerencias_desc):
            modo_offline = True

        perfil = _calcular_perfil(estado, idioma_ui=idioma_ui, modo_offline=modo_offline)
        estado["perfil_usuario"] = perfil
        _guardar_estado(estado)

        locales = _leer_libros_locales_solo_lectura()
        leidos_online = list(estado.get("leidos") or [])
        seguir_leyendo = _priorizar_descargables(
            _enriquecer_flags(biblioteca_apis.deduplicar_libros(leidos_online + locales), estado)
        )
        favoritos = _priorizar_descargables(_enriquecer_flags(list(estado.get("favoritos") or []), estado))
        famosos_enr = _enriquecer_flags(famosos_desc, estado)
        dominio_enr = _enriquecer_flags(dominio_pub, estado)
        sugerencias_enr = _enriquecer_flags(sugerencias_desc or famosos_desc, estado)
        externo_enr = _enriquecer_flags(catalogo_externo, estado)

        destacado = (
            (famosos_enr[0] if famosos_enr else None)
            or (sugerencias_enr[0] if sugerencias_enr else None)
            or (dominio_enr[0] if dominio_enr else None)
            or (seguir_leyendo[0] if seguir_leyendo else None)
            or (favoritos[0] if favoritos else None)
            or (externo_enr[0] if externo_enr else None)
        )

        carriles = [
            {
                "id": "seguir_leyendo",
                "titulo_key": "bib-carril-seguir-leyendo",
                "categoria": "todos",
                "libros": seguir_leyendo,
            },
            {
                "id": "favoritos",
                "titulo_key": "bib-carril-favoritos",
                "categoria": "todos",
                "libros": favoritos,
            },
            {
                "id": "sugerencias",
                "titulo_key": "bib-carril-sugerencias",
                "categoria": "libro",
                "libros": sugerencias_enr,
                "razon_personalizacion": perfil["razon_personalizacion"],
            },
            {
                "id": "famosos",
                "titulo_key": "bib-carril-famosos",
                "categoria": "libro",
                "libros": famosos_enr,
            },
            {
                "id": "genero_accion_aventura",
                "titulo_key": "bib-carril-accion-aventura",
                "categoria": "libro",
                "libros": _enriquecer_flags(accion_desc, estado),
            },
            {
                "id": "genero_misterio",
                "titulo_key": "bib-carril-misterio",
                "categoria": "libro",
                "libros": _enriquecer_flags(misterio_desc, estado),
            },
            {
                "id": "genero_terror",
                "titulo_key": "bib-carril-terror",
                "categoria": "libro",
                "libros": _enriquecer_flags(terror_desc, estado),
            },
            {
                "id": "genero_superacion",
                "titulo_key": "bib-carril-superacion",
                "categoria": "libro",
                "libros": _enriquecer_flags(superacion_desc, estado),
            },
            {
                "id": "genero_ciencia",
                "titulo_key": "bib-carril-ciencia",
                "categoria": "libro",
                "libros": _enriquecer_flags(ciencia_desc, estado),
            },
            {
                "id": "revistas_cientificas",
                "titulo_key": "bib-carril-revistas-cientificas",
                "categoria": "libro",
                "libros": _enriquecer_flags(revistas_cientificas_desc, estado),
            },
            {
                "id": "genero_filosofia",
                "titulo_key": "bib-carril-filosofia",
                "categoria": "libro",
                "libros": _enriquecer_flags(filosofia_desc, estado),
            },
            {
                "id": "genero_historia",
                "titulo_key": "bib-carril-historia",
                "categoria": "libro",
                "libros": _enriquecer_flags(historia_desc, estado),
            },
            {
                "id": "genero_comedia",
                "titulo_key": "bib-carril-comedia",
                "categoria": "libro",
                "libros": _enriquecer_flags(comedia_desc, estado),
            },
            {
                "id": "genero_ciencia_ficcion",
                "titulo_key": "bib-carril-ciencia-ficcion",
                "categoria": "libro",
                "libros": _enriquecer_flags(scifi_desc, estado),
            },
            {
                "id": "genero_romance",
                "titulo_key": "bib-carril-romance",
                "categoria": "libro",
                "libros": _enriquecer_flags(romance_desc, estado),
            },
            {
                "id": "genero_psicologia",
                "titulo_key": "bib-carril-psicologia",
                "categoria": "libro",
                "libros": _enriquecer_flags(psicologia_desc, estado),
            },
            {
                "id": "comics_gratis",
                "titulo_key": "bib-carril-comics",
                "categoria": "comic",
                "libros": _enriquecer_flags(comics_desc, estado),
            },
            {
                "id": "comics_accion_aventura",
                "titulo_key": "bib-carril-comics-accion",
                "categoria": "comic",
                "libros": _enriquecer_flags(comics_accion_desc, estado),
            },
            {
                "id": "comics_misterio_terror",
                "titulo_key": "bib-carril-comics-misterio-terror",
                "categoria": "comic",
                "libros": _enriquecer_flags(comics_misterio_desc, estado),
            },
            {
                "id": "comics_ciencia_ficcion",
                "titulo_key": "bib-carril-comics-scifi",
                "categoria": "comic",
                "libros": _enriquecer_flags(comics_scifi_desc, estado),
            },
            {
                "id": "comics_superheroes",
                "titulo_key": "bib-carril-comics-superheroes",
                "categoria": "comic",
                "libros": _enriquecer_flags(comics_super_desc, estado),
            },
            {
                "id": "comics_comedia",
                "titulo_key": "bib-carril-comics-comedia",
                "categoria": "comic",
                "libros": _enriquecer_flags(comics_comedia_desc, estado),
            },
            {
                "id": "comics_romance",
                "titulo_key": "bib-carril-comics-romance",
                "categoria": "comic",
                "libros": _enriquecer_flags(comics_romance_desc, estado),
            },
            {
                "id": "manga_manhwa",
                "titulo_key": "bib-carril-manga-manhwa",
                "categoria": "manga",
                "libros": _enriquecer_flags(manga_desc, estado),
            },
            {
                "id": "manga_accion_aventura",
                "titulo_key": "bib-carril-manga-accion",
                "categoria": "manga",
                "libros": _enriquecer_flags(manga_accion_desc, estado),
            },
            {
                "id": "manga_misterio_terror",
                "titulo_key": "bib-carril-manga-misterio-terror",
                "categoria": "manga",
                "libros": _enriquecer_flags(manga_misterio_desc, estado),
            },
            {
                "id": "manga_comedia",
                "titulo_key": "bib-carril-manga-comedia",
                "categoria": "manga",
                "libros": _enriquecer_flags(manga_comedia_desc, estado),
            },
            {
                "id": "manga_ciencia_ficcion",
                "titulo_key": "bib-carril-manga-scifi",
                "categoria": "manga",
                "libros": _enriquecer_flags(manga_scifi_desc, estado),
            },
            {
                "id": "manga_fantasia",
                "titulo_key": "bib-carril-manga-fantasia",
                "categoria": "manga",
                "libros": _enriquecer_flags(manga_fantasia_desc, estado),
            },
            {
                "id": "manga_romance",
                "titulo_key": "bib-carril-manga-romance",
                "categoria": "manga",
                "libros": _enriquecer_flags(manga_romance_desc, estado),
            },
            {
                "id": "manga_slice_of_life",
                "titulo_key": "bib-carril-manga-slice-of-life",
                "categoria": "manga",
                "libros": _enriquecer_flags(manga_sol_desc, estado),
            },
            {
                "id": "manga_deportes",
                "titulo_key": "bib-carril-manga-deportes",
                "categoria": "manga",
                "libros": _enriquecer_flags(manga_deportes_desc, estado),
            },
            {
                "id": "manhwa_destacados",
                "titulo_key": "bib-carril-manhwa",
                "categoria": "manga",
                "libros": _enriquecer_flags(manhwa_desc, estado),
            },
            {
                "id": "dominio_publico",
                "titulo_key": "bib-carril-dominio-publico",
                "categoria": "libro",
                "libros": dominio_enr,
            },
            {
                "id": "catalogo_externo",
                "titulo_key": "bib-carril-catalogo-externo",
                "categoria": "libro",
                "solo_referencia": True,
                "libros": externo_enr,
            },
        ]

        mis_libros = _construir_mis_libros(estado)
        seguir_leyendo_mis_libros = _construir_seguir_leyendo_mis_libros(estado)

        return {
            "ok": True,
            "modo_offline": modo_offline,
            "errores_api": errores_api,
            "destacado": destacado,
            "carriles": carriles,
            "perfil": {
                "temas": perfil["temas"],
                "autores": perfil["autores"],
                "idiomas": perfil["idiomas"],
            },
            "actualizado_en": estado.get("actualizado_en", ""),
            "filtro_explicito": bool(estado.get("filtro_explicito", True)),
            "etiquetas_personalizadas": list(estado.get("etiquetas_personalizadas") or []),
            "mis_libros": mis_libros,
            "seguir_leyendo_mis_libros": seguir_leyendo_mis_libros,
        }


@eel.expose
def crear_etiqueta_biblioteca(nombre: str) -> Dict[str, Any]:
    limpia = _normalizar_etiqueta(nombre)
    if not limpia:
        return {"ok": False, "nombre": "", "etiquetas_personalizadas": [], "error": "Nombre de etiqueta vacío"}
    with _LOCK_BIBLIOTECA:
        estado = _cargar_estado()
        existentes = list(estado.get("etiquetas_personalizadas") or [])
        existentes_low = {e.lower() for e in existentes}
        if limpia.lower() not in existentes_low:
            existentes.append(limpia)
            estado["etiquetas_personalizadas"] = existentes
            _guardar_estado(estado)
        return {
            "ok": True,
            "nombre": limpia,
            "etiquetas_personalizadas": list(estado.get("etiquetas_personalizadas") or []),
        }


@eel.expose
def eliminar_etiqueta_biblioteca(nombre: str) -> Dict[str, Any]:
    limpia = _normalizar_etiqueta(nombre)
    if not limpia:
        return {"ok": False, "etiquetas_personalizadas": [], "mis_libros": []}
    objetivo = limpia.lower()
    with _LOCK_BIBLIOTECA:
        estado = _cargar_estado()
        estado["etiquetas_personalizadas"] = [
            e for e in (estado.get("etiquetas_personalizadas") or []) if e.lower() != objetivo
        ]
        etiquetas_libros = dict(estado.get("etiquetas_libros") or {})
        libros_etiq = dict(estado.get("libros_etiquetados") or {})
        for lid in list(etiquetas_libros.keys()):
            restantes = [e for e in (etiquetas_libros.get(lid) or []) if e.lower() != objetivo]
            if restantes:
                etiquetas_libros[lid] = restantes
            else:
                etiquetas_libros.pop(lid, None)
                libros_etiq.pop(lid, None)
        estado["etiquetas_libros"] = etiquetas_libros
        estado["libros_etiquetados"] = libros_etiq
        _guardar_estado(estado)
        return {
            "ok": True,
            "etiquetas_personalizadas": list(estado["etiquetas_personalizadas"]),
            "mis_libros": _construir_mis_libros(estado),
        }


@eel.expose
def alternar_etiqueta_libro_biblioteca(libro: Dict[str, Any], etiqueta: str) -> Dict[str, Any]:
    if not isinstance(libro, dict) or not libro.get("id"):
        return {"ok": False, "error": "Libro inválido"}
    limpia = _normalizar_etiqueta(etiqueta)
    if not limpia:
        return {"ok": False, "error": "Etiqueta vacía"}

    lid = str(libro["id"])
    objetivo = limpia.lower()
    with _LOCK_BIBLIOTECA:
        estado = _cargar_estado()
        catalogo_etiq = list(estado.get("etiquetas_personalizadas") or [])
        nombre_canonico = next((e for e in catalogo_etiq if e.lower() == objetivo), None)
        if not nombre_canonico:
            nombre_canonico = limpia
            catalogo_etiq.append(nombre_canonico)
            estado["etiquetas_personalizadas"] = catalogo_etiq

        etiquetas_libros = dict(estado.get("etiquetas_libros") or {})
        libros_etiq = dict(estado.get("libros_etiquetados") or {})
        actuales = list(etiquetas_libros.get(lid) or [])
        ya_tiene = any(e.lower() == objetivo for e in actuales)
        if ya_tiene:
            nuevas = [e for e in actuales if e.lower() != objetivo]
            asignada = False
        else:
            nuevas = actuales + [nombre_canonico]
            asignada = True

        if nuevas:
            etiquetas_libros[lid] = nuevas
            libros_etiq[lid] = _normalizar_libro_salida(libro)
        else:
            etiquetas_libros.pop(lid, None)
            libros_etiq.pop(lid, None)

        estado["etiquetas_libros"] = etiquetas_libros
        estado["libros_etiquetados"] = libros_etiq
        _guardar_estado(estado)
        return {
            "ok": True,
            "id": lid,
            "etiqueta": nombre_canonico,
            "asignada": asignada,
            "etiquetas_usuario": nuevas,
            "etiquetas_personalizadas": list(estado["etiquetas_personalizadas"]),
            "mis_libros": _construir_mis_libros(estado),
        }


@eel.expose
def establecer_filtro_explicito_biblioteca(
    activar: bool,
    fecha_nacimiento: str = "",
) -> Dict[str, Any]:
    activar_bool = bool(activar)
    with _LOCK_BIBLIOTECA:
        estado = _cargar_estado()
        if activar_bool:
            estado["filtro_explicito"] = True
            _guardar_estado(estado)
            return {
                "ok": True,
                "filtro_explicito": True,
            }

        es_mayor, edad, codigo_error = validar_mayoria_edad_fecha(fecha_nacimiento)
        if not es_mayor:
            estado["filtro_explicito"] = True
            _guardar_estado(estado)
            mensaje = (
                "Debes ser mayor de 18 años para desactivar el filtro de contenido explícito."
                if codigo_error == "menor_de_edad"
                else "Fecha de nacimiento inválida."
            )
            return {
                "ok": False,
                "filtro_explicito": True,
                "codigo_error": codigo_error,
                "edad": edad,
                "error": mensaje,
            }

        estado["filtro_explicito"] = False
        _guardar_estado(estado)
        return {
            "ok": True,
            "filtro_explicito": False,
            "edad": edad,
        }


_MAPA_GENERO_CARRIL_ARCHIVE = {
    "genero_accion_aventura": "accion_aventura",
    "genero_misterio": "misterio",
    "genero_terror": "terror",
    "genero_superacion": "superacion",
    "genero_ciencia": "ciencia",
    "genero_filosofia": "filosofia",
    "genero_historia": "historia",
    "genero_comedia": "comedia",
    "genero_ciencia_ficcion": "ciencia_ficcion",
    "genero_romance": "romance",
    "genero_psicologia": "psicologia",
}

_MAPA_COMICS_CARRIL_ARCHIVE = {
    "comics_accion_aventura": "accion_aventura",
    "comics_misterio_terror": "misterio_terror",
    "comics_ciencia_ficcion": "ciencia_ficcion",
    "comics_superheroes": "superheroes",
    "comics_comedia": "comedia",
    "comics_romance": "romance",
}

_MAPA_MANGA_CARRIL = {
    "manga_accion_aventura": "accion_aventura",
    "manga_misterio_terror": "misterio_terror",
    "manga_comedia": "comedia",
    "manga_ciencia_ficcion": "ciencia_ficcion",
    "manga_fantasia": "fantasia",
    "manga_romance": "romance",
    "manga_slice_of_life": "slice_of_life",
    "manga_deportes": "deportes",
    "manhwa_destacados": "manhwa",
}


def _obtener_pagina_carril(
    carril_id: str,
    idioma_ui: str,
    pagina: int,
    filtro_explicito: bool,
) -> Tuple[List[Dict[str, Any]], Optional[str]]:
    cid = str(carril_id or "").strip().lower()
    if cid in ("famosos", "dominio_publico", "sugerencias"):
        return biblioteca_apis.obtener_famosos_gutendex(idioma_ui if cid == "famosos" else "", pagina)
    if cid == "revistas_cientificas":
        r1, e1 = biblioteca_apis_globales.obtener_revistas_openalex(
            idioma_ui, limite=10, filtro_explicito=filtro_explicito, pagina=pagina
        )
        r2, e2 = biblioteca_apis_globales.obtener_ciencia_internacional_openalex(
            limite=8, filtro_explicito=filtro_explicito, pagina=pagina
        )
        return biblioteca_apis.deduplicar_libros(r1 + r2), (e1 if not r1 and not r2 else None)
    if cid in _MAPA_GENERO_CARRIL_ARCHIVE:
        return biblioteca_apis_extra.obtener_libros_genero_archive(
            _MAPA_GENERO_CARRIL_ARCHIVE[cid], limite=14, pagina=pagina
        )
    if cid == "comics_gratis":
        return biblioteca_apis_extra.obtener_comics_archive(pagina=pagina, limite=14)
    if cid in _MAPA_COMICS_CARRIL_ARCHIVE:
        return biblioteca_apis_extra.obtener_comics_subcategoria_archive(
            _MAPA_COMICS_CARRIL_ARCHIVE[cid], limite=14, pagina=pagina
        )
    if cid == "manga_manhwa":
        return biblioteca_apis_extra.obtener_mangadex_populares(
            idioma_ui, limite=16, offset=(pagina - 1) * 16
        )
    if cid in _MAPA_MANGA_CARRIL:
        return biblioteca_apis_extra.obtener_mangadex_subcategoria(
            _MAPA_MANGA_CARRIL[cid], idioma_ui, limite=14, offset=(pagina - 1) * 14
        )
    return [], "Carril no paginable"


@eel.expose
def cargar_mas_carril_biblioteca(
    carril_id: str,
    idioma_ui: str = "es",
    pagina: int = 2,
) -> Dict[str, Any]:
    pag = max(2, int(pagina or 2))
    with _LOCK_BIBLIOTECA:
        estado = _cargar_estado()
        filtro_explicito = bool(estado.get("filtro_explicito", True))

    raw, err = _obtener_pagina_carril(carril_id, idioma_ui, pag, filtro_explicito)
    filtrados = biblioteca_apis.filtrar_contenido_biblioteca(raw, filtro_explicito=filtro_explicito)
    descargables = [b for b in filtrados if _es_descargable_o_local(b)]
    with _LOCK_BIBLIOTECA:
        estado_actual = _cargar_estado()
        enriquecidos = _enriquecer_flags(descargables, estado_actual)

    return {
        "ok": err is None or len(enriquecidos) > 0,
        "carril_id": str(carril_id or ""),
        "pagina": pag,
        "libros": enriquecidos,
        "hay_mas": len(enriquecidos) > 0,
        "error": err or "",
    }


@eel.expose
def buscar_libros_biblioteca(
    consulta: str,
    idioma: str = "",
    fuente: str = "todas",
    pagina: int = 1,
    filtro_explicito: Optional[bool] = None,
) -> Dict[str, Any]:
    q = str(consulta or "").strip()
    if not q:
        return {"ok": True, "consulta": "", "modo_offline": False, "errores_api": [], "libros": [], "total": 0}

    with _LOCK_BIBLIOTECA:
        estado_prev = _cargar_estado()
        filtro_activo = (
            bool(estado_prev.get("filtro_explicito", True))
            if filtro_explicito is None
            else bool(filtro_explicito)
        )

    libros, errores_api = biblioteca_apis.buscar_en_apis(
        q,
        idioma=idioma,
        fuente=fuente,
        pagina=pagina,
        filtro_explicito=filtro_activo,
    )

    with _LOCK_BIBLIOTECA:
        estado = _cargar_estado()
        modo_offline = bool(errores_api) and len(libros) == 0
        if modo_offline:
            q_low = q.lower()
            pool_local = (
                list(estado.get("favoritos") or [])
                + list(estado.get("leidos") or [])
                + list((estado.get("cache_catalogo") or {}).get("famosos") or [])
                + list((estado.get("cache_catalogo") or {}).get("dominio_publico") or [])
                + _leer_libros_locales_solo_lectura()
            )
            coincidencias = [
                b for b in pool_local
                if isinstance(b, dict) and (
                    q_low in str(b.get("titulo") or "").lower()
                    or any(q_low in str(a).lower() for a in (b.get("autores") or []))
                )
            ]
            libros = biblioteca_apis.filtrar_contenido_biblioteca(
                biblioteca_apis.deduplicar_libros(coincidencias),
                filtro_explicito=filtro_activo,
            )

        enriquecidos = _priorizar_descargables(_enriquecer_flags(libros, estado))

    return {
        "ok": True,
        "consulta": q,
        "modo_offline": modo_offline,
        "errores_api": errores_api,
        "libros": enriquecidos,
        "total": len(enriquecidos),
        "filtro_explicito": filtro_activo,
    }


@eel.expose
def alternar_favorito_biblioteca(libro: Dict[str, Any]) -> Dict[str, Any]:
    if not isinstance(libro, dict) or not libro.get("id"):
        return {"ok": False, "es_favorito": False, "id": "", "perfil": {}}

    lid = str(libro["id"])
    with _LOCK_BIBLIOTECA:
        estado = _cargar_estado()
        favs = [x for x in estado.get("favoritos") or [] if isinstance(x, dict)]
        existe = any(str(x.get("id")) == lid for x in favs)
        if existe:
            favs = [x for x in favs if str(x.get("id")) != lid]
            es_fav = False
        else:
            copia = dict(libro)
            copia["es_favorito"] = True
            favs.insert(0, copia)
            es_fav = True

        estado["favoritos"] = favs
        perfil = _calcular_perfil(estado)
        estado["perfil_usuario"] = perfil
        _guardar_estado(estado)

    return {"ok": True, "es_favorito": es_fav, "id": lid, "perfil": perfil}


@eel.expose
def marcar_libro_leido_biblioteca(libro: Dict[str, Any]) -> Dict[str, Any]:
    if not isinstance(libro, dict) or not libro.get("id"):
        return {"ok": False, "en_leidos": False, "id": "", "perfil": {}}

    lid = str(libro["id"])
    with _LOCK_BIBLIOTECA:
        estado = _cargar_estado()
        leidos = [x for x in estado.get("leidos") or [] if isinstance(x, dict) and str(x.get("id")) != lid]
        copia = dict(libro)
        copia["en_leidos"] = True
        leidos.insert(0, copia)
        estado["leidos"] = leidos
        perfil = _calcular_perfil(estado)
        estado["perfil_usuario"] = perfil
        _guardar_estado(estado)

    return {"ok": True, "en_leidos": True, "id": lid, "perfil": perfil}


@eel.expose
def descargar_y_preparar_libro_biblioteca(libro: Dict[str, Any]) -> Dict[str, Any]:
    if not isinstance(libro, dict):
        return {"ok": False, "ruta_local": "", "formato": "", "id": "", "error": "Libro inválido"}

    lid = str(libro.get("id") or "")
    ruta_existente = str(libro.get("ruta_local") or "").strip()
    if ruta_existente and os.path.isfile(ruta_existente):
        return {"ok": True, "ruta_local": ruta_existente, "formato": str(libro.get("formato_descarga") or "local"), "id": lid}

    url = str(libro.get("url_descarga") or "").strip()
    formato = str(libro.get("formato_descarga") or "epub").lower()
    if url.startswith("archive_id:"):
        ident = url[len("archive_id:"):].strip()
        resolved_url, err_res = biblioteca_apis_extra.resolver_url_pdf_archive(ident)
        if err_res or not resolved_url:
            return {"ok": False, "ruta_local": "", "formato": "pdf", "id": lid, "error": err_res or "No se pudo resolver PDF de Archive.org"}
        url = resolved_url
        formato = "pdf"

    if formato not in _EXTENSIONES_PERMITIDAS:
        return {"ok": False, "ruta_local": "", "formato": formato, "id": lid, "error": "Formato no soportado"}

    valido, err_host = _es_host_permitido(url, _HOSTS_DESCARGA_PERMITIDOS)
    if not valido:
        return {"ok": False, "ruta_local": "", "formato": formato, "id": lid, "error": err_host}

    dir_destino = os.path.realpath(_dir_libros_biblioteca())
    os.makedirs(dir_destino, exist_ok=True)
    nombre_archivo = _nombre_archivo_seguro(libro, formato)
    ruta_final = os.path.realpath(os.path.join(dir_destino, nombre_archivo))
    if not ruta_final.startswith(dir_destino + os.sep):
        return {"ok": False, "ruta_local": "", "formato": formato, "id": lid, "error": "Ruta de destino inválida"}

    if os.path.isfile(ruta_final) and os.path.getsize(ruta_final) > 0:
        _registrar_descarga_en_leidos(libro, ruta_final, formato)
        return {"ok": True, "ruta_local": ruta_final, "formato": formato, "id": lid}

    ruta_tmp = ruta_final + ".tmp"
    candidatas = [url]
    pmcid_match = re.search(r"(PMC\d+)", url)
    if pmcid_match and "europepmc.org" in url:
        candidatas.append(f"https://pmc.ncbi.nlm.nih.gov/articles/{pmcid_match.group(1)}/pdf/")

    ultimo_error = "No se pudo descargar el archivo"
    headers_dl = {
        "User-Agent": biblioteca_apis.USER_AGENT,
        "Accept": "application/pdf,application/epub+zip,text/plain,*/*;q=0.8",
    }
    try:
        for url_candidata in candidatas:
            url_actual = url_candidata
            resp = None
            err_intento = ""
            for _ in range(6):
                ok_hop, err_hop = _es_host_permitido(url_actual, _HOSTS_DESCARGA_PERMITIDOS)
                if not ok_hop:
                    err_intento = err_hop or "Host no permitido"
                    resp = None
                    break
                resp = requests.get(
                    url_actual,
                    headers=headers_dl,
                    stream=True,
                    timeout=20,
                    allow_redirects=False,
                )
                if resp.status_code in (301, 302, 303, 307, 308):
                    loc = resp.headers.get("Location") or ""
                    if not loc:
                        err_intento = "Redirección sin destino"
                        resp = None
                        break
                    url_actual = urljoin(url_actual, loc)
                    continue
                break

            if err_intento:
                ultimo_error = err_intento
                continue
            if resp is None or resp.status_code != 200:
                code = resp.status_code if resp is not None else "sin respuesta"
                ultimo_error = f"Error HTTP {code}"
                continue

            cl = resp.headers.get("Content-Length")
            total_esperado = 0
            if cl:
                try:
                    total_esperado = int(cl)
                    if total_esperado > _MAX_BYTES_DESCARGA:
                        return {"ok": False, "ruta_local": "", "formato": formato, "id": lid, "error": "El archivo supera el límite de 50 MB"}
                except ValueError:
                    total_esperado = 0

            total = 0
            ultimo_emit_bytes = -1
            cabecera = bytearray()
            pdf_invalido = False
            with open(ruta_tmp, "wb") as f:
                for chunk in resp.iter_content(chunk_size=65536):
                    if not chunk:
                        continue
                    if len(cabecera) < 16:
                        cabecera.extend(chunk[: 16 - len(cabecera)])
                        if formato == "pdf" and len(cabecera) >= 4 and b"%PDF" not in bytes(cabecera):
                            pdf_invalido = True
                            break
                    total += len(chunk)
                    if total > _MAX_BYTES_DESCARGA:
                        f.close()
                        if os.path.exists(ruta_tmp):
                            os.remove(ruta_tmp)
                        return {"ok": False, "ruta_local": "", "formato": formato, "id": lid, "error": "El archivo supera el límite de 50 MB"}
                    f.write(chunk)
                    if ultimo_emit_bytes < 0 or (total - ultimo_emit_bytes) >= 131072 or (total_esperado > 0 and total >= total_esperado):
                        ultimo_emit_bytes = total
                        pct = (
                            min(99, round((total * 100) / total_esperado))
                            if total_esperado > 0
                            else min(95, round((total / (total + 524288)) * 100))
                        )
                        _emitir_progreso_descarga_biblioteca({
                            "activo": True,
                            "modo": "libro",
                            "fase": "descargando",
                            "porcentaje": pct,
                            "bytes_descargados": total,
                            "bytes_totales": total_esperado,
                            "capitulo_actual": 0,
                            "total_capitulos": 0,
                            "pagina_actual": 0,
                            "total_paginas": 0,
                            "capitulo_label": "",
                        })

            if pdf_invalido or total == 0:
                if os.path.exists(ruta_tmp):
                    try:
                        os.remove(ruta_tmp)
                    except OSError:
                        pass
                ultimo_error = "El servidor no devolvió un PDF válido (puedes abrirlo en el navegador)"
                continue

            os.replace(ruta_tmp, ruta_final)
            _registrar_descarga_en_leidos(libro, ruta_final, formato)
            _emitir_progreso_descarga_biblioteca({
                "activo": False,
                "modo": "libro",
                "fase": "completado",
                "porcentaje": 100,
                "bytes_descargados": total,
                "bytes_totales": total_esperado or total,
                "capitulo_actual": 0,
                "total_capitulos": 0,
                "pagina_actual": 0,
                "total_paginas": 0,
                "capitulo_label": "",
            })
            return {"ok": True, "ruta_local": ruta_final, "formato": formato, "id": lid}

        _emitir_progreso_descarga_biblioteca({
            "activo": False,
            "modo": "libro",
            "fase": "error",
            "porcentaje": 0,
            "bytes_descargados": 0,
            "bytes_totales": 0,
            "capitulo_actual": 0,
            "total_capitulos": 0,
            "pagina_actual": 0,
            "total_paginas": 0,
            "capitulo_label": "",
        })
        return {"ok": False, "ruta_local": "", "formato": formato, "id": lid, "error": ultimo_error}
    except Exception as exc:
        _emitir_progreso_descarga_biblioteca({
            "activo": False,
            "modo": "libro",
            "fase": "error",
            "porcentaje": 0,
            "bytes_descargados": 0,
            "bytes_totales": 0,
            "capitulo_actual": 0,
            "total_capitulos": 0,
            "pagina_actual": 0,
            "total_paginas": 0,
            "capitulo_label": "",
        })
        if os.path.exists(ruta_tmp):
            try:
                os.remove(ruta_tmp)
            except OSError:
                pass
        return {"ok": False, "ruta_local": "", "formato": formato, "id": lid, "error": str(exc)}


def _registrar_descarga_en_leidos(libro: Dict[str, Any], ruta_final: str, formato: str) -> None:
    lid = str(libro.get("id") or "")
    if not lid:
        return
    copia = dict(libro)
    copia["ruta_local"] = ruta_final
    copia["formato_descarga"] = formato
    copia["leible_en_app"] = True
    copia["en_leidos"] = True
    marcar_libro_leido_biblioteca(copia)


@eel.expose
def abrir_enlace_externo_biblioteca(url: str) -> Dict[str, Any]:
    valido, err = _es_host_permitido(url, _HOSTS_EXTERNOS_PERMITIDOS)
    if not valido:
        return {"ok": False, "error": err}
    try:
        webbrowser.open(url)
        return {"ok": True}
    except Exception as exc:
        return {"ok": False, "error": str(exc)}


def _prefijo_capitulo_mangadex(cid: str) -> str:
    return f"md_{hashlib.sha1(cid.encode('utf-8')).hexdigest()[:12]}"


def _firma_lote_capitulos_mangadex(cids: List[str]) -> str:
    return hashlib.sha1("|".join(cids).encode("utf-8")).hexdigest()[:10]


def _listar_pdfs_biblioteca() -> List[Tuple[str, str]]:
    dir_destino = os.path.realpath(_dir_libros_biblioteca())
    if not os.path.isdir(dir_destino):
        return []
    encontrados: List[Tuple[str, str]] = []
    try:
        for nombre in os.listdir(dir_destino):
            if not nombre.lower().endswith(".pdf"):
                continue
            ruta = os.path.realpath(os.path.join(dir_destino, nombre))
            if ruta.startswith(dir_destino + os.sep) and os.path.isfile(ruta) and os.path.getsize(ruta) > 0:
                encontrados.append((nombre, ruta))
    except OSError:
        return []
    return encontrados


def _buscar_pdf_por_prefijo(pdfs: List[Tuple[str, str]], prefijo: str) -> str:
    for nombre, ruta in pdfs:
        if nombre.startswith(prefijo):
            return ruta
    return ""


def _enriquecer_estado_descarga_capitulos(
    capitulos: List[Dict[str, Any]],
) -> Tuple[List[Dict[str, Any]], bool, str]:
    pdfs = _listar_pdfs_biblioteca()
    enriquecidos: List[Dict[str, Any]] = []
    cids_descargables: List[str] = []
    vistos = set()

    for cap in capitulos:
        if not isinstance(cap, dict):
            continue
        cid = str(cap.get("id") or "").strip()
        ruta_cap = _buscar_pdf_por_prefijo(pdfs, f"{_prefijo_capitulo_mangadex(cid)}_") if cid else ""
        item = dict(cap)
        item["descargado"] = bool(ruta_cap)
        item["ruta_local"] = ruta_cap
        enriquecidos.append(item)
        if cid and not item.get("es_externo") and _UUID_RE.match(cid) and cid not in vistos:
            vistos.add(cid)
            cids_descargables.append(cid)

    ruta_todos = ""
    if len(cids_descargables) >= 2:
        firma = _firma_lote_capitulos_mangadex(cids_descargables)
        ruta_todos = _buscar_pdf_por_prefijo(pdfs, f"md_all_{firma}_")
    return enriquecidos, bool(ruta_todos), ruta_todos


@eel.expose
def obtener_capitulos_mangadex_biblioteca(
    manga_id: str,
    idioma_ui: str = "es",
    idioma_filtro: str = "",
) -> Dict[str, Any]:
    mid = str(manga_id or "").replace("mangadex:", "").strip()
    filtro = str(idioma_filtro or "").strip().lower()
    if not _UUID_RE.match(mid):
        return {
            "ok": False,
            "manga_id": mid,
            "capitulos": [],
            "idiomas_disponibles": [],
            "idioma_filtro": filtro,
            "todos_descargados": False,
            "ruta_todos_local": "",
            "error": "ID de manga inválido",
        }
    if not filtro:
        todos_descargables, err = biblioteca_apis_extra.obtener_capitulos_mangadex(
            mid,
            idioma_ui=idioma_ui,
            idioma_filtro="todos",
        )
        idiomas_disponibles = biblioteca_apis_extra._ordenar_idiomas_mangadex(
            [cap.get("idioma", "") for cap in todos_descargables if isinstance(cap, dict)],
            idioma_ui=idioma_ui,
        )
        idioma_efectivo = idiomas_disponibles[0] if idiomas_disponibles else ""
        capitulos = (
            [cap for cap in todos_descargables if str(cap.get("idioma") or "").lower() == idioma_efectivo]
            if idioma_efectivo
            else []
        )
        caps_enriq, todos_desc, ruta_todos = _enriquecer_estado_descarga_capitulos(capitulos)
        return {
            "ok": err is None,
            "manga_id": mid,
            "capitulos": caps_enriq,
            "idiomas_disponibles": idiomas_disponibles,
            "idioma_filtro": idioma_efectivo,
            "todos_descargados": todos_desc,
            "ruta_todos_local": ruta_todos,
            "error": err or "",
        }

    capitulos, err = biblioteca_apis_extra.obtener_capitulos_mangadex(
        mid,
        idioma_ui=idioma_ui,
        idioma_filtro=filtro,
    )
    idiomas_disponibles = biblioteca_apis_extra._ordenar_idiomas_mangadex(
        [cap.get("idioma", "") for cap in capitulos if isinstance(cap, dict)],
        idioma_ui=idioma_ui,
    )
    caps_enriq, todos_desc, ruta_todos = _enriquecer_estado_descarga_capitulos(capitulos)
    return {
        "ok": err is None,
        "manga_id": mid,
        "capitulos": caps_enriq,
        "idiomas_disponibles": idiomas_disponibles,
        "idioma_filtro": filtro,
        "todos_descargados": todos_desc,
        "ruta_todos_local": ruta_todos,
        "error": err or "",
    }


_PAUSA_PAGINA_MANGADEX_SEG = 0.25
_PAUSA_CAPITULO_MANGADEX_SEG = 0.70
_MAX_REINTENTOS_RATE_LIMIT = 3


def _parsear_retry_after(header_val: Optional[str], intento: int) -> float:
    if header_val:
        try:
            valor = float(str(header_val).strip())
            if valor > 0:
                return max(0.5, min(valor, 15.0))
        except ValueError:
            pass
    return min(8.0, 1.5 * (2 ** intento))


def _emitir_progreso_descarga_biblioteca(payload: Dict[str, Any]) -> None:
    try:
        fn = getattr(eel, "actualizar_progreso_descarga_biblioteca", None)
        if callable(fn):
            res = fn(payload)
            if callable(res):
                res()
    except Exception:
        pass


def _descargar_imagen_mangadex_segura(url: str, bytes_restantes: int) -> Tuple[Optional[bytes], Optional[str]]:
    url_actual = url
    resp = None
    for intento in range(_MAX_REINTENTOS_RATE_LIMIT + 1):
        resp = None
        for _ in range(4):
            ok_hop, err_hop = _es_host_permitido(url_actual, _HOSTS_MANGADEX_PERMITIDOS)
            if not ok_hop:
                return None, err_hop
            resp = requests.get(
                url_actual,
                headers={"User-Agent": biblioteca_apis.USER_AGENT},
                stream=True,
                timeout=15,
                allow_redirects=False,
            )
            if resp.status_code in (301, 302, 303, 307, 308):
                loc = resp.headers.get("Location") or ""
                if not loc:
                    return None, "Redirección sin destino"
                url_actual = urljoin(url_actual, loc)
                continue
            break

        if resp is not None and resp.status_code in (429, 503) and intento < _MAX_REINTENTOS_RATE_LIMIT:
            espera = _parsear_retry_after(resp.headers.get("Retry-After"), intento)
            logger.warning(f"[Biblioteca] MangaDex HTTP {resp.status_code}; esperando {espera:.1f}s antes de reintentar...")
            time.sleep(espera)
            continue
        break

    if resp is None or resp.status_code != 200:
        code = resp.status_code if resp is not None else "sin respuesta"
        return None, f"Error HTTP {code} al descargar página"

    cl = resp.headers.get("Content-Length")
    if cl:
        try:
            if int(cl) > bytes_restantes:
                return None, "El capítulo supera el límite de 50 MB"
        except ValueError:
            pass

    buf = bytearray()
    for chunk in resp.iter_content(chunk_size=65536):
        if not chunk:
            continue
        if len(buf) + len(chunk) > bytes_restantes:
            return None, "El capítulo supera el límite de 50 MB"
        buf.extend(chunk)
    return bytes(buf), None


def _descargar_capitulo_mangadex_a_ruta(
    libro: Dict[str, Any],
    capitulo_id: str,
    capitulo_label: str = "",
    registrar_leido: bool = True,
    on_progreso: Optional[Callable[[int, int, int], None]] = None,
    dir_destino_override: Optional[str] = None,
) -> Dict[str, Any]:
    cid = str(capitulo_id or "").strip()
    lid = str((libro or {}).get("id") or f"mangadex:{cid}")
    if not _UUID_RE.match(cid):
        return {"ok": False, "ruta_local": "", "formato": "pdf", "id": lid, "paginas": 0, "error": "ID de capítulo inválido"}

    dir_destino = os.path.realpath(dir_destino_override or _dir_libros_biblioteca())
    os.makedirs(dir_destino, exist_ok=True)
    libro_cap = {
        "id": _prefijo_capitulo_mangadex(cid),
        "titulo": f"{(libro or {}).get('titulo') or 'manga'}_cap_{capitulo_label or cid[:8]}",
    }
    nombre_archivo = _nombre_archivo_seguro(libro_cap, "pdf")
    ruta_final = os.path.realpath(os.path.join(dir_destino, nombre_archivo))
    if not ruta_final.startswith(dir_destino + os.sep):
        return {"ok": False, "ruta_local": "", "formato": "pdf", "id": lid, "paginas": 0, "error": "Ruta de destino inválida"}

    if os.path.isfile(ruta_final) and os.path.getsize(ruta_final) > 0:
        try:
            doc_cached = fitz.open(ruta_final)
            n_pags = len(doc_cached)
            doc_cached.close()
        except Exception:
            n_pags = 0
        if n_pags > 0:
            tam_bytes = os.path.getsize(ruta_final)
            if on_progreso:
                on_progreso(n_pags, n_pags, tam_bytes)
            if registrar_leido:
                _registrar_descarga_en_leidos(libro or {"id": lid}, ruta_final, "pdf")
            return {"ok": True, "ruta_local": ruta_final, "formato": "pdf", "id": lid, "paginas": n_pags, "bytes": tam_bytes, "desde_cache": True}

    base_url, ch_hash, filenames, quality_mode, err_srv = biblioteca_apis_extra.obtener_paginas_capitulo_mangadex(cid)
    if err_srv or not filenames:
        return {"ok": False, "ruta_local": "", "formato": "pdf", "id": lid, "paginas": 0, "error": err_srv or "Sin páginas"}

    ok_host, err_host = _es_host_permitido(base_url, _HOSTS_MANGADEX_PERMITIDOS)
    if not ok_host:
        return {"ok": False, "ruta_local": "", "formato": "pdf", "id": lid, "paginas": 0, "error": err_host}

    if len(filenames) > _MAX_PAGINAS_MANGADEX:
        return {"ok": False, "ruta_local": "", "formato": "pdf", "id": lid, "paginas": 0, "error": f"El capítulo supera el límite de {_MAX_PAGINAS_MANGADEX} páginas"}

    ruta_tmp = ruta_final + ".tmp"
    pdf_out = fitz.open()
    bytes_restantes = _MAX_BYTES_DESCARGA
    bytes_descargados = 0
    total_archivos = len(filenames)
    try:
        for idx, fname in enumerate(filenames):
            img_url = f"{base_url}/{quality_mode}/{ch_hash}/{fname}"
            img_bytes, err_img = _descargar_imagen_mangadex_segura(img_url, bytes_restantes)
            if err_img or not img_bytes:
                pdf_out.close()
                return {"ok": False, "ruta_local": "", "formato": "pdf", "id": lid, "paginas": 0, "error": err_img or "Error descargando página"}
            bytes_restantes -= len(img_bytes)
            bytes_descargados += len(img_bytes)
            ext = os.path.splitext(fname)[1].lstrip(".").lower() or "png"
            img_doc = fitz.open(stream=img_bytes, filetype=ext)
            img_pdf_bytes = img_doc.convert_to_pdf()
            img_doc.close()
            page_pdf = fitz.open("pdf", img_pdf_bytes)
            pdf_out.insert_pdf(page_pdf)
            page_pdf.close()
            if on_progreso:
                on_progreso(idx + 1, total_archivos, bytes_descargados)
            if idx + 1 < total_archivos and _PAUSA_PAGINA_MANGADEX_SEG > 0:
                time.sleep(_PAUSA_PAGINA_MANGADEX_SEG)

        paginas_totales = len(pdf_out)
        pdf_out.save(ruta_tmp)
        pdf_out.close()
        os.replace(ruta_tmp, ruta_final)
        if registrar_leido:
            _registrar_descarga_en_leidos(libro or {"id": lid}, ruta_final, "pdf")
        return {"ok": True, "ruta_local": ruta_final, "formato": "pdf", "id": lid, "paginas": paginas_totales, "bytes": bytes_descargados, "desde_cache": False}
    except Exception as exc:
        try:
            pdf_out.close()
        except Exception:
            pass
        if os.path.exists(ruta_tmp):
            try:
                os.remove(ruta_tmp)
            except OSError:
                pass
        return {"ok": False, "ruta_local": "", "formato": "pdf", "id": lid, "paginas": 0, "error": str(exc)}


@eel.expose
def descargar_capitulo_mangadex_biblioteca(
    libro: Dict[str, Any],
    capitulo_id: str,
    capitulo_label: str = "",
) -> Dict[str, Any]:
    def _on_prog(pag_actual: int, total_pags: int, bytes_cap: int) -> None:
        pct = min(99, round((pag_actual * 100) / max(1, total_pags)))
        _emitir_progreso_descarga_biblioteca({
            "activo": True,
            "modo": "capitulo",
            "fase": "descargando",
            "porcentaje": pct,
            "bytes_descargados": bytes_cap,
            "capitulo_actual": 1,
            "total_capitulos": 1,
            "pagina_actual": pag_actual,
            "total_paginas": total_pags,
            "capitulo_label": str(capitulo_label or ""),
        })

    res = _descargar_capitulo_mangadex_a_ruta(
        libro, capitulo_id, capitulo_label, registrar_leido=True, on_progreso=_on_prog
    )
    _emitir_progreso_descarga_biblioteca({
        "activo": False,
        "modo": "capitulo",
        "fase": "completado" if res.get("ok") else "error",
        "porcentaje": 100 if res.get("ok") else 0,
        "bytes_descargados": int(res.get("bytes") or 0),
        "capitulo_actual": 1,
        "total_capitulos": 1,
        "pagina_actual": int(res.get("paginas") or 0),
        "total_paginas": int(res.get("paginas") or 0),
        "capitulo_label": str(capitulo_label or ""),
    })
    return res


@eel.expose
def descargar_y_unir_capitulos_mangadex_biblioteca(
    libro: Dict[str, Any],
    capitulos: List[Dict[str, Any]],
    idioma_label: str = "",
) -> Dict[str, Any]:
    from backend.documento import organizador_pdf

    lid = str((libro or {}).get("id") or "mangadex:completo")
    vistos = set()
    validos: List[Tuple[str, str]] = []
    for raw in capitulos or []:
        if not isinstance(raw, dict) or raw.get("es_externo"):
            continue
        cid = str(raw.get("id") or "").strip()
        if not _UUID_RE.match(cid) or cid in vistos:
            continue
        vistos.add(cid)
        label = str(raw.get("capitulo") or cid[:8]).strip()
        validos.append((cid, label))

    if len(validos) < 2:
        return {
            "ok": False,
            "ruta_local": "",
            "formato": "pdf",
            "id": lid,
            "paginas": 0,
            "capitulos_unidos": 0,
            "error": "Se requieren al menos 2 capítulos descargables para unir.",
        }

    dir_destino = os.path.realpath(_dir_libros_biblioteca())
    os.makedirs(dir_destino, exist_ok=True)
    firma = hashlib.sha1("|".join(cid for cid, _ in validos).encode("utf-8")).hexdigest()[:10]
    idioma_limpio = re.sub(r"[^a-z0-9_-]+", "", str(idioma_label or "").lower()) or "all"
    libro_unido = {
        "id": f"md_all_{firma}",
        "titulo": f"{(libro or {}).get('titulo') or 'manga'}_completo_{idioma_limpio}_{len(validos)}caps",
    }
    nombre_archivo = _nombre_archivo_seguro(libro_unido, "pdf")
    ruta_final = os.path.realpath(os.path.join(dir_destino, nombre_archivo))
    if not ruta_final.startswith(dir_destino + os.sep):
        return {"ok": False, "ruta_local": "", "formato": "pdf", "id": lid, "paginas": 0, "capitulos_unidos": 0, "error": "Ruta de destino inválida"}

    if os.path.isfile(ruta_final) and os.path.getsize(ruta_final) > 0:
        try:
            doc_cached = fitz.open(ruta_final)
            n_pags = len(doc_cached)
            doc_cached.close()
        except Exception:
            n_pags = 0
        if n_pags > 0:
            _registrar_descarga_en_leidos(libro or {"id": lid}, ruta_final, "pdf")
            return {
                "ok": True,
                "ruta_local": ruta_final,
                "formato": "pdf",
                "id": lid,
                "paginas": n_pags,
                "capitulos_unidos": len(validos),
                "capitulos_fallidos": 0,
            }

    rutas_descargadas: List[str] = []
    ultimo_error = ""
    fallidos = 0
    total_caps = len(validos)
    bytes_acumulados = 0
    pdfs_existentes = _listar_pdfs_biblioteca()

    with tempfile.TemporaryDirectory(prefix="lira_md_lote_") as tmp_dir_lote:
        for idx_cap, (cid, label) in enumerate(validos):
            base_bytes = bytes_acumulados

            def _on_prog_lote(pag_actual: int, total_pags: int, bytes_cap: int) -> None:
                frac = (idx_cap + (pag_actual / max(1, total_pags))) / max(1, total_caps)
                pct = min(95, round(frac * 95))
                _emitir_progreso_descarga_biblioteca({
                    "activo": True,
                    "modo": "lote",
                    "fase": "descargando",
                    "porcentaje": pct,
                    "bytes_descargados": base_bytes + bytes_cap,
                    "capitulo_actual": idx_cap + 1,
                    "total_capitulos": total_caps,
                    "pagina_actual": pag_actual,
                    "total_paginas": total_pags,
                    "capitulo_label": label,
                })

            ruta_individual_cache = _buscar_pdf_por_prefijo(pdfs_existentes, f"{_prefijo_capitulo_mangadex(cid)}_")
            if ruta_individual_cache:
                tam_cache = os.path.getsize(ruta_individual_cache)
                rutas_descargadas.append(ruta_individual_cache)
                bytes_acumulados += tam_cache
                _on_prog_lote(1, 1, tam_cache)
                continue

            res_cap = _descargar_capitulo_mangadex_a_ruta(
                libro,
                cid,
                label,
                registrar_leido=False,
                on_progreso=_on_prog_lote,
                dir_destino_override=tmp_dir_lote,
            )
            if res_cap.get("ok") and res_cap.get("ruta_local"):
                rutas_descargadas.append(str(res_cap["ruta_local"]))
                bytes_acumulados += int(res_cap.get("bytes") or 0)
            else:
                fallidos += 1
                ultimo_error = str(res_cap.get("error") or "Error al descargar capítulo")
                logger.warning(f"[Biblioteca] No se pudo descargar capítulo {cid}: {ultimo_error}")

            if idx_cap + 1 < total_caps and not res_cap.get("desde_cache") and _PAUSA_CAPITULO_MANGADEX_SEG > 0:
                time.sleep(_PAUSA_CAPITULO_MANGADEX_SEG)

        if len(rutas_descargadas) < 2:
            _emitir_progreso_descarga_biblioteca({
                "activo": False,
                "modo": "lote",
                "fase": "error",
                "porcentaje": 0,
                "bytes_descargados": bytes_acumulados,
                "capitulo_actual": total_caps,
                "total_capitulos": total_caps,
                "pagina_actual": 0,
                "total_paginas": 0,
                "capitulo_label": "",
            })
            return {
                "ok": False,
                "ruta_local": "",
                "formato": "pdf",
                "id": lid,
                "paginas": 0,
                "capitulos_unidos": len(rutas_descargadas),
                "error": ultimo_error or "No se pudieron descargar suficientes capítulos para unir.",
            }

        _emitir_progreso_descarga_biblioteca({
            "activo": True,
            "modo": "lote",
            "fase": "uniendo",
            "porcentaje": 96,
            "bytes_descargados": bytes_acumulados,
            "capitulo_actual": total_caps,
            "total_capitulos": total_caps,
            "pagina_actual": 0,
            "total_paginas": 0,
            "capitulo_label": "",
        })

        try:
            resultado = organizador_pdf.juntar_pdfs_en_archivo(rutas_descargadas, ruta_final)
            _registrar_descarga_en_leidos(libro or {"id": lid}, resultado["ruta"], "pdf")
            _emitir_progreso_descarga_biblioteca({
                "activo": False,
                "modo": "lote",
                "fase": "completado",
                "porcentaje": 100,
                "bytes_descargados": bytes_acumulados,
                "capitulo_actual": total_caps,
                "total_capitulos": total_caps,
                "pagina_actual": 0,
                "total_paginas": 0,
                "capitulo_label": "",
            })
            return {
                "ok": True,
                "ruta_local": resultado["ruta"],
                "formato": "pdf",
                "id": lid,
                "paginas": resultado["total_paginas"],
                "capitulos_unidos": resultado["archivos_unidos"],
                "capitulos_fallidos": fallidos,
            }
        except Exception as exc:
            return {
                "ok": False,
                "ruta_local": "",
                "formato": "pdf",
                "id": lid,
                "paginas": 0,
                "capitulos_unidos": 0,
                "error": str(exc),
            }


def _dir_cache_portadas() -> str:
    return os.path.join(estado_app.base_dir, "cache_portadas")


def _ruta_local_autorizada_portada(ruta_real: str) -> bool:
    if not ruta_real or not os.path.isfile(ruta_real):
        return False
    _, ext = os.path.splitext(ruta_real.lower())
    if ext not in _EXTENSIONES_PORTADA_LOCAL:
        return False
    dir_libros = os.path.realpath(_dir_libros_biblioteca())
    if ruta_real.startswith(dir_libros + os.sep):
        return True

    rutas_conocidas = set()
    for path_json in (_ruta_biblioteca_local(), _ruta_catalogo()):
        if not os.path.exists(path_json):
            continue
        try:
            with open(path_json, "r", encoding="utf-8") as f:
                data = json.load(f)
            if isinstance(data, dict):
                if path_json == _ruta_biblioteca_local():
                    for k in data.keys():
                        if isinstance(k, str):
                            rutas_conocidas.add(os.path.realpath(k))
                else:
                    for lista in (data.get("leidos") or [], data.get("favoritos") or []):
                        for item in lista:
                            if isinstance(item, dict) and item.get("ruta_local"):
                                rutas_conocidas.add(os.path.realpath(str(item["ruta_local"])))
        except Exception:
            continue
    return ruta_real in rutas_conocidas


def _renderizar_portada_local(ruta_local: str) -> Dict[str, Any]:
    ruta_real = os.path.realpath(str(ruta_local or "").strip())
    if not _ruta_local_autorizada_portada(ruta_real):
        return {"ok": False, "error": "Ruta local no autorizada para portada"}

    dir_cache = os.path.realpath(_dir_cache_portadas())
    os.makedirs(dir_cache, exist_ok=True)
    clave = hashlib.sha1(f"{ruta_real}:{os.path.getmtime(ruta_real)}".encode("utf-8", errors="ignore")).hexdigest()[:24]
    ruta_cache = os.path.realpath(os.path.join(dir_cache, f"local_{clave}.jpg"))
    if not ruta_cache.startswith(dir_cache + os.sep):
        return {"ok": False, "error": "Ruta de caché inválida"}

    if os.path.isfile(ruta_cache) and os.path.getsize(ruta_cache) > 0:
        with open(ruta_cache, "rb") as f:
            b64 = base64.b64encode(f.read()).decode("ascii")
        return {"ok": True, "data_url": f"data:image/jpeg;base64,{b64}"}

    try:
        doc = fitz.open(ruta_real)
        if len(doc) == 0:
            doc.close()
            return {"ok": False, "error": "Documento vacío"}
        page = doc[0]
        ancho = max(1.0, float(page.rect.width))
        escala = min(1.5, 240.0 / ancho)
        pix = page.get_pixmap(matrix=fitz.Matrix(escala, escala), alpha=False)
        jpg_bytes = pix.tobytes("jpeg")
        doc.close()

        tmp = ruta_cache + ".tmp"
        with open(tmp, "wb") as f:
            f.write(jpg_bytes)
        os.replace(tmp, ruta_cache)

        b64 = base64.b64encode(jpg_bytes).decode("ascii")
        return {"ok": True, "data_url": f"data:image/jpeg;base64,{b64}"}
    except Exception as exc:
        return {"ok": False, "error": str(exc)}


def _descargar_portada_remota(url_portada: str) -> Dict[str, Any]:
    url = str(url_portada or "").strip()
    valido, err_host = _es_host_permitido(url, _HOSTS_PORTADAS_PERMITIDOS)
    if not valido:
        return {"ok": False, "error": err_host}

    dir_cache = os.path.realpath(_dir_cache_portadas())
    os.makedirs(dir_cache, exist_ok=True)
    clave = hashlib.sha1(url.encode("utf-8", errors="ignore")).hexdigest()[:24]
    ruta_cache = os.path.realpath(os.path.join(dir_cache, f"web_{clave}.img"))
    if not ruta_cache.startswith(dir_cache + os.sep):
        return {"ok": False, "error": "Ruta de caché inválida"}

    if os.path.isfile(ruta_cache) and os.path.getsize(ruta_cache) > 0:
        with open(ruta_cache, "rb") as f:
            raw = f.read()
        mime = "image/png" if raw.startswith(b"\x89PNG") else "image/jpeg"
        b64 = base64.b64encode(raw).decode("ascii")
        return {"ok": True, "data_url": f"data:{mime};base64,{b64}"}

    try:
        url_actual = url
        resp = None
        for _ in range(4):
            ok_hop, err_hop = _es_host_permitido(url_actual, _HOSTS_PORTADAS_PERMITIDOS)
            if not ok_hop:
                return {"ok": False, "error": err_hop}
            resp = requests.get(
                url_actual,
                headers={"User-Agent": biblioteca_apis.USER_AGENT},
                stream=True,
                timeout=10,
                allow_redirects=False,
            )
            if resp.status_code in (301, 302, 303, 307, 308):
                loc = resp.headers.get("Location") or ""
                if not loc:
                    return {"ok": False, "error": "Redirección sin destino"}
                url_actual = urljoin(url_actual, loc)
                continue
            break

        if resp is None or resp.status_code != 200:
            return {"ok": False, "error": f"HTTP {resp.status_code if resp is not None else 'sin respuesta'}"}

        cl = resp.headers.get("Content-Length")
        if cl:
            try:
                if int(cl) > _MAX_BYTES_PORTADA:
                    return {"ok": False, "error": "Portada supera el límite de 5 MB"}
            except ValueError:
                pass

        buf = bytearray()
        for chunk in resp.iter_content(chunk_size=32768):
            if not chunk:
                continue
            if len(buf) + len(chunk) > _MAX_BYTES_PORTADA:
                return {"ok": False, "error": "Portada supera el límite de 5 MB"}
            buf.extend(chunk)

        if not buf:
            return {"ok": False, "error": "Portada vacía"}

        raw = bytes(buf)
        tmp = ruta_cache + ".tmp"
        with open(tmp, "wb") as f:
            f.write(raw)
        os.replace(tmp, ruta_cache)

        ct = str(resp.headers.get("Content-Type") or "").split(";")[0].strip().lower()
        mime = ct if ct.startswith("image/") else ("image/png" if raw.startswith(b"\x89PNG") else "image/jpeg")
        b64 = base64.b64encode(raw).decode("ascii")
        return {"ok": True, "data_url": f"data:{mime};base64,{b64}"}
    except Exception as exc:
        return {"ok": False, "error": str(exc)}


@eel.expose
def obtener_portada_biblioteca(url_portada: str = "", ruta_local: str = "") -> Dict[str, Any]:
    url = str(url_portada or "").strip()
    ruta = str(ruta_local or "").strip()
    if url:
        res = _descargar_portada_remota(url)
        if res.get("ok") or not ruta:
            return res
    if ruta:
        return _renderizar_portada_local(ruta)
    return {"ok": False, "error": "Sin origen de portada"}
