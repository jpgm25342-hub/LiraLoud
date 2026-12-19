# LiraLoud
# Copyright 2026 José Pablo González Macías
# Licensed under the Apache License, Version 2.0

"""Adaptadores de APIs externas para Biblioteca (Gutendex + Open Library)."""

from concurrent.futures import ThreadPoolExecutor
import re
from typing import Any, Dict, List, Optional, Tuple
from urllib.parse import quote

import requests

USER_AGENT = "LiraLoud/3.0 (https://liraloud.app; biblioteca-reader)"
TIMEOUT_SEGUNDOS = 10

GUTENDEX_BASE = "https://gutendex.com/books/"
OPENLIBRARY_SEARCH = "https://openlibrary.org/search.json"
OPENLIBRARY_SUBJECTS = "https://openlibrary.org/subjects/{subject}.json"
OPENLIBRARY_TRENDING = "https://openlibrary.org/trending/daily.json"

_HEADERS = {"User-Agent": USER_AGENT, "Accept": "application/json"}

_MAPA_IDIOMA_OL = {
    "es": "spa",
    "en": "eng",
    "fr": "fre",
    "de": "ger",
    "pt": "por",
    "ru": "rus",
    "ar": "ara",
    "hi": "hin",
    "bn": "ben",
    "zh": "chi",
}


_PATRON_PORNOGRAFICO = re.compile(
    r"(?i)(?:^|[^a-z0-9])("
    r"xxx|hentai|porn|porno|pornography|pornographic|pornografia|pornografico|"
    r"hardcore|onlyfans|sex\s+tape|x-?rated|sexual\s+violence|"
    r"playboy|penthouse|hustler|brazzers|pornhub|xvideos|xnxx|"
    r"mensmagazines|fantamag|storemags|mayfair|club\s+international|topless|naked|"
    r"nuts\s+20\d{2}|nuts\s+magazine|zoo\s+magazine|lads\s+mag"
    r")(?:$|[^a-z0-9])"
)

_PATRON_EXPLICITO_EROTICO = re.compile(
    r"(?i)(?:^|[^a-z0-9])("
    r"erotica|erotic|erotico|erotismo|ecchi|smut|nsfw|"
    r"nudity|fetish|bdsm|softcore|adults?\s+only|r-?18|18\+|"
    r"kama\s*sutra|lewd|adult\s+fiction|mature\s+content"
    r")(?:$|[^a-z0-9])"
)

_TITULOS_PORNOGRAFICOS_BLOQUEADOS = (
    "vampirella",
    "target of desire",
)


def _texto_clasificacion_libro(libro: Dict[str, Any]) -> str:
    partes = [
        str(libro.get("titulo") or ""),
        str(libro.get("sinopsis") or ""),
        " ".join(str(t) for t in (libro.get("temas") or []) if t),
    ]
    return " ".join(partes)


def es_contenido_pornografico(libro: Dict[str, Any]) -> bool:
    if not isinstance(libro, dict):
        return True
    clasif = str(libro.get("clasificacion_contenido") or "").strip().lower()
    if clasif == "pornographic":
        return True
    titulo_low = str(libro.get("titulo") or "").lower()
    if any(bloq in titulo_low for bloq in _TITULOS_PORNOGRAFICOS_BLOQUEADOS):
        return True
    return bool(_PATRON_PORNOGRAFICO.search(_texto_clasificacion_libro(libro)))


def es_contenido_explicito(libro: Dict[str, Any]) -> bool:
    if es_contenido_pornografico(libro):
        return True
    clasif = str(libro.get("clasificacion_contenido") or "").strip().lower()
    if clasif in ("erotica", "suggestive", "explicito"):
        return True
    return bool(_PATRON_EXPLICITO_EROTICO.search(_texto_clasificacion_libro(libro)))


def es_contenido_apto_todo_publico(libro: Dict[str, Any]) -> bool:
    return not es_contenido_explicito(libro)


def filtrar_contenido_biblioteca(
    libros: List[Dict[str, Any]],
    filtro_explicito: bool = True,
) -> List[Dict[str, Any]]:
    filtrados: List[Dict[str, Any]] = []
    for libro in libros:
        if es_contenido_pornografico(libro):
            continue
        if filtro_explicito and es_contenido_explicito(libro):
            continue
        filtrados.append(libro)
    return filtrados


def filtrar_contenido_apto(libros: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    return filtrar_contenido_biblioteca(libros, filtro_explicito=True)


def _normalizar_texto_clave(texto: str) -> str:
    return re.sub(r"[^a-z0-9]+", " ", (texto or "").lower()).strip()


def _seleccionar_formato_gutendex(formats: Dict[str, Any]) -> Tuple[str, str]:
    if not isinstance(formats, dict):
        return "", ""

    prioridades = [
        ("epub", ("application/epub+zip",)),
        ("pdf", ("application/pdf",)),
        ("txt", ("text/plain",)),
    ]
    for formato, prefijos in prioridades:
        for mime, url in formats.items():
            mime_lower = str(mime or "").lower()
            url_str = str(url or "").strip()
            if not url_str.startswith("https://"):
                continue
            if "application/zip" in mime_lower or (
                url_str.lower().endswith(".zip") and formato != "epub"
            ):
                continue
            if any(mime_lower.startswith(p) for p in prefijos):
                return formato, url_str
    return "", ""


def normalizar_libro_gutendex(raw: Dict[str, Any]) -> Dict[str, Any]:
    gid = raw.get("id", "")
    titulo = str(raw.get("title") or "Sin título").strip()
    autores = [
        str(a.get("name")).strip()
        for a in (raw.get("authors") or [])
        if isinstance(a, dict) and a.get("name")
    ]
    idiomas = [str(i).strip() for i in (raw.get("languages") or []) if i]
    temas = [str(s).strip() for s in (raw.get("subjects") or [])[:8] if s]
    formats = raw.get("formats") or {}
    formato, url_descarga = _seleccionar_formato_gutendex(formats)
    portada = ""
    if isinstance(formats, dict):
        portada = str(formats.get("image/jpeg") or "").strip()
        if portada.startswith("http://"):
            portada = "https://" + portada[len("http://"):]

    return {
        "id": f"gutendex:{gid}",
        "fuente": "gutendex",
        "categoria": "libro",
        "titulo": titulo,
        "autores": autores or ["Autor desconocido"],
        "idiomas": idiomas,
        "temas": temas,
        "portada_url": portada,
        "sinopsis": "",
        "anio": None,
        "descargas": int(raw.get("download_count") or 0),
        "leible_en_app": bool(formato and url_descarga),
        "formato_descarga": formato,
        "url_descarga": url_descarga,
        "url_externa": f"https://www.gutenberg.org/ebooks/{gid}" if gid else "",
        "ruta_local": "",
        "ultima_pagina": 0,
        "es_favorito": False,
        "en_leidos": False,
    }


def normalizar_libro_openlibrary(raw: Dict[str, Any]) -> Dict[str, Any]:
    key = str(raw.get("key") or "").strip()
    work_id = key.split("/")[-1] if key else str(raw.get("cover_edition_key") or "unknown")
    titulo = str(raw.get("title") or "Sin título").strip()

    autores_raw = raw.get("author_name") or raw.get("authors") or []
    autores: List[str] = []
    for a in autores_raw:
        if isinstance(a, dict) and a.get("name"):
            autores.append(str(a["name"]).strip())
        elif isinstance(a, str) and a.strip():
            autores.append(a.strip())

    idiomas = [str(i).strip() for i in (raw.get("language") or []) if i]
    temas = [str(s).strip() for s in (raw.get("subject") or [])[:8] if s]
    cover_i = raw.get("cover_i") or raw.get("cover_id")
    portada = f"https://covers.openlibrary.org/b/id/{cover_i}-M.jpg" if cover_i else ""
    anio = raw.get("first_publish_year")
    try:
        anio = int(anio) if anio is not None else None
    except (TypeError, ValueError):
        anio = None

    url_externa = f"https://openlibrary.org{key}" if key.startswith("/") else "https://openlibrary.org"

    return {
        "id": f"openlibrary:{work_id}",
        "fuente": "openlibrary",
        "categoria": "libro",
        "titulo": titulo,
        "autores": autores or ["Autor desconocido"],
        "idiomas": idiomas,
        "temas": temas,
        "portada_url": portada,
        "sinopsis": "",
        "anio": anio,
        "descargas": int(raw.get("edition_count") or 0),
        "leible_en_app": False,
        "formato_descarga": "",
        "url_descarga": "",
        "url_externa": url_externa,
        "ruta_local": "",
        "ultima_pagina": 0,
        "es_favorito": False,
        "en_leidos": False,
    }


def deduplicar_libros(libros: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    indice: Dict[Tuple[str, str], Dict[str, Any]] = {}
    orden: List[Tuple[str, str]] = []

    for libro in libros:
        titulo_norm = _normalizar_texto_clave(libro.get("titulo", ""))
        autores = libro.get("autores") or []
        primer_autor = _normalizar_texto_clave(autores[0]) if autores else ""
        clave = (titulo_norm, primer_autor)
        if not titulo_norm:
            continue

        existente = indice.get(clave)
        if existente is None:
            indice[clave] = libro
            orden.append(clave)
        elif libro.get("leible_en_app") and not existente.get("leible_en_app"):
            indice[clave] = libro

    return [indice[c] for c in orden]


def _get_json(url: str, params: Optional[Dict[str, Any]] = None) -> Tuple[Optional[Dict[str, Any]], Optional[str]]:
    ultimo_error: Optional[str] = None
    for intento in range(2):
        try:
            resp = requests.get(url, params=params, headers=_HEADERS, timeout=TIMEOUT_SEGUNDOS)
            if resp.status_code >= 400:
                return None, f"HTTP {resp.status_code} en {url}"
            data = resp.json()
            if not isinstance(data, dict):
                return None, f"Respuesta JSON inválida en {url}"
            return data, None
        except (requests.Timeout, requests.ConnectionError) as exc:
            ultimo_error = f"{type(exc).__name__}: {exc}"
            if intento == 0:
                continue
        except requests.RequestException as exc:
            return None, f"{type(exc).__name__}: {exc}"
        except ValueError as exc:
            return None, f"JSONDecodeError: {exc}"
    return None, ultimo_error or f"Error de red en {url}"


def obtener_famosos_gutendex(idioma: str = "", pagina: int = 1) -> Tuple[List[Dict[str, Any]], Optional[str]]:
    params: Dict[str, Any] = {"sort": "popular", "page": max(1, int(pagina or 1))}
    if idioma:
        params["languages"] = idioma[:2].lower()
    data, err = _get_json(GUTENDEX_BASE, params=params)
    if err or not data:
        return [], f"gutendex: {err}" if err else "gutendex: sin datos"
    resultados = [normalizar_libro_gutendex(r) for r in (data.get("results") or []) if isinstance(r, dict)]
    return resultados, None


def buscar_por_tema_gutendex(tema: str, idioma: str = "") -> Tuple[List[Dict[str, Any]], Optional[str]]:
    tema_limpio = (tema or "fiction").strip()
    params: Dict[str, Any] = {"topic": tema_limpio, "sort": "popular"}
    if idioma:
        params["languages"] = idioma[:2].lower()
    data, err = _get_json(GUTENDEX_BASE, params=params)
    if err or not data:
        return [], f"gutendex: {err}" if err else "gutendex: sin datos"
    resultados = [normalizar_libro_gutendex(r) for r in (data.get("results") or []) if isinstance(r, dict)]
    if not resultados and idioma:
        data_global, err_global = _get_json(GUTENDEX_BASE, params={"topic": tema_limpio, "sort": "popular"})
        if not err_global and data_global:
            resultados = [
                normalizar_libro_gutendex(r)
                for r in (data_global.get("results") or [])
                if isinstance(r, dict)
            ]
    return resultados, None


def buscar_gutendex(consulta: str, idioma: str = "", pagina: int = 1) -> Tuple[List[Dict[str, Any]], Optional[str]]:
    params: Dict[str, Any] = {"search": consulta, "page": max(1, int(pagina or 1))}
    if idioma:
        params["languages"] = idioma[:2].lower()
    data, err = _get_json(GUTENDEX_BASE, params=params)
    if err or not data:
        return [], f"gutendex: {err}" if err else "gutendex: sin datos"
    resultados = [normalizar_libro_gutendex(r) for r in (data.get("results") or []) if isinstance(r, dict)]
    return resultados, None


def buscar_openlibrary(consulta: str, idioma: str = "", pagina: int = 1) -> Tuple[List[Dict[str, Any]], Optional[str]]:
    params: Dict[str, Any] = {"q": consulta, "page": max(1, int(pagina or 1)), "limit": 20}
    if idioma:
        ol_lang = _MAPA_IDIOMA_OL.get(idioma[:2].lower())
        if ol_lang:
            params["language"] = ol_lang
    data, err = _get_json(OPENLIBRARY_SEARCH, params=params)
    if err or not data:
        return [], f"openlibrary: {err}" if err else "openlibrary: sin datos"
    docs = data.get("docs") or []
    return [normalizar_libro_openlibrary(d) for d in docs if isinstance(d, dict)], None


def obtener_trending_openlibrary() -> Tuple[List[Dict[str, Any]], Optional[str]]:
    data, err = _get_json(OPENLIBRARY_TRENDING, params={"limit": 20})
    if err or not data:
        return [], f"openlibrary: {err}" if err else "openlibrary: sin datos"
    works = data.get("works") or []
    return [normalizar_libro_openlibrary(w) for w in works if isinstance(w, dict)], None


def buscar_por_tema_openlibrary(tema: str) -> Tuple[List[Dict[str, Any]], Optional[str]]:
    slug = re.sub(r"[^a-z0-9_]+", "_", (tema or "fiction").lower()).strip("_") or "fiction"
    url = OPENLIBRARY_SUBJECTS.format(subject=quote(slug))
    data, err = _get_json(url, params={"limit": 16})
    if err or not data:
        return [], f"openlibrary: {err}" if err else "openlibrary: sin datos"
    works = data.get("works") or []
    return [normalizar_libro_openlibrary(w) for w in works if isinstance(w, dict)], None


def buscar_en_apis(
    consulta: str,
    idioma: str = "",
    fuente: str = "todas",
    pagina: int = 1,
    filtro_explicito: bool = True,
) -> Tuple[List[Dict[str, Any]], List[str]]:
    from backend.estudio import biblioteca_apis_extra, biblioteca_apis_globales

    errores: List[str] = []
    libros: List[Dict[str, Any]] = []
    fuente_norm = (fuente or "todas").lower()

    tareas = []
    with ThreadPoolExecutor(max_workers=8) as pool:
        if fuente_norm in ("todas", "gutendex"):
            tareas.append(pool.submit(buscar_gutendex, consulta, idioma, pagina))
        if fuente_norm in ("todas", "openlibrary"):
            tareas.append(pool.submit(buscar_openlibrary, consulta, idioma, pagina))
        if fuente_norm in ("todas", "archive"):
            tareas.append(
                pool.submit(
                    biblioteca_apis_extra.buscar_libros_archive,
                    consulta,
                    idioma,
                    10,
                    filtro_explicito,
                )
            )
            tareas.append(
                pool.submit(
                    biblioteca_apis_extra.buscar_comics_archive,
                    consulta,
                    12,
                    filtro_explicito,
                )
            )
        if fuente_norm in ("todas", "mangadex"):
            tareas.append(
                pool.submit(
                    biblioteca_apis_extra.buscar_mangadex,
                    consulta,
                    idioma or "es",
                    12,
                    filtro_explicito,
                )
            )
        if fuente_norm in ("todas", "wikisource"):
            tareas.append(
                pool.submit(
                    biblioteca_apis_globales.buscar_wikisource,
                    consulta,
                    idioma or "es",
                    8,
                    filtro_explicito,
                )
            )
        if fuente_norm in ("todas", "standardebooks"):
            tareas.append(
                pool.submit(
                    biblioteca_apis_globales.buscar_standardebooks,
                    consulta,
                    6,
                    filtro_explicito,
                )
            )
        if fuente_norm in ("todas", "arxiv"):
            tareas.append(
                pool.submit(
                    biblioteca_apis_globales.buscar_arxiv,
                    consulta,
                    6,
                    filtro_explicito,
                )
            )
        if fuente_norm in ("todas", "europepmc", "pubmed"):
            tareas.append(
                pool.submit(
                    biblioteca_apis_globales.buscar_europepmc,
                    consulta,
                    6,
                    filtro_explicito,
                )
            )
        if fuente_norm in ("todas", "openalex", "scielo", "nature_oa", "jstage"):
            tareas.append(
                pool.submit(
                    biblioteca_apis_globales.buscar_openalex,
                    consulta,
                    idioma or "es",
                    8,
                    filtro_explicito,
                )
            )

        for fut in tareas:
            res, err = fut.result()
            libros.extend(res)
            if err:
                errores.append(err)

    dedup = deduplicar_libros(libros)
    return filtrar_contenido_biblioteca(dedup, filtro_explicito=filtro_explicito), errores
