import os
import re
import struct
import sys
import threading
import fitz

from backend.core.estado_global import estado_app
from .comun import (
    FUENTES_ESTANDAR,
    _MAPA_BASE14_FAMILIA,
    EQUIVALENCIAS_METRICAS as _EQUIVALENCIAS_METRICAS_BASE,
    FLAG_ITALICO,
    FLAG_SERIF,
    FLAG_MONO,
    FLAG_NEGRITA,
)

# Catálogo expandido de equivalencias métricas para Office, web y tipografía académica
EQUIVALENCIAS_METRICAS = dict(_EQUIVALENCIAS_METRICAS_BASE)
EQUIVALENCIAS_METRICAS.update({
    "aptos": ["inter", "segoe ui", "carlito", "arimo", "liberation sans", "arial", "dejavu sans"],
    "arial": ["arimo", "liberation sans", "helvetica", "inter", "dejavu sans"],
    "helvetica": ["arimo", "liberation sans", "arial", "inter", "dejavu sans"],
    "helv": ["arimo", "liberation sans", "arial", "inter", "dejavu sans"],
    "timesnewroman": ["tinos", "liberation serif", "eb garamond", "crimson pro", "dejavu serif"],
    "times": ["tinos", "liberation serif", "eb garamond", "crimson pro", "dejavu serif"],
    "tiro": ["tinos", "liberation serif", "eb garamond", "crimson pro", "dejavu serif"],
    "couriernew": ["cousine", "liberation mono", "roboto mono", "dejavu sans mono"],
    "courier": ["cousine", "liberation mono", "roboto mono", "dejavu sans mono"],
    "cour": ["cousine", "liberation mono", "roboto mono", "dejavu sans mono"],
    "georgia": ["gelasio", "lora", "merriweather", "liberation serif", "tinos"],
    "calibri": ["carlito", "inter", "open sans", "liberation sans"],
    "cambria": ["caladea", "source serif 4", "lora", "liberation serif"],
    "comic sans ms": ["comic neue", "nunito", "caveat"],
    "comicsans": ["comic neue", "nunito", "caveat"],
    "comicsansms": ["comic neue", "nunito", "caveat"],
    "impact": ["anton", "oswald", "barlow condensed"],
    "verdana": ["open sans", "dejavu sans", "noto sans", "arimo"],
    "trebuchet ms": ["fira sans", "cabin", "source sans 3", "open sans"],
    "trebuchet": ["fira sans", "cabin", "source sans 3", "open sans"],
    "trebuchetms": ["fira sans", "cabin", "source sans 3", "open sans"],
    "minion": ["crimson pro", "eb garamond", "source serif 4", "tinos"],
    "minion pro": ["crimson pro", "eb garamond", "source serif 4", "tinos"],
    "minionpro": ["crimson pro", "eb garamond", "source serif 4", "tinos"],
    "myriad": ["source sans 3", "pt sans", "open sans", "inter"],
    "myriad pro": ["source sans 3", "pt sans", "open sans", "inter"],
    "myriadpro": ["source sans 3", "pt sans", "open sans", "inter"],
    "garamond": ["eb garamond", "crimson pro", "lora", "tinos"],
    "palatino": ["eb garamond", "spectral", "lora", "libre baskerville"],
    "book antiqua": ["eb garamond", "spectral", "lora", "libre baskerville"],
    "bookantiqua": ["eb garamond", "spectral", "lora", "libre baskerville"],
    "futura": ["montserrat", "nunito", "dm sans", "poppins"],
    "avenir": ["montserrat", "nunito", "dm sans", "poppins"],
    "frutiger": ["source sans 3", "lato", "cabin", "inter"],
    "optima": ["source sans 3", "lato", "cabin", "inter"],
    "gill sans": ["source sans 3", "lato", "cabin", "inter"],
    "gillsans": ["source sans 3", "lato", "cabin", "inter"],
    "univers": ["source sans 3", "lato", "cabin", "inter"],
    "stixtwotext": ["source serif 4", "crimson pro", "tinos", "liberation serif"],
    "stix": ["source serif 4", "crimson pro", "tinos", "liberation serif"],
    "bookman": ["libre baskerville", "bitter", "merriweather"],
    "century": ["libre baskerville", "newsreader", "tinos"],
    "century schoolbook": ["libre baskerville", "newsreader", "tinos"],
    "centuryschoolbook": ["libre baskerville", "newsreader", "tinos"],
})

_LOCK_CACHE_FUENTES = threading.RLock()
_CACHE_FUENTES_BUILTIN = {}
_CACHE_OBJETOS_FUENTE = {}
_INDICE_FUENTES_CACHE = None
_CACHE_DESCRIPTORES_PAGINA = {}

_SUFIJOS_ESTILO_RE = re.compile(
    r"(?:(?:[-_,\s]+(?:Bold\s*(?:Italic|Oblique)|"
    r"SemiBold\s*(?:Italic|Oblique)|Semibold\s*(?:Italic|Oblique)|"
    r"DemiBold\s*(?:Italic|Oblique)|ExtraBold\s*(?:Italic|Oblique)|"
    r"Light\s*(?:Italic|Oblique)|ExtraLight\s*(?:Italic|Oblique)|"
    r"Medium\s*(?:Italic|Oblique)|Thin\s*(?:Italic|Oblique)|"
    r"Heavy\s*(?:Italic|Oblique)|Black\s*(?:Italic|Oblique)|"
    r"SemiBold|Semibold|DemiBold|ExtraBold|ExtraLight|Bold|Italic|Oblique|"
    r"Regular|Light|Medium|Thin|Heavy|"
    r"ItalicMT|BoldMT|BoldItalicMT))|"
    r"(?:[-_,]+(?:Book|Roman|Normal|Plain|It|Bd|BI|BdIt)))$",
    re.IGNORECASE,
)
_SUFIJOS_TECNICOS_RE = re.compile(r"(?:PSMT|PS|MT|Std|Pro|LT|W1G|VF|Web)$")
_EXTENSIONES_FUENTE = (".ttf", ".otf", ".ttc")


def invalidar_cache_fuentes():
    """Invalida la caché en memoria de fuentes del sistema y locales para recargar nuevas descargas."""
    global _INDICE_FUENTES_CACHE
    with _LOCK_CACHE_FUENTES:
        _INDICE_FUENTES_CACHE = None
        _CACHE_OBJETOS_FUENTE.clear()
        _CACHE_DESCRIPTORES_PAGINA.clear()


def _dir_fuentes_locales():
    return os.path.join(estado_app.base_dir, "recursos", "fuentes")


def _rutas_directorios_fuentes_sistema():
    dirs = []
    if sys.platform == "win32" or os.name == "nt":
        win_dir = os.environ.get("WINDIR", r"C:\Windows")
        dirs.append(os.path.join(win_dir, "Fonts"))
        local_app = os.environ.get("LOCALAPPDATA", "")
        if local_app:
            dirs.append(os.path.join(local_app, "Microsoft", "Windows", "Fonts"))
            dirs.append(os.path.join(local_app, "Microsoft", "FontCache", "4", "CloudFonts"))
    elif sys.platform == "darwin":
        dirs.extend([
            "/System/Library/Fonts",
            "/Library/Fonts",
            os.path.expanduser("~/Library/Fonts"),
        ])
    else:
        dirs.extend([
            "/usr/share/fonts",
            "/usr/local/share/fonts",
            os.path.expanduser("~/.local/share/fonts"),
            os.path.expanduser("~/.fonts"),
        ])
    return [d for d in dirs if d and os.path.isdir(d)]


def _normalizar_familia_fuente(raw):
    """Elimina sufijos técnicos/estilo, separa CamelCase y retorna (familia_limpia, clave_norm)."""
    s = raw.split(",")[0].strip()

    # Iterativamente quitar sufijos técnicos y de estilo manteniendo MS en TrebuchetMS / ComicSansMS
    for _ in range(4):
        prev = s
        s = re.sub(r"(?:PS)?(?:-)?(?:BoldItalic|BoldOblique|Bold|Italic|Oblique|Regular)?(?:PS)?MT$", lambda m: "" if m.group(0) else "", s)
        # Re-aplicar limpieza más precisa de sufijos técnicos finales
        if s == prev:
            s = _SUFIJOS_ESTILO_RE.sub("", s).strip(" -_,")
        if s == prev:
            # Quitar sufijos técnicos sólo cuando no amputan la palabra completa
            cand = _SUFIJOS_TECNICOS_RE.sub("", s).strip(" -_,")
            if len(cand) >= 2:
                s = cand
        if s == prev:
            break

    # Caso especial: TimesNewRomanPS -> TimesNewRoman, CourierNewPS -> CourierNew
    if s.endswith("PS") and len(s) > 3:
        s = s[:-2].strip(" -_,")

    # Insertar espacios en nombres pegados CamelCase (TimesNewRoman -> Times New Roman, EBGaramond -> EB Garamond)
    if "-" in s or "_" in s:
        s = re.sub(r"\s*[-_]+\s*", " ", s)
    if " " not in s:
        s = re.sub(r"([a-z0-9])([A-Z])", r"\1 \2", s)
        s = re.sub(r"([A-Z]+)([A-Z][a-z])", r"\1 \2", s)
        # Caso especial MS PGothic -> MS PGothic (evitar M S)
        s = re.sub(r"\bMS([A-Z])", r"MS \1", s)

    s = re.sub(r"\s+", " ", s).strip() or raw
    clave_norm = re.sub(r"[^a-z0-9]", "", s.lower())
    return s, clave_norm


def _extraer_info_nombre_fuente(nombre_fuente, flags=0, descriptor=None):
    """
    Limpia prefijos de subconjunto (^[A-Z]{6}+) y sufijos técnicos/de estilo preservando
    tokens legítimos como 'MS' en 'TrebuchetMS' o 'ComicSansMS'.
    Retorna (familia_limpia, familia_norm, negrita, cursiva, es_peso_estandar).
    """
    raw = str(nombre_fuente or "").strip()
    if not raw:
        return ("Helvetica", "helvetica", bool(flags & FLAG_NEGRITA), bool(flags & FLAG_ITALICO), True)

    # Quitar escapes PDF (#20 -> ' ') y prefijo subset ^[A-Z]{6}+
    raw = raw.replace("#20", " ")
    raw = re.sub(r"^[A-Z]{6}\+", "", raw).strip()

    low_exact = raw.lower()
    if low_exact in _MAPA_BASE14_FAMILIA:
        fam_b14, b14_neg, b14_cur, _ = _MAPA_BASE14_FAMILIA[low_exact]
        neg = bool(flags & FLAG_NEGRITA) or b14_neg
        cur = bool(flags & FLAG_ITALICO) or b14_cur
        return (
            fam_b14,
            re.sub(r"[^a-z0-9]", "", fam_b14.lower()),
            neg,
            cur,
            True,
        )

    # Detectar estilo antes de limpiar sufijos
    negrita = bool(flags & FLAG_NEGRITA)
    cursiva = bool(flags & FLAG_ITALICO)

    # Detectar variantes secundarias de peso (Light/SemiBold/Medium) para priorizar Regular/Bold reales
    es_peso_estandar = True
    if re.search(
        r"(?:[-_,\s]|^)(?:light|extralight|thin|semibold|demibold|extrabold|medium|heavy|black)"
        r"(?:\s*(?:italic|oblique|it))?(?:[-_,\s]|$)",
        low_exact,
    ):
        es_peso_estandar = False

    if (
        re.search(
            r"(?:bold|semibold|demibold|extrabold|ultrabold|heavy|black|negrita|boldmt|bolditalicmt|boldoblique|"
            r"hebo|tibo|cobo|hebi|tibi|cobi)",
            low_exact,
        )
        or re.search(r"(?:[-_,\s]+(?:bd|b|sb|demi|medium))$", low_exact)
        or re.search(r"(?:-bd|-b)$", low_exact)
    ):
        negrita = True
    if (
        re.search(r"(?:italic|oblique|cursiva|bolditalicmt|boldoblique|heit|tiit|coit|hebi|tibi|cobi)", low_exact)
        or re.search(r"(?:[-_,](?:ital|it|bi|bdit))$", low_exact)
    ):
        cursiva = True

    if descriptor:
        es_regular_explicito = bool(
            low_exact in (
                "helvetica", "helvetica-oblique", "helvetica-italic",
                "times-roman", "times-italic", "timesnewromanpsmt", "timesnewromanps-italicmt",
                "courier", "courier-oblique", "courier-italic", "couriernew",
                "arial", "arialmt", "arial-italicmt",
                "calibri", "cambria", "georgia", "verdana", "tahoma",
                "trebuchetms", "comicsansms", "aptos",
            )
            or re.search(
                r"(?:[-_,\s]|^)(?:regular|roman|book|normal|light|extralight|thin)(?:[-_,\s]|$)",
                low_exact,
            )
        )
        if descriptor.get("es_negrita") and not es_regular_explicito:
            negrita = True
        if descriptor.get("es_cursiva"):
            cursiva = True

    s, clave_norm = _normalizar_familia_fuente(raw)
    return (s, clave_norm, negrita, cursiva, es_peso_estandar)


def extraer_descriptor_fuente_pdf(doc, page, nombre_fuente):
    """
    Inspecciona el objeto de fuente PDF y su /FontDescriptor para una fuente en la página,
    retornando un dict normalizado con métricas, flags y atributos booleanos seguros.
    Cacheado por (id(doc), page.number).
    """
    if doc is None or page is None or not nombre_fuente:
        return None

    doc_key = id(doc)
    page_num = getattr(page, "number", 0)
    cache_key = (doc_key, page_num)

    with _LOCK_CACHE_FUENTES:
        if cache_key in _CACHE_DESCRIPTORES_PAGINA:
            desc_map = _CACHE_DESCRIPTORES_PAGINA[cache_key]
            if nombre_fuente in desc_map:
                return desc_map[nombre_fuente]
            # También buscar por nombre normalizado o sin prefijo
            raw_base = re.sub(r"^[A-Z]{6}\+", "", str(nombre_fuente).replace("#20", " ")).strip()
            if raw_base in desc_map:
                return desc_map[raw_base]
        else:
            desc_map = {}
            _CACHE_DESCRIPTORES_PAGINA[cache_key] = desc_map

    # Escaneo e inspección de fuentes de la página
    try:
        fonts = page.get_fonts(full=True)
    except Exception:
        return None

    target_clean = re.sub(r"^[A-Z]{6}\+", "", str(nombre_fuente).replace("#20", " ")).strip().lower()

    # Primero intentar coincidencia exacta
    exact_match_info = None

    for f in fonts:
        xref = f[0]
        basefont = str(f[3] or "").replace("#20", " ").strip()
        bf_clean = re.sub(r"^[A-Z]{6}\+", "", basefont).strip().lower()
        nombre_ref = str(f[4] or "").strip().lower()

        es_exacto = (
            target_clean == bf_clean
            or target_clean == basefont.lower()
            or target_clean == nombre_ref
        )
        es_parcial = (len(target_clean) >= 3 and (target_clean in bf_clean or bf_clean in target_clean))

        try:
            obj_str = doc.xref_object(xref)
        except Exception:
            obj_str = ""

        # Localizar /FontDescriptor xref
        m_fd = re.search(r"/FontDescriptor\s+(\d+)\s+0\s+R", obj_str)
        fd_xref = int(m_fd.group(1)) if m_fd else None
        fd_obj_str = ""
        if fd_xref:
            try:
                fd_obj_str = doc.xref_object(fd_xref)
            except Exception:
                fd_obj_str = ""

        # Extraer campos numéricos de fd_obj_str
        def _get_num(tag, text):
            m = re.search(rf"/{tag}\s+(-?\d+(?:\.\d+)?)", text)
            return float(m.group(1)) if m else None

        flags_val = None
        m_fl = re.search(r"/Flags\s+(\d+)", fd_obj_str)
        if m_fl:
            flags_val = int(m_fl.group(1))

        stem_v = _get_num("StemV", fd_obj_str)
        italic_angle = _get_num("ItalicAngle", fd_obj_str)
        font_weight = _get_num("FontWeight", fd_obj_str)
        cap_height = _get_num("CapHeight", fd_obj_str)
        x_height = _get_num("XHeight", fd_obj_str)
        ascent = _get_num("Ascent", fd_obj_str)
        descent = _get_num("Descent", fd_obj_str)

        es_serif = None
        es_mono = None
        if flags_val is not None:
            # bit 0 (1) = FixedPitch / mono
            es_mono = bool(flags_val & 1)
            # bit 1 (2) = Serif
            # bit 5 (32) = Nonsymbolic
            if flags_val & 2:
                es_serif = True
            elif (flags_val & 32) and not (flags_val & 2):
                es_serif = False

        es_negrita = None
        if flags_val is not None or font_weight is not None or stem_v is not None:
            es_negrita = bool(
                (flags_val and (flags_val & 262144))  # bit 18 = ForceBold
                or (font_weight is not None and font_weight >= 600)
                or (stem_v is not None and stem_v >= 115)
            )

        es_cursiva = None
        if flags_val is not None or italic_angle is not None:
            es_cursiva = bool(
                (flags_val and (flags_val & 64))  # bit 6 = Italic
                or (italic_angle is not None and abs(italic_angle) >= 2.0)
            )

        info = {
            "flags_pdf": flags_val,
            "stem_v": stem_v,
            "italic_angle": italic_angle,
            "font_weight": font_weight,
            "cap_height": cap_height,
            "x_height": x_height,
            "ascent": ascent,
            "descent": descent,
            "es_serif": es_serif,
            "es_mono": es_mono,
            "es_negrita": es_negrita,
            "es_cursiva": es_cursiva,
        }

        with _LOCK_CACHE_FUENTES:
            desc_map[nombre_fuente] = info
            desc_map[basefont] = info
            if bf_clean:
                desc_map[bf_clean] = info

        if es_exacto:
            exact_match_info = info
            break
        elif es_parcial and exact_match_info is None:
            exact_match_info = info

    if exact_match_info is not None:
        return exact_match_info

    return desc_map.get(nombre_fuente)


def limpiar_nombre_fuente(nombre_fuente):
    """Devuelve el nombre de familia limpio y legible (sin prefijo subset ni sufijos técnicos)."""
    fam, _, _, _, _ = _extraer_info_nombre_fuente(nombre_fuente, 0)
    return fam


def normalizar_clave_familia(nombre_fuente):
    """Devuelve la clave canónica alfanumérica en minúsculas de la familia."""
    _, clave, _, _, _ = _extraer_info_nombre_fuente(nombre_fuente, 0)
    return clave


def detectar_negrita_cursiva(nombre_fuente, flags=0, descriptor=None):
    _, _, negrita, cursiva, _ = _extraer_info_nombre_fuente(nombre_fuente, flags, descriptor=descriptor)
    return negrita, cursiva


_FAMILIAS_SANS_CONOCIDAS = frozenset({
    "aptos", "calibri", "carlito", "inter", "roboto", "open sans", "lato",
    "montserrat", "poppins", "oswald", "raleway", "nunito", "work sans",
    "segoe ui", "arial", "arimo", "helvetica", "verdana", "tahoma",
    "trebuchet", "dejavu sans", "source sans", "noto sans", "pt sans",
    "fira sans", "ibm plex sans", "dm sans", "rubik", "cabin", "barlow",
    "comic sans", "comic neue", "impact", "anton", "myriad", "frutiger",
    "futura", "avenir", "gill sans", "optima", "univers", "bahnschrift",
    "candara", "corbel", "franklin gothic", "century gothic", "bierstadt",
    "grandview", "tenorite",
})

_FAMILIAS_SANS_CONOCIDAS_CLAVES = frozenset(
    re.sub(r"[^a-z0-9]", "", f) for f in _FAMILIAS_SANS_CONOCIDAS
)


def clasificar_familia(nombre_fuente, flags=0, descriptor=None):
    """Clasifica en 'mono', 'serif' o 'sans' priorizando familias conocidas y descriptor FontDescriptor."""
    fam_limpia, clave, _, _, _ = _extraer_info_nombre_fuente(nombre_fuente, flags, descriptor=descriptor)
    nombre = fam_limpia.lower()

    # 1. Monospace check
    if (
        (flags & FLAG_MONO)
        or (descriptor and descriptor.get("es_mono") is True)
        or any(k in nombre for k in ("courier", "cour", "consolas", "mono", "menlo", "lucon", "cousine", "code"))
    ):
        return "mono"

    # 2. Familias Sans conocidas que NUNCA deben ser clasificadas como serif aunque tengan FLAG_SERIF
    if clave in _FAMILIAS_SANS_CONOCIDAS_CLAVES or any(k in clave for k in _FAMILIAS_SANS_CONOCIDAS_CLAVES):
        return "sans"

    # 3. Descriptor FontDescriptor (especialmente útil para fuentes opacas AdvPS8E82 vs AdvPSA33E)
    if descriptor:
        if descriptor.get("es_serif") is False:
            return "sans"
        if descriptor.get("es_serif") is True:
            return "serif"

    # 4. Familias Sans adicionales por tokens
    if any(k in clave for k in (
        "sans", "arial", "helv", "helvetica", "calibri", "segoe", "verdana", "tahoma",
        "roboto", "lato", "montserrat", "poppins", "oswald", "raleway", "nunito",
        "worksans", "trebuchet", "comicsans", "impact", "caveat", "carlito", "arimo", "inter",
        "avenir", "futura", "gothic", "gotham",
    )):
        return "sans"

    # 5. Familias Serif conocidas por tokens
    if any(k in clave for k in (
        "serif", "times", "tiro", "georgia", "cambria", "garamond", "ebgaramond",
        "merriweather", "lora", "playfair", "baskerville", "caladea", "tinos",
        "roman", "palatino", "bookman", "bookantiqua", "schoolbook",
        "stix", "nimbusroman", "charter", "utopia", "minion",
    )):
        return "serif"

    # 6. Fallback a FLAG_SERIF
    if flags & FLAG_SERIF:
        return "serif"

    return "sans"


def _extraer_sfnt_de_ttc(ttc_bytes, indice_ttc=0):
    """Extrae un stream SFNT (TTF/OTF) independiente para una cara específica dentro de un contenedor .ttc."""
    if not ttc_bytes or len(ttc_bytes) < 12:
        raise ValueError("Contenedor TTC vacío o truncado")
    tag, _, _, num_fonts = struct.unpack_from(">4sHHI", ttc_bytes, 0)
    if tag != b"ttcf":
        return ttc_bytes
    if indice_ttc < 0 or indice_ttc >= num_fonts:
        raise IndexError(f"Índice TTC fuera de rango: {indice_ttc} (total {num_fonts})")
    offset_tabla = struct.unpack_from(">I", ttc_bytes, 12 + 4 * indice_ttc)[0]
    sfnt_hdr = ttc_bytes[offset_tabla:offset_tabla + 12]
    if len(sfnt_hdr) < 12:
        raise ValueError("Cabecera SFNT truncada en TTC")
    num_tables = struct.unpack_from(">H", sfnt_hdr, 4)[0]
    recs_off = offset_tabla + 12
    data_off = 12 + 16 * num_tables
    if recs_off + 16 * num_tables > len(ttc_bytes):
        raise ValueError("Tabla de directorios SFNT fuera de límites en TTC")
    out_recs = bytearray()
    out_data = bytearray()
    for i in range(num_tables):
        t_tag, csum, orig_off, length = struct.unpack_from(">4sIII", ttc_bytes, recs_off + i * 16)
        if orig_off + length > len(ttc_bytes):
            raise ValueError("Tabla SFNT truncada en TTC")
        new_off = data_off + len(out_data)
        out_recs.extend(struct.pack(">4sIII", t_tag, csum, new_off, length))
        out_data.extend(ttc_bytes[orig_off:orig_off + length])
        pad = (-len(out_data)) & 3
        if pad:
            out_data.extend(b"\x00" * pad)
    return sfnt_hdr + bytes(out_recs) + bytes(out_data)


def _cargar_cara_ttc_rapida(ruta, indice_ttc):
    """Carga metadatos de una cara .ttc vía MuPDF fz_new_font_from_file, con fallback a extracción SFNT."""
    mupdf_mod = getattr(fitz, "mupdf", None)
    fz_loader = getattr(mupdf_mod, "fz_new_font_from_file", None) if mupdf_mod else None
    if fz_loader is not None:
        try:
            fz_font = fz_loader(None, ruta, int(indice_ttc), 0)
            f_obj = fitz.Font.__new__(fitz.Font)
            f_obj.this = fz_font
            return f_obj
        except Exception:
            pass
    with open(ruta, "rb") as fh:
        sfnt = _extraer_sfnt_de_ttc(fh.read(), indice_ttc)
    return fitz.Font(fontbuffer=sfnt)


def _inspeccionar_caras_ttc(ruta):
    """Devuelve lista de (indice_ttc, fitz.Font) para todas las caras válidas de una colección .ttc."""
    try:
        with open(ruta, "rb") as fh:
            hdr = fh.read(12)
        if len(hdr) < 12:
            return []
        tag, _, _, num_fonts = struct.unpack_from(">4sHHI", hdr, 0)
        if tag != b"ttcf" or num_fonts <= 0 or num_fonts > 64:
            f0 = fitz.Font(fontfile=ruta)
            return [(0, f0)] if f0 else []
    except Exception:
        return []

    caras = []
    for idx in range(num_fonts):
        try:
            f_obj = _cargar_cara_ttc_rapida(ruta, idx)
            if f_obj is not None:
                caras.append((idx, f_obj))
        except Exception:
            continue
    return caras


def _cargar_objeto_fuente_ruta(ruta, indice_ttc=0):
    idx = int(indice_ttc or 0)
    cache_key = (ruta, idx)
    with _LOCK_CACHE_FUENTES:
        if cache_key in _CACHE_OBJETOS_FUENTE:
            return _CACHE_OBJETOS_FUENTE[cache_key]
    try:
        if str(ruta).lower().endswith(".ttc"):
            with open(ruta, "rb") as fh:
                raw = fh.read()
            if raw[:4] == b"ttcf":
                sfnt = _extraer_sfnt_de_ttc(raw, idx)
                f = fitz.Font(fontbuffer=sfnt)
            else:
                f = fitz.Font(fontfile=ruta)
        else:
            f = fitz.Font(fontfile=ruta)
        with _LOCK_CACHE_FUENTES:
            _CACHE_OBJETOS_FUENTE[cache_key] = f
        return f
    except Exception:
        return None


def _construir_entrada_fuente(f, ruta, fn, low, origen, prioridad_origen, indice_ttc=0):
    """Construye la entrada normalizada de catálogo para un objeto fitz.Font y retorna (entry, es_estandar)."""
    internal_name = f.name or os.path.splitext(fn)[0]
    fam_limpia, fam_norm, neg_name, cur_name, es_estandar = _extraer_info_nombre_fuente(internal_name, 0)
    if not fam_norm:
        return None, False

    negrita = bool(f.flags.get("bold", 0)) or neg_name
    cursiva = bool(f.flags.get("italic", 0)) or cur_name
    # Para variantes como "Arial Black" con bold=0, no forzar negrita por nombre
    if fam_norm.endswith("black") and not f.flags.get("bold", 0) and "bold" not in internal_name.lower():
        negrita = False

    es_ttc = 1 if low.endswith(".ttc") else 0
    # Prioridad menor = mejor: (origen local vs sistema, peso estándar vs light/semibold, ttf/otf vs ttc)
    prio = (prioridad_origen, 0 if es_estandar else 1, es_ttc)

    variante_nombre = (
        "BoldItalic" if (negrita and cursiva)
        else "Bold" if negrita
        else "Italic" if cursiva
        else "Regular"
    )
    entry = {
        "ruta": ruta,
        "indice_ttc": int(indice_ttc or 0),
        "nombre_interno": internal_name,
        "familia": fam_limpia,
        "clave": fam_norm,
        "negrita": negrita,
        "cursiva": cursiva,
        "variante": variante_nombre,
        "origen": origen,
        "prio": prio,
    }
    return entry, es_estandar


def _registrar_entrada_en_catalogo(entry, es_estandar, origen, indice_claves, familias):
    fam_limpia = entry["familia"]
    fam_norm = entry["clave"]
    variante_nombre = entry["variante"]
    prio = entry["prio"]

    key = (fam_norm, entry["negrita"], entry["cursiva"])
    prev = indice_claves.get(key)
    if prev is None or prio < prev["prio"]:
        indice_claves[key] = entry

    fam_rec = familias.setdefault(
        fam_norm,
        {"familia": fam_limpia, "clave": fam_norm, "variantes": {}, "origenes": set()},
    )
    fam_rec["origenes"].add(origen)
    # Preferir nombre de archivo/carpeta más limpio si el actual es Regular
    if variante_nombre == "Regular" and es_estandar:
        fam_rec["familia"] = fam_limpia
    prev_var = fam_rec["variantes"].get(variante_nombre)
    if prev_var is None or prio < prev_var["prio"]:
        fam_rec["variantes"][variante_nombre] = entry


def _registrar_archivo_fuente(ruta, fn, low, origen, prioridad_origen, indice_claves, familias):
    """Inspecciona un archivo de fuente TTF/OTF/TTC (todas sus caras) y lo registra por prioridad."""
    if low.endswith(".ttc"):
        caras = _inspeccionar_caras_ttc(ruta)
    else:
        try:
            f0 = fitz.Font(fontfile=ruta)
            caras = [(0, f0)] if f0 else []
        except Exception:
            caras = []

    for indice_ttc, f in caras:
        if not f or f.flags.get("never-embed", 0):
            continue
        entry, es_estandar = _construir_entrada_fuente(
            f, ruta, fn, low, origen, prioridad_origen, indice_ttc=indice_ttc
        )
        if entry is None:
            continue
        _registrar_entrada_en_catalogo(entry, es_estandar, origen, indice_claves, familias)


def _escanear_directorio_fuentes(directorio, origen, prioridad_origen, indice_claves, familias):
    if not directorio or not os.path.isdir(directorio):
        return
    for root, _, files in os.walk(directorio):
        for fn in sorted(files):
            low = fn.lower()
            if not low.endswith(_EXTENSIONES_FUENTE):
                continue
            _registrar_archivo_fuente(
                os.path.join(root, fn), fn, low, origen, prioridad_origen, indice_claves, familias
            )


def obtener_indice_fuentes(forzar_recarga=False):
    """Construye y cachea el índice de fuentes de recursos/fuentes/ y del sistema operativo."""
    global _INDICE_FUENTES_CACHE
    with _LOCK_CACHE_FUENTES:
        if _INDICE_FUENTES_CACHE is not None and not forzar_recarga:
            return _INDICE_FUENTES_CACHE

        indice_claves = {}
        familias = {}

        # 1. Locales del proyecto (recursos/fuentes/) tienen prioridad máxima (0)
        _escanear_directorio_fuentes(_dir_fuentes_locales(), "local", 0, indice_claves, familias)

        # 2. Fuentes instaladas en el sistema operativo (1)
        for sys_dir in _rutas_directorios_fuentes_sistema():
            _escanear_directorio_fuentes(sys_dir, "sistema", 1, indice_claves, familias)

        _INDICE_FUENTES_CACHE = {
            "por_clave": indice_claves,
            "familias": familias,
        }
        return _INDICE_FUENTES_CACHE


def buscar_fuente_en_indice(familia_norm, negrita=False, cursiva=False, permitir_fallback_variante=False):
    """Busca (familia_norm, negrita, cursiva) en el índice cacheado y devuelve (fitz.Font, entry) o (None, None)."""
    indice = obtener_indice_fuentes()
    por_clave = indice["por_clave"]
    entry = por_clave.get((familia_norm, bool(negrita), bool(cursiva)))
    if entry is None and permitir_fallback_variante:
        if negrita and cursiva:
            entry = por_clave.get((familia_norm, True, False)) or por_clave.get((familia_norm, False, True))
        if entry is None and not negrita:
            entry = por_clave.get((familia_norm, False, False))
    if entry is None:
        return None, None
    f_obj = _cargar_objeto_fuente_ruta(entry["ruta"], entry.get("indice_ttc", 0))
    if f_obj is None:
        return None, None
    return f_obj, entry

# Reexportación de resolución tipográfica y renderizado para compatibilidad de imports
from .fuentes_render import (  # noqa: E402, F401
    cargar_fuente_builtin,
    _fuente_soporta_texto,
    _fuente_embebida_coincide,
    _buscar_fuente_embebida_completa,
    _buscar_fuente_embebida_subset,
    _seleccionar_mejor_fuente_por_glifos,
    _buscar_fuente_fallback_unicode,
    _buscar_fuentes_fallback_unicode,
    verificar_fuente_disponible,
    _buscar_fuente_primaria,
    resolver_fuente_completa,
    _dividir_runs_mixtos,
    medir_texto,
    calcular_factor_escala_metrica,
    necesita_negrita_sintetica,
    _parchear_tounicode_espacio,
    _registrar_fuente_en_pagina,
    insertar_texto_con_fuente,
)
