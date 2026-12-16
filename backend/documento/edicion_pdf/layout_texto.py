import math
import re
import fitz

from .comun import normalizar_color, FLAG_NEGRITA, FLAG_ITALICO
from .parrafos import clamp_interlineado, normalizar_alineacion
from .fuentes import (
    limpiar_nombre_fuente,
    normalizar_clave_familia,
    resolver_fuente_completa,
    medir_texto,
    _dividir_runs_mixtos,
    _registrar_fuente_en_pagina,
    insertar_texto_con_fuente,
    necesita_negrita_sintetica,
    calcular_factor_escala_metrica,
    extraer_descriptor_fuente_pdf,
)
from .geometria import _bboxes_similares, _extraer_geometria_drawings_detallada
from .layout_subrayados import (
    _drawing_tiene_trazo,
    _agregar_verticales_de_item,
    _recopilar_segmentos_verticales,
    _segmento_toca_vertical,
    _extraer_candidato_linea_subrayado,
    _extraer_candidatos_subrayado_detalle,
    _extraer_candidatos_subrayado,
    _calcular_mascara_subrayado_chars,
    _agrupar_chars_por_subrayado,
    _filtrar_segmentos_subrayado_para_span,
    _dividir_span_por_subrayados_rawdict,
    _emitir_trazo_subrayado,
    _siguiente_subrayado_mismo_color,
    _extender_subrayado_activo,
    _actualizar_subrayado_segmento,
)

def _normalizar_sangria_efectiva(sangria_primera_linea, ancho_max, alineacion="left"):
    """Retorna sangría efectiva en pt si aplica (left/justify y < 50% del ancho); 0.0 en otro caso."""
    if normalizar_alineacion(alineacion) not in ("left", "justify"):
        return 0.0
    try:
        s = float(sangria_primera_linea or 0.0)
    except (TypeError, ValueError):
        return 0.0
    if not math.isfinite(s) or s <= 0.0 or s >= float(ancho_max) * 0.5:
        return 0.0
    return s


def _normalizar_sangria_francesa_efectiva(sangria_francesa, ancho_max, alineacion="left"):
    """Retorna sangría francesa efectiva en pt si aplica (left/justify y <= 40% del ancho); 0.0 en otro caso."""
    if normalizar_alineacion(alineacion) not in ("left", "justify"):
        return 0.0
    try:
        sf = float(sangria_francesa or 0.0)
    except (TypeError, ValueError):
        return 0.0
    if not math.isfinite(sf) or sf <= 0.0:
        return 0.0
    return max(0.0, min(float(ancho_max) * 0.4, sf))


def _envolver_parrafo_texto(
    parrafo, fuente_info, tamano, ancho_max, permitir_corte_palabra, ancho_primera_linea=None,
    ancho_continuacion=None
):
    """Envuelve un párrafo de texto plano en líneas que quepan dentro de ancho_max (o ancho_continuacion)."""
    lineas = []
    palabras = parrafo.split(" ")
    linea_actual = ""
    limite_primera = ancho_max if ancho_primera_linea is None else ancho_primera_linea
    limite_resto = ancho_max if ancho_continuacion is None else ancho_continuacion
    for palabra in palabras:
        if not palabra and linea_actual:
            continue
        limite_actual = limite_primera if not lineas else limite_resto
        candidato = (linea_actual + " " + palabra) if linea_actual else palabra
        if medir_texto(candidato, fuente_info, tamano) <= limite_actual:
            linea_actual = candidato
        else:
            if linea_actual:
                lineas.append(linea_actual)
                linea_actual = ""
            limite_actual = limite_primera if not lineas else limite_resto
            if medir_texto(palabra, fuente_info, tamano) <= limite_actual:
                linea_actual = palabra
            elif not permitir_corte_palabra:
                return None
            else:
                trozo = ""
                for ch in palabra:
                    limite_ch = limite_primera if not lineas else limite_resto
                    if medir_texto(trozo + ch, fuente_info, tamano) <= limite_ch:
                        trozo += ch
                    else:
                        if trozo:
                            lineas.append(trozo)
                        trozo = ch
                linea_actual = trozo
    if linea_actual:
        lineas.append(linea_actual)
    return lineas


def _envolver_texto_con_breaks(
    texto, fuente_info, tamano, ancho_max, permitir_corte_palabra=True,
    sangria_primera_linea=0.0, sangria_francesa=0.0
):
    """Envuelve el texto en líneas dentro de ancho_max y retorna (lineas, es_fin_parrafo, es_primera_linea_parrafo)."""
    ancho_max = max(8.0, float(ancho_max))
    sangria_eff = _normalizar_sangria_efectiva(sangria_primera_linea, ancho_max, "left")
    sangria_fr_eff = _normalizar_sangria_francesa_efectiva(sangria_francesa, ancho_max, "left")
    ancho_linea_primera = max(8.0, ancho_max - sangria_eff) if sangria_eff > 0.0 else ancho_max
    ancho_continuacion = max(8.0, ancho_max - sangria_fr_eff) if sangria_fr_eff > 0.0 else ancho_max

    lineas_resultado = []
    es_fin_parrafo = []
    es_primera_linea_parrafo = []
    parrafos = texto.replace("\r\n", "\n").replace("\r", "\n").replace("\xa0", " ").split("\n")

    for p_idx, parrafo in enumerate(parrafos):
        if not parrafo.strip():
            lineas_resultado.append("")
            es_fin_parrafo.append(True)
            es_primera_linea_parrafo.append(True)
            continue
        ancho_prim = ancho_linea_primera if sangria_eff > 0.0 else None
        lineas_parrafo = _envolver_parrafo_texto(
            parrafo, fuente_info, tamano, ancho_max, permitir_corte_palabra,
            ancho_primera_linea=ancho_prim,
            ancho_continuacion=(ancho_continuacion if sangria_fr_eff > 0.0 else None),
        )
        if lineas_parrafo is None:
            return None, None, None
        for idx, ln in enumerate(lineas_parrafo):
            lineas_resultado.append(ln)
            es_fin_parrafo.append(idx == len(lineas_parrafo) - 1)
            es_primera_linea_parrafo.append(idx == 0)

    while len(lineas_resultado) > 1 and not lineas_resultado[-1]:
        lineas_resultado.pop()
        es_fin_parrafo.pop()
        es_primera_linea_parrafo.pop()

    if es_fin_parrafo:
        es_fin_parrafo[-1] = True

    return lineas_resultado, es_fin_parrafo, es_primera_linea_parrafo


def _envolver_texto(texto, fuente_info, tamano, ancho_max, permitir_corte_palabra=True):
    """Envuelve el texto en líneas que quepan dentro de ancho_max."""
    lineas, _, _ = _envolver_texto_con_breaks(
        texto, fuente_info, tamano, ancho_max, permitir_corte_palabra=permitir_corte_palabra
    )
    return lineas


def _resolver_estilo_fuente_span(sp, fuente_default, flags_default):
    """Resuelve nombre de fuente, flags y overrides explícitos de negrita/cursiva para un span."""
    sp_fuente = sp.get("fuente") or fuente_default
    tiene_neg = "negrita" in sp and sp["negrita"] is not None
    tiene_cur = "cursiva" in sp and sp["cursiva"] is not None
    sp_neg = bool(sp["negrita"]) if tiene_neg else bool(flags_default & FLAG_NEGRITA)
    sp_cur = bool(sp["cursiva"]) if tiene_cur else bool(flags_default & FLAG_ITALICO)
    sp_flags = (flags_default & ~(FLAG_NEGRITA | FLAG_ITALICO)) | (FLAG_NEGRITA if sp_neg else 0) | (FLAG_ITALICO if sp_cur else 0)
    sp_fuente_arg = limpiar_nombre_fuente(sp_fuente) if (tiene_neg or tiene_cur) else sp_fuente
    return sp_fuente_arg, sp_flags, (sp_neg if tiene_neg else None), (sp_cur if tiene_cur else None)


def _aplicar_calibracion_optica_span(doc, page, fuente_req, tamano, texto_orig, ancho_orig, fuente_info):
    """
    Si la fuente resuelta es un sustituto/fallback (familia diferente a la solicitada o no embebida),
    calcula el factor de escala óptica [0.82, 1.18] para calibrar visualmente el tamaño.
    Si la familia solicitada coincide exactamente con la resuelta o no hay diferencia significativa, retorna tamano intacto.
    """
    if not fuente_req or tamano <= 0 or not fuente_info:
        return tamano
    clave_req = normalizar_clave_familia(fuente_req)
    tipo, valor = fuente_info
    f_obj = valor[0] if tipo == "mixta" else valor
    nombre_res = getattr(f_obj, "name", str(f_obj)) if f_obj else ""
    clave_res = normalizar_clave_familia(nombre_res)

    if clave_req and clave_res and (clave_req == clave_res or clave_req in clave_res or clave_res in clave_req):
        return tamano  # Misma familia exacta resuelta -> nunca alterar tamaño

    desc = extraer_descriptor_fuente_pdf(doc, page, fuente_req) if (doc and page) else None
    factor = calcular_factor_escala_metrica(
        f_obj, tamano, texto_original=texto_orig, ancho_original=ancho_orig, descriptor=desc
    )
    if abs(factor - 1.0) <= 0.03:
        return tamano
    return round(max(4.0, tamano * factor), 2)


def _normalizar_un_span(doc, page, sp, fuente_default, flags_default, tamano_default, color_default):
    """Normaliza un diccionario de span de entrada y resuelve su tipografía, o None si está vacío."""
    if not isinstance(sp, dict):
        return None
    sp_texto = str(sp.get("texto", "") or "").replace("\xa0", " ").replace("\t", " ")
    if sp_texto == "":
        return None

    sp_fuente_arg, sp_flags, neg_override, cur_override = _resolver_estilo_fuente_span(
        sp, fuente_default, flags_default
    )

    tam_def = float(tamano_default)
    raw_tam = sp.get("tamano")
    try:
        sp_tam = float(raw_tam) if raw_tam is not None and raw_tam != "" else tam_def
    except Exception:
        sp_tam = tam_def
    if not math.isfinite(sp_tam) or sp_tam <= 0.0:
        sp_tam = tam_def
    sp_tam = max(4.0, sp_tam)

    sp_color = normalizar_color(sp["color"]) if ("color" in sp and sp["color"] is not None) else color_default
    sp_subrayado = bool(sp.get("subrayado", False))
    sp_fuente_info = resolver_fuente_completa(
        doc, page, sp_fuente_arg, sp_flags, texto=sp_texto,
        negrita_override=neg_override,
        cursiva_override=cur_override,
    )

    # Calibración óptica si se usó un sustituto métrico (solo si se pasa ancho_original explícito del span)
    ancho_orig = sp.get("ancho_original")
    if ancho_orig is not None and ancho_orig > 0:
        sp_tam = _aplicar_calibracion_optica_span(
            doc, page, sp_fuente_arg, sp_tam,
            texto_orig=sp.get("texto_original") or sp_texto,
            ancho_orig=ancho_orig,
            fuente_info=sp_fuente_info,
        )

    return {
        "texto": sp_texto,
        "fuente_info": sp_fuente_info,
        "tamano": sp_tam,
        "color": sp_color,
        "subrayado": sp_subrayado,
        "negrita": (bool(neg_override) if neg_override is not None else bool(sp_flags & FLAG_NEGRITA)),
        "cursiva": (bool(cur_override) if cur_override is not None else bool(sp_flags & FLAG_ITALICO)),
    }


def _normalizar_spans_entrada(doc, page, raw_spans, fuente_default, flags_default, tamano_default, color_default):
    """Normaliza datos['spans'] a objetos listos para reflow y renderizado."""
    spans_norm = []
    for sp in raw_spans:
        item = _normalizar_un_span(doc, page, sp, fuente_default, flags_default, tamano_default, color_default)
        if item is not None:
            spans_norm.append(item)
    return spans_norm


def _partir_cluster_por_caracteres(
    cluster, escala, ancho_max, lineas_parrafo, linea_actual, ancho_actual, ancho_primera_linea=None
):
    """Divide carácter a carácter un clúster de palabra más ancho que ancho_max."""
    limite_primera = ancho_max if ancho_primera_linea is None else ancho_primera_linea
    for t_seg, m_seg in cluster:
        s_eff = m_seg["tamano"] * escala
        trozo = ""
        for ch in t_seg:
            limite_actual = limite_primera if not lineas_parrafo else ancho_max
            w_ch_cand = medir_texto(trozo + ch, m_seg["fuente_info"], s_eff)
            if ancho_actual + w_ch_cand <= limite_actual + 0.3:
                trozo += ch
            else:
                if trozo:
                    linea_actual.append((trozo, m_seg))
                    trozo = ""
                if linea_actual:
                    lineas_parrafo.append(linea_actual)
                    linea_actual = []
                    ancho_actual = 0.0
                trozo = ch
        if trozo:
            linea_actual.append((trozo, m_seg))
            ancho_actual += medir_texto(trozo, m_seg["fuente_info"], s_eff)
    return linea_actual, ancho_actual


def _tokenizar_parrafo_spans_en_clusters(parrafo):
    """Tokeniza un párrafo de spans en elementos ('space', txt, meta) o ('word', [(txt, meta), ...])."""
    tokens_raw = []
    for seg_txt, meta in parrafo:
        for tok in re.findall(r" +|[^ ]+", seg_txt):
            tokens_raw.append((tok.startswith(" "), tok, meta))

    elementos = []
    cur_word = []
    for is_sp, tok, meta in tokens_raw:
        if is_sp:
            if cur_word:
                elementos.append(("word", cur_word))
                cur_word = []
            elementos.append(("space", tok, meta))
        else:
            cur_word.append((tok, meta))
    if cur_word:
        elementos.append(("word", cur_word))
    return elementos


def _medir_cluster_y_espacio(cluster, espacio_pendiente, escala):
    w_cluster = sum(
        medir_texto(t_seg, m_seg["fuente_info"], m_seg["tamano"] * escala)
        for t_seg, m_seg in cluster
    )
    w_sp = (
        medir_texto(espacio_pendiente[0], espacio_pendiente[1]["fuente_info"], espacio_pendiente[1]["tamano"] * escala)
        if espacio_pendiente is not None else 0.0
    )
    return w_cluster, w_sp


def _envolver_parrafo_spans(
    parrafo, escala, ancho_max, permitir_corte_palabra, ancho_primera_linea=None,
    ancho_continuacion=None
):
    """Tokeniza un párrafo de spans en clústeres de palabra y los envuelve en líneas dentro de ancho_max (o ancho_continuacion)."""
    elementos = _tokenizar_parrafo_spans_en_clusters(parrafo)
    limite_primera = ancho_max if ancho_primera_linea is None else ancho_primera_linea
    limite_resto = ancho_max if ancho_continuacion is None else ancho_continuacion

    lineas_parrafo = []
    linea_actual = []
    ancho_actual = 0.0
    espacio_pendiente = None

    for elem in elementos:
        if elem[0] == "space":
            if linea_actual:
                espacio_pendiente = (elem[1], elem[2])
            continue

        cluster = elem[1]
        w_cluster, w_sp = _medir_cluster_y_espacio(cluster, espacio_pendiente, escala)
        limite_actual = limite_primera if not lineas_parrafo else limite_resto

        if linea_actual and (ancho_actual + w_sp + w_cluster <= limite_actual + 0.3):
            if espacio_pendiente is not None:
                linea_actual.append(espacio_pendiente)
                ancho_actual += w_sp
                espacio_pendiente = None
            linea_actual.extend(cluster)
            ancho_actual += w_cluster
        elif not linea_actual and w_cluster <= limite_actual + 0.3:
            linea_actual.extend(cluster)
            ancho_actual = w_cluster
            espacio_pendiente = None
        else:
            if linea_actual:
                lineas_parrafo.append(linea_actual)
                linea_actual = []
                ancho_actual = 0.0
                espacio_pendiente = None

            limite_sig = limite_primera if not lineas_parrafo else limite_resto
            if w_cluster <= limite_sig + 0.3:
                linea_actual.extend(cluster)
                ancho_actual = w_cluster
            elif not permitir_corte_palabra:
                return None
            else:
                linea_actual, ancho_actual = _partir_cluster_por_caracteres(
                    cluster, escala, limite_resto, lineas_parrafo, linea_actual, ancho_actual,
                    ancho_primera_linea=limite_primera,
                )

    if linea_actual:
        lineas_parrafo.append(linea_actual)
    return lineas_parrafo


def _compactar_lineas_spans(lineas_resultado):
    """Fusiona segmentos adyacentes con estilo idéntico dentro de cada línea envuelta."""
    lineas_compactas = []
    for ln in lineas_resultado:
        comp = []
        for txt_seg, meta in ln:
            if comp:
                prev_txt, prev_meta = comp[-1]
                mismo_estilo = (
                    prev_meta["fuente_info"] == meta["fuente_info"]
                    and abs(prev_meta["tamano"] - meta["tamano"]) < 1e-4
                    and prev_meta["color"] == meta["color"]
                    and prev_meta["subrayado"] == meta["subrayado"]
                )
                if mismo_estilo:
                    comp[-1] = (prev_txt + txt_seg, prev_meta)
                    continue
            comp.append((txt_seg, meta))
        lineas_compactas.append(comp)
    return lineas_compactas


def _envolver_spans_con_breaks(
    spans_norm, escala, ancho_max, permitir_corte_palabra=True,
    sangria_primera_linea=0.0, sangria_francesa=0.0
):
    """
    Envuelve spans heterogéneos token por token dentro de ancho_max y retorna
    (lineas_compactas, es_fin_parrafo, es_primera_linea_parrafo) o (None, None, None) si desborda.
    """
    ancho_max = max(8.0, float(ancho_max))
    sangria_eff = _normalizar_sangria_efectiva(sangria_primera_linea, ancho_max, "left")
    sangria_fr_eff = _normalizar_sangria_francesa_efectiva(sangria_francesa, ancho_max, "left")
    ancho_linea_primera = max(8.0, ancho_max - sangria_eff) if sangria_eff > 0.0 else ancho_max
    ancho_continuacion = max(8.0, ancho_max - sangria_fr_eff) if sangria_fr_eff > 0.0 else ancho_max

    parrafos = [[]]
    for sp in spans_norm:
        partes = sp["texto"].replace("\r\n", "\n").replace("\r", "\n").split("\n")
        for p_idx, parte in enumerate(partes):
            if p_idx > 0:
                parrafos.append([])
            if parte:
                parrafos[-1].append((parte, sp))

    lineas_resultado = []
    es_fin_parrafo = []
    es_primera_linea_parrafo = []
    for p_idx, parrafo in enumerate(parrafos):
        if not parrafo or not "".join(t for t, _ in parrafo).strip():
            lineas_resultado.append([])
            es_fin_parrafo.append(True)
            es_primera_linea_parrafo.append(True)
            continue

        ancho_prim = ancho_linea_primera if sangria_eff > 0.0 else None
        lineas_p = _envolver_parrafo_spans(
            parrafo, escala, ancho_max, permitir_corte_palabra,
            ancho_primera_linea=ancho_prim,
            ancho_continuacion=(ancho_continuacion if sangria_fr_eff > 0.0 else None),
        )
        if lineas_p is None:
            return None, None, None
        for idx, ln in enumerate(lineas_p):
            lineas_resultado.append(ln)
            es_fin_parrafo.append(idx == len(lineas_p) - 1)
            es_primera_linea_parrafo.append(idx == 0)

    while len(lineas_resultado) > 1 and not lineas_resultado[-1]:
        lineas_resultado.pop()
        es_fin_parrafo.pop()
        es_primera_linea_parrafo.pop()

    if es_fin_parrafo:
        es_fin_parrafo[-1] = True

    return _compactar_lineas_spans(lineas_resultado), es_fin_parrafo, es_primera_linea_parrafo


def _envolver_spans(spans_norm, escala, ancho_max, permitir_corte_palabra=True):
    """
    Envuelve una secuencia de spans heterogéneos token por token dentro de ancho_max,
    manteniendo unidos los clústeres de palabra sin espacios entre spans contiguos.
    Retorna lista de líneas; cada línea es lista de (texto, span_meta_dict), o None si desborda.
    """
    lineas, _, _ = _envolver_spans_con_breaks(
        spans_norm, escala, ancho_max, permitir_corte_palabra=permitir_corte_palabra
    )
    return lineas


def _calcular_baseline(t_val, tamano_ref, rect_caja, rect_original, origen_original):
    """Calcula la coordenada Y de la línea base conservando el ascendente original si existe."""
    if origen_original is not None:
        offset_asc_orig = max(0.75 * tamano_ref, float(origen_original[1]) - float(rect_original.y0))
        if abs(t_val - tamano_ref) < 0.01:
            return float(origen_original[1])
        return rect_caja.y0 + offset_asc_orig * (t_val / max(1.0, tamano_ref))
    return rect_caja.y0 + 0.90 * t_val


def _calcular_x_inicio_linea(x0_caja, ancho_max, line_w, alineacion):
    """Calcula la coordenada X inicial de una línea no justificada según su alineación."""
    if alineacion == "center":
        return float(x0_caja) + max(0.0, (ancho_max - line_w) / 2.0)
    if alineacion == "right":
        return float(x0_caja) + max(0.0, ancho_max - line_w)
    return float(x0_caja)


def _ancho_linea_spans(ln, escala, strip_trailing=False):
    """Calcula el ancho total de una línea de spans, opcionalmente ignorando espacios finales."""
    if not ln:
        return 0.0
    total = 0.0
    last_idx = len(ln) - 1
    for idx, (seg_txt, meta) in enumerate(ln):
        if not seg_txt:
            continue
        t_med = seg_txt.rstrip(" ") if (strip_trailing and idx == last_idx) else seg_txt
        if t_med:
            total += medir_texto(t_med, meta["fuente_info"], meta["tamano"] * escala)
    return total


def _tokenizar_linea_spans_para_justificar(ln):
    """Descompone segmentos de una línea en tokens ('word'|'space', txt, meta) agrupando huecos."""
    tokens = []
    for seg_txt, meta in ln:
        if not seg_txt:
            continue
        for tok in re.findall(r" +|[^ ]+", seg_txt):
            tokens.append(("space" if tok.startswith(" ") else "word", tok, meta))
    while tokens and tokens[-1][0] == "space":
        tokens.pop()
    while tokens and tokens[0][0] == "space":
        tokens.pop(0)
    return tokens


def _renderizar_linea_spans_lineal(page, ln, x_inicio, y_bl, escala, mapa_fuentes):
    """Renderiza secuencialmente los spans de una línea a partir de x_inicio."""
    x_cur = float(x_inicio)
    ul_actual = None
    for seg_idx, (seg_txt, meta) in enumerate(ln):
        if not seg_txt:
            continue
        seg_size = meta["tamano"] * escala
        seg_color = meta["color"]
        seg_w = medir_texto(seg_txt, meta["fuente_info"], seg_size)

        f_obj_check = meta["fuente_info"][1]
        es_neg_deseada = bool(meta.get("negrita", False))
        neg_sint = necesita_negrita_sintetica(f_obj_check, es_neg_deseada)

        insertar_texto_con_fuente(
            page,
            fitz.Point(x_cur, y_bl),
            seg_txt,
            meta["fuente_info"],
            seg_size,
            seg_color,
            mapa_fuentes=mapa_fuentes,
            negrita_sintetica=neg_sint,
        )
        ul_actual = _actualizar_subrayado_segmento(
            page, y_bl, x_cur, seg_txt, meta, seg_size, seg_color, seg_w, ln, seg_idx, ul_actual
        )
        x_cur += seg_w

    _emitir_trazo_subrayado(page, y_bl, ul_actual)


def _renderizar_linea_spans_justificada(page, ln, x0_caja, y_bl, ancho_max, escala, mapa_fuentes):
    """Distribuye equitativamente el espacio horizontal sobrante entre palabras manteniendo subrayados."""
    tokens = _tokenizar_linea_spans_para_justificar(ln)
    if not tokens:
        return

    # Identificar grupos de espacios contiguos entre palabras
    gap_end_indices = set()
    num_gaps = 0
    in_gap = False
    for i, (kind, _, _) in enumerate(tokens):
        if kind == "space":
            if not in_gap:
                in_gap = True
        else:
            if in_gap:
                gap_end_indices.add(i - 1)
                num_gaps += 1
                in_gap = False

    natural_w = sum(
        medir_texto(txt, meta["fuente_info"], meta["tamano"] * escala)
        for _, txt, meta in tokens
    )
    extra_w = ancho_max - natural_w
    if num_gaps < 1 or extra_w <= 0.2:
        _renderizar_linea_spans_lineal(page, ln, x0_caja, y_bl, escala, mapa_fuentes)
        return

    extra_por_gap = extra_w / num_gaps
    ln_tokens = [(txt, meta) for _, txt, meta in tokens]
    x_cur = float(x0_caja)
    ul_actual = None

    for idx, (kind, tok_txt, meta) in enumerate(tokens):
        seg_size = meta["tamano"] * escala
        seg_color = meta["color"]
        w_tok = medir_texto(tok_txt, meta["fuente_info"], seg_size)
        if kind == "word":
            tiene_espacio_sig = (idx + 1 < len(tokens)) and (tokens[idx + 1][0] == "space")
            txt_render = (tok_txt + " ") if tiene_espacio_sig else tok_txt

            f_obj_check = meta["fuente_info"][1]
            es_neg_deseada = bool(meta.get("negrita", False))
            neg_sint = necesita_negrita_sintetica(f_obj_check, es_neg_deseada)

            insertar_texto_con_fuente(
                page,
                fitz.Point(x_cur, y_bl),
                txt_render,
                meta["fuente_info"],
                seg_size,
                seg_color,
                mapa_fuentes=mapa_fuentes,
                negrita_sintetica=neg_sint,
            )
            ul_actual = _actualizar_subrayado_segmento(
                page, y_bl, x_cur, tok_txt, meta, seg_size, seg_color, w_tok, ln_tokens, idx, ul_actual
            )
            x_cur += w_tok
        else:
            slot_w = w_tok + (extra_por_gap if idx in gap_end_indices else 0.0)
            ul_actual = _actualizar_subrayado_segmento(
                page, y_bl, x_cur, tok_txt, meta, seg_size, seg_color, slot_w, ln_tokens, idx, ul_actual
            )
            x_cur += slot_w

    _emitir_trazo_subrayado(page, y_bl, ul_actual)


def _ajustar_y_renderizar_spans(
    page, rect_caja, rect_original, origen_original, ancho_max, alto_max, spans_config,
    interlineado=1.18, alineacion="left", sangria_primera_linea=0.0, sangria_francesa=0.0,
):
    """Ajusta escala, envuelve y renderiza spans mixtos (con interlineado, alineación, sangría y subrayados) en rect_caja."""
    interlineado = clamp_interlineado(interlineado)
    alineacion = normalizar_alineacion(alineacion)
    sangria_eff = _normalizar_sangria_efectiva(sangria_primera_linea, ancho_max, alineacion)
    sangria_fr_eff = _normalizar_sangria_francesa_efectiva(sangria_francesa, ancho_max, alineacion)
    tamano_ref = max(sp["tamano"] for sp in spans_config)
    tamano_min = max(2.0, min(4.0, tamano_ref * 0.45))

    def _buscar_ajuste_spans(t_limite, permitir_corte_palabra):
        t = float(tamano_ref)
        ultimo_escala = None
        ultimas_lineas = None
        ultimos_breaks = None
        ultimos_es_prim = None
        while t >= t_limite - 1e-6:
            escala = t / max(1.0, tamano_ref)
            lineas, fin_p, es_prim = _envolver_spans_con_breaks(
                spans_config, escala, ancho_max,
                permitir_corte_palabra=permitir_corte_palabra,
                sangria_primera_linea=sangria_eff,
                sangria_francesa=sangria_fr_eff,
            )
            if lineas is not None:
                if not lineas:
                    lineas = [[]]
                    fin_p = [True]
                    es_prim = [True]
                cabe_ancho = all(
                    _ancho_linea_spans(ln, escala) <= (
                        (ancho_max - sangria_eff) if (es_prim[idx] and sangria_eff > 0.0)
                        else ((ancho_max - sangria_fr_eff) if (not es_prim[idx] and sangria_fr_eff > 0.0) else ancho_max)
                    ) + 0.5
                    for idx, ln in enumerate(lineas)
                )
                if len(lineas) == 1:
                    cabe_alto = (t <= alto_max + 1.5) or (t <= tamano_ref + 0.1 and origen_original is not None) or (t <= tamano_min)
                else:
                    y_bl_0 = _calcular_baseline(t, tamano_ref, rect_caja, rect_original, origen_original)
                    y_bottom = y_bl_0 + (len(lineas) - 1) * (t * interlineado) + 0.22 * t
                    cabe_alto = (y_bottom <= rect_caja.y1 + 0.5) and (((len(lineas) - 1) * interlineado + 1.12) * t <= alto_max + 1.5)
                ultimo_escala = escala
                ultimas_lineas = lineas
                ultimos_breaks = fin_p
                ultimos_es_prim = es_prim
                if cabe_ancho and cabe_alto:
                    return True, escala, lineas, fin_p, es_prim
            t = round(t - 0.25, 2)
        return False, ultimo_escala, ultimas_lineas, ultimos_breaks, ultimos_es_prim

    texto_plano = "".join(sp["texto"] for sp in spans_config)
    palabras_no_vacias = [w for w in texto_plano.replace("\xa0", " ").split() if w]
    t_limite_intacto = tamano_min if len(palabras_no_vacias) <= 3 else max(tamano_min, round(tamano_ref * 0.5, 2))
    ok, escala_elegida, lineas_elegidas, es_fin_parrafo, es_prim_linea = _buscar_ajuste_spans(
        t_limite_intacto, permitir_corte_palabra=False
    )
    if not ok:
        _, esc_fb, ln_fb, fp_fb, ep_fb = _buscar_ajuste_spans(tamano_min, permitir_corte_palabra=True)
        if ln_fb is not None:
            escala_elegida, lineas_elegidas, es_fin_parrafo, es_prim_linea = esc_fb, ln_fb, fp_fb, ep_fb
        elif lineas_elegidas is None:
            escala_elegida = 1.0
            lineas_elegidas = [[(sp["texto"], sp) for sp in spans_config]]
            es_fin_parrafo = [True]
            es_prim_linea = [True]

    t_eff_ref = tamano_ref * escala_elegida
    y_baseline_0 = _calcular_baseline(t_eff_ref, tamano_ref, rect_caja, rect_original, origen_original)
    line_step = t_eff_ref * interlineado
    mapa_fuentes = {}

    for idx, ln in enumerate(lineas_elegidas):
        if not ln:
            continue
        y_bl = y_baseline_0 + idx * line_step
        es_ultima = (
            es_fin_parrafo[idx]
            if (es_fin_parrafo and idx < len(es_fin_parrafo))
            else (idx == len(lineas_elegidas) - 1)
        )
        es_prim = (
            es_prim_linea[idx]
            if (es_prim_linea and idx < len(es_prim_linea))
            else (idx == 0)
        )
        if es_prim and sangria_eff > 0.0:
            sangria_ln = sangria_eff
        elif (not es_prim) and sangria_fr_eff > 0.0:
            sangria_ln = sangria_fr_eff
        else:
            sangria_ln = 0.0

        x0_ln = float(rect_caja.x0) + sangria_ln
        ancho_ln = max(8.0, ancho_max - sangria_ln)
        if alineacion == "justify" and not es_ultima:
            _renderizar_linea_spans_justificada(
                page, ln, x0_ln, y_bl, ancho_ln, escala_elegida, mapa_fuentes
            )
            continue

        line_w = _ancho_linea_spans(
            ln, escala_elegida, strip_trailing=(alineacion in ("center", "right"))
        )
        x_inicio = _calcular_x_inicio_linea(x0_ln, ancho_ln, line_w, alineacion)
        _renderizar_linea_spans_lineal(page, ln, x_inicio, y_bl, escala_elegida, mapa_fuentes)


def _insertar_texto_simple_en_x(
    page, x_pos, y_bl, texto, fuente_info, tamano_elegido, color, mapa_fuentes,
    negrita_sintetica=False,
):
    """Inserta una cadena simple o palabra en (x_pos, y_bl) soportando fuentes mixtas, sistema y Base-14."""
    insertar_texto_con_fuente(
        page,
        fitz.Point(x_pos, y_bl),
        texto,
        fuente_info,
        tamano_elegido,
        color,
        mapa_fuentes=mapa_fuentes,
        negrita_sintetica=negrita_sintetica,
    )


def _renderizar_lineas_texto_simple(
    page, rect_caja, lineas_elegidas, y_baseline_0, line_step, fuente_info, tamano_elegido, color,
    alineacion="left", es_fin_parrafo=None, es_primera_linea_parrafo=None,
    sangria_primera_linea=0.0, sangria_francesa=0.0,
):
    """Renderiza líneas de texto simple respetando alineación ('left'|'center'|'right'|'justify'), sangría primera línea y francesa."""
    alineacion = normalizar_alineacion(alineacion)
    ancho_max = max(8.0, float(rect_caja.width))
    sangria_eff = _normalizar_sangria_efectiva(sangria_primera_linea, ancho_max, alineacion)
    sangria_fr_eff = _normalizar_sangria_francesa_efectiva(sangria_francesa, ancho_max, alineacion)
    mapa_fuentes = {}

    for idx, ln in enumerate(lineas_elegidas):
        if not ln:
            continue
        y_bl = y_baseline_0 + idx * line_step
        es_ultima = (
            es_fin_parrafo[idx]
            if (es_fin_parrafo and idx < len(es_fin_parrafo))
            else (idx == len(lineas_elegidas) - 1)
        )
        es_prim = (
            es_primera_linea_parrafo[idx]
            if (es_primera_linea_parrafo and idx < len(es_primera_linea_parrafo))
            else (idx == 0)
        )
        if es_prim and sangria_eff > 0.0:
            sangria_ln = sangria_eff
        elif (not es_prim) and sangria_fr_eff > 0.0:
            sangria_ln = sangria_fr_eff
        else:
            sangria_ln = 0.0

        x0_ln = float(rect_caja.x0) + sangria_ln
        ancho_ln = max(8.0, ancho_max - sangria_ln)
        if alineacion == "justify" and not es_ultima:
            palabras = [w for w in ln.split(" ") if w]
            if len(palabras) >= 2:
                anchos = [medir_texto(w, fuente_info, tamano_elegido) for w in palabras]
                espacio_total = ancho_ln - sum(anchos)
                if espacio_total > (len(palabras) - 1) * 0.5:
                    gap_step = espacio_total / (len(palabras) - 1)
                    x_cur = x0_ln
                    last_k = len(palabras) - 1
                    for k_w, (w, w_ancho) in enumerate(zip(palabras, anchos)):
                        txt_w = (w + " ") if k_w < last_k else w
                        _insertar_texto_simple_en_x(
                            page, x_cur, y_bl, txt_w, fuente_info, tamano_elegido, color, mapa_fuentes
                        )
                        x_cur += w_ancho + gap_step
                    continue

        txt_med = ln.rstrip(" ") if alineacion in ("center", "right") else ln
        line_w = medir_texto(txt_med, fuente_info, tamano_elegido)
        x_inicio = _calcular_x_inicio_linea(x0_ln, ancho_ln, line_w, alineacion)
        _insertar_texto_simple_en_x(
            page, x_inicio, y_bl, ln, fuente_info, tamano_elegido, color, mapa_fuentes
        )


def _ajustar_y_renderizar_texto(
    page, rect_caja, rect_original, origen_original, nuevo_texto, fuente_info, tamano, color,
    spans_config=None, interlineado=1.18, alineacion="left", sangria_primera_linea=0.0,
    sangria_francesa=0.0, fuente_original=None, doc=None,
):
    """Aplica reflow inteligente con interlineado/alineación dentro de rect_caja (soporta spans mixtos y sangría francesa)."""
    interlineado = clamp_interlineado(interlineado)
    alineacion = normalizar_alineacion(alineacion)
    ancho_max = max(8.0, rect_caja.width)
    alto_max = max(6.0, rect_caja.height)
    sangria_eff = _normalizar_sangria_efectiva(sangria_primera_linea, ancho_max, alineacion)
    sangria_fr_eff = _normalizar_sangria_francesa_efectiva(sangria_francesa, ancho_max, alineacion)

    if spans_config:
        _ajustar_y_renderizar_spans(
            page, rect_caja, rect_original, origen_original, ancho_max, alto_max, spans_config,
            interlineado=interlineado, alineacion=alineacion,
            sangria_primera_linea=sangria_eff,
            sangria_francesa=sangria_fr_eff,
        )
        return

    if not spans_config:
        pass

    tamano_min = max(2.0, min(4.0, tamano * 0.45))

    def _buscar_ajuste(t_limite, permitir_corte_palabra):
        t = float(tamano)
        ultimo_t = None
        ultimas_lineas = None
        ultimos_breaks = None
        ultimos_es_prim = None
        while t >= t_limite - 1e-6:
            lineas, fin_p, es_prim = _envolver_texto_con_breaks(
                nuevo_texto, fuente_info, t, ancho_max,
                permitir_corte_palabra=permitir_corte_palabra,
                sangria_primera_linea=sangria_eff,
                sangria_francesa=sangria_fr_eff,
            )
            if lineas is not None:
                if not lineas:
                    lineas = [""]
                    fin_p = [True]
                    es_prim = [True]
                cabe_ancho = all(
                    medir_texto(ln, fuente_info, t) <= (
                        (ancho_max - sangria_eff) if (es_prim[idx] and sangria_eff > 0.0)
                        else ((ancho_max - sangria_fr_eff) if (not es_prim[idx] and sangria_fr_eff > 0.0) else ancho_max)
                    ) + 0.5
                    for idx, ln in enumerate(lineas)
                )
                if len(lineas) == 1:
                    cabe_alto = (t <= alto_max + 1.5) or (t <= tamano + 0.1 and origen_original is not None) or (t <= tamano_min)
                else:
                    y_bl_0 = _calcular_baseline(t, tamano, rect_caja, rect_original, origen_original)
                    y_bottom = y_bl_0 + (len(lineas) - 1) * (t * interlineado) + 0.22 * t
                    cabe_alto = (y_bottom <= rect_caja.y1 + 0.5) and (((len(lineas) - 1) * interlineado + 1.12) * t <= alto_max + 1.5)
                ultimo_t = t
                ultimas_lineas = lineas
                ultimos_breaks = fin_p
                ultimos_es_prim = es_prim
                if cabe_ancho and cabe_alto:
                    return True, t, lineas, fin_p, es_prim
            t = round(t - 0.25, 2)
        return False, ultimo_t, ultimas_lineas, ultimos_breaks, ultimos_es_prim

    palabras_no_vacias = [w for w in nuevo_texto.replace("\xa0", " ").split() if w]
    t_limite_intacto = tamano_min if len(palabras_no_vacias) <= 3 else max(tamano_min, round(tamano * 0.5, 2))
    ok, tamano_elegido, lineas_elegidas, es_fin_parrafo, es_prim_linea = _buscar_ajuste(
        t_limite_intacto, permitir_corte_palabra=False
    )
    if not ok:
        _, t_fb, ln_fb, fp_fb, ep_fb = _buscar_ajuste(tamano_min, permitir_corte_palabra=True)
        if ln_fb is not None:
            tamano_elegido, lineas_elegidas, es_fin_parrafo, es_prim_linea = t_fb, ln_fb, fp_fb, ep_fb
        elif lineas_elegidas is None:
            tamano_elegido, lineas_elegidas, es_fin_parrafo, es_prim_linea = tamano, [nuevo_texto], [True], [True]

    y_baseline_0 = _calcular_baseline(tamano_elegido, tamano, rect_caja, rect_original, origen_original)
    line_step = tamano_elegido * interlineado
    _renderizar_lineas_texto_simple(
        page, rect_caja, lineas_elegidas, y_baseline_0, line_step, fuente_info, tamano_elegido, color,
        alineacion=alineacion, es_fin_parrafo=es_fin_parrafo,
        es_primera_linea_parrafo=es_prim_linea,
        sangria_primera_linea=sangria_eff,
        sangria_francesa=sangria_fr_eff,
    )
