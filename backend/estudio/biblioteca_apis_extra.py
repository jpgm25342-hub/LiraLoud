# LiraLoud
# Copyright 2026 José Pablo González Macías
# Licensed under the Apache License, Version 2.0

"""Adaptadores de APIs extra para Biblioteca: Internet Archive Comics (PDF) y MangaDex."""

import re
from typing import Any, Dict, List, Optional, Tuple
from urllib.parse import quote

import requests

USER_AGENT = "LiraLoud/3.0 (https://liraloud.app; biblioteca-reader)"
TIMEOUT_SEGUNDOS = 10
_HEADERS = {"User-Agent": USER_AGENT, "Accept": "application/json"}

ARCHIVE_SEARCH_URL = "https://archive.org/advancedsearch.php"
ARCHIVE_METADATA_URL = "https://archive.org/metadata/{identifier}/files"

MANGADEX_BASE = "https://api.mangadex.org"
_UUID_RE = re.compile(r"^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$")
_ARCHIVE_ID_RE = re.compile(r"^[A-Za-z0-9._-]+$")
_MAX_PDF_BYTES = 50 * 1024 * 1024  # 50 MB


def _get_json(url: str, params: Any = None) -> Tuple[Optional[Dict[str, Any]], Optional[str]]:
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


def _normalizar_comic_archive(doc: Dict[str, Any]) -> Optional[Dict[str, Any]]:
    ident = str(doc.get("identifier") or "").strip()
    if not ident or not _ARCHIVE_ID_RE.match(ident):
        return None
    titulo = str(doc.get("title") or ident).strip()
    creator = doc.get("creator")
    if isinstance(creator, list):
        autores = [str(c).strip() for c in creator if c]
    elif isinstance(creator, str) and creator.strip():
        autores = [creator.strip()]
    else:
        autores = ["Internet Archive"]

    subj = doc.get("subject")
    if isinstance(subj, list):
        temas = [str(s).strip() for s in subj[:8] if s]
    elif isinstance(subj, str) and subj.strip():
        temas = [subj.strip()]
    else:
        temas = ["Comics"]

    anio = None
    year_raw = doc.get("year")
    try:
        anio = int(year_raw) if year_raw is not None else None
    except (TypeError, ValueError):
        anio = None

    return {
        "id": f"archive:{ident}",
        "fuente": "archive",
        "categoria": "comic",
        "titulo": titulo,
        "autores": autores or ["Internet Archive"],
        "idiomas": ["en"],
        "temas": temas,
        "portada_url": f"https://archive.org/services/img/{quote(ident)}",
        "sinopsis": str(doc.get("description") or "")[:400].strip(),
        "anio": anio,
        "descargas": int(doc.get("downloads") or 0),
        "leible_en_app": True,
        "formato_descarga": "pdf",
        "url_descarga": f"archive_id:{ident}",
        "url_externa": f"https://archive.org/details/{quote(ident)}",
        "ruta_local": "",
        "ultima_pagina": 0,
        "es_favorito": False,
        "en_leidos": False,
    }


def obtener_comics_archive(pagina: int = 1, limite: int = 14) -> Tuple[List[Dict[str, Any]], Optional[str]]:
    params = [
        ("q", "collection:comics AND mediatype:texts AND format:PDF"),
        ("fl[]", "identifier"),
        ("fl[]", "title"),
        ("fl[]", "creator"),
        ("fl[]", "downloads"),
        ("fl[]", "subject"),
        ("fl[]", "year"),
        ("sort[]", "downloads desc"),
        ("rows", max(1, min(int(limite or 14), 30))),
        ("page", max(1, int(pagina or 1))),
        ("output", "json"),
    ]
    data, err = _get_json(ARCHIVE_SEARCH_URL, params=params)
    if err or not data:
        return [], f"archive: {err}" if err else "archive: sin datos"
    docs = (data.get("response") or {}).get("docs") or []
    salida: List[Dict[str, Any]] = []
    for doc in docs:
        if isinstance(doc, dict):
            item = _normalizar_comic_archive(doc)
            if item:
                salida.append(item)
    return salida, None


def buscar_comics_archive(consulta: str, limite: int = 12) -> Tuple[List[Dict[str, Any]], Optional[str]]:
    q_clean = re.sub(r'["\\]+', " ", str(consulta or "")).strip()
    if not q_clean:
        return [], None
    params = [
        ("q", f'({q_clean}) AND collection:comics AND mediatype:texts AND format:PDF'),
        ("fl[]", "identifier"),
        ("fl[]", "title"),
        ("fl[]", "creator"),
        ("fl[]", "downloads"),
        ("fl[]", "subject"),
        ("fl[]", "year"),
        ("sort[]", "downloads desc"),
        ("rows", max(1, min(int(limite or 12), 25))),
        ("page", 1),
        ("output", "json"),
    ]
    data, err = _get_json(ARCHIVE_SEARCH_URL, params=params)
    if err or not data:
        return [], f"archive: {err}" if err else "archive: sin datos"
    docs = (data.get("response") or {}).get("docs") or []
    salida: List[Dict[str, Any]] = []
    for doc in docs:
        if isinstance(doc, dict):
            item = _normalizar_comic_archive(doc)
            if item:
                salida.append(item)
    return salida, None


def resolver_url_pdf_archive(identifier: str) -> Tuple[Optional[str], Optional[str]]:
    ident = str(identifier or "").strip()
    if not ident or not _ARCHIVE_ID_RE.match(ident):
        return None, "Identificador de Internet Archive inválido"

    url_meta = ARCHIVE_METADATA_URL.format(identifier=quote(ident, safe=""))
    data, err = _get_json(url_meta)
    if err or not data:
        return None, err or "No se pudo obtener metadatos de Archive.org"

    files = data.get("result") or []
    if not isinstance(files, list):
        return None, "Lista de archivos inválida en Archive.org"

    candidatos: List[Tuple[int, int, str]] = []
    for f in files:
        if not isinstance(f, dict):
            continue
        name = str(f.get("name") or "").strip()
        if not name.lower().endswith(".pdf"):
            continue
        try:
            size = int(f.get("size") or 0)
        except (TypeError, ValueError):
            size = 0
        if size <= 0 or size > _MAX_PDF_BYTES:
            continue
        fmt = str(f.get("format") or "").lower()
        prioridad = 0 if "text pdf" in fmt else 1
        candidatos.append((prioridad, size, name))

    if not candidatos:
        return None, "No hay un PDF menor a 50 MB disponible para este cómic"

    candidatos.sort(key=lambda x: (x[0], x[1]))
    mejor_nombre = candidatos[0][2]
    return f"https://archive.org/download/{quote(ident, safe='')}/{quote(mejor_nombre)}", None


def _idiomas_mangadex_para_ui(idioma_ui: str) -> List[str]:
    lang = (idioma_ui or "es")[:2].lower()
    if lang == "es":
        return ["es", "es-la", "en"]
    if lang == "pt":
        return ["pt-br", "pt", "en"]
    if lang in ("fr", "de", "it", "ru", "ar", "hi", "bn", "zh"):
        return [lang, "en"]
    return ["en"]


def _normalizar_manga(raw: Dict[str, Any], idioma_ui: str = "es") -> Optional[Dict[str, Any]]:
    mid = str(raw.get("id") or "").strip()
    if not _UUID_RE.match(mid):
        return None
    attrs = raw.get("attributes") or {}
    titles = attrs.get("title") or {}
    lang_pref = (idioma_ui or "es")[:2].lower()
    titulo = (
        titles.get(lang_pref)
        or titles.get("en")
        or titles.get("es")
        or (next(iter(titles.values()), "") if isinstance(titles, dict) else "")
        or "Sin título"
    )
    titulo = str(titulo).strip()

    desc_obj = attrs.get("description") or {}
    sinopsis = ""
    if isinstance(desc_obj, dict):
        sinopsis = str(desc_obj.get(lang_pref) or desc_obj.get("en") or desc_obj.get("es") or "")[:400].strip()

    orig_lang = str(attrs.get("originalLanguage") or "").lower()
    categoria = "manhwa" if orig_lang in ("ko", "zh", "zh-hk") else "manga"

    autores: List[str] = []
    cover_filename = ""
    for rel in raw.get("relationships") or []:
        if not isinstance(rel, dict):
            continue
        rtype = rel.get("type")
        rattrs = rel.get("attributes") or {}
        if rtype == "cover_art" and rattrs.get("fileName"):
            cover_filename = str(rattrs["fileName"]).strip()
        elif rtype in ("author", "artist") and rattrs.get("name"):
            autores.append(str(rattrs["name"]).strip())

    temas: List[str] = []
    for tag in (attrs.get("tags") or [])[:8]:
        if isinstance(tag, dict):
            tname = ((tag.get("attributes") or {}).get("name") or {}).get("en")
            if tname:
                temas.append(str(tname))

    portada = (
        f"https://uploads.mangadex.org/covers/{mid}/{quote(cover_filename)}.256.jpg"
        if cover_filename
        else ""
    )

    return {
        "id": f"mangadex:{mid}",
        "fuente": "mangadex",
        "categoria": categoria,
        "titulo": titulo,
        "autores": autores or ["MangaDex"],
        "idiomas": [orig_lang] if orig_lang else ["ja"],
        "temas": temas or [categoria.capitalize()],
        "portada_url": portada,
        "sinopsis": sinopsis,
        "anio": attrs.get("year"),
        "descargas": 0,
        "leible_en_app": True,
        "formato_descarga": "mangadex_capitulos",
        "url_descarga": f"mangadex_id:{mid}",
        "url_externa": f"https://mangadex.org/title/{mid}",
        "ruta_local": "",
        "ultima_pagina": 0,
        "es_favorito": False,
        "en_leidos": False,
    }


def obtener_mangadex_populares(idioma_ui: str = "es", limite: int = 16) -> Tuple[List[Dict[str, Any]], Optional[str]]:
    params: List[Tuple[str, Any]] = [
        ("limit", max(1, min(int(limite or 16), 30))),
        ("order[followedCount]", "desc"),
        ("contentRating[]", "safe"),
        ("contentRating[]", "suggestive"),
        ("includes[]", "cover_art"),
        ("includes[]", "author"),
    ]
    for lang in _idiomas_mangadex_para_ui(idioma_ui):
        params.append(("availableTranslatedLanguage[]", lang))

    data, err = _get_json(f"{MANGADEX_BASE}/manga", params=params)
    if err or not data:
        return [], f"mangadex: {err}" if err else "mangadex: sin datos"
    items = []
    for raw in data.get("data") or []:
        if isinstance(raw, dict):
            m = _normalizar_manga(raw, idioma_ui=idioma_ui)
            if m:
                items.append(m)
    return items, None


def buscar_mangadex(consulta: str, idioma_ui: str = "es", limite: int = 12) -> Tuple[List[Dict[str, Any]], Optional[str]]:
    q_clean = str(consulta or "").strip()
    if not q_clean:
        return [], None
    params: List[Tuple[str, Any]] = [
        ("title", q_clean),
        ("limit", max(1, min(int(limite or 12), 25))),
        ("order[relevance]", "desc"),
        ("contentRating[]", "safe"),
        ("contentRating[]", "suggestive"),
        ("includes[]", "cover_art"),
        ("includes[]", "author"),
    ]
    data, err = _get_json(f"{MANGADEX_BASE}/manga", params=params)
    if err or not data:
        return [], f"mangadex: {err}" if err else "mangadex: sin datos"
    items = []
    for raw in data.get("data") or []:
        if isinstance(raw, dict):
            m = _normalizar_manga(raw, idioma_ui=idioma_ui)
            if m:
                items.append(m)
    return items, None


def obtener_capitulos_mangadex(manga_id: str, idioma_ui: str = "es") -> Tuple[List[Dict[str, Any]], Optional[str]]:
    mid = str(manga_id or "").replace("mangadex:", "").strip()
    if not _UUID_RE.match(mid):
        return [], "ID de manga inválido"

    params: List[Tuple[str, Any]] = [
        ("limit", 60),
        ("order[chapter]", "asc"),
        ("contentRating[]", "safe"),
        ("contentRating[]", "suggestive"),
    ]
    for lang in _idiomas_mangadex_para_ui(idioma_ui):
        params.append(("translatedLanguage[]", lang))

    data, err = _get_json(f"{MANGADEX_BASE}/manga/{mid}/feed", params=params)
    if err or not data:
        return [], f"mangadex: {err}" if err else "mangadex: sin capítulos"

    capitulos: List[Dict[str, Any]] = []
    for raw in data.get("data") or []:
        if not isinstance(raw, dict):
            continue
        cid = str(raw.get("id") or "").strip()
        if not _UUID_RE.match(cid):
            continue
        attrs = raw.get("attributes") or {}
        ext_url = str(attrs.get("externalUrl") or "").strip()
        paginas = int(attrs.get("pages") or 0)
        capitulos.append({
            "id": cid,
            "capitulo": str(attrs.get("chapter") or "").strip(),
            "volumen": str(attrs.get("volume") or "").strip(),
            "titulo": str(attrs.get("title") or "").strip(),
            "idioma": str(attrs.get("translatedLanguage") or "").strip(),
            "paginas": paginas,
            "es_externo": bool(ext_url) or paginas == 0,
            "url_externa": ext_url or f"https://mangadex.org/chapter/{cid}",
        })
    return capitulos, None


def obtener_paginas_capitulo_mangadex(
    capitulo_id: str,
) -> Tuple[str, str, List[str], str, Optional[str]]:
    cid = str(capitulo_id or "").strip()
    if not _UUID_RE.match(cid):
        return "", "", [], "", "ID de capítulo inválido"

    data, err = _get_json(f"{MANGADEX_BASE}/at-home/server/{cid}")
    if err or not data:
        return "", "", [], "", err or "No se pudo obtener servidor de páginas"

    base_url = str(data.get("baseUrl") or "").strip().rstrip("/")
    ch = data.get("chapter") or {}
    ch_hash = str(ch.get("hash") or "").strip()
    data_saver = list(ch.get("dataSaver") or [])
    data_full = list(ch.get("data") or [])

    if data_saver:
        return base_url, ch_hash, [str(x) for x in data_saver if x], "data-saver", None
    if data_full:
        return base_url, ch_hash, [str(x) for x in data_full if x], "data", None
    return base_url, ch_hash, [], "", "El capítulo no tiene páginas disponibles"
