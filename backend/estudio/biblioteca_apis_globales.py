# LiraLoud
# Copyright 2026 José Pablo González Macías
# Licensed under the Apache License, Version 2.0

"""Adaptadores de APIs legales multilingües para Biblioteca (Wikisource, Standard Ebooks y arXiv)."""

import re
from typing import Any, Dict, List, Optional, Tuple
from urllib.parse import quote
import xml.etree.ElementTree as ET

import requests

USER_AGENT = "LiraLoud/3.0 (https://liraloud.app; biblioteca-reader)"
TIMEOUT_SEGUNDOS = 10
_HEADERS_JSON = {"User-Agent": USER_AGENT, "Accept": "application/json"}
_HEADERS_XML = {"User-Agent": USER_AGENT, "Accept": "application/atom+xml, application/xml, text/xml"}

_IDIOMAS_WIKISOURCE = {"es", "en", "pt", "fr", "de", "ru", "ar", "hi", "bn", "zh"}
STANDARD_EBOOKS_NEW_RELEASES = "https://standardebooks.org/feeds/atom/new-releases"
ARXIV_API_URL = "https://export.arxiv.org/api/query"
EUROPEPMC_SEARCH_URL = "https://www.ebi.ac.uk/europepmc/webservices/rest/search"
OPENALEX_WORKS_URL = "https://api.openalex.org/works"

HOSTS_PDF_ACADEMICOS_PERMITIDOS = (
    "europepmc.org",
    "pmc.ncbi.nlm.nih.gov",
    "ncbi.nlm.nih.gov",
    "cdn.ncbi.nlm.nih.gov",
    "ftp.ncbi.nlm.nih.gov",
    "scielo.org",
    "scielo.br",
    "scielo.org.mx",
    "scielo.org.co",
    "scielo.cl",
    "scielo.org.ar",
    "scielo.isciii.es",
    "scielo.pt",
    "nature.com",
    "springer.com",
    "static-content.springer.com",
    "download.springer.com",
    "springeropen.com",
    "biomedcentral.com",
    "jstage.jst.go.jp",
    "mdpi.com",
    "mdpi-res.com",
    "plos.org",
    "journals.plos.org",
    "frontiersin.org",
    "sciopen.com",
    "biorxiv.org",
    "medrxiv.org",
    "openalex.org",
    "doi.org",
)

_PMCID_RE = re.compile(r"^PMC\d+$")
_MAPA_IDIOMA_ISO3_A_ISO2 = {
    "eng": "en",
    "spa": "es",
    "por": "pt",
    "fre": "fr",
    "fra": "fr",
    "ger": "de",
    "deu": "de",
    "jpn": "ja",
    "chi": "zh",
    "zho": "zh",
    "kor": "ko",
    "rus": "ru",
    "ara": "ar",
    "ita": "it",
    "hin": "hi",
    "ben": "bn",
}

_ATOM_NS = {
    "a": "http://www.w3.org/2005/Atom",
    "m": "http://search.yahoo.com/mrss/",
}
_HTML_TAG_RE = re.compile(r"<[^>]+>")


def _limpiar_html(texto: str) -> str:
    sin_tags = _HTML_TAG_RE.sub(" ", str(texto or ""))
    return re.sub(r"\s+", " ", sin_tags).strip()


def _get_texto(
    url: str,
    params: Any = None,
    headers: Optional[Dict[str, str]] = None,
) -> Tuple[Optional[str], Optional[str]]:
    ultimo_error: Optional[str] = None
    hdrs = headers or _HEADERS_XML
    for intento in range(2):
        try:
            resp = requests.get(url, params=params, headers=hdrs, timeout=TIMEOUT_SEGUNDOS)
            if resp.status_code >= 400:
                return None, f"HTTP {resp.status_code} en {url}"
            return resp.text, None
        except (requests.Timeout, requests.ConnectionError) as exc:
            ultimo_error = f"{type(exc).__name__}: {exc}"
            if intento == 0:
                continue
        except requests.RequestException as exc:
            return None, f"{type(exc).__name__}: {exc}"
    return None, ultimo_error or f"Error de red en {url}"


def _get_json(url: str, params: Any = None) -> Tuple[Optional[Dict[str, Any]], Optional[str]]:
    ultimo_error: Optional[str] = None
    for intento in range(2):
        try:
            resp = requests.get(url, params=params, headers=_HEADERS_JSON, timeout=TIMEOUT_SEGUNDOS)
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


def _idioma_wikisource(idioma: str) -> str:
    lang = str(idioma or "es").strip().lower()[:2]
    return lang if lang in _IDIOMAS_WIKISOURCE else "es"


def normalizar_item_wikisource(raw: Dict[str, Any], lang: str) -> Optional[Dict[str, Any]]:
    pageid = raw.get("pageid")
    titulo = str(raw.get("title") or "").strip()
    if not pageid or not titulo:
        return None
    slug = quote(titulo.replace(" ", "_"), safe=":/(),-._")
    sinopsis = _limpiar_html(raw.get("snippet") or "")[:360]
    return {
        "id": f"wikisource:{lang}:{pageid}",
        "fuente": "wikisource",
        "categoria": "libro",
        "titulo": titulo,
        "autores": ["Wikisource"],
        "idiomas": [lang],
        "temas": ["Dominio público", "Wikisource"],
        "portada_url": "",
        "sinopsis": sinopsis,
        "anio": None,
        "descargas": int(raw.get("wordcount") or 0),
        "leible_en_app": True,
        "formato_descarga": "epub",
        "url_descarga": f"https://ws-export.wmcloud.org/?lang={lang}&format=epub&page={slug}",
        "url_externa": f"https://{lang}.wikisource.org/wiki/{slug}",
        "ruta_local": "",
        "ultima_pagina": 0,
        "es_favorito": False,
        "en_leidos": False,
    }


def buscar_wikisource(
    consulta: str,
    idioma: str = "es",
    limite: int = 8,
    filtro_explicito: bool = True,
) -> Tuple[List[Dict[str, Any]], Optional[str]]:
    from backend.estudio import biblioteca_apis

    q_clean = str(consulta or "").strip()
    if not q_clean:
        return [], None
    lang = _idioma_wikisource(idioma)
    url = f"https://{lang}.wikisource.org/w/api.php"
    params = {
        "action": "query",
        "list": "search",
        "srsearch": q_clean,
        "srnamespace": 0,
        "srlimit": max(1, min(int(limite or 8), 20)),
        "format": "json",
    }
    data, err = _get_json(url, params=params)
    if err or not data:
        return [], f"wikisource({lang}): {err}" if err else f"wikisource({lang}): sin datos"

    hits = ((data.get("query") or {}).get("search")) or []
    raiz: List[Dict[str, Any]] = []
    subpaginas: List[Dict[str, Any]] = []
    for raw in hits:
        if not isinstance(raw, dict):
            continue
        item = normalizar_item_wikisource(raw, lang)
        if not item:
            continue
        if "/" in item["titulo"]:
            subpaginas.append(item)
        else:
            raiz.append(item)
    combinados = (raiz + subpaginas)[: max(1, min(int(limite or 8), 20))]
    return biblioteca_apis.filtrar_contenido_biblioteca(combinados, filtro_explicito=filtro_explicito), None


def parsear_atom_standardebooks(xml_text: str) -> List[Dict[str, Any]]:
    try:
        root = ET.fromstring(xml_text)
    except ET.ParseError:
        return []

    salida: List[Dict[str, Any]] = []
    for entry in root.findall("a:entry", _ATOM_NS):
        entry_id = str(entry.findtext("a:id", default="", namespaces=_ATOM_NS) or "").strip()
        titulo = str(entry.findtext("a:title", default="", namespaces=_ATOM_NS) or "").strip()
        if not titulo:
            continue

        autores = [
            str(a.findtext("a:name", default="", namespaces=_ATOM_NS) or "").strip()
            for a in entry.findall("a:author", _ATOM_NS)
        ]
        autores = [a for a in autores if a] or ["Standard Ebooks"]

        temas = [
            str(c.attrib.get("term") or c.attrib.get("label") or "").strip()
            for c in entry.findall("a:category", _ATOM_NS)
        ]
        temas = [t for t in temas if t][:8] or ["Classics"]

        sinopsis = _limpiar_html(entry.findtext("a:summary", default="", namespaces=_ATOM_NS) or "")[:400]
        url_epub = ""
        url_externa = ""
        for link in entry.findall("a:link", _ATOM_NS):
            rel = str(link.attrib.get("rel") or "")
            ltype = str(link.attrib.get("type") or "")
            href = str(link.attrib.get("href") or "").strip()
            if not href.startswith("https://"):
                continue
            if rel == "alternate" and not url_externa:
                url_externa = href
            elif rel == "enclosure" and ltype == "application/epub+zip" and not url_epub:
                if "_advanced.epub" not in href:
                    url_epub = href

        thumb = entry.find("m:thumbnail", _ATOM_NS)
        portada = str(thumb.attrib.get("url") or "").strip() if thumb is not None else ""
        if portada and not portada.startswith("https://"):
            portada = ""

        slug = entry_id.rstrip("/").split("/")[-1] if entry_id else re.sub(r"[^a-z0-9]+", "-", titulo.lower()).strip("-")
        salida.append({
            "id": f"standardebooks:{slug}",
            "fuente": "standardebooks",
            "categoria": "libro",
            "titulo": titulo,
            "autores": autores,
            "idiomas": ["en"],
            "temas": temas,
            "portada_url": portada,
            "sinopsis": sinopsis,
            "anio": None,
            "descargas": 0,
            "leible_en_app": bool(url_epub),
            "formato_descarga": "epub" if url_epub else "",
            "url_descarga": url_epub,
            "url_externa": url_externa or entry_id,
            "ruta_local": "",
            "ultima_pagina": 0,
            "es_favorito": False,
            "en_leidos": False,
        })
    return salida


def obtener_standardebooks_recientes(
    limite: int = 14,
    filtro_explicito: bool = True,
) -> Tuple[List[Dict[str, Any]], Optional[str]]:
    from backend.estudio import biblioteca_apis

    xml_text, err = _get_texto(STANDARD_EBOOKS_NEW_RELEASES, headers=_HEADERS_XML)
    if err or not xml_text:
        return [], f"standardebooks: {err}" if err else "standardebooks: sin datos"
    items = parsear_atom_standardebooks(xml_text)
    filtrados = biblioteca_apis.filtrar_contenido_biblioteca(items, filtro_explicito=filtro_explicito)
    return filtrados[: max(1, min(int(limite or 14), 30))], None


def buscar_standardebooks(
    consulta: str,
    limite: int = 8,
    filtro_explicito: bool = True,
) -> Tuple[List[Dict[str, Any]], Optional[str]]:
    q_low = str(consulta or "").strip().lower()
    if not q_low:
        return [], None
    items, err = obtener_standardebooks_recientes(limite=30, filtro_explicito=filtro_explicito)
    if err:
        return [], err
    coincidencias = [
        b for b in items
        if q_low in b["titulo"].lower()
        or any(q_low in a.lower() for a in b["autores"])
        or any(q_low in t.lower() for t in b["temas"])
        or q_low in b["sinopsis"].lower()
    ]
    return coincidencias[: max(1, min(int(limite or 8), 20))], None


def parsear_atom_arxiv(xml_text: str) -> List[Dict[str, Any]]:
    try:
        root = ET.fromstring(xml_text)
    except ET.ParseError:
        return []

    salida: List[Dict[str, Any]] = []
    for entry in root.findall("a:entry", _ATOM_NS):
        raw_id = str(entry.findtext("a:id", default="", namespaces=_ATOM_NS) or "").strip()
        titulo = re.sub(r"\s+", " ", str(entry.findtext("a:title", default="", namespaces=_ATOM_NS) or "")).strip()
        if not raw_id or not titulo:
            continue

        arxiv_id = raw_id.rstrip("/").split("/abs/")[-1].strip()
        if not arxiv_id or "/" in arxiv_id and len(arxiv_id) > 64:
            arxiv_id = raw_id.rstrip("/").split("/")[-1].strip()
        if not arxiv_id:
            continue

        autores = [
            str(a.findtext("a:name", default="", namespaces=_ATOM_NS) or "").strip()
            for a in entry.findall("a:author", _ATOM_NS)
        ]
        autores = [a for a in autores if a][:6] or ["arXiv"]

        temas = [
            str(c.attrib.get("term") or "").strip()
            for c in entry.findall("a:category", _ATOM_NS)
        ]
        temas = [t for t in temas if t][:6] or ["Science"]

        sinopsis = re.sub(r"\s+", " ", str(entry.findtext("a:summary", default="", namespaces=_ATOM_NS) or "")).strip()[:400]
        published = str(entry.findtext("a:published", default="", namespaces=_ATOM_NS) or "").strip()
        anio = None
        if len(published) >= 4 and published[:4].isdigit():
            anio = int(published[:4])

        url_pdf = f"https://arxiv.org/pdf/{quote(arxiv_id, safe='/.-_')}.pdf"
        url_abs = f"https://arxiv.org/abs/{quote(arxiv_id, safe='/.-_')}"
        salida.append({
            "id": f"arxiv:{arxiv_id}",
            "fuente": "arxiv",
            "categoria": "libro",
            "titulo": titulo,
            "autores": autores,
            "idiomas": ["en"],
            "temas": ["Science"] + [t for t in temas if t != "Science"],
            "portada_url": "",
            "sinopsis": sinopsis,
            "anio": anio,
            "descargas": 0,
            "leible_en_app": True,
            "formato_descarga": "pdf",
            "url_descarga": url_pdf,
            "url_externa": url_abs,
            "ruta_local": "",
            "ultima_pagina": 0,
            "es_favorito": False,
            "en_leidos": False,
        })
    return salida


def obtener_ciencia_arxiv(
    limite: int = 10,
    filtro_explicito: bool = True,
) -> Tuple[List[Dict[str, Any]], Optional[str]]:
    from backend.estudio import biblioteca_apis

    params = {
        "search_query": "cat:physics.pop-ph OR cat:astro-ph OR cat:q-bio",
        "start": 0,
        "max_results": max(1, min(int(limite or 10), 20)),
        "sortBy": "submittedDate",
        "sortOrder": "descending",
    }
    xml_text, err = _get_texto(ARXIV_API_URL, params=params, headers=_HEADERS_XML)
    if err or not xml_text:
        return [], f"arxiv: {err}" if err else "arxiv: sin datos"
    items = parsear_atom_arxiv(xml_text)
    return biblioteca_apis.filtrar_contenido_biblioteca(items, filtro_explicito=filtro_explicito), None



def buscar_arxiv(
    consulta: str,
    limite: int = 6,
    filtro_explicito: bool = True,
) -> Tuple[List[Dict[str, Any]], Optional[str]]:
    from backend.estudio import biblioteca_apis

    q_clean = re.sub(r'["\\]+', " ", str(consulta or "")).strip()
    if not q_clean:
        return [], None
    params = {
        "search_query": f"all:{q_clean}",
        "start": 0,
        "max_results": max(1, min(int(limite or 6), 15)),
        "sortBy": "relevance",
        "sortOrder": "descending",
    }
    xml_text, err = _get_texto(ARXIV_API_URL, params=params, headers=_HEADERS_XML)
    if err or not xml_text:
        return [], f"arxiv: {err}" if err else "arxiv: sin datos"
    items = parsear_atom_arxiv(xml_text)
    return biblioteca_apis.filtrar_contenido_biblioteca(items, filtro_explicito=filtro_explicito), None


def _host_academico_permitido(url: str) -> bool:
    from urllib.parse import urlparse

    url_str = str(url or "").strip()
    if not url_str.startswith("https://"):
        return False
    host = (urlparse(url_str).hostname or "").lower()
    if not host:
        return False
    return any(host == dom or host.endswith("." + dom) for dom in HOSTS_PDF_ACADEMICOS_PERMITIDOS)


def _normalizar_idioma_academico(raw_lang: Any) -> str:
    code = str(raw_lang or "").strip().lower()
    if not code:
        return "en"
    if code in _MAPA_IDIOMA_ISO3_A_ISO2:
        return _MAPA_IDIOMA_ISO3_A_ISO2[code]
    if len(code) >= 2 and code[:2].isalpha():
        return code[:2]
    return "en"


def normalizar_articulo_europepmc(raw: Dict[str, Any]) -> Optional[Dict[str, Any]]:
    if not isinstance(raw, dict):
        return None
    pmcid = str(raw.get("pmcid") or "").strip().upper()
    titulo = re.sub(r"\s+", " ", str(raw.get("title") or "")).strip().rstrip(".")
    if not _PMCID_RE.match(pmcid) or not titulo:
        return None

    autores_raw = str(raw.get("authorString") or "").strip().rstrip(".")
    autores = [a.strip() for a in autores_raw.split(",") if a.strip()][:6] or ["Europe PMC"]
    revista = str(raw.get("journalTitle") or "").strip()
    temas = ["Medicine", "Science"]
    if revista and revista not in temas:
        temas.append(revista)

    anio = None
    pub_year = str(raw.get("pubYear") or "").strip()
    if pub_year.isdigit():
        anio = int(pub_year)

    sinopsis = re.sub(r"<[^>]+>", " ", str(raw.get("abstractText") or ""))
    sinopsis = re.sub(r"\s+", " ", sinopsis).strip()[:400]
    idioma = _normalizar_idioma_academico(raw.get("language"))

    url_pdf = f"https://europepmc.org/backend/ptpmcrender.fcgi?accid={pmcid}&blobtype=pdf"
    url_ext = f"https://europepmc.org/article/PMC/{pmcid}"

    return {
        "id": f"europepmc:{pmcid}",
        "fuente": "europepmc",
        "categoria": "libro",
        "titulo": titulo,
        "autores": autores,
        "idiomas": [idioma],
        "temas": temas[:6],
        "portada_url": "",
        "sinopsis": sinopsis,
        "anio": anio,
        "descargas": int(raw.get("citedByCount") or 0),
        "leible_en_app": True,
        "formato_descarga": "pdf",
        "url_descarga": url_pdf,
        "url_externa": url_ext,
        "ruta_local": "",
        "ultima_pagina": 0,
        "es_favorito": False,
        "en_leidos": False,
    }


def obtener_medicina_europepmc(
    limite: int = 8,
    filtro_explicito: bool = True,
) -> Tuple[List[Dict[str, Any]], Optional[str]]:
    from backend.estudio import biblioteca_apis

    params = {
        "query": 'OPEN_ACCESS:Y AND HAS_PDF:Y AND (PUB_TYPE:"Review" OR PUB_TYPE:"Journal Article")',
        "format": "json",
        "resultType": "core",
        "pageSize": max(1, min(int(limite or 8), 20)),
        "sort": "CITED desc",
    }
    data, err = _get_json(EUROPEPMC_SEARCH_URL, params=params)
    if err or not data:
        return [], f"europepmc: {err}" if err else "europepmc: sin datos"
    resultados = (data.get("resultList") or {}).get("result") or []
    items = [
        item
        for raw in resultados
        if (item := normalizar_articulo_europepmc(raw)) is not None
    ]
    return biblioteca_apis.filtrar_contenido_biblioteca(items, filtro_explicito=filtro_explicito), None


def buscar_europepmc(
    consulta: str,
    limite: int = 6,
    filtro_explicito: bool = True,
) -> Tuple[List[Dict[str, Any]], Optional[str]]:
    from backend.estudio import biblioteca_apis

    q_clean = re.sub(r'["\\]+', " ", str(consulta or "")).strip()
    if not q_clean:
        return [], None
    params = {
        "query": f"({q_clean}) AND OPEN_ACCESS:Y AND HAS_PDF:Y",
        "format": "json",
        "resultType": "core",
        "pageSize": max(1, min(int(limite or 6), 15)),
    }
    data, err = _get_json(EUROPEPMC_SEARCH_URL, params=params)
    if err or not data:
        return [], f"europepmc: {err}" if err else "europepmc: sin datos"
    resultados = (data.get("resultList") or {}).get("result") or []
    items = [
        item
        for raw in resultados
        if (item := normalizar_articulo_europepmc(raw)) is not None
    ]
    return biblioteca_apis.filtrar_contenido_biblioteca(items, filtro_explicito=filtro_explicito), None


def _reconstruir_abstract_openalex(inverted_index: Any, max_chars: int = 400) -> str:
    if not isinstance(inverted_index, dict) or not inverted_index:
        return ""
    posiciones: List[Tuple[int, str]] = []
    for palabra, idxs in inverted_index.items():
        if not isinstance(idxs, list):
            continue
        for pos in idxs:
            if isinstance(pos, int) and pos < 120:
                posiciones.append((pos, str(palabra)))
    posiciones.sort(key=lambda x: x[0])
    texto = " ".join(p for _, p in posiciones)
    return re.sub(r"\s+", " ", texto).strip()[:max_chars]


def _detectar_fuente_openalex(pdf_url: str, landing_url: str, nombre_revista: str) -> str:
    combinado = f"{pdf_url} {landing_url} {nombre_revista}".lower()
    if "scielo." in combinado or "scielo" in nombre_revista.lower():
        return "scielo"
    if "nature.com" in combinado:
        return "nature_oa"
    if "jstage.jst.go.jp" in combinado:
        return "jstage"
    return "openalex"


def normalizar_obra_openalex(raw: Dict[str, Any]) -> Optional[Dict[str, Any]]:
    if not isinstance(raw, dict):
        return None
    raw_id = str(raw.get("id") or "").strip()
    work_id = raw_id.rstrip("/").split("/")[-1]
    titulo = re.sub(r"\s+", " ", str(raw.get("display_name") or raw.get("title") or "")).strip()
    if not work_id or not titulo:
        return None

    best_oa = raw.get("best_oa_location") or {}
    primary = raw.get("primary_location") or {}
    pdf_url = str(best_oa.get("pdf_url") or primary.get("pdf_url") or "").strip()
    landing_url = str(
        best_oa.get("landing_page_url")
        or primary.get("landing_page_url")
        or raw.get("doi")
        or raw_id
    ).strip()
    source_obj = best_oa.get("source") or primary.get("source") or {}
    nombre_revista = str(source_obj.get("display_name") or "").strip()

    fuente = _detectar_fuente_openalex(pdf_url, landing_url, nombre_revista)
    descargable = _host_academico_permitido(pdf_url)
    url_externa = landing_url if _host_academico_permitido(landing_url) else (raw_id if raw_id.startswith("https://") else "")

    autores: List[str] = []
    for auth in (raw.get("authorships") or [])[:6]:
        if isinstance(auth, dict):
            nombre = str((auth.get("author") or {}).get("display_name") or "").strip()
            if nombre:
                autores.append(nombre)

    temas: List[str] = ["Science"]
    if nombre_revista:
        temas.append(nombre_revista)
    for concept in (raw.get("concepts") or [])[:4]:
        if isinstance(concept, dict):
            cname = str(concept.get("display_name") or "").strip()
            if cname and cname not in temas:
                temas.append(cname)

    idioma = _normalizar_idioma_academico(raw.get("language"))
    anio = raw.get("publication_year")
    anio_int = int(anio) if isinstance(anio, int) or (isinstance(anio, str) and anio.isdigit()) else None
    sinopsis = _reconstruir_abstract_openalex(raw.get("abstract_inverted_index"))

    return {
        "id": f"{fuente}:{work_id}",
        "fuente": fuente,
        "categoria": "libro",
        "titulo": titulo,
        "autores": autores or [nombre_revista or "OpenAlex"],
        "idiomas": [idioma],
        "temas": temas[:6],
        "portada_url": "",
        "sinopsis": sinopsis,
        "anio": anio_int,
        "descargas": int(raw.get("cited_by_count") or 0),
        "leible_en_app": descargable,
        "formato_descarga": "pdf" if descargable else "externo",
        "url_descarga": pdf_url if descargable else "",
        "url_externa": url_externa,
        "ruta_local": "",
        "ultima_pagina": 0,
        "es_favorito": False,
        "en_leidos": False,
    }


_HOSTS_PDF_DIRECTO_CONFIABLE = (
    "arxiv.org",
    "scielo.org",
    "scielo.br",
    "scielo.org.mx",
    "scielo.org.co",
    "scielo.cl",
    "scielo.org.ar",
    "scielo.isciii.es",
    "scielo.pt",
    "nature.com",
    "static-content.springer.com",
    "springeropen.com",
    "biomedcentral.com",
    "journals.plos.org",
    "plos.org",
    "jstage.jst.go.jp",
    "biorxiv.org",
    "medrxiv.org",
)


def _prioridad_pdf_academico(item: Dict[str, Any]) -> int:
    from urllib.parse import urlparse

    if not item.get("leible_en_app") or not item.get("url_descarga"):
        return 4
    fuente = str(item.get("fuente") or "").strip().lower()
    if fuente == "europepmc":
        return 3
    if fuente == "scielo":
        return 1
    host = (urlparse(str(item.get("url_descarga") or "")).hostname or "").lower()
    if any(host == dom or host.endswith("." + dom) for dom in _HOSTS_PDF_DIRECTO_CONFIABLE):
        return 0
    return 2


def _consultar_openalex(
    params: Dict[str, Any],
    filtro_explicito: bool = True,
) -> Tuple[List[Dict[str, Any]], Optional[str]]:
    from backend.estudio import biblioteca_apis

    data, err = _get_json(OPENALEX_WORKS_URL, params=params)
    if err or not data:
        return [], f"openalex: {err}" if err else "openalex: sin datos"
    items = [
        item
        for raw in (data.get("results") or [])
        if (item := normalizar_obra_openalex(raw)) is not None
    ]
    items.sort(key=_prioridad_pdf_academico)
    return biblioteca_apis.filtrar_contenido_biblioteca(items, filtro_explicito=filtro_explicito), None


def obtener_revistas_openalex(
    idioma_ui: str = "es",
    limite: int = 12,
    filtro_explicito: bool = True,
    pagina: int = 1,
) -> Tuple[List[Dict[str, Any]], Optional[str]]:
    lang = _normalizar_idioma_academico(idioma_ui)
    idiomas_filtro = "|".join(dict.fromkeys([lang, "en", "es", "pt", "ja", "zh"]))
    params = {
        "filter": f"is_oa:true,open_access.oa_status:gold|diamond|green,has_pdf_url:true,type:article,language:{idiomas_filtro},publication_year:>2020",
        "sort": "cited_by_count:desc",
        "per-page": max(1, min(int(limite or 12), 25)),
        "page": max(1, int(pagina or 1)),
    }
    return _consultar_openalex(params, filtro_explicito=filtro_explicito)


def obtener_ciencia_internacional_openalex(
    limite: int = 12,
    filtro_explicito: bool = True,
    pagina: int = 1,
) -> Tuple[List[Dict[str, Any]], Optional[str]]:
    params = {
        "filter": "is_oa:true,open_access.oa_status:gold|diamond|green,has_pdf_url:true,type:article,language:ja|zh|es|pt|fr|de,publication_year:>2019",
        "sort": "cited_by_count:desc",
        "per-page": max(1, min(int(limite or 12), 25)),
        "page": max(1, int(pagina or 1)),
    }
    return _consultar_openalex(params, filtro_explicito=filtro_explicito)


def buscar_openalex(
    consulta: str,
    idioma: str = "",
    limite: int = 8,
    filtro_explicito: bool = True,
) -> Tuple[List[Dict[str, Any]], Optional[str]]:
    q_clean = str(consulta or "").strip()
    if not q_clean:
        return [], None
    filtro = "is_oa:true,has_pdf_url:true"
    params = {
        "search": q_clean,
        "filter": filtro,
        "per-page": max(1, min(int(limite or 8), 20)),
    }
    return _consultar_openalex(params, filtro_explicito=filtro_explicito)
