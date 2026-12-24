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
_LANG_CODE_RE = re.compile(r"^[a-z]{2,3}(?:-[a-z0-9]{2,4})?$")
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


_ARCHIVE_PORN_EXCLUDE = (
    "AND -subject:(pornography OR porn OR porno OR xxx OR hentai "
    "OR playboy OR penthouse OR hustler OR hardcore OR fantamag OR storemags OR topless OR naked) "
    "AND -collection:(xxx OR pornography OR adult OR mensmagazines OR mensmagazines_post70s OR deemphasize)"
)

_ARCHIVE_SFW_EXCLUDE = (
    "AND -subject:(erotica OR pornography OR porn OR porno OR xxx OR hentai OR adult OR sex OR nsfw "
    "OR smut OR playboy OR penthouse OR hustler OR hardcore OR nudity OR fetish OR bdsm "
    "OR fantamag OR storemags OR topless OR naked) "
    "AND -collection:(adult OR erotica OR xxx OR pornography OR mensmagazines OR mensmagazines_post70s OR deemphasize)"
)

_COLECCIONES_ARCHIVE_PORNO = (
    "mensmagazines",
    "deemphasize",
    "adult",
    "erotica",
    "porn",
    "xxx",
)

_COLECCIONES_ARCHIVE_REVISTAS = (
    "magazine_rack",
    "magazines",
    "periodicals",
    "pulp_magazine_archive",
)

_MAPA_IDIOMA_ARCHIVE: Dict[str, str] = {
    "es": "spa",
    "en": "eng",
    "pt": "por",
    "fr": "fre",
    "de": "ger",
    "ru": "rus",
    "ar": "ara",
    "hi": "hin",
    "bn": "ben",
    "zh": "chi",
}

_ARCHIVE_SOLO_LIBROS_GENERO = (
    'AND mediatype:texts AND format:PDF '
    'AND -collection:(comics OR magazine_rack OR periodicals OR pulp_magazine_archive) '
    'AND -subject:(magazine OR magazines OR periodical OR periodicals OR "computer magazines") '
    'AND NOT access-restricted-item:true'
)

_QUERIES_GENERO_ARCHIVE: Dict[str, str] = {
    "accion_aventura": f'subject:("adventure stories" OR "adventure fiction" OR "action and adventure" OR "adventure novels") {_ARCHIVE_SOLO_LIBROS_GENERO} {_ARCHIVE_SFW_EXCLUDE}',
    "misterio": f'subject:("mystery fiction" OR "detective and mystery stories" OR "detective fiction" OR "crime fiction" OR "detective stories") {_ARCHIVE_SOLO_LIBROS_GENERO} {_ARCHIVE_SFW_EXCLUDE}',
    "terror": f'subject:("horror fiction" OR "horror tales" OR "gothic fiction" OR "ghost stories" OR "supernatural fiction") {_ARCHIVE_SOLO_LIBROS_GENERO} {_ARCHIVE_SFW_EXCLUDE}',
    "superacion": f'subject:("self-help" OR "self-help techniques" OR "self-improvement" OR "personal development" OR "self-actualization") {_ARCHIVE_SOLO_LIBROS_GENERO} {_ARCHIVE_SFW_EXCLUDE}',
    "ciencia": f'subject:("popular science" OR "physics" OR "astronomy" OR "biology" OR "chemistry" OR "natural history" OR "evolution") {_ARCHIVE_SOLO_LIBROS_GENERO} {_ARCHIVE_SFW_EXCLUDE}',
    "filosofia": f'subject:("philosophy" OR "ethics" OR "stoicism" OR "metaphysics" OR "epistemology" OR "logic") {_ARCHIVE_SOLO_LIBROS_GENERO} {_ARCHIVE_SFW_EXCLUDE}',
    "historia": f'subject:("world history" OR "ancient history" OR "modern history" OR "european history" OR "history of civilization") {_ARCHIVE_SOLO_LIBROS_GENERO} {_ARCHIVE_SFW_EXCLUDE}',
    "comedia": f'subject:("humorous stories" OR "humorous fiction" OR "wit and humor" OR "satire" OR "comic fiction") {_ARCHIVE_SOLO_LIBROS_GENERO} {_ARCHIVE_SFW_EXCLUDE}',
    "ciencia_ficcion": f'subject:("science fiction" OR "sci-fi" OR "dystopian fiction" OR "space opera" OR "cyberpunk") {_ARCHIVE_SOLO_LIBROS_GENERO} {_ARCHIVE_SFW_EXCLUDE}',
    "romance": f'subject:("romance fiction" OR "love stories" OR "romantic fiction" OR "historical romance") {_ARCHIVE_SOLO_LIBROS_GENERO} {_ARCHIVE_SFW_EXCLUDE}',
    "psicologia": f'subject:("psychology" OR "cognitive psychology" OR "psychoanalysis" OR "psychotherapy" OR "social psychology" OR "behavioral psychology") {_ARCHIVE_SOLO_LIBROS_GENERO} {_ARCHIVE_SFW_EXCLUDE}',
}

_TERMINOS_PSICOLOGIA_EXCLUSIVOS = (
    "psychology",
    "psychological",
    "psicologia",
    "psicología",
    "psychoanalysis",
    "psychotherapy",
    "therapeutic use",
    "psychiatry",
    "mental health",
)

_ETIQUETAS_RUIDO_GLOBAL_GENERO = (
    "magazine",
    "magazines",
    "periodical",
    "periodicals",
    "computer magazine",
    "amstrad",
    "x68000",
    "commodore 64",
    "zx spectrum",
    "software manual",
    "user manual",
)

_REGLAS_ETIQUETAS_GENERO: Dict[str, Tuple[Tuple[str, ...], Tuple[str, ...]]] = {
    "accion_aventura": (
        ("adventure", "action and adventure", "swashbuckler", "thriller", "voyages and travels"),
        ("amstrad", "computer", "cia", "fbi", "senate", "congress", "intelligence agency", "government"),
    ),
    "misterio": (
        ("mystery fiction", "detective", "crime fiction", "whodunit", "suspense", "mystery stories", "mystery"),
        ("mystery method", "pua", "pickup", "mystery religion", "seduction", "dating"),
    ),
    "terror": (
        ("horror", "gothic", "ghost stories", "macabre", "supernatural", "vampire", "occult fiction"),
        ("holy", "jesus", "christ", "christian", "bible", "hypnotism", "past-life", "reincarnation", "re birth", "psychology"),
    ),
    "superacion": (
        ("self-help", "self help", "self-improvement", "personal development", "self-actualization", "motivation", "success"),
        ("hindu", "ramayan", "ramayana", "religious texts", "bible", "quran", "theology"),
    ),
    "ciencia": (
        ("science", "physics", "astronomy", "biology", "chemistry", "natural history", "evolution", "mathematics", "astro-ph", "q-bio"),
        ("christian science", "science fiction", "sci-fi", "computer magazine"),
    ),
    "filosofia": (
        ("philosophy", "ethics", "stoicism", "metaphysics", "epistemology", "logic", "existentialism"),
        ("computer", "magazine"),
    ),
    "historia": (
        ("world history", "ancient history", "modern history", "european history", "civilization", "history"),
        ("computer history", "japanese computers", "video game", "software", "natural history"),
    ),
    "comedia": (
        ("humor", "humorous", "comedy", "satire", "wit and humor", "comic fiction", "parody"),
        ("computer", "magazine"),
    ),
    "ciencia_ficcion": (
        ("science fiction", "sci-fi", "dystopian", "space opera", "cyberpunk", "futuristic"),
        ("computer magazine", "textbook"),
    ),
    "romance": (
        ("romance", "love stories", "romantic fiction", "courtship"),
        ("pua", "pickup", "mystery method", "computer"),
    ),
    "psicologia": (
        ("psychology", "psychological", "psychoanalysis", "psychotherapy", "psychiatry", "behavioral", "cognitive", "mental health"),
        ("pua", "pick up", "pickup", "dating", "seduction", "computer", "magazine"),
    ),
}


def coincide_etiquetas_genero(libro: Dict[str, Any], genero: str) -> bool:
    clave = str(genero or "").strip().lower()
    regla = _REGLAS_ETIQUETAS_GENERO.get(clave)
    if not regla:
        return True
    positivas, negativas = regla
    temas = [str(t).strip().lower() for t in (libro.get("temas") or []) if t]
    if not temas:
        return False
    texto_temas = " | ".join(temas)
    titulo_low = str(libro.get("titulo") or "").strip().lower()
    if any(ruido in texto_temas for ruido in _ETIQUETAS_RUIDO_GLOBAL_GENERO):
        return False
    if clave != "psicologia":
        if any(psi in texto_temas or psi in titulo_low for psi in _TERMINOS_PSICOLOGIA_EXCLUSIVOS):
            return False
    if any(neg in texto_temas for neg in negativas):
        return False
    return any(pos in t for t in temas for pos in positivas)

_ARCHIVE_COMICS_SIN_MANGA = (
    "AND -title:(manga OR manhwa) AND -subject:(manga OR manhwa OR anime)"
)
_ARCHIVE_COMICS_SIN_HEROES = (
    "AND -subject:(superhero OR superheroes OR batman OR superman OR spider-man OR avengers)"
)

_QUERIES_COMICS_SUBCATEGORIA: Dict[str, str] = {
    "accion_aventura": f'collection:comics AND subject:(action OR adventure) {_ARCHIVE_COMICS_SIN_MANGA} AND mediatype:texts AND format:PDF AND NOT access-restricted-item:true {_ARCHIVE_SFW_EXCLUDE}',
    "misterio_terror": f'collection:comics AND subject:(mystery OR horror OR crime OR suspense OR weird) {_ARCHIVE_COMICS_SIN_MANGA} {_ARCHIVE_COMICS_SIN_HEROES} AND mediatype:texts AND format:PDF AND NOT access-restricted-item:true {_ARCHIVE_SFW_EXCLUDE}',
    "ciencia_ficcion": f'collection:comics AND subject:("science fiction" OR fantasy OR space OR planet) {_ARCHIVE_COMICS_SIN_MANGA} {_ARCHIVE_COMICS_SIN_HEROES} AND mediatype:texts AND format:PDF AND NOT access-restricted-item:true {_ARCHIVE_SFW_EXCLUDE}',
    "superheroes": f'collection:comics AND subject:(superhero OR superheroes OR "golden age" OR hero) {_ARCHIVE_COMICS_SIN_MANGA} AND mediatype:texts AND format:PDF AND NOT access-restricted-item:true {_ARCHIVE_SFW_EXCLUDE}',
    "comedia": f'collection:comics AND subject:(humor OR comedy OR funny OR cartoon OR satire) {_ARCHIVE_COMICS_SIN_MANGA} {_ARCHIVE_COMICS_SIN_HEROES} AND mediatype:texts AND format:PDF AND NOT access-restricted-item:true {_ARCHIVE_SFW_EXCLUDE}',
    "romance": f'collection:comics AND subject:("romance comics" OR romance OR love) {_ARCHIVE_COMICS_SIN_MANGA} {_ARCHIVE_COMICS_SIN_HEROES} AND mediatype:texts AND format:PDF AND NOT access-restricted-item:true {_ARCHIVE_SFW_EXCLUDE}',
}

_MANGADEX_TAG_ACTION = "391b0423-d847-456f-aff0-8b0cfc03066b"
_MANGADEX_TAG_ADVENTURE = "87cc87cd-a395-47af-b27a-93258283bbc6"
_MANGADEX_TAG_MYSTERY = "ee968100-4191-4968-93d3-f82d72be7e46"
_MANGADEX_TAG_HORROR = "cdad7e68-1419-41dd-bdce-27753074a640"
_MANGADEX_TAG_THRILLER = "07251805-a27e-4d59-b488-f0bfbec15168"
_MANGADEX_TAG_COMEDY = "4d32cc48-9f00-4cca-9b5a-a839f0764984"
_MANGADEX_TAG_SCIFI = "256c8bd9-4904-4360-bf4f-508a76d67183"
_MANGADEX_TAG_FANTASY = "cdc58593-87dd-415e-bbc0-2ec27bf404cc"
_MANGADEX_TAG_ISEKAI = "ace04997-f6bd-436e-b261-779182193d3d"
_MANGADEX_TAG_ROMANCE = "423e2eae-a7a2-4a8b-ac03-a8351462d71d"
_MANGADEX_TAG_SLICE_OF_LIFE = "e5301a23-ebd9-49dd-a0cb-2add944c7fe9"
_MANGADEX_TAG_SPORTS = "69964a64-2f90-4d33-beeb-f3ed2875eb4c"
_MANGADEX_EXCLUDED_TAGS = (
    "97893a4c-12af-4dac-b6be-0dffb353568e",  # Sexual Violence
)


def _coleccion_archive_bloqueada(doc: Dict[str, Any], categoria: str) -> bool:
    cols_raw = doc.get("collection") or []
    if isinstance(cols_raw, str):
        cols = [cols_raw.strip().lower()]
    elif isinstance(cols_raw, list):
        cols = [str(c).strip().lower() for c in cols_raw if c]
    else:
        cols = []
    for col in cols:
        if any(bloq in col for bloq in _COLECCIONES_ARCHIVE_PORNO):
            return True
        if categoria == "libro" and any(rev in col for rev in _COLECCIONES_ARCHIVE_REVISTAS):
            return True
    return False


def _normalizar_item_archive(doc: Dict[str, Any], categoria: str = "comic", tema_default: str = "Comics") -> Optional[Dict[str, Any]]:
    ident = str(doc.get("identifier") or "").strip()
    if not ident or not _ARCHIVE_ID_RE.match(ident):
        return None
    if _coleccion_archive_bloqueada(doc, categoria):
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
        temas = [tema_default]

    anio = None
    year_raw = doc.get("year")
    try:
        anio = int(year_raw) if year_raw is not None else None
    except (TypeError, ValueError):
        anio = None

    return {
        "id": f"archive:{ident}",
        "fuente": "archive",
        "categoria": categoria,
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


def _normalizar_comic_archive(doc: Dict[str, Any]) -> Optional[Dict[str, Any]]:
    return _normalizar_item_archive(doc, categoria="comic", tema_default="Comics")


def _filtrar_sfw_extra(items: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    from backend.estudio import biblioteca_apis
    return biblioteca_apis.filtrar_contenido_apto(items)


def obtener_libros_genero_archive(genero: str, limite: int = 14, pagina: int = 1) -> Tuple[List[Dict[str, Any]], Optional[str]]:
    clave = str(genero or "").strip().lower()
    q = _QUERIES_GENERO_ARCHIVE.get(clave)
    if not q:
        return [], None
    limite_real = max(1, min(int(limite or 14), 30))
    params = [
        ("q", q),
        ("fl[]", "identifier"),
        ("fl[]", "title"),
        ("fl[]", "creator"),
        ("fl[]", "downloads"),
        ("fl[]", "subject"),
        ("fl[]", "collection"),
        ("fl[]", "year"),
        ("sort[]", "downloads desc"),
        ("rows", min(30, max(limite_real * 2, 20))),
        ("page", max(1, int(pagina or 1))),
        ("output", "json"),
    ]
    data, err = _get_json(ARCHIVE_SEARCH_URL, params=params)
    if err or not data:
        return [], f"archive({clave}): {err}" if err else f"archive({clave}): sin datos"
    docs = (data.get("response") or {}).get("docs") or []
    salida: List[Dict[str, Any]] = []
    for doc in docs:
        if isinstance(doc, dict):
            item = _normalizar_item_archive(doc, categoria="libro", tema_default=clave)
            if item and coincide_etiquetas_genero(item, clave):
                salida.append(item)
    return _filtrar_sfw_extra(salida)[:limite_real], None


def _es_comic_no_manga(libro: Dict[str, Any]) -> bool:
    titulo_low = str(libro.get("titulo") or "").strip().lower()
    if "manga" in titulo_low or "manhwa" in titulo_low:
        return False
    temas_low = " | ".join(str(t).strip().lower() for t in (libro.get("temas") or []) if t)
    return "manga" not in temas_low and "manhwa" not in temas_low


def obtener_comics_subcategoria_archive(subcategoria: str, limite: int = 14, pagina: int = 1) -> Tuple[List[Dict[str, Any]], Optional[str]]:
    q = _QUERIES_COMICS_SUBCATEGORIA.get(str(subcategoria or "").strip().lower())
    if not q:
        return [], None
    params = [
        ("q", q),
        ("fl[]", "identifier"),
        ("fl[]", "title"),
        ("fl[]", "creator"),
        ("fl[]", "downloads"),
        ("fl[]", "subject"),
        ("fl[]", "collection"),
        ("fl[]", "year"),
        ("sort[]", "downloads desc"),
        ("rows", max(1, min(int(limite or 14), 30))),
        ("page", max(1, int(pagina or 1))),
        ("output", "json"),
    ]
    data, err = _get_json(ARCHIVE_SEARCH_URL, params=params)
    if err or not data:
        return [], f"archive_comic({subcategoria}): {err}" if err else f"archive_comic({subcategoria}): sin datos"
    docs = (data.get("response") or {}).get("docs") or []
    salida: List[Dict[str, Any]] = []
    for doc in docs:
        if isinstance(doc, dict):
            item = _normalizar_comic_archive(doc)
            if item and _es_comic_no_manga(item):
                salida.append(item)
    return _filtrar_sfw_extra(salida), None


def obtener_comics_archive(pagina: int = 1, limite: int = 14) -> Tuple[List[Dict[str, Any]], Optional[str]]:
    params = [
        ("q", f"collection:comics {_ARCHIVE_COMICS_SIN_MANGA} AND mediatype:texts AND format:PDF AND NOT access-restricted-item:true {_ARCHIVE_SFW_EXCLUDE}"),
        ("fl[]", "identifier"),
        ("fl[]", "title"),
        ("fl[]", "creator"),
        ("fl[]", "downloads"),
        ("fl[]", "subject"),
        ("fl[]", "collection"),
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
            if item and _es_comic_no_manga(item):
                salida.append(item)
    return _filtrar_sfw_extra(salida), None


def buscar_comics_archive(
    consulta: str,
    limite: int = 12,
    filtro_explicito: bool = True,
) -> Tuple[List[Dict[str, Any]], Optional[str]]:
    from backend.estudio import biblioteca_apis

    q_clean = re.sub(r'["\\]+', " ", str(consulta or "")).strip()
    if not q_clean:
        return [], None
    exclusion = _ARCHIVE_SFW_EXCLUDE if filtro_explicito else _ARCHIVE_PORN_EXCLUDE
    params = [
        ("q", f'({q_clean}) AND collection:comics AND mediatype:texts AND format:PDF AND NOT access-restricted-item:true {exclusion}'),
        ("fl[]", "identifier"),
        ("fl[]", "title"),
        ("fl[]", "creator"),
        ("fl[]", "downloads"),
        ("fl[]", "subject"),
        ("fl[]", "collection"),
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
    return biblioteca_apis.filtrar_contenido_biblioteca(salida, filtro_explicito=filtro_explicito), None


def buscar_libros_archive(
    consulta: str,
    idioma: str = "",
    limite: int = 10,
    filtro_explicito: bool = True,
) -> Tuple[List[Dict[str, Any]], Optional[str]]:
    from backend.estudio import biblioteca_apis

    q_clean = re.sub(r'["\\]+', " ", str(consulta or "")).strip()
    if not q_clean:
        return [], None
    exclusion = _ARCHIVE_SFW_EXCLUDE if filtro_explicito else _ARCHIVE_PORN_EXCLUDE
    lang_code = _MAPA_IDIOMA_ARCHIVE.get(str(idioma or "").strip().lower()[:2], "")
    lang_clause = f"AND language:{lang_code} " if lang_code else ""
    query = (
        f"({q_clean}) AND mediatype:texts AND format:PDF AND -collection:comics "
        f"AND NOT access-restricted-item:true {lang_clause}{exclusion}"
    )
    params = [
        ("q", query),
        ("fl[]", "identifier"),
        ("fl[]", "title"),
        ("fl[]", "creator"),
        ("fl[]", "downloads"),
        ("fl[]", "subject"),
        ("fl[]", "collection"),
        ("fl[]", "year"),
        ("fl[]", "language"),
        ("sort[]", "downloads desc"),
        ("rows", max(1, min(int(limite or 10), 25))),
        ("page", 1),
        ("output", "json"),
    ]
    data, err = _get_json(ARCHIVE_SEARCH_URL, params=params)
    if err or not data:
        return [], f"archive_libros: {err}" if err else "archive_libros: sin datos"
    docs = (data.get("response") or {}).get("docs") or []
    if not docs and lang_clause:
        params[0] = (
            "q",
            f"({q_clean}) AND mediatype:texts AND format:PDF AND -collection:comics "
            f"AND NOT access-restricted-item:true {exclusion}",
        )
        data_fb, err_fb = _get_json(ARCHIVE_SEARCH_URL, params=params)
        if not err_fb and data_fb:
            docs = (data_fb.get("response") or {}).get("docs") or []
    salida: List[Dict[str, Any]] = []
    for doc in docs:
        if isinstance(doc, dict):
            item = _normalizar_item_archive(doc, categoria="libro", tema_default="Libros")
            if item:
                doc_lang = doc.get("language")
                if isinstance(doc_lang, list) and doc_lang:
                    item["idiomas"] = [str(x).strip().lower()[:3] for x in doc_lang[:3] if x]
                elif isinstance(doc_lang, str) and doc_lang.strip():
                    item["idiomas"] = [doc_lang.strip().lower()[:3]]
                salida.append(item)
    return biblioteca_apis.filtrar_contenido_biblioteca(salida, filtro_explicito=filtro_explicito), None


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


def _ordenar_idiomas_mangadex(idiomas: Any, idioma_ui: str = "es") -> List[str]:
    vistos = set()
    limpios: List[str] = []
    for raw_lang in idiomas or []:
        code = str(raw_lang or "").strip().lower()
        if code and _LANG_CODE_RE.match(code) and code not in vistos:
            vistos.add(code)
            limpios.append(code)
    prioridad = _idiomas_mangadex_para_ui(idioma_ui)
    prioridad_idx = {lang: idx for idx, lang in enumerate(prioridad)}
    limpios.sort(key=lambda code: (0, prioridad_idx[code]) if code in prioridad_idx else (1, code))
    return limpios


def _normalizar_manga(raw: Dict[str, Any], idioma_ui: str = "es") -> Optional[Dict[str, Any]]:
    mid = str(raw.get("id") or "").strip()
    if not _UUID_RE.match(mid):
        return None
    attrs = raw.get("attributes") or {}
    content_rating = str(attrs.get("contentRating") or "safe").strip().lower()
    if content_rating == "pornographic":
        return None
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

    idiomas_disponibles = _ordenar_idiomas_mangadex(
        attrs.get("availableTranslatedLanguages") or [],
        idioma_ui=idioma_ui,
    )

    return {
        "id": f"mangadex:{mid}",
        "fuente": "mangadex",
        "categoria": categoria,
        "titulo": titulo,
        "autores": autores or ["MangaDex"],
        "idiomas": [orig_lang] if orig_lang else ["ja"],
        "idiomas_disponibles": idiomas_disponibles,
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
        "clasificacion_contenido": content_rating,
    }


def _params_base_mangadex(limite: int, idioma_ui: str, con_idiomas: bool = True) -> List[Tuple[str, Any]]:
    params: List[Tuple[str, Any]] = [
        ("limit", max(1, min(int(limite or 16), 30))),
        ("contentRating[]", "safe"),
        ("includes[]", "cover_art"),
        ("includes[]", "author"),
    ]
    for tag_id in _MANGADEX_EXCLUDED_TAGS:
        params.append(("excludedTags[]", tag_id))
    if con_idiomas:
        for lang in _idiomas_mangadex_para_ui(idioma_ui):
            params.append(("availableTranslatedLanguage[]", lang))
    return params


def obtener_mangadex_populares(idioma_ui: str = "es", limite: int = 16, offset: int = 0) -> Tuple[List[Dict[str, Any]], Optional[str]]:
    params = _params_base_mangadex(limite, idioma_ui, con_idiomas=True)
    params.append(("order[followedCount]", "desc"))
    if offset and int(offset) > 0:
        params.append(("offset", int(offset)))

    data, err = _get_json(f"{MANGADEX_BASE}/manga", params=params)
    if err or not data:
        return [], f"mangadex: {err}" if err else "mangadex: sin datos"
    items = []
    for raw in data.get("data") or []:
        if isinstance(raw, dict):
            m = _normalizar_manga(raw, idioma_ui=idioma_ui)
            if m:
                items.append(m)
    return _filtrar_sfw_extra(items), None


def obtener_mangadex_subcategoria(
    subcategoria: str,
    idioma_ui: str = "es",
    limite: int = 14,
    offset: int = 0,
) -> Tuple[List[Dict[str, Any]], Optional[str]]:
    sub = str(subcategoria or "").strip().lower()
    params = _params_base_mangadex(limite, idioma_ui, con_idiomas=True)
    params.append(("order[followedCount]", "desc"))
    if offset and int(offset) > 0:
        params.append(("offset", int(offset)))

    if sub == "accion_aventura":
        params.append(("includedTags[]", _MANGADEX_TAG_ACTION))
        params.append(("includedTags[]", _MANGADEX_TAG_ADVENTURE))
        params.append(("includedTagsMode", "OR"))
    elif sub == "misterio_terror":
        params.append(("includedTags[]", _MANGADEX_TAG_MYSTERY))
        params.append(("includedTags[]", _MANGADEX_TAG_HORROR))
        params.append(("includedTags[]", _MANGADEX_TAG_THRILLER))
        params.append(("includedTagsMode", "OR"))
    elif sub == "comedia":
        params.append(("includedTags[]", _MANGADEX_TAG_COMEDY))
    elif sub == "ciencia_ficcion":
        params.append(("includedTags[]", _MANGADEX_TAG_SCIFI))
    elif sub == "fantasia":
        params.append(("includedTags[]", _MANGADEX_TAG_FANTASY))
        params.append(("includedTags[]", _MANGADEX_TAG_ISEKAI))
        params.append(("includedTagsMode", "OR"))
    elif sub == "romance":
        params.append(("includedTags[]", _MANGADEX_TAG_ROMANCE))
    elif sub == "slice_of_life":
        params.append(("includedTags[]", _MANGADEX_TAG_SLICE_OF_LIFE))
    elif sub == "deportes":
        params.append(("includedTags[]", _MANGADEX_TAG_SPORTS))
    elif sub == "manhwa":
        params.append(("originalLanguage[]", "ko"))
        params.append(("originalLanguage[]", "zh"))
    else:
        return [], None

    data, err = _get_json(f"{MANGADEX_BASE}/manga", params=params)
    if err or not data:
        return [], f"mangadex({sub}): {err}" if err else f"mangadex({sub}): sin datos"
    items = []
    for raw in data.get("data") or []:
        if isinstance(raw, dict):
            m = _normalizar_manga(raw, idioma_ui=idioma_ui)
            if m:
                items.append(m)
    return _filtrar_sfw_extra(items), None


def buscar_mangadex(
    consulta: str,
    idioma_ui: str = "es",
    limite: int = 12,
    filtro_explicito: bool = True,
) -> Tuple[List[Dict[str, Any]], Optional[str]]:
    from backend.estudio import biblioteca_apis

    q_clean = str(consulta or "").strip()
    if not q_clean:
        return [], None
    params: List[Tuple[str, Any]] = [
        ("title", q_clean),
        ("limit", max(1, min(int(limite or 12), 25))),
        ("order[relevance]", "desc"),
        ("contentRating[]", "safe"),
        ("includes[]", "cover_art"),
        ("includes[]", "author"),
    ]
    if not filtro_explicito:
        params.append(("contentRating[]", "suggestive"))
        params.append(("contentRating[]", "erotica"))
    for tag_id in _MANGADEX_EXCLUDED_TAGS:
        params.append(("excludedTags[]", tag_id))
    data, err = _get_json(f"{MANGADEX_BASE}/manga", params=params)
    if err or not data:
        return [], f"mangadex: {err}" if err else "mangadex: sin datos"
    items = []
    for raw in data.get("data") or []:
        if isinstance(raw, dict):
            m = _normalizar_manga(raw, idioma_ui=idioma_ui)
            if m:
                items.append(m)
    return biblioteca_apis.filtrar_contenido_biblioteca(items, filtro_explicito=filtro_explicito), None


def _normalizar_capitulo_mangadex(raw: Dict[str, Any]) -> Optional[Dict[str, Any]]:
    if not isinstance(raw, dict):
        return None
    cid = str(raw.get("id") or "").strip()
    if not _UUID_RE.match(cid):
        return None
    attrs = raw.get("attributes") or {}
    ext_url = str(attrs.get("externalUrl") or "").strip()
    paginas = int(attrs.get("pages") or 0)
    return {
        "id": cid,
        "capitulo": str(attrs.get("chapter") or "").strip(),
        "volumen": str(attrs.get("volume") or "").strip(),
        "titulo": str(attrs.get("title") or "").strip(),
        "idioma": str(attrs.get("translatedLanguage") or "").strip().lower(),
        "paginas": paginas,
        "es_externo": bool(ext_url) or paginas == 0,
        "url_externa": ext_url or f"https://mangadex.org/chapter/{cid}",
    }


def _consultar_feed_descargable_mangadex(
    mid: str,
    idioma_filtro: str = "",
    limite: int = 100,
) -> Tuple[List[Dict[str, Any]], Optional[str]]:
    params: List[Tuple[str, Any]] = [
        ("limit", limite),
        ("order[chapter]", "asc"),
        ("includeExternalUrl", 0),
        ("includeEmptyPages", 0),
        ("contentRating[]", "safe"),
        ("contentRating[]", "suggestive"),
        ("contentRating[]", "erotica"),
    ]
    filtro = str(idioma_filtro or "").strip().lower()
    if filtro and filtro != "todos" and _LANG_CODE_RE.match(filtro):
        params.append(("translatedLanguage[]", filtro))

    data, err = _get_json(f"{MANGADEX_BASE}/manga/{mid}/feed", params=params)
    if err or not data:
        return [], f"mangadex: {err}" if err else "mangadex: sin capítulos"

    capitulos: List[Dict[str, Any]] = []
    for raw in data.get("data") or []:
        cap = _normalizar_capitulo_mangadex(raw)
        if cap and not cap["es_externo"]:
            capitulos.append(cap)
    return capitulos, None


def obtener_idiomas_disponibles_mangadex(manga_id: str, idioma_ui: str = "es") -> List[str]:
    mid = str(manga_id or "").replace("mangadex:", "").strip()
    if not _UUID_RE.match(mid):
        return []
    capitulos, err = _consultar_feed_descargable_mangadex(mid, idioma_filtro="", limite=500)
    if err or not capitulos:
        return []
    return _ordenar_idiomas_mangadex(
        [cap["idioma"] for cap in capitulos if cap.get("idioma")],
        idioma_ui=idioma_ui,
    )


def obtener_capitulos_mangadex(
    manga_id: str,
    idioma_ui: str = "es",
    idioma_filtro: str = "",
) -> Tuple[List[Dict[str, Any]], Optional[str]]:
    mid = str(manga_id or "").replace("mangadex:", "").strip()
    if not _UUID_RE.match(mid):
        return [], "ID de manga inválido"

    filtro = str(idioma_filtro or "").strip().lower()
    if filtro == "todos":
        return _consultar_feed_descargable_mangadex(mid, idioma_filtro="", limite=500)
    if filtro and _LANG_CODE_RE.match(filtro):
        return _consultar_feed_descargable_mangadex(mid, idioma_filtro=filtro, limite=100)

    params: List[Tuple[str, Any]] = [
        ("limit", 100),
        ("order[chapter]", "asc"),
        ("includeExternalUrl", 0),
        ("includeEmptyPages", 0),
        ("contentRating[]", "safe"),
        ("contentRating[]", "suggestive"),
        ("contentRating[]", "erotica"),
    ]
    for lang in _idiomas_mangadex_para_ui(idioma_ui):
        params.append(("translatedLanguage[]", lang))

    data, err = _get_json(f"{MANGADEX_BASE}/manga/{mid}/feed", params=params)
    if err or not data:
        return [], f"mangadex: {err}" if err else "mangadex: sin capítulos"

    capitulos: List[Dict[str, Any]] = []
    for raw in data.get("data") or []:
        cap = _normalizar_capitulo_mangadex(raw)
        if cap and not cap["es_externo"]:
            capitulos.append(cap)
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
