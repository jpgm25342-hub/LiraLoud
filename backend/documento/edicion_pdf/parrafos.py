# LiraLoud - Agrupación conservadora de líneas en párrafos, medición de interlineado y alineación
import re
import statistics
import fitz

from .comun import FLAG_NEGRITA, FLAG_ITALICO
from .fuentes import clasificar_familia, normalizar_clave_familia
from .geometria import _extraer_geometria_drawings_detallada
from .layout_subrayados import _segmento_toca_vertical

_RE_INICIO_LISTA = re.compile(
    r"^(?:"
    r"[•·\u00b7◦▪▫‣⁃∙●○■□◆◇►▸➤➢➔✓✔❖✦\-\–—\*\+]\s+"
    r"|\[\s*[xX ]?\s*\]\s+"
    r"|(?:\(?\d{1,3}[.)]|\[\d{1,3}\])\s+"
    r"|(?:\(?[a-zA-Z]\)|\([ivxlcdmIVXLCDM]{1,4}\)|[ivxIVX]{2,4}\.)\s+"
    r")"
)

_GRUPOS_EQUIVALENCIA_FAMILIA = (
    frozenset({"arial", "helvetica", "helv", "liberationsans", "arimo", "nimbussans"}),
    frozenset({"timesnewroman", "times", "tiro", "liberationserif", "tinos"}),
    frozenset({"couriernew", "courier", "cour", "liberationmono", "cousine"}),
)

_ALINEACIONES_VALIDAS = frozenset({"left", "center", "right", "justify"})


def clamp_interlineado(valor, default=1.18):
    """Normaliza el factor de interlineado al rango seguro [1.0, 2.5]."""
    try:
        v = float(valor)
        if v != v:  # NaN
            return default
        return round(max(1.0, min(2.5, v)), 4)
    except Exception:
        return default


def normalizar_alineacion(valor, default="left"):
    """Valida el modo de alineación de párrafo ('left', 'center', 'right', 'justify')."""
    if isinstance(valor, str):
        v = valor.strip().lower()
        if v in _ALINEACIONES_VALIDAS:
            return v
    return default


def _reconstruir_raw_span_desde_chars(sp_orig, chars_sub):
    """Construye una copia de span rawdict restringida a un subconjunto de caracteres."""
    if not chars_sub:
        return None
    x0 = min(float(c["bbox"][0]) for c in chars_sub)
    y0 = min(float(c["bbox"][1]) for c in chars_sub)
    x1 = max(float(c["bbox"][2]) for c in chars_sub)
    y1 = max(float(c["bbox"][3]) for c in chars_sub)
    orig_y = float(sp_orig["origin"][1]) if sp_orig.get("origin") else y1
    orig_x = float(chars_sub[0]["origin"][0]) if chars_sub[0].get("origin") else x0
    sp_copy = dict(sp_orig)
    sp_copy["chars"] = chars_sub
    sp_copy["bbox"] = (x0, y0, x1, y1)
    sp_copy["origin"] = (orig_x, orig_y)
    return sp_copy


def _particionar_raw_line_en_x(raw_line, x_split):
    """Divide una línea rawdict en (linea_izq, linea_der) respecto a la coordenada x_split."""
    spans_izq = []
    spans_der = []

    for sp in raw_line.get("spans", []):
        chars = sp.get("chars")
        if not chars:
            sb = sp.get("bbox", (0.0, 0.0, 0.0, 0.0))
            cx = (float(sb[0]) + float(sb[2])) / 2.0
            if cx < x_split:
                spans_izq.append(sp)
            else:
                spans_der.append(sp)
            continue

        c_izq = []
        c_der = []
        for ch in chars:
            cbb = ch.get("bbox", (0.0, 0.0, 0.0, 0.0))
            cx = (float(cbb[0]) + float(cbb[2])) / 2.0
            if cx < x_split:
                c_izq.append(ch)
            else:
                c_der.append(ch)

        while c_izq and not (c_izq[-1].get("c") or "").strip():
            c_izq.pop()
        while c_der and not (c_der[0].get("c") or "").strip():
            c_der.pop(0)

        if c_izq:
            s_i = _reconstruir_raw_span_desde_chars(sp, c_izq)
            if s_i is not None:
                spans_izq.append(s_i)
        if c_der:
            s_d = _reconstruir_raw_span_desde_chars(sp, c_der)
            if s_d is not None:
                spans_der.append(s_d)

    def _armar_linea(spans_sub):
        if not spans_sub:
            return None
        bb = [
            min(float(s["bbox"][0]) for s in spans_sub),
            min(float(s["bbox"][1]) for s in spans_sub),
            max(float(s["bbox"][2]) for s in spans_sub),
            max(float(s["bbox"][3]) for s in spans_sub),
        ]
        ln = dict(raw_line)
        ln["bbox"] = tuple(bb)
        ln["spans"] = spans_sub
        return ln

    return _armar_linea(spans_izq), _armar_linea(spans_der)


def _chars_no_espacio_raw_line(raw_line):
    """Devuelve lista ordenada de (x0, x1, size) de caracteres visibles en una línea rawdict."""
    items = []
    for sp in raw_line.get("spans", []):
        sz = float(sp.get("size", 10.0) or 10.0)
        chars = sp.get("chars")
        if chars:
            for ch in chars:
                if (ch.get("c") or "").strip():
                    cbb = ch.get("bbox", sp.get("bbox", (0.0, 0.0, 0.0, 0.0)))
                    items.append((float(cbb[0]), float(cbb[2]), sz))
        else:
            txt = sp.get("text", "")
            if txt.strip():
                sbb = sp.get("bbox", (0.0, 0.0, 0.0, 0.0))
                items.append((float(sbb[0]), float(sbb[2]), sz))
    items.sort(key=lambda it: it[0])
    return items


def _gaps_internos_linea(raw_line):
    """Detecta huecos horizontales amplios (g0, g1, size_ref) entre glyphs visibles de una línea."""
    vis = _chars_no_espacio_raw_line(raw_line)
    if len(vis) < 2:
        return []
    gaps = []
    max_x_visto = vis[0][1]
    prev_sz = vis[0][2]
    for x0, x1, sz in vis[1:]:
        if x0 - max_x_visto >= 3.5:
            gaps.append((max_x_visto, x0, max(prev_sz, sz)))
        if x1 > max_x_visto:
            max_x_visto = x1
            prev_sz = sz
    return gaps


def _dividir_linea_por_verticales(raw_line, verticales):
    """Divide recursivamente una línea rawdict si un divisor vectorial cruza un hueco interno."""
    lb = raw_line.get("bbox", (0.0, 0.0, 0.0, 0.0))
    ly0, ly1 = float(lb[1]), float(lb[3])
    gaps = _gaps_internos_linea(raw_line)
    for g0, g1, _ in gaps:
        for vx, vy0, vy1 in verticales:
            if (g0 - 1.5) <= vx <= (g1 + 1.5) and vy0 <= ly1 + 1.5 and vy1 >= ly0 - 1.5:
                l_izq, l_der = _particionar_raw_line_en_x(raw_line, vx)
                if l_izq is not None and l_der is not None:
                    return (
                        _dividir_linea_por_verticales(l_izq, verticales)
                        + _dividir_linea_por_verticales(l_der, verticales)
                    )
    return [raw_line]


def _agrupar_bandas_verticales(lineas_idx_bbox):
    """Agrupa líneas cercanas verticalmente para detectar canales multi-columna persistentes."""
    if not lineas_idx_bbox:
        return []
    ordenadas = sorted(lineas_idx_bbox, key=lambda it: (it[1][1], it[1][0]))
    bandas = [[ordenadas[0]]]
    for item in ordenadas[1:]:
        prev_bb = bandas[-1][-1][1]
        cur_bb = item[1]
        h_ref = max(prev_bb[3] - prev_bb[1], cur_bb[3] - cur_bb[1], 8.0)
        if cur_bb[1] - prev_bb[3] <= 0.85 * h_ref:
            bandas[-1].append(item)
        else:
            bandas.append([item])
    return bandas


def _mediana_espacio_intra_linea(raw_line):
    """Calcula la mediana de huecos normales entre palabras dentro de una línea rawdict."""
    vis = _chars_no_espacio_raw_line(raw_line)
    if len(vis) < 3:
        return 3.0
    espacios = []
    max_x = vis[0][1]
    for x0, x1, sz in vis[1:]:
        diff = x0 - max_x
        if diff >= max(1.5, 0.16 * sz):
            espacios.append(diff)
        if x1 > max_x:
            max_x = x1
    if len(espacios) < 2:
        return 3.0
    # Usar mediana de los espacios no máximos para estimar el espacio entre palabras de la columna
    esp_ord = sorted(espacios)
    muestra = esp_ord[:-1] if len(esp_ord) >= 3 else esp_ord
    return float(statistics.median(muestra))


def _linea_cruza_canal_con_glifo(raw_line, g0, g1):
    """True si la línea tiene un glifo visible dentro del intervalo horizontal (g0+0.5, g1-0.5)."""
    for x0, x1, _ in _chars_no_espacio_raw_line(raw_line):
        if x1 > g0 + 0.5 and x0 < g1 - 0.5:
            return True
    return False


def _agrupar_filas_banda(banda_lines):
    """Agrupa las líneas de una banda vertical en filas horizontales (y0_row, y1_row, [lines])."""
    if not banda_lines:
        return []
    ordenadas = sorted(banda_lines, key=lambda ln: (float(ln["bbox"][1]), float(ln["bbox"][0])))
    filas = []
    for ln in ordenadas:
        bb = ln["bbox"]
        ly0, ly1 = float(bb[1]), float(bb[3])
        if not filas:
            filas.append([ly0, ly1, [ln]])
            continue
        fy0, fy1, flines = filas[-1]
        ov_y = min(fy1, ly1) - max(fy0, ly0)
        min_h = max(1.0, min(fy1 - fy0, ly1 - ly0))
        if ov_y >= 0.45 * min_h:
            filas[-1][0] = min(fy0, ly0)
            filas[-1][1] = max(fy1, ly1)
            flines.append(ln)
        else:
            filas.append([ly0, ly1, [ln]])
    return filas


def _fila_tiene_canal_vacio(flines, g0, g1):
    """True si la fila tiene texto a ambos lados de [g0, g1] sin cruzarlo con ningún glifo."""
    tiene_izq = False
    tiene_der = False
    for ln in flines:
        vis = _chars_no_espacio_raw_line(ln)
        for x0, x1, _ in vis:
            if x1 > g0 + 0.5 and x0 < g1 - 0.5:
                return False
            if x1 <= g0 + 0.5:
                tiene_izq = True
            if x0 >= g1 - 0.5:
                tiene_der = True
    return tiene_izq and tiene_der


def _encontrar_gutter_persistente_en_banda(banda_lines):
    """
    Busca un canal vacío [g0, g1] >= max(5.5, 0.50*sz) alineado verticalmente en >= 2 filas
    (combinando filas fusionadas o ya divididas), sin glifos cruzándolo en la banda.
    """
    if len(banda_lines) < 2:
        return None

    filas = _agrupar_filas_banda(banda_lines)
    if len(filas) < 2:
        return None

    candidatos = []
    for raw_ln in banda_lines:
        med_sp = _mediana_espacio_intra_linea(raw_ln)
        for g0, g1, sz in _gaps_internos_linea(raw_ln):
            if (g1 - g0) >= max(5.5, 0.50 * sz, med_sp * 1.70):
                candidatos.append((g0, g1, sz))

    if not candidatos:
        return None

    for g0, g1, sz in candidatos:
        min_w = max(5.5, 0.50 * sz)
        if (g1 - g0) < min_w:
            continue
        cruzada = any(_linea_cruza_canal_con_glifo(ln, g0, g1) for ln in banda_lines)
        if cruzada:
            continue
        filas_ok = sum(1 for _, _, flines in filas if _fila_tiene_canal_vacio(flines, g0, g1))
        if filas_ok >= 2:
            return (g0 + g1) / 2.0
    return None


def _tamano_dominante_raw_line(raw_line):
    """Devuelve el tamaño tipográfico dominante de una línea rawdict ponderado por caracteres."""
    spans = raw_line.get("spans", [])
    if not spans:
        return 10.0
    conteos = {}
    for sp in spans:
        sz = float(sp.get("size", 10.0) or 10.0)
        chars = sp.get("chars")
        peso = (
            sum(1 for c in chars if (c.get("c") or "").strip())
            if chars is not None
            else len((sp.get("text") or "").strip())
        )
        conteos[sz] = conteos.get(sz, 0) + max(1, peso)
    return max(conteos.items(), key=lambda it: it[1])[0]


def _meta_raw_line_fila(raw_line):
    """Extrae geometría y línea base de una línea rawdict para coalescencia horizontal."""
    bb = raw_line.get("bbox", (0.0, 0.0, 0.0, 0.0))
    x0, y0, x1, y1 = float(bb[0]), float(bb[1]), float(bb[2]), float(bb[3])
    sz = _tamano_dominante_raw_line(raw_line)
    spans = raw_line.get("spans", [])
    no_vacios = [
        s for s in spans
        if "".join(c.get("c", "") for c in s.get("chars", [])).strip() or (s.get("text") or "").strip()
    ]
    cands = no_vacios or spans
    origin_y = y1 - 0.18 * sz
    if cands:
        dom = max(
            cands,
            key=lambda s: len(s.get("chars", [])) if s.get("chars") else len((s.get("text") or "").strip()),
        )
        orig = dom.get("origin")
        if orig and len(orig) >= 2:
            origin_y = float(orig[1])
    return {
        "x0": x0,
        "y0": y0,
        "x1": x1,
        "y1": y1,
        "h": max(1.0, y1 - y0),
        "cy": (y0 + y1) / 2.0,
        "origin_y": origin_y,
        "sz": sz,
    }


def _es_linea_horizontal_raw(raw_line):
    dir_vec = raw_line.get("dir", (1.0, 0.0))
    return abs(float(dir_vec[0])) >= 0.90 and abs(float(dir_vec[1])) <= 0.20


def _misma_fila_coalescer(meta_a, meta_b):
    """True si dos fragmentos comparten la misma fila horizontal (solape Y >= 55% y baseline/centro cercano)."""
    ov_y = min(meta_a["y1"], meta_b["y1"]) - max(meta_a["y0"], meta_b["y0"])
    min_h = max(1.0, min(meta_a["h"], meta_b["h"]))
    if ov_y < 0.55 * min_h:
        return False
    tol_y = max(3.5, 0.35 * max(meta_a["h"], meta_b["h"], 1.0))
    return abs(meta_a["origin_y"] - meta_b["origin_y"]) <= tol_y and abs(meta_a["cy"] - meta_b["cy"]) <= tol_y


def _hay_divisor_vertical_entre(meta_a, meta_b, verticales):
    """True si existe un divisor vectorial vertical entre meta_a (izq) y meta_b (der) en esa banda Y."""
    if not verticales:
        return False
    y0_band = min(meta_a["y0"], meta_b["y0"])
    y1_band = max(meta_a["y1"], meta_b["y1"])
    x_lo = max(meta_a["x0"] + 0.5, min(meta_a["x1"], meta_b["x0"]) - 1.0)
    x_hi = min(meta_b["x1"] - 0.5, max(meta_a["x1"], meta_b["x0"]) + 1.0)
    if x_hi < x_lo:
        return False
    return any(
        vy0 <= y1_band - 1.0 and vy1 >= y0_band + 1.0 and x_lo <= vx <= x_hi
        for vx, vy0, vy1 in verticales
    )


def _pueden_coalescer_misma_fila(meta_a, meta_b, verticales):
    """Valida fila compartida, tamaño compatible (~25%), gap de palabra y ausencia de divisor vertical."""
    if not _misma_fila_coalescer(meta_a, meta_b):
        return False
    sz_max = max(meta_a["sz"], meta_b["sz"], 1.0)
    if abs(meta_a["sz"] - meta_b["sz"]) > 0.25 * sz_max:
        return False
    gap = meta_b["x0"] - meta_a["x1"]
    if gap < -2.0 or gap > max(10.0, 1.15 * sz_max):
        return False
    return not _hay_divisor_vertical_entre(meta_a, meta_b, verticales)


def _texto_span_raw(sp):
    chars = sp.get("chars")
    if chars is not None:
        return "".join(c.get("c", "") for c in chars)
    return sp.get("text", "")


def _anexar_espacio_si_falta(spans_izq, spans_der, gap, sz_min):
    """Inserta un espacio al final de spans_izq si gap es de palabra y no hay espacio en la frontera."""
    if not spans_izq or not spans_der or gap <= max(1.0, sz_min * 0.12):
        return
    ult_sp = spans_izq[-1]
    pri_sp = spans_der[0]
    txt_ult = _texto_span_raw(ult_sp)
    txt_pri = _texto_span_raw(pri_sp)
    if txt_ult.endswith((" ", "\t", "\xa0")):
        return
    if txt_pri.startswith((" ", "\t", "\xa0", ",", ".", ";", ":", "!", "?", ")", "]", "}", "…", "»")):
        return
    copia_ult = dict(ult_sp)
    if copia_ult.get("chars") is not None:
        sp_bb = copia_ult.get("bbox", (0.0, 0.0, 0.0, 0.0))
        pri_bb = pri_sp.get("bbox", sp_bb)
        orig_y = float(copia_ult["origin"][1]) if copia_ult.get("origin") else float(sp_bb[3])
        copia_ult["chars"] = list(copia_ult["chars"]) + [{
            "c": " ",
            "bbox": (float(sp_bb[2]), float(sp_bb[1]), float(pri_bb[0]), float(sp_bb[3])),
            "origin": (float(sp_bb[2]), orig_y),
        }]
    else:
        copia_ult["text"] = txt_ult + " "
    spans_izq[-1] = copia_ult


def _combinar_grupo_raw_lines(grupo):
    """Combina en orden izquierdo-a-derecho un grupo de (orig_idx, raw_line, meta) de la misma fila."""
    if len(grupo) == 1:
        return grupo[0][0], grupo[0][1]
    spans_merged = list(grupo[0][1].get("spans", []))
    prev_meta = grupo[0][2]
    bb = [prev_meta["x0"], prev_meta["y0"], prev_meta["x1"], prev_meta["y1"]]
    min_idx = grupo[0][0]

    for idx, ln, meta in grupo[1:]:
        min_idx = min(min_idx, idx)
        ln_spans = list(ln.get("spans", []))
        _anexar_espacio_si_falta(
            spans_merged, ln_spans, meta["x0"] - prev_meta["x1"], min(prev_meta["sz"], meta["sz"])
        )
        spans_merged.extend(ln_spans)
        bb[0] = min(bb[0], meta["x0"])
        bb[1] = min(bb[1], meta["y0"])
        bb[2] = max(bb[2], meta["x1"])
        bb[3] = max(bb[3], meta["y1"])
        prev_meta = meta

    merged = dict(grupo[0][1])
    merged["bbox"] = tuple(bb)
    merged["spans"] = spans_merged
    return min_idx, merged


def coalescer_raw_lines_misma_fila(raw_lines, page=None, verticales=None):
    """
    Fusiona fragmentos rawdict emitidos por separado sobre la misma línea base (p.ej. negritas inline)
    cuando comparten fila, tamaño compatible, espaciado de palabra y sin divisores vectoriales.
    """
    if not raw_lines or len(raw_lines) < 2:
        return list(raw_lines or [])

    if verticales is None and page is not None:
        try:
            verticales, _, _, _ = _extraer_geometria_drawings_detallada(page)
        except Exception:
            verticales = []
    verticales = verticales or []

    salida_pos = []
    horizontales = []
    for idx, ln in enumerate(raw_lines):
        if _es_linea_horizontal_raw(ln):
            horizontales.append((idx, ln, _meta_raw_line_fila(ln)))
        else:
            salida_pos.append((idx, ln))

    horizontales.sort(key=lambda it: (it[2]["cy"], it[2]["x0"]))
    filas = []
    for item in horizontales:
        meta = item[2]
        fila_dest = None
        for fila in filas:
            if _misma_fila_coalescer(fila["ref"], meta):
                fila_dest = fila
                break
        if fila_dest is None:
            filas.append({"ref": dict(meta), "items": [item]})
        else:
            fila_dest["items"].append(item)

    for fila in filas:
        items_row = sorted(fila["items"], key=lambda it: (it[2]["x0"], it[2]["x1"]))
        grupo_actual = [items_row[0]]
        meta_grupo = dict(items_row[0][2])
        for item in items_row[1:]:
            meta_cand = item[2]
            if _pueden_coalescer_misma_fila(meta_grupo, meta_cand, verticales):
                grupo_actual.append(item)
                meta_grupo["x1"] = max(meta_grupo["x1"], meta_cand["x1"])
                meta_grupo["y0"] = min(meta_grupo["y0"], meta_cand["y0"])
                meta_grupo["y1"] = max(meta_grupo["y1"], meta_cand["y1"])
                meta_grupo["h"] = max(1.0, meta_grupo["y1"] - meta_grupo["y0"])
                meta_grupo["cy"] = (meta_grupo["y0"] + meta_grupo["y1"]) / 2.0
            else:
                salida_pos.append(_combinar_grupo_raw_lines(grupo_actual))
                grupo_actual = [item]
                meta_grupo = dict(meta_cand)
        salida_pos.append(_combinar_grupo_raw_lines(grupo_actual))

    salida_pos.sort(key=lambda it: (it[0], float(it[1].get("bbox", (0, 0, 0, 0))[1]), float(it[1].get("bbox", (0, 0, 0, 0))[0])))
    return [ln for _, ln in salida_pos]


def dividir_raw_lines_por_columnas(raw_lines, page=None):
    """
    Separa líneas rawdict cuando PyMuPDF fusionó dos o más columnas estrechas (6-12 pt)
    sobre la misma línea base, usando divisores vectoriales o canales vacíos persistentes.
    """
    if not raw_lines:
        return []

    verticales = []
    if page is not None:
        try:
            verticales, _, _, _ = _extraer_geometria_drawings_detallada(page)
        except Exception:
            verticales = []

    tras_vert = []
    for ln in raw_lines:
        tras_vert.extend(_dividir_linea_por_verticales(ln, verticales))

    tras_coal = coalescer_raw_lines_misma_fila(tras_vert, page=page, verticales=verticales)

    # Detección iterativa de gutters persistentes sin borde vectorial
    actual = list(tras_coal)
    for _ in range(4):
        idx_bb = [(i, ln.get("bbox", (0.0, 0.0, 0.0, 0.0))) for i, ln in enumerate(actual)]
        bandas = _agrupar_bandas_verticales(idx_bb)
        x_splits_por_idx = {}
        hubo_split = False
        for banda in bandas:
            sub_lines = [actual[i] for i, _ in banda]
            x_gut = _encontrar_gutter_persistente_en_banda(sub_lines)
            if x_gut is not None:
                for i, bb in banda:
                    if bb[0] < x_gut - 4.0 and bb[2] > x_gut + 4.0:
                        x_splits_por_idx[i] = x_gut
                        hubo_split = True
        if not hubo_split:
            break
        nuevo = []
        for i, ln in enumerate(actual):
            if i in x_splits_por_idx:
                l_izq, l_der = _particionar_raw_line_en_x(ln, x_splits_por_idx[i])
                if l_izq is not None and l_der is not None:
                    nuevo.append(l_izq)
                    nuevo.append(l_der)
                    continue
            nuevo.append(ln)
        actual = nuevo

    return actual


def _extraer_obstaculos_pagina(page):
    """Extrae geometría vectorial (bordes, celdas, rellenos) e imágenes para detectar separadores."""
    obst = {
        "verticales": [],
        "horizontales": [],
        "cajas": [],
        "cajas_con_borde": [],
        "imagenes": [],
    }
    if page is None:
        return obst
    try:
        pw, ph = float(page.rect.width), float(page.rect.height)
        verticales, horizontales, celdas, celdas_relleno = _extraer_geometria_drawings_detallada(page)
        cajas = []
        cajas_con_borde = []
        for rr_src in celdas:
            rr = fitz.Rect(rr_src)
            if rr.width >= pw * 0.92 and rr.height >= ph * 0.92:
                continue
            if rr.width >= 8.0 and rr.height >= 6.0:
                cajas.append(rr)
                cajas_con_borde.append(rr)
        for rr_src in celdas_relleno:
            rr = fitz.Rect(rr_src)
            if rr.width >= pw * 0.92 and rr.height >= ph * 0.92:
                continue
            if rr.width >= 8.0 and rr.height >= 6.0:
                cajas.append(rr)
        obst["verticales"] = verticales
        obst["horizontales"] = horizontales
        obst["cajas"] = cajas
        obst["cajas_con_borde"] = cajas_con_borde
    except Exception:
        pass

    try:
        imgs = []
        for info in page.get_image_info(xrefs=False):
            bb = info.get("bbox")
            if bb:
                imgs.append(fitz.Rect(bb))
        obst["imagenes"] = imgs
    except Exception:
        pass
    return obst


def _contenedor_de_linea(meta, cajas):
    """Retorna índice de la caja/celda más pequeña que envuelve sustancialmente a la línea."""
    x0, y0, x1, y1 = meta["x0"], meta["y0"], meta["x1"], meta["y1"]
    cy = meta["cy"]
    w = max(1.0, meta["w"])
    mejor_idx = None
    mejor_area = None
    for idx, c in enumerate(cajas):
        if not (c.y0 - 1.5 <= cy <= c.y1 + 1.5):
            continue
        ov_x = min(c.x1, x1) - max(c.x0, x0)
        if ov_x / w < 0.80:
            continue
        if c.width < w + 2.0 and c.height < meta["h"] * 1.35:
            # Resaltado parcial inline de una línea, no contenedor de bloque
            continue
        area = c.get_area()
        if mejor_area is None or area < mejor_area:
            mejor_area = area
            mejor_idx = idx
    return mejor_idx


def _es_imagen_fondo_comun(ir, rect_a, rect_b):
    """Indica si una imagen actúa como fondo compartido detrás de ambas líneas."""
    inter_a = ir & rect_a
    inter_b = ir & rect_b
    area_a = max(1e-6, rect_a.get_area())
    area_b = max(1e-6, rect_b.get_area())
    cubre_a = (not inter_a.is_empty) and (inter_a.get_area() / area_a >= 0.45)
    cubre_b = (not inter_b.is_empty) and (inter_b.get_area() / area_b >= 0.45)
    return cubre_a and cubre_b


def _hay_obstaculo_entre_lineas(meta_a, meta_b, obst, is_ocr=False):
    """Detecta bordes, divisores, cambios de celda, cajas separadoras o imágenes entre dos líneas."""
    cajas = obst["cajas_con_borde"] if is_ocr else obst["cajas"]
    if cajas and _contenedor_de_linea(meta_a, cajas) != _contenedor_de_linea(meta_b, cajas):
        return True

    x_lo = min(meta_a["x0"], meta_b["x0"])
    x_hi = max(meta_a["x1"], meta_b["x1"])
    a_oy = meta_a["origin_y"]
    ul_zone_bot = a_oy + max(2.4, 0.24 * meta_a["tamano"])
    verticales = obst["verticales"]

    for hy, hx0, hx1 in obst["horizontales"]:
        if hx1 <= x_lo + 2.0 or hx0 >= x_hi - 2.0:
            continue
        if ul_zone_bot < hy <= meta_b["y0"] + 1.5:
            return True
        if meta_a["y0"] <= hy <= meta_b["y0"] + 1.5:
            if _segmento_toca_vertical(hy, hx0, hx1, verticales) or (hx0 <= x_lo - 2.0 and hx1 >= x_hi + 2.0):
                return True

    cx_lo = min(meta_a["cx"], meta_b["cx"])
    cx_hi = max(meta_a["cx"], meta_b["cx"])
    for vx, vy0, vy1 in verticales:
        if vy0 <= meta_b["y1"] - 1.0 and vy1 >= meta_a["y0"] + 1.0:
            if cx_lo < vx < cx_hi:
                return True

    for r in cajas:
        if r.x1 <= x_lo + 1.0 or r.x0 >= x_hi - 1.0:
            continue
        if r.y0 <= meta_a["y0"] + 1.0 and r.y1 >= meta_b["y1"] - 1.0:
            continue
        r_cy = (r.y0 + r.y1) / 2.0
        if meta_a["cy"] <= r_cy <= meta_b["cy"] and r.y0 >= meta_a["y0"] - 1.0 and r.y1 <= meta_b["y1"] + 1.0:
            return True

    if is_ocr:
        return False

    rect_a = fitz.Rect(meta_a["x0"], meta_a["y0"], meta_a["x1"], meta_a["y1"])
    rect_b = fitz.Rect(meta_b["x0"], meta_b["y0"], meta_b["x1"], meta_b["y1"])
    for ir in obst["imagenes"]:
        if _es_imagen_fondo_comun(ir, rect_a, rect_b):
            continue
        if ir.x1 <= x_lo + 1.0 or ir.x0 >= x_hi - 1.0:
            continue
        if ir.y1 >= meta_a["y1"] - 1.0 and ir.y0 <= meta_b["y0"] + 1.0:
            return True
        if ir.y0 >= meta_a["y0"] - 1.0 and ir.y1 <= meta_b["y1"] + 1.0:
            return True

    return False


def _es_inicio_lista(texto):
    """Detecta viñetas o ítems numerados/alfabéticos al inicio de una línea."""
    return bool(_RE_INICIO_LISTA.match((texto or "").lstrip()))


def _familia_principal_linea(blk):
    """Devuelve (clave_familia, clase_generica) dominante por peso de caracteres en la línea."""
    spans = [sp for sp in blk.get("spans", []) if (sp.get("texto") or "").strip()]
    if not spans:
        f_base = blk.get("fuente", "helv")
        fl = int(blk.get("flags", 0) or 0)
        return normalizar_clave_familia(f_base), clasificar_familia(f_base, fl)

    conteos = {}
    for sp in spans:
        txt = (sp.get("texto") or "").strip()
        f_sp = sp.get("fuente") or blk.get("fuente", "helv")
        fl_sp = (FLAG_NEGRITA if sp.get("negrita") else 0) | (FLAG_ITALICO if sp.get("cursiva") else 0)
        clave = normalizar_clave_familia(f_sp)
        clase = clasificar_familia(f_sp, fl_sp)
        conteos[(clave, clase)] = conteos.get((clave, clase), 0) + len(txt)

    (clave_dom, clase_dom) = max(conteos.items(), key=lambda it: it[1])[0]
    return clave_dom, clase_dom


def _familias_equivalentes(clave_a, clase_a, clave_b, clase_b):
    if clave_a == clave_b:
        return True
    for grupo in _GRUPOS_EQUIVALENCIA_FAMILIA:
        if clave_a in grupo and clave_b in grupo:
            return True
    return False


def _perfil_estilo_linea(blk):
    spans = [sp for sp in blk.get("spans", []) if (sp.get("texto") or "").strip()]
    if not spans:
        fl = int(blk.get("flags", 0) or 0)
        neg = bool(fl & FLAG_NEGRITA)
        cur = bool(fl & FLAG_ITALICO)
        return neg, cur, cur
    all_bold = all(bool(sp.get("negrita", False)) for sp in spans)
    all_italic = all(bool(sp.get("cursiva", False)) for sp in spans)
    any_italic = any(bool(sp.get("cursiva", False)) for sp in spans)
    return all_bold, all_italic, any_italic


def _tipografia_compatible(blk_a, meta_a, blk_b, meta_b):
    """Comprueba continuidad de tamaño, peso tipográfico y familia entre dos líneas."""
    t_a, t_b = max(1.0, meta_a["tamano"]), max(1.0, meta_b["tamano"])
    if max(t_a, t_b) / min(t_a, t_b) > 1.15:
        return False

    bold_a, all_it_a, any_it_a = _perfil_estilo_linea(blk_a)
    bold_b, all_it_b, any_it_b = _perfil_estilo_linea(blk_b)
    if bold_a != bold_b:
        return False
    if (all_it_a and not any_it_b) or (all_it_b and not any_it_a):
        return False

    clave_a, clase_a = meta_a["fam_clave"], meta_a["fam_clase"]
    clave_b, clase_b = meta_b["fam_clave"], meta_b["fam_clase"]
    return _familias_equivalentes(clave_a, clase_a, clave_b, clase_b)


def _estimar_ancho_primera_palabra(texto, tamano):
    palabras = (texto or "").strip().split()
    if not palabras:
        return 0.0
    return len(palabras[0]) * 0.50 * max(6.0, tamano)


def _espaciado_vertical_compatible(para_metas, prev_m, cand_meta, is_ocr):
    """Valida gap vertical, step de baseline y consistencia de interlineado del párrafo."""
    h_ref = max(prev_m["h"], cand_meta["h"], 1.0)
    gap = cand_meta["y0"] - prev_m["y1"]
    step = cand_meta["origin_y"] - prev_m["origin_y"]
    tam_min = min(prev_m["tamano"], cand_meta["tamano"])
    tam_max = max(prev_m["tamano"], cand_meta["tamano"])
    size_ref = max(tam_max, 8.0)
    step_coherente = (0.80 * size_ref <= step <= 2.30 * size_ref)
    min_gap = (-0.45 * h_ref) if step_coherente else (-0.20 * h_ref)
    if gap < min_gap or gap > 0.75 * h_ref:
        return False

    if step < 1.04 * tam_min or step > 2.55 * tam_max:
        return False

    if len(para_metas) >= 2:
        steps_prev = [
            para_metas[k + 1]["origin_y"] - para_metas[k]["origin_y"]
            for k in range(len(para_metas) - 1)
        ]
        med_step = statistics.median(steps_prev)
        step_tol = max(3.5 if is_ocr else 2.5, (0.28 if is_ocr else 0.22) * med_step)
        if abs(step - med_step) > step_tol:
            return False
        prev_gap = para_metas[-1]["y0"] - para_metas[-2]["y1"]
        if gap - prev_gap > max(3.5, 0.32 * h_ref):
            return False

    return True


def _resolver_modo_margen_parrafo(para_metas, prev_blk, cand_meta, size_ref):
    """Determina si cand_meta comparte alineación ('left', 'center', 'right') con el párrafo."""
    tol = max(4.0, 0.40 * size_ref)
    if len(para_metas) == 1:
        first_m = para_metas[0]
        if abs(cand_meta["x0"] - first_m["x0"]) <= tol:
            return "left"
        if (
            0.0 < (first_m["x0"] - cand_meta["x0"]) <= 3.5 * size_ref
            and (
                first_m["x1"] >= cand_meta["x0"] + 0.65 * cand_meta["w"]
                or abs(first_m["x1"] - cand_meta["x1"]) <= max(25.0, 2.5 * size_ref)
            )
        ):
            return "left"
        if (
            _es_inicio_lista(prev_blk.get("texto", ""))
            and 0.0 < (cand_meta["x0"] - first_m["x0"]) <= 2.5 * size_ref
            and first_m["x1"] >= cand_meta["x1"] - max(25.0, 2.5 * size_ref)
        ):
            return "left"
        if abs(first_m["cx"] - cand_meta["cx"]) <= tol:
            return "center"
        if abs(first_m["x1"] - cand_meta["x1"]) <= tol:
            return "right"
        return None

    body_x0 = statistics.median([m["x0"] for m in para_metas[1:]])
    dx_primera = body_x0 - para_metas[0]["x0"]
    primera_compatible = (
        abs(para_metas[0]["x0"] - body_x0) <= tol
        or 0.0 < (para_metas[0]["x0"] - body_x0) <= 3.5 * size_ref
        or (dx_primera >= 4.0 and dx_primera <= min(0.35 * (cand_meta["x1"] - para_metas[0]["x0"]), 60.0))
    )
    if primera_compatible and abs(cand_meta["x0"] - body_x0) <= tol:
        return "left"
    if all(abs(m["cx"] - cand_meta["cx"]) <= tol for m in para_metas):
        return "center"
    if all(abs(m["x1"] - cand_meta["x1"]) <= tol for m in para_metas):
        return "right"
    return None


def _es_fin_explicito_parrafo_izquierdo(para_metas, prev_blk, prev_m, cand_blk, cand_meta, size_ref):
    """Detecta si prev_blk terminó demasiado corto (fin de párrafo) para evitar unir el siguiente."""
    col_right = max(max(m["x1"] for m in para_metas), cand_meta["x1"])
    col_left = min(min(m["x0"] for m in para_metas), cand_meta["x0"])
    first_w = _estimar_ancho_primera_palabra(cand_blk.get("texto", ""), size_ref)
    sobrante = col_right - prev_m["x1"]
    txt_prev = prev_blk.get("texto", "").rstrip()
    if txt_prev.endswith((".", "!", "?", ":", "…", ")", "]", '"', "”", "’")):
        if sobrante > max(24.0, first_w + 10.0):
            return True
    elif sobrante > max(32.0, first_w + 14.0) and sobrante > 0.35 * max(1.0, col_right - col_left):
        return True
    if _es_inicio_lista(prev_blk.get("texto", "")) and len(para_metas) == 1:
        if sobrante > max(28.0, first_w + 12.0):
            return True
    return False


def _pueden_unirse_en_parrafo(para_blks, para_metas, cand_blk, cand_meta, obst, is_ocr):
    """Evalúa todas las reglas conservadoras antes de añadir cand_blk al párrafo en curso."""
    prev_blk = para_blks[-1]
    prev_m = para_metas[-1]

    if not (prev_m["horiz"] and cand_meta["horiz"]):
        return False
    if _es_inicio_lista(cand_blk.get("texto", "")):
        return False
    if not _espaciado_vertical_compatible(para_metas, prev_m, cand_meta, is_ocr):
        return False
    if not _tipografia_compatible(prev_blk, prev_m, cand_blk, cand_meta):
        return False
    if _hay_obstaculo_entre_lineas(prev_m, cand_meta, obst, is_ocr=is_ocr):
        return False

    size_ref = max(max(prev_m["tamano"], cand_meta["tamano"]), 8.0)
    ov_x = min(prev_m["x1"], cand_meta["x1"]) - max(prev_m["x0"], cand_meta["x0"])
    min_w = max(1.0, min(prev_m["w"], cand_meta["w"]))
    if ov_x <= 0.0 or (ov_x / min_w < 0.35 and ov_x < 1.5 * size_ref):
        return False

    modo_margen = _resolver_modo_margen_parrafo(para_metas, prev_blk, cand_meta, size_ref)
    if modo_margen is None:
        return False
    if modo_margen == "left" and _es_fin_explicito_parrafo_izquierdo(
        para_metas, prev_blk, prev_m, cand_blk, cand_meta, size_ref
    ):
        return False

    return True


def _construir_metas_lineas(bloques, metas_extra=None):
    """Normaliza la geometría y tipografía interna necesaria para evaluar agrupación."""
    metas = []
    for idx, blk in enumerate(bloques):
        bb = blk["bbox"]
        x0, y0, x1, y1 = float(bb[0]), float(bb[1]), float(bb[2]), float(bb[3])
        tam = float(blk.get("tamano", 10.0) or 10.0)
        extra = metas_extra[idx] if (metas_extra and idx < len(metas_extra)) else {}
        dir_vec = extra.get("dir", (1.0, 0.0))
        horiz = abs(float(dir_vec[0])) >= 0.90 and abs(float(dir_vec[1])) <= 0.20
        origin_y = extra.get("origin_y")
        if origin_y is None:
            origin_y = (y0 + y1) / 2.0 if blk.get("is_ocr") else (y1 - 0.18 * tam)
        fam_clave, fam_clase = _familia_principal_linea(blk)
        metas.append({
            "idx": idx,
            "x0": x0,
            "y0": y0,
            "x1": x1,
            "y1": y1,
            "w": max(1.0, x1 - x0),
            "h": max(1.0, y1 - y0),
            "cx": (x0 + x1) / 2.0,
            "cy": (y0 + y1) / 2.0,
            "origin_y": float(origin_y),
            "tamano": tam,
            "horiz": horiz,
            "fam_clave": fam_clave,
            "fam_clase": fam_clase,
        })
    return metas


def _lineas_solapan_fila(ma, mb):
    """True si dos líneas comparten sustancialmente la misma banda vertical (columnas/celdas vecinas)."""
    ov_y = min(ma["y1"], mb["y1"]) - max(ma["y0"], mb["y0"])
    if ov_y <= 0.0:
        return False
    ov_x = min(ma["x1"], mb["x1"]) - max(ma["x0"], mb["x0"])
    size_ref = max(ma["tamano"], mb["tamano"], 8.0)
    if ov_x > 1.0 and abs(mb["origin_y"] - ma["origin_y"]) >= 0.80 * size_ref:
        return False
    min_h = max(1.0, min(ma["h"], mb["h"]))
    return ov_y >= 0.45 * min_h


def _buscar_sucesores_columna(metas):
    """
    Construye el emparejamiento 1-a-1 de sucesor/predecesor vertical en la misma columna,
    evitando que líneas intercaladas de columnas paralelas rompan o contaminen párrafos.
    """
    n = len(metas)
    cand_abajo = {}
    for i in range(n):
        ma = metas[i]
        if not ma["horiz"]:
            continue
        candidatos = []
        for j in range(n):
            if i == j:
                continue
            mb = metas[j]
            if not mb["horiz"]:
                continue
            if _lineas_solapan_fila(ma, mb):
                continue
            if mb["cy"] <= ma["cy"] or mb["y0"] < ma["y0"] + 0.35 * ma["h"]:
                continue
            ov_x = min(ma["x1"], mb["x1"]) - max(ma["x0"], mb["x0"])
            if ov_x <= 0.0:
                continue
            h_ref = max(ma["h"], mb["h"], 1.0)
            if (mb["y0"] - ma["y1"]) > 0.85 * h_ref:
                continue
            candidatos.append((mb["y0"], j))

        if not candidatos:
            continue
        candidatos.sort(key=lambda it: it[0])
        min_y0 = candidatos[0][0]
        # Si hay múltiples columnas paralelas directamente debajo en la misma fila, no unir
        tol_fila = max(3.0, 0.35 * ma["h"])
        en_primera_fila = [j for y0_c, j in candidatos if abs(y0_c - min_y0) <= tol_fila]
        if len(en_primera_fila) != 1:
            continue
        j_best = en_primera_fila[0]
        mb = metas[j_best]

        # Verificar que ninguna otra línea en la fila de `ma` o entre `ma` y `mb` invada el span X combinado
        x_lo = min(ma["x0"], mb["x0"])
        x_hi = max(ma["x1"], mb["x1"])
        interferencia = False
        for k in range(n):
            if k == i or k == j_best:
                continue
            mk = metas[k]
            if mk["x1"] <= x_lo + 1.0 or mk["x0"] >= x_hi - 1.0:
                continue
            if _lineas_solapan_fila(ma, mk) or _lineas_solapan_fila(mb, mk):
                interferencia = True
                break
            if ma["cy"] < mk["cy"] < mb["cy"]:
                interferencia = True
                break
        if not interferencia:
            cand_abajo[i] = j_best

    # Asegurar que cada `j` tenga un único predecesor `i`
    preds_por_j = {}
    for i, j in cand_abajo.items():
        preds_por_j.setdefault(j, []).append(i)

    sucesor_unico = {}
    for i, j in cand_abajo.items():
        if len(preds_por_j.get(j, [])) == 1:
            sucesor_unico[i] = j
    return sucesor_unico


def _medir_interlineado_y_alineacion(para_metas):
    """Mide el ratio de interlineado (clamped [1.0, 2.5]) y detecta la alineación del párrafo."""
    if len(para_metas) < 2:
        return 1.18, "left"

    tam_dom = max(m["tamano"] for m in para_metas)
    steps = [
        para_metas[i + 1]["origin_y"] - para_metas[i]["origin_y"]
        for i in range(len(para_metas) - 1)
    ]
    step_med = statistics.median(steps)
    interlineado = clamp_interlineado(step_med / max(4.0, tam_dom))

    xs0 = [m["x0"] for m in para_metas]
    xs1 = [m["x1"] for m in para_metas]
    cxs = [m["cx"] for m in para_metas]
    para_x0 = min(xs0)
    para_x1 = max(xs1)
    para_w = para_x1 - para_x0

    tol_just = min(4.5, max(3.0, 0.35 * tam_dom))
    tol_align = max(4.0, 0.40 * tam_dom)

    # 1. Justified: 2+ non-last lines touch both left (allowing line 0 indent) and right edges
    non_last = para_metas[:-1]
    if len(non_last) >= 2 and para_w >= 80.0:
        tocan_ambos = sum(
            1
            for idx, m in enumerate(non_last)
            if (abs(m["x0"] - para_x0) <= tol_just or (idx == 0 and m["x0"] > para_x0))
            and abs(m["x1"] - para_x1) <= tol_just
        )
        if tocan_ambos >= 2:
            return interlineado, "justify"

    # 2. Centered: line midpoints align and left/right edges vary symmetrically
    med_cx = statistics.median(cxs)
    if (
        all(abs(cx - med_cx) <= tol_align for cx in cxs)
        and (max(xs0) - min(xs0)) > tol_align
        and (max(xs1) - min(xs1)) > tol_align
    ):
        return interlineado, "center"

    # 3. Right-aligned: right edges align and left edges vary
    med_x1 = statistics.median(xs1)
    if all(abs(x1 - med_x1) <= tol_align for x1 in xs1) and (max(xs0) - min(xs0)) > tol_align:
        return interlineado, "right"

    return interlineado, "left"


def _debe_emitir_salto_duro(blk_i, blk_next, meta_i, meta_next, para_w, alineacion):
    """True si entre la línea i y la línea i+1 debe preservarse un salto de línea duro ('\\n')."""
    txt_i = (blk_i.get("texto") or "").rstrip()
    if not txt_i or txt_i.endswith("\xad") or para_w <= 0.0:
        return False
    es_centrado_o_der = alineacion in ("center", "right")
    termina_dos_puntos = txt_i.endswith(":")
    if termina_dos_puntos and es_centrado_o_der:
        return True
    if not es_centrado_o_der and not termina_dos_puntos:
        return False

    txt_next = (blk_next.get("texto") or "").strip()
    palabras_next = txt_next.split()
    if not palabras_next:
        return False

    w_i = float(meta_i["w"]) if meta_i else max(0.0, float(blk_i["bbox"][2]) - float(blk_i["bbox"][0]))
    w_n = float(meta_next["w"]) if meta_next else max(0.0, float(blk_next["bbox"][2]) - float(blk_next["bbox"][0]))
    sz = float(meta_i["tamano"]) if meta_i else float(blk_i.get("tamano", 10.0) or 10.0)
    sz_next = float(meta_next["tamano"]) if meta_next else float(blk_next.get("tamano", sz) or sz)

    if len(palabras_next) == 1:
        w_first_next = w_n
    else:
        w_first_next = max(
            w_n * (len(palabras_next[0]) / max(1, len(txt_next))),
            _estimar_ancho_primera_palabra(txt_next, sz_next),
        )
    limite_ratio = 0.80 if es_centrado_o_der else 0.85
    return (w_i + 0.35 * sz + w_first_next) <= limite_ratio * para_w


def _anexar_separador_span_limpio(spans_unidos, prev_sp, next_sp, separador):
    """Inserta un separador ('\\n' o ' ') evitando arrastrar subrayado hacia el span siguiente."""
    if bool(prev_sp.get("subrayado")) and not (
        bool(next_sp.get("subrayado")) and prev_sp.get("color") == next_sp.get("color")
    ):
        sp_sep = dict(next_sp)
        sp_sep["texto"] = separador
        sp_sep["negrita"] = False
        sp_sep["cursiva"] = False
        sp_sep["subrayado"] = False
        spans_unidos.append(sp_sep)
    else:
        prev_sp["texto"] = prev_sp.get("texto", "") + separador


def _unir_spans_entre_lineas(spans_unidos, line_spans, salto_duro):
    """Enlaza los spans de una nueva línea con los acumulados respetando guiones suaves y saltos."""
    if not line_spans:
        return
    if not spans_unidos:
        spans_unidos.extend(line_spans)
        return

    prev_sp = spans_unidos[-1]
    next_sp = line_spans[0]
    prev_txt = prev_sp.get("texto", "")
    next_txt = next_sp.get("texto", "")

    if prev_txt.endswith("\xad"):
        prev_sp["texto"] = prev_txt[:-1]
        next_sp["texto"] = next_txt.lstrip()
    elif salto_duro:
        prev_sp["texto"] = prev_txt.rstrip(" \t\xa0")
        next_sp["texto"] = next_txt.lstrip(" \t\xa0")
        _anexar_separador_span_limpio(spans_unidos, prev_sp, next_sp, "\n")
    elif prev_txt.endswith((" ", "\t", "\xa0")) and next_txt.startswith((" ", "\t", "\xa0")):
        next_sp["texto"] = next_txt.lstrip(" ")
    elif not prev_txt.endswith((" ", "\t", "\xa0")) and not next_txt.startswith((" ", "\t", "\xa0")):
        _anexar_separador_span_limpio(spans_unidos, prev_sp, next_sp, " ")

    if next_sp.get("texto", "") != "":
        spans_unidos.extend(line_spans)
    elif len(line_spans) > 1:
        spans_unidos.extend(line_spans[1:])


def _unir_textos_y_spans_parrafo(para_blks, para_metas=None, alineacion="left"):
    """Une textos y spans de líneas en un párrafo preservando saltos duros intencionales y estilos."""
    texto_unido = ""
    spans_unidos = []
    if para_metas:
        para_w = max(m["x1"] for m in para_metas) - min(m["x0"] for m in para_metas)
    elif para_blks:
        para_w = max(float(b["bbox"][2]) for b in para_blks) - min(float(b["bbox"][0]) for b in para_blks)
    else:
        para_w = 0.0

    for b_idx, blk in enumerate(para_blks):
        txt_ln = blk.get("texto", "")
        salto_duro = False
        if b_idx == 0:
            texto_unido = txt_ln
        elif texto_unido.endswith("\xad"):
            texto_unido = texto_unido[:-1] + txt_ln.lstrip()
        else:
            meta_prev = para_metas[b_idx - 1] if (para_metas and b_idx - 1 < len(para_metas)) else None
            meta_cur = para_metas[b_idx] if (para_metas and b_idx < len(para_metas)) else None
            salto_duro = _debe_emitir_salto_duro(
                para_blks[b_idx - 1], blk, meta_prev, meta_cur, para_w, alineacion
            )
            if salto_duro:
                texto_unido = texto_unido.rstrip(" \t\xa0") + "\n" + txt_ln.lstrip(" \t\xa0")
            elif texto_unido.endswith((" ", "\t", "\xa0")) or txt_ln.startswith((" ", "\t", "\xa0")):
                texto_unido = texto_unido.rstrip(" ") + " " + txt_ln.lstrip(" ") if (
                    texto_unido.endswith(" ") and txt_ln.startswith(" ")
                ) else (texto_unido + txt_ln)
            else:
                texto_unido += " " + txt_ln

        line_spans = [dict(sp) for sp in blk.get("spans", []) if sp.get("texto", "") != ""]
        _unir_spans_entre_lineas(spans_unidos, line_spans, salto_duro)

    return texto_unido.strip(), spans_unidos


def _estilo_dominante_parrafo(para_blks):
    """Elige el bloque/span dominante del párrafo por mayor volumen de caracteres visibles."""
    conteos = {}
    meta_por_clave = {}
    for blk in para_blks:
        for sp in blk.get("spans", []):
            txt = (sp.get("texto") or "").strip()
            if not txt:
                continue
            fl = (FLAG_NEGRITA if sp.get("negrita") else 0) | (FLAG_ITALICO if sp.get("cursiva") else 0)
            clave = (
                sp.get("fuente", blk.get("fuente", "helv")),
                fl,
                round(float(sp.get("tamano", blk.get("tamano", 10.0)) or 10.0), 2),
                tuple(sp.get("color", blk.get("color", [0, 0, 0]))),
            )
            conteos[clave] = conteos.get(clave, 0) + len(txt)
            if clave not in meta_por_clave:
                meta_por_clave[clave] = (blk, sp)

    if not conteos:
        b0 = para_blks[0]
        return {
            "fuente": b0["fuente"],
            "fuente_limpia": b0["fuente_limpia"],
            "fuente_disponible": b0.get("fuente_disponible", False),
            "flags": b0["flags"],
            "tamano": b0["tamano"],
            "color": b0["color"],
        }

    clave_dom = max(conteos.items(), key=lambda it: it[1])[0]
    blk_dom, sp_dom = meta_por_clave[clave_dom]
    fl_base = int(blk_dom.get("flags", 0) or 0) & ~(FLAG_NEGRITA | FLAG_ITALICO)
    fl_dom = fl_base | clave_dom[1]
    return {
        "fuente": sp_dom.get("fuente", blk_dom["fuente"]),
        "fuente_limpia": sp_dom.get("fuente_limpia", blk_dom["fuente_limpia"]),
        "fuente_disponible": blk_dom.get("fuente_disponible", False),
        "fuente_sugerida": blk_dom.get("fuente_sugerida"),
        "negrita": bool(fl_dom & FLAG_NEGRITA),
        "cursiva": bool(fl_dom & FLAG_ITALICO),
        "flags": fl_dom,
        "tamano": float(sp_dom.get("tamano", blk_dom["tamano"])),
        "color": list(sp_dom.get("color", blk_dom["color"])),
    }


def _cumple_criterio_centrado(x0, x1, ref_x0, ref_x1, min_margen_abs=24.0, min_margen_ratio=0.12):
    """Valida si el segmento [x0, x1] está centrado horizontalmente con márgenes simétricos sustanciales."""
    ref_w = float(ref_x1) - float(ref_x0)
    if ref_w <= 0.0:
        return False
    cx_line = (x0 + x1) / 2.0
    cx_ref = (float(ref_x0) + float(ref_x1)) / 2.0
    ml = x0 - float(ref_x0)
    mr = float(ref_x1) - x1
    margen_req = max(min_margen_abs, min_margen_ratio * ref_w)
    tol_centro = min(12.0, max(6.0, 0.025 * ref_w))
    return (
        abs(cx_line - cx_ref) <= tol_centro
        and ml >= margen_req
        and mr >= margen_req
    )


def _tiene_columna_hermana_en_banda(meta, todas_metas):
    """True si existe otra línea horizontal en la misma banda vertical separada horizontalmente (p.ej. 3 columnas)."""
    if not todas_metas:
        return False
    x0, y0, x1, y1 = meta["x0"], meta["y0"], meta["x1"], meta["y1"]
    h = max(1.0, y1 - y0)
    for other in todas_metas:
        if other is meta or not other.get("horiz", True):
            continue
        ov_y = min(y1, other["y1"]) - max(y0, other["y0"])
        min_h = max(1.0, min(h, other["h"]))
        if ov_y >= 0.35 * min_h:
            if other["x1"] <= x0 - 4.0 or other["x0"] >= x1 + 4.0:
                return True
    return False


def _alinea_con_margen_izq_pagina(meta, todas_metas, pr):
    """True si la línea comparte el margen izquierdo real de otras líneas no centradas de la página."""
    if not todas_metas or pr is None:
        return False
    x0 = meta["x0"]
    if x0 > pr.x0 + 0.25 * pr.width:
        return False
    coincidentes = 0
    tiene_no_centrada = False
    for other in todas_metas:
        if other is meta or not other.get("horiz", True):
            continue
        if abs(other["x0"] - x0) <= 6.0:
            coincidentes += 1
            if not _cumple_criterio_centrado(other["x0"], other["x1"], pr.x0, pr.x1):
                tiene_no_centrada = True
    return coincidentes >= 2 and tiene_no_centrada


def _detectar_alineacion_linea_simple(meta, obst, page, blk=None, todas_metas=None):
    """Detecta 'center' para líneas únicas centradas respecto a su contenedor/barra o ancho de página."""
    if not meta.get("horiz", True):
        return "left"
    if blk is not None and _es_inicio_lista(blk.get("texto", "")):
        return "left"
    if _tiene_columna_hermana_en_banda(meta, todas_metas):
        return "left"

    x0, x1 = meta["x0"], meta["x1"]
    cajas = obst.get("cajas", []) if obst else []
    c_idx = _contenedor_de_linea(meta, cajas) if cajas else None
    if c_idx is not None:
        c = cajas[c_idx]
        if _cumple_criterio_centrado(x0, x1, c.x0, c.x1):
            return "center"
        if page is not None:
            pr = page.rect
            if (
                _cumple_criterio_centrado(x0, x1, c.x0, c.x1, min_margen_abs=16.0, min_margen_ratio=0.08)
                and _cumple_criterio_centrado(x0, x1, pr.x0, pr.x1)
            ):
                return "center"
        return "left"

    if page is not None:
        pr = page.rect
        if (x1 - x0) >= 0.72 * pr.width:
            return "left"
        if _alinea_con_margen_izq_pagina(meta, todas_metas, pr):
            return "left"
        if _cumple_criterio_centrado(x0, x1, pr.x0, pr.x1):
            return "center"
        if todas_metas:
            horiz_ms = [m for m in todas_metas if m.get("horiz", True)]
            if len(horiz_ms) >= 3:
                cx0 = min(m["x0"] for m in horiz_ms)
                cx1 = max(m["x1"] for m in horiz_ms)
                if (cx1 - cx0) >= 0.50 * pr.width and _cumple_criterio_centrado(x0, x1, cx0, cx1):
                    return "center"
    return "left"


def _normalizar_bloque_linea_simple(blk, alineacion="left"):
    """Asegura el contrato completo de campos de párrafo para un bloque de línea única."""
    copia = dict(blk)
    copia["spans"] = [dict(sp) for sp in blk.get("spans", [])]
    copia["bbox"] = list(blk["bbox"])
    copia["es_parrafo"] = False
    copia["interlineado"] = 1.18
    copia["alineacion"] = normalizar_alineacion(alineacion)
    copia["sangria_primera_linea"] = 0.0
    copia["sangria_francesa"] = 0.0
    copia["lineas"] = []
    copia["negrita"] = bool(blk.get("negrita", False)) or bool(blk.get("flags", 0) & FLAG_NEGRITA)
    copia["cursiva"] = bool(blk.get("cursiva", False)) or bool(blk.get("flags", 0) & FLAG_ITALICO)
    return copia


def _medir_sangria_primera_linea(para_metas, alineacion):
    """Mide la sangría de primera línea en puntos PDF respecto al margen izquierdo del cuerpo."""
    if len(para_metas) < 2 or alineacion not in ("left", "justify"):
        return 0.0
    size_ref = max(max(float(m["tamano"]) for m in para_metas), 8.0)
    xs = [float(m["x0"]) for m in para_metas[1:]]
    if (max(xs) - min(xs)) > max(6.0, 0.5 * size_ref):
        return 0.0
    body_x0 = statistics.median(xs)
    delta = float(para_metas[0]["x0"]) - body_x0
    if 4.0 <= delta <= 3.5 * size_ref:
        return round(float(delta), 2)
    return 0.0


def _medir_sangria_francesa(lineas, alineacion, ancho_bloque):
    """
    Mide la sangría francesa (hanging indent): cuando len(lineas) >= 2, alineación left/justify,
    y lineas[0].x0 < median(lineas[1:].x0) - 4.0.
    Si 4.0 <= delta <= min(0.35 * ancho_bloque, 60.0), retorna round(delta, 2) (si no, 0.0).
    """
    if len(lineas) < 2 or alineacion not in ("left", "justify"):
        return 0.0
    xs_rest = [float(m["x0"]) for m in lineas[1:]]
    median_rest = statistics.median(xs_rest)
    x0_0 = float(lineas[0]["x0"])
    if x0_0 < median_rest - 4.0:
        delta = median_rest - x0_0
        limite_max = min(0.35 * float(ancho_bloque), 60.0) if ancho_bloque > 0 else 60.0
        if 4.0 <= delta <= limite_max:
            return round(float(delta), 2)
    return 0.0


def _construir_bloque_parrafo(para_blks, para_metas, para_id):
    """Empaqueta un grupo de 2+ líneas en el diccionario unificado de párrafo del contrato."""
    hijas = [_normalizar_bloque_linea_simple(b) for b in para_blks]
    dom = _estilo_dominante_parrafo(hijas)
    interlineado, alineacion = _medir_interlineado_y_alineacion(para_metas)
    sangria_primera_linea = _medir_sangria_primera_linea(para_metas, alineacion)
    ancho_bloque = max(m["x1"] for m in para_metas) - min(m["x0"] for m in para_metas)
    sangria_francesa = _medir_sangria_francesa(para_metas, alineacion, ancho_bloque)
    texto_unido, spans_unidos = _unir_textos_y_spans_parrafo(
        hijas, para_metas=para_metas, alineacion=alineacion
    )
    is_ocr = bool(hijas[0].get("is_ocr", False))
    bbox = [
        min(m["x0"] for m in para_metas),
        min(m["y0"] for m in para_metas),
        max(m["x1"] for m in para_metas),
        max(m["y1"] for m in para_metas),
    ]
    return {
        "id": para_id,
        "bbox": bbox,
        "texto": texto_unido,
        "fuente": dom["fuente"],
        "fuente_limpia": dom["fuente_limpia"],
        "fuente_disponible": dom["fuente_disponible"],
        "fuente_sugerida": dom.get("fuente_sugerida"),
        "negrita": dom.get("negrita", False),
        "cursiva": dom.get("cursiva", False),
        "flags": dom["flags"],
        "tamano": dom["tamano"],
        "color": dom["color"],
        "is_ocr": is_ocr,
        "spans": spans_unidos,
        "es_parrafo": True,
        "interlineado": interlineado,
        "alineacion": alineacion,
        "sangria_primera_linea": sangria_primera_linea,
        "sangria_francesa": sangria_francesa,
        "lineas": hijas,
    }


def agrupar_bloques_en_parrafos(bloques, metas_extra=None, page=None):
    """
    Agrupa conservadoramente líneas contiguas de una misma columna en bloques de párrafo,
    midiendo interlineado y alineación, y conservando `lineas` originales para fallback Alt+click.
    """
    if not bloques:
        return []

    obst = _extraer_obstaculos_pagina(page)
    metas = _construir_metas_lineas(bloques, metas_extra=metas_extra)
    sucesores = _buscar_sucesores_columna(metas)
    tiene_predecesor = set(sucesores.values())

    # Iniciar cadenas desde cada cabeza de columna/párrafo respetando el orden original
    grupos = []
    visitados = set()
    for i in range(len(bloques)):
        if i in visitados or i in tiene_predecesor:
            continue
        cur = i
        while cur is not None and cur not in visitados:
            visitados.add(cur)
            para_indices = [cur]
            nxt = sucesores.get(cur)
            while nxt is not None and nxt not in visitados:
                para_blks = [bloques[idx] for idx in para_indices]
                para_metas = [metas[idx] for idx in para_indices]
                is_ocr_grupo = bool(para_blks[0].get("is_ocr", False))
                if _pueden_unirse_en_parrafo(
                    para_blks, para_metas, bloques[nxt], metas[nxt], obst, is_ocr_grupo
                ):
                    visitados.add(nxt)
                    para_indices.append(nxt)
                    nxt = sucesores.get(nxt)
                else:
                    break
            grupos.append(para_indices)
            cur = nxt if (nxt is not None and nxt not in visitados) else None

    # Por seguridad, añadir cualquier línea aislada en caso de ciclo geométrico
    for i in range(len(bloques)):
        if i not in visitados:
            grupos.append([i])

    grupos.sort(key=lambda g: g[0])

    resultado = []
    para_counter = 0
    for grp in grupos:
        if len(grp) == 1:
            idx0 = grp[0]
            alin_simple = _detectar_alineacion_linea_simple(
                metas[idx0], obst, page, blk=bloques[idx0], todas_metas=metas
            )
            resultado.append(_normalizar_bloque_linea_simple(bloques[idx0], alineacion=alin_simple))
        else:
            para_blks = [bloques[idx] for idx in grp]
            para_metas = [metas[idx] for idx in grp]
            is_ocr_grupo = bool(para_blks[0].get("is_ocr", False))
            prefijo = "ocr-para-" if is_ocr_grupo else "para-"
            resultado.append(
                _construir_bloque_parrafo(para_blks, para_metas, f"{prefijo}{para_counter}")
            )
            para_counter += 1

    return resultado
