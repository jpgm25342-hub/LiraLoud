# LiraLoud
# Copyright 2026 José Pablo González Macías
# Licensed under the Apache License, Version 2.0

"""Gestor RPC de Biblioteca estilo Netflix (catálogo unificado, caché offline y descarga segura)."""

from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
import hashlib
import ipaddress
import json
import os
import re
import threading
from typing import Any, Dict, List, Optional, Tuple
from urllib.parse import urljoin, urlparse
import webbrowser

import fitz
import requests

from backend.core.estado_global import estado_app
from backend.core.logger_config import logger
from backend.core.webview_bridge import eel
from backend.estudio import biblioteca_apis, biblioteca_apis_extra

_LOCK_BIBLIOTECA = threading.RLock()

_MAX_BYTES_DESCARGA = 50 * 1024 * 1024  # 50 MB
_HOSTS_DESCARGA_PERMITIDOS = (
    "gutenberg.org",
    "gutendex.com",
    "archive.org",
    "openlibrary.org",
)
_HOSTS_EXTERNOS_PERMITIDOS = (
    "gutenberg.org",
    "openlibrary.org",
    "archive.org",
    "mangadex.org",
)
_HOSTS_MANGADEX_PERMITIDOS = (
    "mangadex.network",
    "mangadex.org",
    "uploads.mangadex.org",
)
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
    }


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
        return base
    except Exception as exc:
        logger.warning(f"[Biblioteca] No se pudo leer catalogo_biblioteca.json: {exc}")
        return _estado_inicial()


def _guardar_estado(estado: Dict[str, Any]) -> None:
    ruta = _ruta_catalogo()
    tmp = f"{ruta}.tmp"
    os.makedirs(os.path.dirname(ruta), exist_ok=True)
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(estado, f, ensure_ascii=False, indent=2)
    os.replace(tmp, ruta)


def _leer_libros_locales_solo_lectura() -> List[Dict[str, Any]]:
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
        if not isinstance(path_libro, str) or not os.path.isfile(path_libro):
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
            "titulo": titulo,
            "autores": ["Biblioteca local"],
            "idiomas": [],
            "temas": [],
            "portada_url": "",
            "sinopsis": "",
            "anio": None,
            "descargas": 0,
            "leible_en_app": True,
            "formato_descarga": "local",
            "url_descarga": "",
            "url_externa": "",
            "ruta_local": path_libro,
            "ultima_pagina": ultima_pagina,
            "es_favorito": False,
            "en_leidos": False,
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


def _enriquecer_flags(libros: List[Dict[str, Any]], estado: Dict[str, Any]) -> List[Dict[str, Any]]:
    fav_ids = {str(x.get("id")) for x in estado.get("favoritos") or [] if isinstance(x, dict)}
    leidos_ids = {str(x.get("id")) for x in estado.get("leidos") or [] if isinstance(x, dict)}
    salida: List[Dict[str, Any]] = []
    for libro in libros:
        copia = dict(libro)
        lid = str(copia.get("id") or "")
        copia["es_favorito"] = lid in fav_ids
        copia["en_leidos"] = lid in leidos_ids
        salida.append(copia)
    return salida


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
            cache.get("famosos")
            or cache.get("dominio_publico")
            or cache.get("sugerencias")
            or cache.get("catalogo_externo")
        )

        famosos_desc: List[Dict[str, Any]] = []
        dominio_pub: List[Dict[str, Any]] = []
        sugerencias_desc: List[Dict[str, Any]] = []
        accion_desc: List[Dict[str, Any]] = []
        misterio_desc: List[Dict[str, Any]] = []
        terror_desc: List[Dict[str, Any]] = []
        superacion_desc: List[Dict[str, Any]] = []
        comics_desc: List[Dict[str, Any]] = []
        manga_desc: List[Dict[str, Any]] = []
        catalogo_externo: List[Dict[str, Any]] = []

        if forzar_refresco or not tiene_cache:
            perfil_previo = _calcular_perfil(estado, idioma_ui=idioma_ui)
            tema_pref = (perfil_previo["temas"][0] if perfil_previo["temas"] else "fiction")

            with ThreadPoolExecutor(max_workers=8) as pool:
                fut_gut_pop = pool.submit(biblioteca_apis.obtener_famosos_gutendex, idioma_ui)
                fut_gut_sug = pool.submit(biblioteca_apis.buscar_por_tema_gutendex, tema_pref, idioma_ui)
                fut_ol_trend = pool.submit(biblioteca_apis.obtener_trending_openlibrary)
                fut_ol_sug = pool.submit(biblioteca_apis.buscar_por_tema_openlibrary, tema_pref)
                fut_accion = pool.submit(biblioteca_apis.buscar_por_tema_gutendex, "adventure", idioma_ui)
                fut_misterio = pool.submit(biblioteca_apis.buscar_por_tema_gutendex, "mystery", idioma_ui)
                fut_terror = pool.submit(biblioteca_apis.buscar_por_tema_gutendex, "horror", idioma_ui)
                fut_superacion = pool.submit(biblioteca_apis.buscar_por_tema_gutendex, "self-help", idioma_ui)
                fut_comics = pool.submit(biblioteca_apis_extra.obtener_comics_archive, 1, 14)
                fut_manga = pool.submit(biblioteca_apis_extra.obtener_mangadex_populares, idioma_ui, 16)

                gut_pop, err_gut = fut_gut_pop.result()
                gut_sug, err_gut_sug = fut_gut_sug.result()
                ol_trend, err_ol = fut_ol_trend.result()
                ol_sug, err_sug = fut_ol_sug.result()
                accion_raw, err_accion = fut_accion.result()
                misterio_raw, err_misterio = fut_misterio.result()
                terror_raw, err_terror = fut_terror.result()
                superacion_raw, err_superacion = fut_superacion.result()
                comics_raw, err_comics = fut_comics.result()
                manga_raw, err_manga = fut_manga.result()

            if not superacion_raw and not err_superacion:
                superacion_raw, err_sup_fb = biblioteca_apis.buscar_por_tema_gutendex("philosophy", idioma_ui)
                if err_sup_fb:
                    errores_api.append(err_sup_fb)

            for err in (
                err_gut, err_gut_sug, err_ol, err_sug,
                err_accion, err_misterio, err_terror, err_superacion,
                err_comics, err_manga,
            ):
                if err:
                    errores_api.append(err)

            pool_descargables = biblioteca_apis.deduplicar_libros(
                [b for b in (gut_pop + gut_sug + ol_trend + ol_sug) if _es_descargable_o_local(b)]
            )
            famosos_desc = [b for b in gut_pop if _es_descargable_o_local(b)]
            sugerencias_desc = [b for b in gut_sug if _es_descargable_o_local(b)] or list(famosos_desc)
            dominio_pub = list(famosos_desc[10:]) or list(pool_descargables)
            accion_desc = [b for b in accion_raw if _es_descargable_o_local(b)] or list(cache.get("genero_accion_aventura") or [])
            misterio_desc = [b for b in misterio_raw if _es_descargable_o_local(b)] or list(cache.get("genero_misterio") or [])
            terror_desc = [b for b in terror_raw if _es_descargable_o_local(b)] or list(cache.get("genero_terror") or [])
            superacion_desc = [b for b in superacion_raw if _es_descargable_o_local(b)] or list(cache.get("genero_superacion") or [])
            comics_desc = list(comics_raw) or list(cache.get("comics_gratis") or [])
            manga_desc = list(manga_raw) or list(cache.get("manga_manhwa") or [])
            catalogo_externo = biblioteca_apis.deduplicar_libros(
                [b for b in (ol_trend + ol_sug + gut_pop + gut_sug) if not _es_descargable_o_local(b)]
            )

            if pool_descargables or catalogo_externo or comics_desc or manga_desc:
                estado["cache_catalogo"] = {
                    "famosos": famosos_desc,
                    "dominio_publico": dominio_pub,
                    "sugerencias": sugerencias_desc,
                    "genero_accion_aventura": accion_desc,
                    "genero_misterio": misterio_desc,
                    "genero_terror": terror_desc,
                    "genero_superacion": superacion_desc,
                    "comics_gratis": comics_desc,
                    "manga_manhwa": manga_desc,
                    "catalogo_externo": catalogo_externo,
                }
                estado["actualizado_en"] = datetime.now(timezone.utc).isoformat()
            else:
                famosos_desc = [b for b in (cache.get("famosos") or []) if _es_descargable_o_local(b)]
                dominio_pub = [b for b in (cache.get("dominio_publico") or []) if _es_descargable_o_local(b)]
                sugerencias_desc = [b for b in (cache.get("sugerencias") or []) if _es_descargable_o_local(b)]
                accion_desc = list(cache.get("genero_accion_aventura") or [])
                misterio_desc = list(cache.get("genero_misterio") or [])
                terror_desc = list(cache.get("genero_terror") or [])
                superacion_desc = list(cache.get("genero_superacion") or [])
                comics_desc = list(cache.get("comics_gratis") or [])
                manga_desc = list(cache.get("manga_manhwa") or [])
                catalogo_externo = list(cache.get("catalogo_externo") or [])
        else:
            famosos_desc = [b for b in (cache.get("famosos") or []) if _es_descargable_o_local(b)]
            dominio_pub = [b for b in (cache.get("dominio_publico") or []) if _es_descargable_o_local(b)]
            sugerencias_desc = [b for b in (cache.get("sugerencias") or []) if _es_descargable_o_local(b)]
            accion_desc = list(cache.get("genero_accion_aventura") or [])
            misterio_desc = list(cache.get("genero_misterio") or [])
            terror_desc = list(cache.get("genero_terror") or [])
            superacion_desc = list(cache.get("genero_superacion") or [])
            comics_desc = list(cache.get("comics_gratis") or [])
            manga_desc = list(cache.get("manga_manhwa") or [])
            catalogo_externo = list(cache.get("catalogo_externo") or [])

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
                "id": "comics_gratis",
                "titulo_key": "bib-carril-comics",
                "categoria": "comic",
                "libros": _enriquecer_flags(comics_desc, estado),
            },
            {
                "id": "manga_manhwa",
                "titulo_key": "bib-carril-manga-manhwa",
                "categoria": "manga",
                "libros": _enriquecer_flags(manga_desc, estado),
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
        }


@eel.expose
def buscar_libros_biblioteca(
    consulta: str,
    idioma: str = "",
    fuente: str = "todas",
    pagina: int = 1,
) -> Dict[str, Any]:
    q = str(consulta or "").strip()
    if not q:
        return {"ok": True, "consulta": "", "modo_offline": False, "errores_api": [], "libros": [], "total": 0}

    libros, errores_api = biblioteca_apis.buscar_en_apis(q, idioma=idioma, fuente=fuente, pagina=pagina)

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
            libros = biblioteca_apis.deduplicar_libros(coincidencias)

        enriquecidos = _priorizar_descargables(_enriquecer_flags(libros, estado))

    return {
        "ok": True,
        "consulta": q,
        "modo_offline": modo_offline,
        "errores_api": errores_api,
        "libros": enriquecidos,
        "total": len(enriquecidos),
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
    try:
        url_actual = url
        resp = None
        for _ in range(4):
            ok_hop, err_hop = _es_host_permitido(url_actual, _HOSTS_DESCARGA_PERMITIDOS)
            if not ok_hop:
                return {"ok": False, "ruta_local": "", "formato": formato, "id": lid, "error": err_hop}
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
                    return {"ok": False, "ruta_local": "", "formato": formato, "id": lid, "error": "Redirección sin destino"}
                url_actual = urljoin(url_actual, loc)
                continue
            break

        if resp is None or resp.status_code != 200:
            code = resp.status_code if resp is not None else "sin respuesta"
            return {"ok": False, "ruta_local": "", "formato": formato, "id": lid, "error": f"Error HTTP {code}"}

        cl = resp.headers.get("Content-Length")
        if cl:
            try:
                if int(cl) > _MAX_BYTES_DESCARGA:
                    return {"ok": False, "ruta_local": "", "formato": formato, "id": lid, "error": "El archivo supera el límite de 50 MB"}
            except ValueError:
                pass

        total = 0
        with open(ruta_tmp, "wb") as f:
            for chunk in resp.iter_content(chunk_size=65536):
                if not chunk:
                    continue
                total += len(chunk)
                if total > _MAX_BYTES_DESCARGA:
                    f.close()
                    if os.path.exists(ruta_tmp):
                        os.remove(ruta_tmp)
                    return {"ok": False, "ruta_local": "", "formato": formato, "id": lid, "error": "El archivo supera el límite de 50 MB"}
                f.write(chunk)

        os.replace(ruta_tmp, ruta_final)
        _registrar_descarga_en_leidos(libro, ruta_final, formato)
        return {"ok": True, "ruta_local": ruta_final, "formato": formato, "id": lid}
    except Exception as exc:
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


@eel.expose
def obtener_capitulos_mangadex_biblioteca(manga_id: str, idioma_ui: str = "es") -> Dict[str, Any]:
    mid = str(manga_id or "").replace("mangadex:", "").strip()
    if not _UUID_RE.match(mid):
        return {"ok": False, "manga_id": mid, "capitulos": [], "error": "ID de manga inválido"}
    capitulos, err = biblioteca_apis_extra.obtener_capitulos_mangadex(mid, idioma_ui=idioma_ui)
    return {
        "ok": err is None,
        "manga_id": mid,
        "capitulos": capitulos,
        "error": err or "",
    }


def _descargar_imagen_mangadex_segura(url: str, bytes_restantes: int) -> Tuple[Optional[bytes], Optional[str]]:
    url_actual = url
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


@eel.expose
def descargar_capitulo_mangadex_biblioteca(
    libro: Dict[str, Any],
    capitulo_id: str,
    capitulo_label: str = "",
) -> Dict[str, Any]:
    cid = str(capitulo_id or "").strip()
    lid = str((libro or {}).get("id") or f"mangadex:{cid}")
    if not _UUID_RE.match(cid):
        return {"ok": False, "ruta_local": "", "formato": "pdf", "id": lid, "paginas": 0, "error": "ID de capítulo inválido"}

    dir_destino = os.path.realpath(_dir_libros_biblioteca())
    os.makedirs(dir_destino, exist_ok=True)
    libro_cap = {
        "id": f"md_{cid[:12]}",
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
            _registrar_descarga_en_leidos(libro or {"id": lid}, ruta_final, "pdf")
            return {"ok": True, "ruta_local": ruta_final, "formato": "pdf", "id": lid, "paginas": n_pags}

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
    try:
        for fname in filenames:
            img_url = f"{base_url}/{quality_mode}/{ch_hash}/{fname}"
            img_bytes, err_img = _descargar_imagen_mangadex_segura(img_url, bytes_restantes)
            if err_img or not img_bytes:
                pdf_out.close()
                return {"ok": False, "ruta_local": "", "formato": "pdf", "id": lid, "paginas": 0, "error": err_img or "Error descargando página"}
            bytes_restantes -= len(img_bytes)
            ext = os.path.splitext(fname)[1].lstrip(".").lower() or "png"
            img_doc = fitz.open(stream=img_bytes, filetype=ext)
            img_pdf_bytes = img_doc.convert_to_pdf()
            img_doc.close()
            page_pdf = fitz.open("pdf", img_pdf_bytes)
            pdf_out.insert_pdf(page_pdf)
            page_pdf.close()

        paginas_totales = len(pdf_out)
        pdf_out.save(ruta_tmp)
        pdf_out.close()
        os.replace(ruta_tmp, ruta_final)
        _registrar_descarga_en_leidos(libro or {"id": lid}, ruta_final, "pdf")
        return {"ok": True, "ruta_local": ruta_final, "formato": "pdf", "id": lid, "paginas": paginas_totales}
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
