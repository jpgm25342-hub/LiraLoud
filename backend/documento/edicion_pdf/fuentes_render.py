# LiraLoud - Resolución tipográfica, fallback Unicode, medición e inserción de texto PDF
import hashlib
import re
import fitz

from .comun import (
    FUENTES_ESTANDAR,
    _MAPA_BASE14_FAMILIA,
    FLAG_ITALICO,
    FLAG_SERIF,
    FLAG_MONO,
    FLAG_NEGRITA,
)
from .fuentes import (
    _LOCK_CACHE_FUENTES,
    _CACHE_FUENTES_BUILTIN,
    _extraer_info_nombre_fuente,
    limpiar_nombre_fuente,
    normalizar_clave_familia,
    detectar_negrita_cursiva,
    clasificar_familia,
    _cargar_objeto_fuente_ruta,
    obtener_indice_fuentes,
    buscar_fuente_en_indice,
    EQUIVALENCIAS_METRICAS,
    extraer_descriptor_fuente_pdf,
)


def cargar_fuente_builtin(codigo_base14):
    if codigo_base14 in _CACHE_FUENTES_BUILTIN:
        return _CACHE_FUENTES_BUILTIN[codigo_base14]
    try:
        font_obj = fitz.Font(codigo_base14)
        _CACHE_FUENTES_BUILTIN[codigo_base14] = font_obj
        return font_obj
    except Exception:
        _CACHE_FUENTES_BUILTIN[codigo_base14] = None
        return None

_MUESTRA_LATIN_BASICO = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789"
_EXTENSIONES_SFNT_EMBEBIDAS = frozenset({"ttf", "otf"})


def _fuente_soporta_texto(font_obj, texto):
    if font_obj is None or not texto:
        return True
    for ch in texto:
        if ch in ("\n", "\r", "\t"):
            continue
        try:
            if not font_obj.has_glyph(ord(ch)):
                return False
        except Exception:
            return False
    return True

def _fuente_embebida_coincide(
    ext, basefont, nombre_ref, nombre_fuente, clave_objetivo, negrita, cursiva, permitir_subset=False
):
    """Determina si una fuente embebida (completa o subset según permitir_subset) coincide con la fuente/estilo objetivo."""
    if (ext or "").lower() not in _EXTENSIONES_SFNT_EMBEBIDAS:
        return False
    es_subset = bool(basefont and re.match(r"^[A-Z]{6}\+", basefont))
    if es_subset != bool(permitir_subset):
        return False
    _, clave_emb, emb_neg, emb_cur, _ = _extraer_info_nombre_fuente(basefont or "", 0)
    estilo_coincide = (emb_neg == negrita and emb_cur == cursiva)
    if not estilo_coincide:
        return False
    return bool(
        basefont == nombre_fuente
        or (nombre_ref and nombre_ref == nombre_fuente)
        or (clave_objetivo and clave_emb == clave_objetivo)
    )


def _es_fuente_embebida_completa_valida(font_emb):
    """Verifica que una fuente SFNT embebida no-subset tenga glifo de espacio y ASCII alfanumérico básico."""
    if font_emb is None:
        return False
    try:
        if not font_emb.has_glyph(32):
            return False
    except Exception:
        return False
    return _fuente_soporta_texto(font_emb, _MUESTRA_LATIN_BASICO)


def _buscar_fuente_embebida(
    doc, page, nombre_fuente, clave_objetivo, negrita, cursiva, permitir_subset=False, texto=""
):
    """Busca una fuente SFNT embebida (completa o subset) verificando estilo, embeddability y cobertura."""
    if doc is None or page is None:
        return None
    if permitir_subset and (not texto or not str(texto).strip()):
        return None
    try:
        for f in page.get_fonts(full=True):
            xref, ext, _, basefont, nombre_ref = f[:5]
            if (ext or "").lower() not in _EXTENSIONES_SFNT_EMBEBIDAS:
                continue
            es_subset = bool(basefont and re.match(r"^[A-Z]{6}\+", basefont))
            if es_subset != bool(permitir_subset):
                continue
            _, clave_emb, emb_neg, emb_cur, _ = _extraer_info_nombre_fuente(basefont or "", 0)
            misma_familia = bool(
                basefont == nombre_fuente
                or (nombre_ref and nombre_ref == nombre_fuente)
                or (clave_objetivo and clave_emb == clave_objetivo)
            )
            if not misma_familia:
                continue
            try:
                _, extension, _, buffer_fuente = doc.extract_font(xref)
                if not buffer_fuente or (extension or "").lower() not in _EXTENSIONES_SFNT_EMBEBIDAS:
                    continue
                font_emb = fitz.Font(fontbuffer=buffer_fuente)
                if not font_emb or font_emb.flags.get("never-embed", 0):
                    continue
                real_neg = emb_neg or bool(font_emb.flags.get("bold", 0))
                real_cur = emb_cur or bool(font_emb.flags.get("italic", 0))
                if (
                    clave_emb.endswith("black")
                    and not font_emb.flags.get("bold", 0)
                    and "bold" not in (basefont or "").lower()
                ):
                    real_neg = False
                if real_neg != bool(negrita) or real_cur != bool(cursiva):
                    continue
                if not permitir_subset and not _es_fuente_embebida_completa_valida(font_emb):
                    continue
                if texto:
                    if not _fuente_soporta_texto(font_emb, texto):
                        continue
                    if " " in texto and not font_emb.has_glyph(32):
                        continue
                return font_emb
            except Exception:
                continue
    except Exception:
        pass
    return None


def _buscar_fuente_embebida_completa(doc, page, nombre_fuente, clave_objetivo, negrita, cursiva, texto=""):
    """Busca una fuente embebida NO-subset en el documento que coincida con nombre_fuente o clave_objetivo."""
    return _buscar_fuente_embebida(
        doc, page, nombre_fuente, clave_objetivo, negrita, cursiva, permitir_subset=False, texto=texto
    )


def _buscar_fuente_embebida_subset(doc, page, nombre_fuente, clave_objetivo, negrita, cursiva, texto=""):
    """Busca una fuente embebida subset (^[A-Z]{6}+) utilizable solo si cubre todos los glifos de texto."""
    return _buscar_fuente_embebida(
        doc, page, nombre_fuente, clave_objetivo, negrita, cursiva, permitir_subset=True, texto=texto
    )


def _recolectar_glifos_faltantes(texto, font_primaria=None):
    faltantes = []
    for ch in (texto or ""):
        if ch in ("\n", "\r", "\t"):
            continue
        if font_primaria is None or not font_primaria.has_glyph(ord(ch)):
            if ch not in faltantes:
                faltantes.append(ch)
    return faltantes


def _entradas_candidatas_fallback():
    candidatos_claves = [
        ("segoeuisymbol", False, False),
        ("segoeuiemoji", False, False),
        ("segoeui", False, False),
        ("cambriamath", False, False),
        ("arial", False, False),
        ("timesnewroman", False, False),
        ("liberationsans", False, False),
        ("dejavusans", False, False),
        ("notosans", False, False),
        ("msgothic", False, False),
        ("microsoftyahei", False, False),
        ("yugothic", False, False),
        ("malgungothic", False, False),
        ("calibri", False, False),
    ]
    indice = obtener_indice_fuentes()
    por_clave = indice["por_clave"]

    vistas = set()
    curadas = []
    for clave_c in candidatos_claves:
        entry = por_clave.get(clave_c)
        if not entry:
            continue
        ident = (entry["ruta"], entry.get("indice_ttc", 0))
        if ident not in vistas:
            vistas.add(ident)
            curadas.append(entry)

    extras = []
    for entry in por_clave.values():
        if not entry:
            continue
        ident = (entry["ruta"], entry.get("indice_ttc", 0))
        if ident not in vistas:
            vistas.add(ident)
            extras.append(entry)

    return curadas, extras


def _seleccionar_mejor_fuente_por_glifos(entradas, faltantes):
    """Evalúa entradas de fuentes y retorna la primera con cobertura completa o la de mayor cobertura."""
    mejor_font = None
    mejor_score = 0
    total = len(faltantes)
    for entry in entradas:
        if not entry:
            continue
        f_cand = _cargar_objeto_fuente_ruta(entry["ruta"], entry.get("indice_ttc", 0))
        if f_cand is None:
            continue
        score = sum(1 for ch in faltantes if f_cand.has_glyph(ord(ch)))
        if score == total:
            return f_cand
        if score > mejor_score:
            mejor_score = score
            mejor_font = f_cand
    return mejor_font


def _cubrir_glifos_con_fuentes(fuentes_candidatas, restantes, seleccionados):
    """Aplica cobertura voraz sobre restantes usando fuentes_candidatas y actualiza seleccionados/restantes."""
    disponibles = list(fuentes_candidatas)
    while restantes and disponibles:
        mejor_idx = -1
        mejor_cubiertos = []
        for idx, f_cand in enumerate(disponibles):
            if f_cand is None:
                continue
            cubiertos = [ch for ch in restantes if f_cand.has_glyph(ord(ch))]
            if len(cubiertos) == len(restantes):
                if f_cand not in seleccionados:
                    seleccionados.append(f_cand)
                restantes.clear()
                return
            if len(cubiertos) > len(mejor_cubiertos):
                mejor_cubiertos = cubiertos
                mejor_idx = idx
        if mejor_idx < 0 or not mejor_cubiertos:
            break
        elegida = disponibles.pop(mejor_idx)
        if elegida not in seleccionados:
            seleccionados.append(elegida)
        cubiertos_set = set(mejor_cubiertos)
        restantes[:] = [ch for ch in restantes if ch not in cubiertos_set]


def _buscar_fuentes_fallback_unicode(texto, font_primaria=None):
    """Encuentra el menor conjunto ordenado de fuentes que cubre todos los glifos ausentes en font_primaria."""
    restantes = _recolectar_glifos_faltantes(texto, font_primaria=font_primaria)
    if not restantes:
        return []

    curadas, extras = _entradas_candidatas_fallback()
    seleccionados = []

    fuentes_curadas = [
        _cargar_objeto_fuente_ruta(e["ruta"], e.get("indice_ttc", 0))
        for e in curadas
    ]
    _cubrir_glifos_con_fuentes(
        [f for f in fuentes_curadas if f is not None], restantes, seleccionados
    )

    if restantes and extras:
        fuentes_extras = [
            _cargar_objeto_fuente_ruta(e["ruta"], e.get("indice_ttc", 0))
            for e in extras
        ]
        _cubrir_glifos_con_fuentes(
            [f for f in fuentes_extras if f is not None], restantes, seleccionados
        )

    if restantes:
        builtins = [cargar_fuente_builtin(cod) for cod in ("helv", "tiro", "cour")]
        _cubrir_glifos_con_fuentes(
            [f for f in builtins if f is not None], restantes, seleccionados
        )

    return seleccionados


def _buscar_fuente_fallback_unicode(texto, font_primaria=None):
    """Encuentra una fuente del sistema/local con mayor cobertura para los glifos ausentes en font_primaria."""
    faltantes = _recolectar_glifos_faltantes(texto, font_primaria=font_primaria)
    if not faltantes:
        return None
    curadas, extras = _entradas_candidatas_fallback()
    return _seleccionar_mejor_fuente_por_glifos(curadas + extras, faltantes)

def verificar_fuente_disponible(doc, page, nombre_fuente, flags=0):
    """Retorna True si existe fuente real (local, OS o embebida no-subset) para nombre_fuente."""
    _, clave, negrita, cursiva, _ = _extraer_info_nombre_fuente(nombre_fuente, flags)
    f_exact, _ = buscar_fuente_en_indice(clave, negrita, cursiva, permitir_fallback_variante=True)
    if f_exact is not None:
        return True
    if doc is not None and page is not None:
        f_emb = _buscar_fuente_embebida_completa(doc, page, nombre_fuente, clave, negrita, cursiva)
        if f_emb is not None:
            return True
    return False

def _buscar_fuente_primaria(doc, page, nombre_fuente, clave, negrita, cursiva, texto=""):
    """Resuelve la fuente primaria en cascada: exacta (local/SO) -> embebida no-subset -> subset (si cubre texto) -> equivalencia métrica."""
    # 1. Coincidencia exacta (familia + variante) en recursos/fuentes/ o SO
    # Para negrita: buscar variante Bold física; si no existe, permitir variante Regular para aplicar negrita sintética
    f_exact, _ = buscar_fuente_en_indice(
        clave, negrita, cursiva, permitir_fallback_variante=(not negrita)
    )
    if f_exact is None and negrita and cursiva:
        f_exact, _ = buscar_fuente_en_indice(clave, True, False, permitir_fallback_variante=False)
    if f_exact is None and negrita:
        # Permitir la fuente exacta Regular/Italic física para activar negrita sintética en vez de degradar a Helvetica genérico
        f_exact, _ = buscar_fuente_en_indice(clave, False, cursiva, permitir_fallback_variante=True)
    if f_exact is not None:
        return f_exact

    # 2. Fuente embebida no-subset en el documento (prioritaria frente a equivalencias métricas)
    if doc is not None and page is not None:
        f_emb_full = _buscar_fuente_embebida_completa(doc, page, nombre_fuente, clave, negrita, cursiva)
        if f_emb_full is not None:
            return f_emb_full

        # 3. Fuente embebida subset (^[A-Z]{6}+) solo si cubre todos los glifos de texto
        f_emb_sub = _buscar_fuente_embebida_subset(
            doc, page, nombre_fuente, clave, negrita, cursiva, texto=texto
        )
        if f_emb_sub is not None:
            return f_emb_sub

    # 4. Equivalencia métrica exacta en local/SO
    if clave in EQUIVALENCIAS_METRICAS:
        for eq_nombre in EQUIVALENCIAS_METRICAS[clave]:
            eq_clave = normalizar_clave_familia(eq_nombre)
            f_eq, _ = buscar_fuente_en_indice(eq_clave, negrita, cursiva, permitir_fallback_variante=False)
            if f_eq is not None:
                return f_eq

    return None

def resolver_fuente_completa(doc, page, nombre_fuente, flags, texto="", negrita_override=None, cursiva_override=None):
    """
    Resolución tipográfica jerarquizada:
      1. Coincidencia exacta familia + variante en recursos/fuentes/ o fuentes del sistema.
      2. Fuente embebida completa (no subset) en el documento.
      3. Fuente embebida subset (^[A-Z]{6}+) solo si cubre todos los glifos del texto editado.
      4. Equivalencia métrica exacta disponible localmente/sistema (Liberation, Arimo, Tinos, Carlito, Caladea, Cousine).
      5. Base-14 (FUENTES_ESTANDAR) solo como último recurso.
    Si la fuente elegida no cubre todos los glifos especiales, devuelve ("mixta", (font_primaria, fallback_o_tupla))
    para conservar la tipografía real sin perder caracteres.
    """
    desc = None
    if doc is not None and page is not None:
        try:
            desc = extraer_descriptor_fuente_pdf(doc, page, nombre_fuente)
        except Exception:
            desc = None

    _, clave, negrita, cursiva, _ = _extraer_info_nombre_fuente(nombre_fuente, flags, descriptor=desc)
    if negrita_override is not None:
        negrita = bool(negrita_override)
    if cursiva_override is not None:
        cursiva = bool(cursiva_override)

    familia_cls = clasificar_familia(nombre_fuente, flags, descriptor=desc)
    codigo_base14 = FUENTES_ESTANDAR[(familia_cls, negrita, cursiva)]
    font_builtin = cargar_fuente_builtin(codigo_base14)

    font_primaria = _buscar_fuente_primaria(doc, page, nombre_fuente, clave, negrita, cursiva, texto=texto)

    # 5. Base-14 como último recurso
    if font_primaria is None:
        if font_builtin is not None:
            font_primaria = font_builtin
        else:
            return ("base14", codigo_base14)

    # Verificar soporte de glifos del texto (incluyendo espacio 32) y activar fallback si falta alguno
    try:
        falta_espacio = bool(texto and " " in texto and not font_primaria.has_glyph(32))
    except Exception:
        falta_espacio = False
    if not falta_espacio and _fuente_soporta_texto(font_primaria, texto):
        return ("sistema", font_primaria)

    fallbacks = _buscar_fuentes_fallback_unicode(texto, font_primaria=font_primaria)
    if fallbacks:
        valor_fb = fallbacks[0] if len(fallbacks) == 1 else tuple(fallbacks)
        return ("mixta", (font_primaria, valor_fb))

    # Si tampoco hubo fallback y la fuente primaria era TTF sin glifos básicos, intentar Base-14
    if font_builtin is not None and font_primaria is not font_builtin and _fuente_soporta_texto(font_builtin, texto):
        return ("sistema", font_builtin)

    if falta_espacio and font_builtin is not None and font_builtin.has_glyph(32):
        return ("mixta", (font_primaria, font_builtin))

    return ("sistema", font_primaria)

def _dividir_runs_mixtos(texto, font_primaria, font_fallback):
    """Divide texto en runs usando font_primaria para espacios y glifos soportados, y fallback(s) para el resto."""
    if font_fallback is None:
        fallbacks = ()
    elif isinstance(font_fallback, (tuple, list)):
        fallbacks = tuple(f for f in font_fallback if f is not None)
    else:
        fallbacks = (font_fallback,)

    prim_tiene_espacio = True
    if font_primaria is not None:
        try:
            prim_tiene_espacio = bool(font_primaria.has_glyph(32))
        except Exception:
            prim_tiene_espacio = True

    runs = []
    cur_font = None
    cur_chars = []
    for ch in texto:
        if ch in ("\n", "\r", "\t"):
            fnt = font_primaria
        elif ch == " ":
            if prim_tiene_espacio:
                fnt = font_primaria
            else:
                fnt = next((fb for fb in fallbacks if fb.has_glyph(32)), font_primaria)
        elif font_primaria is not None and font_primaria.has_glyph(ord(ch)):
            fnt = font_primaria
        else:
            fnt = next((fb for fb in fallbacks if fb.has_glyph(ord(ch))), font_primaria)
        if fnt is cur_font:
            cur_chars.append(ch)
        else:
            if cur_chars:
                runs.append((cur_font, "".join(cur_chars)))
            cur_font = fnt
            cur_chars = [ch]
    if cur_chars:
        runs.append((cur_font, "".join(cur_chars)))
    return runs

def medir_texto(texto, fuente_info, tamano):
    if not texto:
        return 0.0
    tipo, valor = fuente_info
    if tipo == "mixta":
        f_prim, f_fb = valor
        return sum(fnt.text_length(s, fontsize=tamano) for fnt, s in _dividir_runs_mixtos(texto, f_prim, f_fb))
    if tipo == "sistema":
        return valor.text_length(texto, fontsize=tamano)
    return fitz.get_text_length(texto, fontname=valor, fontsize=tamano)

def _parchear_tounicode_espacio(page, font_xref, font_obj):
    """
    Corrige el bug de PyMuPDF con TTFs de Windows que mapean el glifo de espacio ASCII (0x20)
    a <00a0> en el stream /ToUnicode, evitando que get_text('text') extraiga '\xa0'.
    """
    try:
        doc = getattr(page, "parent", None)
        if doc is None or not font_xref or font_obj is None:
            return
        gid_sp = font_obj.has_glyph(32)
        if not gid_sp:
            return
        obj_str = doc.xref_object(font_xref)
        m = re.search(r"/ToUnicode\s+(\d+)\s+0\s+R", obj_str)
        if not m:
            return
        tu_xref = int(m.group(1))
        tu = doc.xref_stream(tu_xref).decode("latin1", errors="replace")
        gid_hex = f"<{gid_sp:04x}>"
        pat_range = re.compile(
            rf"(?m)^({re.escape(gid_hex)}\s+{re.escape(gid_hex)})\s+<00[aA]0>",
            re.IGNORECASE,
        )
        pat_char = re.compile(
            rf"(?m)^({re.escape(gid_hex)})\s+<00[aA]0>",
            re.IGNORECASE,
        )
        tu_nuevo, n1 = pat_range.subn(r"\1 <0020>", tu, count=0)
        tu_nuevo, n2 = pat_char.subn(r"\1 <0020>", tu_nuevo, count=0)
        if n1 or n2:
            doc.update_stream(tu_xref, tu_nuevo.encode("latin1"))
    except Exception:
        pass


def _buscar_liraf_existente_en_pagina(page, buf_hash):
    """Busca si ya existe en la página una fuente LiraF* con idéntico buffer SHA-256."""
    if not buf_hash:
        return None
    doc = getattr(page, "parent", None)
    if doc is None:
        return None
    try:
        for f in page.get_fonts(full=False):
            if len(f) < 5:
                continue
            xref, _, _, _, nombre_ref = f[:5]
            if not nombre_ref or not str(nombre_ref).startswith("LiraF"):
                continue
            try:
                _, ext, _, buf_ext = doc.extract_font(xref)
                if buf_ext and ext != "n/a" and hashlib.sha256(buf_ext).digest() == buf_hash:
                    return (xref, nombre_ref)
            except Exception:
                continue
    except Exception:
        pass
    return None


def _registrar_fuente_en_pagina(page, font_obj, mapa_fuentes=None):
    """Registra un fitz.Font en la página evitando duplicar streams para un mismo buffer."""
    if mapa_fuentes is not None and id(font_obj) in mapa_fuentes:
        return mapa_fuentes[id(font_obj)]

    buf = getattr(font_obj, "buffer", None)
    buf_hash = hashlib.sha256(buf).digest() if buf else None
    clave_buf = ("buf", buf_hash) if buf_hash is not None else None
    if mapa_fuentes is not None and clave_buf is not None and clave_buf in mapa_fuentes:
        nombre_reg = mapa_fuentes[clave_buf]
        mapa_fuentes[id(font_obj)] = nombre_reg
        return nombre_reg

    reuso = _buscar_liraf_existente_en_pagina(page, buf_hash)
    if reuso is not None:
        xref_prev, nombre_prev = reuso
        try:
            page.insert_font(fontname=nombre_prev)
        except Exception:
            pass
        _parchear_tounicode_espacio(page, xref_prev, font_obj)
        if mapa_fuentes is not None:
            mapa_fuentes[id(font_obj)] = nombre_prev
            mapa_fuentes[clave_buf] = nombre_prev
        return nombre_prev

    existentes = {f[4] for f in page.get_fonts(full=False) if len(f) > 4 and f[4]}
    if mapa_fuentes:
        existentes.update(v for v in mapa_fuentes.values() if isinstance(v, str))
    idx = len(existentes)
    nombre_reg = f"LiraF{idx}"
    while nombre_reg in existentes:
        idx += 1
        nombre_reg = f"LiraF{idx}"
    xref = page.insert_font(fontname=nombre_reg, fontbuffer=buf)
    _parchear_tounicode_espacio(page, xref, font_obj)
    if mapa_fuentes is not None:
        mapa_fuentes[id(font_obj)] = nombre_reg
        if clave_buf is not None:
            mapa_fuentes[clave_buf] = nombre_reg
    return nombre_reg

def calcular_factor_escala_metrica(fuente_obj, tamano, texto_original="", ancho_original=None, descriptor=None):
    """
    Calcula un factor de ajuste de escala métrica entre la fuente sustituta y las dimensiones originales.
    Retorna float acotado conservadoramente en [0.82, 1.18].
    Si la diferencia está dentro de ±3%, retorna 1.0 (sin distorsión).
    """
    if fuente_obj is None or tamano <= 0:
        return 1.0

    # 1. Comparación por ancho de texto original cuando esté disponible
    if texto_original and len(str(texto_original).strip()) >= 3 and ancho_original is not None and ancho_original > 0:
        try:
            if hasattr(fuente_obj, "text_length"):
                ancho_sustituto = fuente_obj.text_length(str(texto_original), fontsize=tamano)
            elif isinstance(fuente_obj, (tuple, list)) and len(fuente_obj) == 2:
                ancho_sustituto = medir_texto(str(texto_original), fuente_obj, tamano)
            else:
                ancho_sustituto = fitz.get_text_length(str(texto_original), fontname=str(fuente_obj), fontsize=tamano)

            if ancho_sustituto > 0:
                ratio = float(ancho_original) / float(ancho_sustituto)
                if abs(ratio - 1.0) <= 0.03:
                    return 1.0
                return max(0.82, min(1.18, ratio))
        except Exception:
            pass

    # 2. Comparación por altura óptica visual (CapHeight real del glifo 'H')
    if descriptor and isinstance(descriptor, dict):
        cap_h = descriptor.get("cap_height")
        if cap_h is not None and 200 < cap_h <= 1000:
            try:
                # PyMuPDF glyph_bbox espera un glyph_id (obtenido vía has_glyph), NO el codepoint Unicode
                alt_glifo = None
                if hasattr(fuente_obj, "has_glyph") and hasattr(fuente_obj, "glyph_bbox"):
                    gid = fuente_obj.has_glyph(ord("H"))
                    if gid:
                        bb = fuente_obj.glyph_bbox(gid)
                        if bb and bb.y1 > 0.2:
                            # CapHeight tipográfico es la altura sobre la línea base (y=0), no el rango con descendente
                            alt_glifo = float(bb.y1 - max(0.0, bb.y0))

                if alt_glifo and alt_glifo > 0:
                    # En PDF FontDescriptor, cap_height está en unidades de 1000 por em
                    cap_norm = cap_h / 1000.0
                    ratio = cap_norm / alt_glifo
                    if abs(ratio - 1.0) <= 0.03:
                        return 1.0
                    return max(0.82, min(1.18, ratio))
            except Exception:
                pass

    return 1.0


def necesita_negrita_sintetica(fuente_obj, negrita_deseada):
    """
    Determina si se requiere negrita sintética cuando se solicita negrita
    pero la fuente resuelta carece físicamente de peso Bold.
    """
    if not negrita_deseada:
        return False
    if fuente_obj is None:
        return True
    try:
        # Si es un nombre estándar base14 (str)
        if isinstance(fuente_obj, str):
            low = fuente_obj.lower()
            return not (low in ("hebo", "hebi", "tibo", "tibi", "cobo", "cobi") or "bold" in low)
        # Si es un fitz.Font
        if hasattr(fuente_obj, "is_bold") and fuente_obj.is_bold:
            return False
        if hasattr(fuente_obj, "flags") and isinstance(fuente_obj.flags, dict):
            if bool(fuente_obj.flags.get("bold", 0)):
                return False
        # Si es tupla ("sistema", font_obj) o ("mixta", (f_prim, f_fb))
        if isinstance(fuente_obj, (tuple, list)) and len(fuente_obj) == 2:
            t, v = fuente_obj
            if t == "sistema":
                return necesita_negrita_sintetica(v, negrita_deseada)
            if t == "mixta" and isinstance(v, (tuple, list)):
                return necesita_negrita_sintetica(v[0], negrita_deseada)
            if t == "estandar":
                return necesita_negrita_sintetica(v, negrita_deseada)
    except Exception:
        pass
    return True


def insertar_texto_con_fuente(
    page,
    punto,
    texto,
    fuente_info,
    tamano,
    color,
    mapa_fuentes=None,
    negrita_sintetica=False,
):
    tipo, valor = fuente_info
    r_mode = 2 if negrita_sintetica else 0
    b_width = 0.032 if negrita_sintetica else 0.05
    kwargs_render = {}
    if negrita_sintetica:
        kwargs_render["render_mode"] = r_mode
        kwargs_render["border_width"] = b_width
        kwargs_render["fill"] = color

    if tipo == "mixta":
        f_prim, f_fb = valor
        mapa = mapa_fuentes if mapa_fuentes is not None else {}
        x_cur = float(punto.x)
        y_cur = float(punto.y)
        for fnt, s in _dividir_runs_mixtos(texto, f_prim, f_fb):
            fname = _registrar_fuente_en_pagina(page, fnt, mapa)
            page.insert_text(
                fitz.Point(x_cur, y_cur),
                s,
                fontname=fname,
                fontsize=tamano,
                color=color,
                **kwargs_render,
            )
            x_cur += fnt.text_length(s, fontsize=tamano)
    elif tipo == "sistema":
        fname = _registrar_fuente_en_pagina(page, valor, mapa_fuentes)
        page.insert_text(
            punto,
            texto,
            fontname=fname,
            fontsize=tamano,
            color=color,
            **kwargs_render,
        )
    else:
        page.insert_text(
            punto,
            texto,
            fontname=valor,
            fontsize=tamano,
            color=color,
            **kwargs_render,
        )
