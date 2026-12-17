# LiraLoud - Geometría segura anti-solapamiento y ajuste adaptativo de tamaño de fuente
import fitz

from backend.documento.edicion_pdf.fuentes import medir_texto
from backend.documento.edicion_pdf.layout_texto import (
    _envolver_texto_con_breaks,
    _normalizar_sangria_efectiva,
    _normalizar_sangria_francesa_efectiva,
)
from backend.documento.edicion_pdf.parrafos import clamp_interlineado

_GUTTER_SEGURIDAD = 2.0
_MARGEN_PAGINA = 10.0
_MARGEN_COLUMNA = 4.0
_FACTOR_CRECIMIENTO_MAX = 1.25
_DELTA_CRECIMIENTO_MAX_PT = 3.0


def _corte_aplica_a_centro_y(item, cy):
    """Retorna True si un corte dict `{x, yMin, yMax}` cubre la coordenada vertical `cy`."""
    if cy is None:
        return True
    y_min = item.get("yMin")
    y_max = item.get("yMax")
    if y_min is None or y_max is None:
        return True
    return (float(y_min) - 4.0) <= cy <= (float(y_max) + 4.0)


def extraer_cortes_x_para_bbox(cortes_v, bbox=None):
    """Normaliza `cortesV` (números o dicts `{x, yMin, yMax}`) a coordenadas X ordenadas para `bbox`."""
    cy = ((float(bbox[1]) + float(bbox[3])) * 0.5) if (bbox and len(bbox) >= 4) else None
    coords = []
    for item in cortes_v or []:
        if isinstance(item, (int, float)):
            coords.append(float(item))
        elif isinstance(item, dict) and item.get("x") is not None and _corte_aplica_a_centro_y(item, cy):
            coords.append(float(item["x"]))
    coords.sort()
    return coords


def limites_columna_para_bloque(bbox, page_rect, cortes_v, margen_col=_MARGEN_COLUMNA, margen_pag=_MARGEN_PAGINA):
    """Determina [col_x0, col_x1] del bloque según cortes YOLO sin dividir títulos de ancho completo."""
    bx0, _, bx1, _ = [float(v) for v in bbox[:4]]
    x_min = float(page_rect.x0) + margen_pag
    x_max = float(page_rect.x1) - margen_pag

    for corte in extraer_cortes_x_para_bbox(cortes_v, bbox):
        # Si el bloque ya cruza ampliamente este corte, es un bloque de ancho completo (ej. título)
        if bx0 < corte - 8.0 and bx1 > corte + 8.0:
            continue
        if corte <= bx0 + 8.0:
            x_min = max(x_min, corte + margen_col)
        elif corte >= bx1 - 8.0:
            x_max = min(x_max, corte - margen_col)

    x_min = max(float(page_rect.x0) + margen_pag, min(x_min, bx0))
    x_max = min(float(page_rect.x1) - margen_pag, x_max)
    return x_min, x_max


def _hay_solape_1d(a0, a1, b0, b1, tolerancia=0.0):
    """Indica si dos intervalos [a0, a1] y [b0, b1] se solapan más allá de la tolerancia."""
    return min(a1, b1) - max(a0, b0) > tolerancia


def _es_mismo_bloque(otro, bloque, id_actual, bbox_actual):
    """Determina si `otro` corresponde al mismo bloque que se está evaluando."""
    if otro is bloque:
        return True
    if id_actual is not None and otro.get("id") == id_actual:
        return True
    return otro.get("bbox") == bbox_actual


def _rect_de_lista(coords):
    """Convierte una lista de 4+ coordenadas en un `fitz.Rect` normalizado o None."""
    if coords and len(coords) >= 4:
        return fitz.Rect(coords[:4]).normalize()
    return None


def _recolectar_obstaculos(bloque, todos_bloques, layout_info):
    """Reúne los rectángulos de bloques hermanos y zonas excluidas YOLO de la página."""
    id_actual = bloque.get("id")
    bbox_actual = bloque.get("bbox")
    obstaculos = []

    for otro in todos_bloques or []:
        if _es_mismo_bloque(otro, bloque, id_actual, bbox_actual):
            continue
        rect = _rect_de_lista(otro.get("bbox"))
        if rect is not None:
            obstaculos.append(rect)

    for zona in (layout_info or {}).get("zonasExcluidas") or []:
        rect = _rect_de_lista(zona)
        if rect is not None:
            obstaculos.append(rect)
    return obstaculos


def _acotar_horizontal_por_obstaculos(x0, x1, y0, y1, r_orig, obstaculos):
    """Recorta x0 y x1 contra obstáculos en la misma banda vertical."""
    for obs in obstaculos:
        if not _hay_solape_1d(y0, y1, obs.y0, obs.y1, tolerancia=1.0):
            continue
        if obs.x0 >= r_orig.x1 - 1.0:
            x1 = min(x1, obs.x0 - _GUTTER_SEGURIDAD)
        elif obs.x1 <= r_orig.x0 + 1.0:
            x0 = max(x0, obs.x1 + _GUTTER_SEGURIDAD)
    return x0, x1


def _acotar_vertical_por_obstaculos(x0, x1, y0, y1, r_orig, obstaculos):
    """Recorta y0 y y1 contra obstáculos en la misma banda horizontal."""
    for obs in obstaculos:
        if not _hay_solape_1d(x0, x1, obs.x0, obs.x1, tolerancia=1.0):
            continue
        if obs.y0 >= r_orig.y1 - 1.5:
            y1 = min(y1, obs.y0 - _GUTTER_SEGURIDAD)
        elif obs.y1 <= r_orig.y0 + 1.5:
            y0 = max(y0, obs.y1 + _GUTTER_SEGURIDAD)
    return y0, y1


def calcular_caja_segura_bloque(bloque, todos_bloques, page_rect, layout_info=None):
    """Calcula el rectángulo máximo seguro del bloque evitando solapes y saltos de columna."""
    r_orig = fitz.Rect(bloque["bbox"][:4]).normalize()
    cortes_v = (layout_info or {}).get("cortesV") or []
    col_x0, col_x1 = limites_columna_para_bloque(bloque["bbox"], page_rect, cortes_v)

    x0 = max(col_x0, r_orig.x0)
    respiro_x = min(4.0, r_orig.width * 0.03)
    x1 = min(col_x1, float(page_rect.x1) - _MARGEN_PAGINA, r_orig.x1 + respiro_x)
    y0 = max(float(page_rect.y0) + _MARGEN_PAGINA, r_orig.y0)
    y1 = min(float(page_rect.y1) - _MARGEN_PAGINA, r_orig.y1 + max(4.0, min(18.0, r_orig.height * 0.35)))

    obstaculos = _recolectar_obstaculos(bloque, todos_bloques, layout_info)
    x0, x1 = _acotar_horizontal_por_obstaculos(x0, x1, y0, y1, r_orig, obstaculos)
    y0, y1 = _acotar_vertical_por_obstaculos(x0, x1, y0, y1, r_orig, obstaculos)

    x1 = min(col_x1, float(page_rect.x1) - _MARGEN_PAGINA, max(x1, r_orig.x0 + max(8.0, min(r_orig.width, col_x1 - r_orig.x0))))
    y1 = max(y1, r_orig.y0 + max(6.0, min(r_orig.height, y1 - r_orig.y0 + 6.0)))
    if x1 <= x0 + 4.0:
        x0, x1 = r_orig.x0, max(r_orig.x1, r_orig.x0 + 8.0)
    if y1 <= y0 + 4.0:
        y0, y1 = r_orig.y0, max(r_orig.y1, r_orig.y0 + 6.0)
    return fitz.Rect(x0, y0, x1, y1)


def _cabe_texto_en_rect(texto, fuente_info, tamano, rect, interlineado, sangria_p, sangria_f, permitir_corte=False):
    """Comprueba si el texto envuelto a `tamano` cabe por ancho y alto dentro de `rect`."""
    ancho_max = max(8.0, rect.width)
    alto_max = max(6.0, rect.height)
    lineas, _, es_prim = _envolver_texto_con_breaks(
        texto,
        fuente_info,
        tamano,
        ancho_max,
        permitir_corte_palabra=permitir_corte,
        sangria_primera_linea=sangria_p,
        sangria_francesa=sangria_f,
    )
    if lineas is None:
        return False, 0
    if not lineas:
        return True, 1

    for idx, ln in enumerate(lineas):
        disp = (
            (ancho_max - sangria_p)
            if (es_prim[idx] and sangria_p > 0.0)
            else ((ancho_max - sangria_f) if (not es_prim[idx] and sangria_f > 0.0) else ancho_max)
        )
        if medir_texto(ln, fuente_info, tamano) > disp + 0.5:
            return False, len(lineas)

    alto_requerido = ((len(lineas) - 1) * interlineado + 1.12) * tamano
    return alto_requerido <= alto_max + 1.2, len(lineas)


def _buscar_reduccion_fuente(texto, fuente_info, tamano_orig, rect, interlineado, sangria_p, sangria_f):
    """Reduce progresivamente el tamaño de fuente hasta que la traducción quepa en la caja."""
    t_min_intacto = max(3.5, min(5.0, round(tamano_orig * 0.45, 2)))
    t = round(tamano_orig - 0.25, 2)
    while t >= t_min_intacto - 1e-6:
        cabe, _ = _cabe_texto_en_rect(
            texto, fuente_info, t, rect, interlineado, sangria_p, sangria_f, permitir_corte=False
        )
        if cabe:
            return t, True
        t = round(t - 0.25, 2)

    t_min_abs = max(2.5, round(tamano_orig * 0.35, 2))
    t = round(tamano_orig - 0.25, 2)
    while t >= t_min_abs - 1e-6:
        cabe, _ = _cabe_texto_en_rect(
            texto, fuente_info, t, rect, interlineado, sangria_p, sangria_f, permitir_corte=True
        )
        if cabe:
            return t, True
        t = round(t - 0.25, 2)
    return t_min_abs, False


def _buscar_crecimiento_fuente(
    texto, fuente_info, tamano_orig, n_lineas_orig, rect, interlineado, sangria_p, sangria_f
):
    """Aumenta controladamente la fuente cuando la traducción es mucho más corta y sobra espacio."""
    t_max = min(round(tamano_orig * _FACTOR_CRECIMIENTO_MAX, 2), round(tamano_orig + _DELTA_CRECIMIENTO_MAX_PT, 2))
    mejor = tamano_orig
    t = round(tamano_orig + 0.25, 2)
    while t <= t_max + 1e-6:
        cabe, n_ln = _cabe_texto_en_rect(
            texto, fuente_info, t, rect, interlineado, sangria_p, sangria_f, permitir_corte=False
        )
        if not cabe or n_ln > n_lineas_orig:
            break
        mejor = t
        t = round(t + 0.25, 2)
    return mejor


def calcular_tamano_fuente_adaptado(
    texto,
    fuente_info,
    tamano_original,
    rect,
    interlineado=1.18,
    alineacion="left",
    sangria_primera_linea=0.0,
    sangria_francesa=0.0,
    longitud_original=0,
):
    """Compara texto traducido vs tamaño de caja y adapta la fuente hacia abajo o hacia arriba."""
    tam_base = max(3.0, float(tamano_original or 10.0))
    inter = clamp_interlineado(interlineado)
    ancho = max(8.0, rect.width)
    sangria_p = _normalizar_sangria_efectiva(sangria_primera_linea, ancho, alineacion)
    sangria_f = _normalizar_sangria_francesa_efectiva(sangria_francesa, ancho, alineacion)

    cabe_base, n_lineas = _cabe_texto_en_rect(
        texto, fuente_info, tam_base, rect, inter, sangria_p, sangria_f, permitir_corte=False
    )
    if not cabe_base:
        return _buscar_reduccion_fuente(texto, fuente_info, tam_base, rect, inter, sangria_p, sangria_f)

    es_mucho_mas_corto = longitud_original > 0 and len(texto.strip()) <= int(longitud_original * 0.72)
    alto_ocupado = ((n_lineas - 1) * inter + 1.12) * tam_base
    sobra_espacio = alto_ocupado <= rect.height * 0.65
    if es_mucho_mas_corto and sobra_espacio:
        tam_crecido = _buscar_crecimiento_fuente(
            texto, fuente_info, tam_base, n_lineas, rect, inter, sangria_p, sangria_f
        )
        return tam_crecido, True
    return round(tam_base, 2), True


def calcular_ajuste_texto_adaptado(
    texto,
    fuente_info,
    tamano_original,
    rect,
    interlineado=1.18,
    alineacion="left",
    sangria_primera_linea=0.0,
    sangria_francesa=0.0,
    longitud_original=0,
):
    """Preserva el tamaño original compactando primero interlineado antes de reducir fuente."""
    tam_base = max(3.0, float(tamano_original or 10.0))
    inter_orig = clamp_interlineado(interlineado)
    ancho = max(8.0, rect.width)
    sangria_p = _normalizar_sangria_efectiva(sangria_primera_linea, ancho, alineacion)
    sangria_f = _normalizar_sangria_francesa_efectiva(sangria_francesa, ancho, alineacion)

    cabe_base, _ = _cabe_texto_en_rect(
        texto, fuente_info, tam_base, rect, inter_orig, sangria_p, sangria_f, permitir_corte=False
    )
    if cabe_base:
        tam, cabe = calcular_tamano_fuente_adaptado(
            texto,
            fuente_info,
            tam_base,
            rect,
            interlineado=inter_orig,
            alineacion=alineacion,
            sangria_primera_linea=sangria_primera_linea,
            sangria_francesa=sangria_francesa,
            longitud_original=longitud_original,
        )
        return tam, inter_orig, cabe

    inter_min = max(1.04, round(inter_orig - 0.12, 2))
    inter_probado = round(inter_orig - 0.03, 2)
    inter_mejor = inter_orig
    while inter_probado >= inter_min - 1e-6:
        inter_mejor = inter_probado
        cabe_inter, _ = _cabe_texto_en_rect(
            texto, fuente_info, tam_base, rect, inter_probado, sangria_p, sangria_f, permitir_corte=False
        )
        if cabe_inter:
            return round(tam_base, 2), inter_probado, True
        inter_probado = round(inter_probado - 0.03, 2)

    tam_red, cabe_red = _buscar_reduccion_fuente(
        texto, fuente_info, tam_base, rect, inter_mejor, sangria_p, sangria_f
    )
    return tam_red, inter_mejor, cabe_red
