import os
import re
from backend.core.webview_bridge import eel
from backend.core.estado_global import estado_app
from backend.core.gestor_archivos import (
    cargar_ajustes_lectura,
    cargar_diccionario_teatro,
    cargar_marcas_teatro,
    cargar_reglas_libro,
    cargar_diccionario,
)
from backend.core.utils import crear_regex_inmune_acentos
from backend.documento.procesador_columnas import (
    fusionar_rectangulos,
    _buscar_linea_mas_cercana,
    ordenar_palabras_por_lineas_top_down,
    normalizar_corte_v,
    _ordenar_franja_horizontal,
    _filtrar_palabras_sobrantes_por_limites,
    _calcular_puntos_division_vertical,
    organizar_palabras_con_cortes_y_limites,
)
from backend.documento.procesador_segmentacion import (
    _SIGLAS_PROTEGIDAS,
    _pretokenizar_palabras,
    _es_titulo_aislado_linea,
    _detectar_senales_salto_editorial,
    _cambio_bloque_nativo_fuerza_salto,
    _evaluar_salto_por_bloque_o_linea,
    _evaluar_transicion_siguiente_palabra,
    _calcular_geometria_local_palabras,
    _filtrar_token_script,
    _es_abreviatura_protegida,
    _acumular_token_y_senales_cierre,
)


IDIOMAS_NO_LATINOS = {
    'zh', 'ja', 'ko', 'hi', 'bn', 'ar', 'ru', 'uk',
    'th', 'vi', 'he', 'el', 'ta', 'te', 'mr', 'ur', 'fa',
}

_REGEX_NORMALIZACION_UNICODE = re.compile(
    r"[^\w\s\u0300-\u036F\u0600-\u06FF\u0900-\u097F\u0980-\u09FF\u0B80-\u0BFF\u0C00-\u0C7F\u0E00-\u0E7F"
    r"\u0400-\u04FF\u4E00-\u9FFF\u3040-\u30FF\u31F0-\u31FF\uAC00-\uD7AF\u3000-\u303F\uFF00-\uFFEF"
    r".,:;!?¿¡।。、！？，；：「」『』（）・ー؛،\-—'\"()\[\]%+°=⁰¹²³⁴⁵⁶⁷⁸⁹]"
)


@eel.expose
def _obtener_reparto_teatro_activo(obra_actual):
    """Devuelve exclusivamente el reparto de la obra seleccionada ('Este Libro' en libros_reglas.json o la obra en teatro.json)."""
    obra = str(obra_actual or "General").strip()
    if obra == "Este Libro":
        if estado_app.doc and getattr(estado_app.doc, "name", None):
            reg_lib = cargar_reglas_libro(os.path.basename(estado_app.doc.name))
            bloque = reg_lib.get("teatro", {}) if isinstance(reg_lib, dict) else {}
            if isinstance(bloque, dict) and bloque.get("active", True):
                actores = bloque.get("actors", {})
                return dict(actores) if isinstance(actores, dict) else {}
        return {}

    db = cargar_diccionario_teatro()
    bloque = db.get(obra, {}) if isinstance(db, dict) else {}
    if isinstance(bloque, dict) and bloque.get("active", True):
        actores = bloque.get("actors", {})
        return dict(actores) if isinstance(actores, dict) else {}
    return {}


def _aplicar_teatro_a_texto(texto, obra_actual):
    """Detecta un pie de personaje en Modo Teatro por 'Nombre:' y devuelve (texto, voz). Inactivo en modo 'marcaje'."""
    voz_detectada = None
    try:
        ajustes = cargar_ajustes_lectura()
        if str(ajustes.get("teatro_modo_captura") or "dos_puntos") == "marcaje":
            return texto, None
        reparto = _obtener_reparto_teatro_activo(obra_actual)
        for actor_key, data in reparto.items():
            if not data.get("on", True):
                continue

            patron_nombre = crear_regex_inmune_acentos(actor_key)
            # Regex de francotirador tolerante a guiones/viñetas iniciales
            regex_combate = rf"^\s*[-—–•·*>\s]*(?:(?:[\w\d]+\s+){{0,3}})?\b{patron_nombre}\s*[:](?:\s*,\s*)?"
            match = re.search(regex_combate, texto, re.IGNORECASE)

            if match:
                voz_detectada = data["voz"]
                texto = texto[match.end():].strip()
                if not texto or re.match(r'^[\.,;]+$', texto) or texto == "...":
                    texto = "..."

                # Persistencia global para el hilo actual
                estado_app.voz_teatro_persistente = voz_detectada
                break
    except Exception as e:
        print(f"⚠️ Error en lógica teatro: {e}")
    return texto, voz_detectada


def _combinar_diccionario_libro(diccionario_activo):
    """Combina diccionario_activo con las reglas exclusivas del libro activo si existen."""
    if not isinstance(diccionario_activo, dict) or not diccionario_activo:
        return {}
    dicc = {k: v for k, v in diccionario_activo.items() if k != "📖 Este Libro"}
    try:
        if estado_app.doc and getattr(estado_app.doc, "name", None):
            _reglas_lib = cargar_reglas_libro(os.path.basename(estado_app.doc.name))
            _dict_lib = _reglas_lib.get("diccionario", {}) if isinstance(_reglas_lib, dict) else {}
            if isinstance(_dict_lib, dict) and _dict_lib and _dict_lib.get("active", True):
                dicc = {**dicc, "__ESTE_LIBRO__": _dict_lib}
    except Exception:
        pass
    return dicc


def _aplicar_filtros_estructurales_texto(texto, filtros):
    """Aplica filtros estructurales (paréntesis, corchetes, llaves, URLs), decimales y super/subíndices."""
    if filtros.get('chk-paren'):
        texto = re.sub(r'\(.*?\)', '', texto)
    if filtros.get('chk-corch'):
        texto = re.sub(r'\[.*?\]', '', texto)
    if filtros.get('chk-llaves'):
        texto = re.sub(r'\{.*?\}', '', texto)
    if filtros.get('chk-urls'):
        patron_web = r'https?://\S+|www\.\S+|\b\w+\.(?:com|org|net|edu|gov|mx)\b'
        texto = re.sub(patron_web, '', texto)

    # Protección decimal (36.5 -> 36 punto 5)
    texto = re.sub(r'(\d)\.(\d)', r'\1 punto \2', texto)

    # Procesamiento de superíndices y subíndices (sin borrado ciego de CO2, SpO2, B12, T4)
    omitir_sup = filtros.get('chk-superindices', filtros.get('omitirSuperindices', filtros.get('chk-referencias', True)))
    omitir_sub = filtros.get('chk-subindices', filtros.get('omitirSubindices', False))
    if omitir_sup:
        texto = re.sub(r'[⁰¹²³⁴⁵⁶⁷⁸⁹]', '', texto)
        texto = re.sub(r'\[\d{1,3}\]', '', texto)
    if omitir_sub:
        texto = re.sub(r'[₀₁₂₃₄₅₆₇₈₉]', '', texto)
    return texto


def aplicar_reemplazos(texto, diccionario_activo, filtros=None, modo_teatro=False, obra_actual="General", idioma_filtro=""):
    # 🛡️ BLINDAJE DE TIPO Y REGLAS EXCLUSIVAS DEL LIBRO ACTIVO (libros_reglas.json)
    diccionario_activo = _combinar_diccionario_libro(diccionario_activo)

    # 🛡️ BLINDAJE DE TEXTO
    if isinstance(texto, list):
        try: texto = " ".join([str(p.get('texto', p)) if isinstance(p, dict) else str(p) for p in texto])
        except Exception: texto = str(texto)
    
    if not isinstance(texto, str):
        texto = str(texto) if texto is not None else ""
    
    if not texto: return "", None
    voz_detectada = None
    
    # 🎯 CARGA DE FILTROS
    if filtros is None:
        ajustes = cargar_ajustes_lectura() # Ya usa validar_json internamente
        filtros = {
            'chk-urls': ajustes.get('omitirUrls', False),
            'chk-paren': ajustes.get('omitirParen', False),
            'chk-corch': ajustes.get('omitirCorch', False),
            'chk-llaves': ajustes.get('omitirLlaves', False),
            'chk-barras': ajustes.get('omitirBarras', False),
            'chk-referencias': ajustes.get('omitirReferencias', True)
        }

    # 🎭 BLOQUE TEATRO (Consolidado: teatro.json + libros_reglas.json)
    if modo_teatro:
        texto, voz_detectada = _aplicar_teatro_a_texto(texto, obra_actual)

    original = texto

    # ✂️ FILTROS ESTRUCTURALES, PROTECCIÓN DECIMAL Y SUPER/SUBÍNDICES
    texto = _aplicar_filtros_estructurales_texto(texto, filtros)

    # 📚 DICCIONARIO DE ABREVIATURAS
    if diccionario_activo:
        for pat, significado in _compilar_patrones_abreviaturas(diccionario_activo):
            texto = pat.sub(f" {significado} ", texto)

    # 🧹 NORMALIZACIÓN FINAL (Unicode-safe para cualquier alfabeto: latino, cirílico, CJK, árabe, devanagari, etc.)
    texto = _REGEX_NORMALIZACION_UNICODE.sub(" ", texto)
    # Tarea 1: Sanitizador de Espacios Repetidos (Protegiendo saltos de línea)
    res = re.sub(r'[ \t]{2,}', ' ', texto).strip()
    
    return res, voz_detectada

def _compilar_patrones_abreviaturas(dict_activo):
    """Compila los patrones regex activos del diccionario de abreviaturas ordenados por longitud."""
    if not isinstance(dict_activo, dict):
        return []
    patrones = []
    for cat in dict_activo.values():
        if not isinstance(cat, dict) or not cat.get("active", True):
            continue
        terminos = cat.get("terms", {})
        for sigla in sorted(terminos.keys(), key=len, reverse=True):
            raw = terminos[sigla]
            if isinstance(raw, dict) and not raw.get("on", True):
                continue
            sig = str(raw.get("val", "")) if isinstance(raw, dict) else str(raw)
            s_esc = re.escape(sigla)
            pat = re.compile(rf"(?<![a-zA-Z0-9_ÁÉÍÓÚáéíóúÑñüÜ]){s_esc}(?![a-zA-Z0-9_ÁÉÍÓÚáéíóúÑñüÜ])", re.IGNORECASE)
            patrones.append((pat, sig))
    return patrones


def mapear_expansion_palabras_n_a_1(palabras_visuales, dict_activo):
    """
    Toma la lista de palabras visuales originales del PDF (o texto de entrada)
    y para cada token visual genera su expansión por abreviaturas manteniendo su vIdx.
    Retorna: lista de diccionarios con { 'vIdx', 'w_orig', 'frags', 'pesos_frags', 'peso_total' }
    """
    patrones = _compilar_patrones_abreviaturas(dict_activo)
            
    items = []
    for v_idx, p_vis in enumerate(palabras_visuales):
        # 1. Decimales (ej. 36.5 -> 36 punto 5)
        w_trans = re.sub(r'(\d)\.(\d)', r'\1 punto \2', str(p_vis or ""))
        # 2. Abreviaturas
        for pat, sig in patrones:
            w_trans = pat.sub(f" {sig} ", w_trans)
        # 3. Limpieza de caracteres no pronunciables (preservando cualquier alfabeto Unicode)
        w_trans = _REGEX_NORMALIZACION_UNICODE.sub(' ', w_trans)
        frags = [f.strip() for f in w_trans.split() if f.strip()]
        if not frags:
            frags = [p_vis] if p_vis else [" "]
            
        pesos_frags = []
        peso_total = 0.0
        for f in frags:
            f_clean = re.sub(r'[^\w]', '', f)
            peso_f = max(1, len(f_clean))
            if any(c in f for c in '.,;:?!'):
                peso_f += 12
            pesos_frags.append(peso_f)
            peso_total += peso_f
            
        items.append({
            "vIdx": v_idx,
            "w_orig": p_vis,
            "frags": frags,
            "pesos_frags": pesos_frags,
            "peso": peso_total
        })
    return items


def _cargar_actores_teatro_normalizados(obra_actual_seg):
    """Carga y normaliza el conjunto de nombres de actores activos para la obra y el libro actual."""
    actores_teatro_norm = set()
    try:
        reparto_seg = _obtener_reparto_teatro_activo(obra_actual_seg)
        for a_k, a_v in reparto_seg.items():
            if isinstance(a_v, dict) and a_v.get("on", True):
                actores_teatro_norm.add(a_k.rstrip(":").strip().lower())
    except Exception:
        pass
    return actores_teatro_norm


def _cargar_config_y_actores_segmentacion(filtros_externos):
    """Carga preferencias de segmentación y normaliza el reparto de actores si el modo teatro está activo."""
    ajustes_fallback = None
    if filtros_externos:
        omitir_sup = filtros_externos.get('chk-superindices', filtros_externos.get('omitirSuperindices', filtros_externos.get('chk-referencias', True)))
        omitir_sub = filtros_externos.get('chk-subindices', filtros_externos.get('omitirSubindices', False))
        usar_bloques = filtros_externos.get('usarBloquesNativos', True)
        umbral_mult = float(filtros_externos.get('sensibilidadSalto', 0.5))
        usar_sangria = filtros_externos.get('detectarSangria', True)
        if 'modo_teatro' in filtros_externos:
            modo_teatro_seg = bool(filtros_externos.get('modo_teatro', False))
        else:
            ajustes_fallback = cargar_ajustes_lectura()
            modo_teatro_seg = bool(ajustes_fallback.get('teatro_activo', False))
        if 'obra_actual' in filtros_externos:
            obra_actual_seg = str(filtros_externos.get('obra_actual', 'General') or 'General')
        else:
            ajustes_fallback = ajustes_fallback if ajustes_fallback is not None else cargar_ajustes_lectura()
            obra_actual_seg = str(ajustes_fallback.get('obra_actual', 'General') or 'General')
        if 'teatro_modo_captura' in filtros_externos:
            teatro_modo_captura = str(filtros_externos.get('teatro_modo_captura') or 'dos_puntos')
        else:
            ajustes_fallback = ajustes_fallback if ajustes_fallback is not None else cargar_ajustes_lectura()
            teatro_modo_captura = str(ajustes_fallback.get('teatro_modo_captura') or 'dos_puntos')
    else:
        ajustes = cargar_ajustes_lectura()
        omitir_sup = ajustes.get('omitirSuperindices', ajustes.get('omitirReferencias', True))
        omitir_sub = ajustes.get('omitirSubindices', False)
        usar_bloques = ajustes.get('usarBloquesNativos', True)
        umbral_mult = float(ajustes.get('sensibilidadSalto', 0.5))
        usar_sangria = ajustes.get('detectarSangria', True)
        modo_teatro_seg = bool(ajustes.get('teatro_activo', False))
        obra_actual_seg = str(ajustes.get('obra_actual', 'General') or 'General')
        teatro_modo_captura = str(ajustes.get('teatro_modo_captura') or 'dos_puntos')

    # Solo activar detección clásica por "Nombre:" cuando el modo de captura es 'dos_puntos'
    actores_teatro_norm = (
        _cargar_actores_teatro_normalizados(obra_actual_seg)
        if (modo_teatro_seg and teatro_modo_captura == 'dos_puntos')
        else set()
    )

    return (
        omitir_sup,
        omitir_sub,
        usar_bloques,
        umbral_mult,
        usar_sangria,
        modo_teatro_seg,
        actores_teatro_norm,
        teatro_modo_captura,
    )


def _preparar_contexto_segmentacion(palabras, filtros_externos, estructura_ia):
    """Construye geometría adaptativa local, mapa de cajas IA y configuración de segmentación."""
    mapa_cajas_ia = None
    if estructura_ia and palabras:
        mapa_cajas_ia = []
        for p_item in palabras:
            cx = (p_item[0] + p_item[2]) * 0.5
            cy = (p_item[1] + p_item[3]) * 0.5
            idx_caja = -1
            for idx_b, b_ia in enumerate(estructura_ia):
                if b_ia["x1"] <= cx <= b_ia["x2"] and b_ia["y1"] <= cy <= b_ia["y2"]:
                    idx_caja = idx_b
                    break
            mapa_cajas_ia.append(idx_caja)

    geom_transicion = _calcular_geometria_local_palabras(palabras)

    (
        omitir_sup,
        omitir_sub,
        usar_bloques,
        umbral_mult,
        usar_sangria,
        modo_teatro_seg,
        actores_teatro_norm,
        teatro_modo_captura,
    ) = _cargar_config_y_actores_segmentacion(filtros_externos)

    cfg_transicion = {
        "patron_lista_vineta": re.compile(r'^(?:[•\-–—*▪►]|\d+[.)]|[a-zA-Z][.)])'),
        "mapa_cajas_ia": mapa_cajas_ia,
        "modo_teatro_seg": modo_teatro_seg,
        "teatro_modo_captura": teatro_modo_captura,
        "actores_teatro_norm": actores_teatro_norm,
        "umbral_mult": umbral_mult,
        "usar_bloques": usar_bloques,
        "usar_sangria": usar_sangria,
    }
    return geom_transicion, cfg_transicion, omitir_sup, omitir_sub


def _pretokenizar_palabras_con_indices(palabras):
    """Pretokeniza preservando el índice crudo (0..N-1) de cada palabra respecto a snapshot_palabras_raw."""
    if not palabras:
        return [], []
    resultado = []
    raw_indices = []
    for raw_idx, p in enumerate(palabras):
        partes = _pretokenizar_palabras([p])
        for parte in partes:
            resultado.append(parte)
            raw_indices.append(raw_idx)
    return resultado, raw_indices


def _resolver_personaje_en_marcas(raw_idx, marcas_pagina):
    """Devuelve el nombre del personaje que cubre raw_idx, o None si corresponde al Narrador."""
    if not marcas_pagina:
        return None
    for marca in marcas_pagina:
        if marca["inicio"] <= raw_idx <= marca["fin"]:
            return marca["personaje"]
    return None


def _obtener_reparto_teatro_para_marcas(obra_actual):
    """Devuelve exclusivamente el reparto de la obra seleccionada para resolver voces de marcas de brocha."""
    return _obtener_reparto_teatro_activo(obra_actual)


def _resolver_voz_para_personaje_marcado(personaje, reparto):
    """Resuelve el ID de voz desde el reparto activo para un personaje marcado o para Narrador."""
    if not isinstance(reparto, dict) or not reparto:
        return None
    objetivo = (personaje or "Narrador").rstrip(":").strip().lower()
    for actor_key, data in reparto.items():
        clave_norm = str(actor_key).rstrip(":").strip().lower()
        if clave_norm != objetivo:
            continue
        if isinstance(data, str):
            voz = data.strip()
            if voz:
                return voz
            continue
        if not isinstance(data, dict) or not data.get("on", True):
            continue
        voz = str(data.get("voz") or "").strip()
        if voz:
            return voz
    return None


def _bbox_union_oracion(oracion):
    """Calcula la caja envolvente [x0, y0, x1, y1] de una oración/globo a partir de rects o palabras."""
    cajas = []
    rects = oracion.get("rects") if isinstance(oracion, dict) else None
    if isinstance(rects, list):
        for r in rects:
            if isinstance(r, (list, tuple)) and len(r) >= 4:
                if not (r[0] == 0 and r[1] == 0 and r[2] == 0 and r[3] == 0):
                    cajas.append((float(r[0]), float(r[1]), float(r[2]), float(r[3])))
    if not cajas and isinstance(oracion, dict):
        palabras = oracion.get("palabras")
        if isinstance(palabras, list):
            for p in palabras:
                b = p.get("bbox") if isinstance(p, dict) else None
                if isinstance(b, (list, tuple)) and len(b) >= 4:
                    cajas.append((float(b[0]), float(b[1]), float(b[2]), float(b[3])))
    if not cajas:
        return None
    return [
        min(c[0] for c in cajas),
        min(c[1] for c in cajas),
        max(c[2] for c in cajas),
        max(c[3] for c in cajas),
    ]


def _puntaje_coincidencia_globo(bbox_orac, bbox_marca):
    """Retorna puntaje > 0 si un globo coincide espacialmente con una marca (IoU o centroide contenido)."""
    if not bbox_orac or not bbox_marca or len(bbox_orac) < 4 or len(bbox_marca) < 4:
        return 0.0
    ax0, ay0, ax1, ay1 = bbox_orac
    bx0, by0, bx1, by1 = bbox_marca
    ix0, iy0 = max(ax0, bx0), max(ay0, by0)
    ix1, iy1 = min(ax1, bx1), min(ay1, by1)
    iw, ih = max(0.0, ix1 - ix0), max(0.0, iy1 - iy0)
    inter = iw * ih
    area_a = max(1e-6, (ax1 - ax0) * (ay1 - ay0))
    area_b = max(1e-6, (bx1 - bx0) * (by1 - by0))
    iou = inter / max(1e-6, area_a + area_b - inter)
    if iou >= 0.25:
        return iou
    # Centroide contenido (tolerante a pequeñas variaciones de OCR/layout)
    acx, acy = (ax0 + ax1) * 0.5, (ay0 + ay1) * 0.5
    bcx, bcy = (bx0 + bx1) * 0.5, (by0 + by1) * 0.5
    if (bx0 <= acx <= bx1 and by0 <= acy <= by1) or (ax0 <= bcx <= ax1 and ay0 <= bcy <= ay1):
        return max(iou, 0.20)
    return 0.0


def _cargar_marcas_globo_comic_pagina(marcas_teatro, pagina_actual, filtros_externos):
    """Extrae únicamente las marcas de globo de cómic [{bbox, personaje}] de la página."""
    if marcas_teatro is not None:
        raw_lista = marcas_teatro
    else:
        pag = pagina_actual if pagina_actual is not None else getattr(estado_app, "pagina_actual_global", 0)
        nombre_libro = None
        if isinstance(filtros_externos, dict) and filtros_externos.get("nombre_libro"):
            nombre_libro = str(filtros_externos["nombre_libro"])
        mapa = cargar_marcas_teatro(nombre_libro)
        raw_lista = mapa.get(str(pag), []) if isinstance(mapa, dict) else []

    globos = []
    if isinstance(raw_lista, list):
        for m in raw_lista:
            if not isinstance(m, dict):
                continue
            if m.get("tipo") != "globo":
                continue
            bbox = m.get("bbox")
            pers = str(m.get("personaje") or "").strip()
            if not pers or not isinstance(bbox, (list, tuple)) or len(bbox) < 4:
                continue
            try:
                coords = [float(bbox[0]), float(bbox[1]), float(bbox[2]), float(bbox[3])]
            except (TypeError, ValueError):
                continue
            globos.append({"bbox": coords, "personaje": pers})
    return globos


def aplicar_marcas_comic_a_oraciones(
    oraciones,
    marcas_teatro=None,
    pagina_actual=None,
    filtros_externos=None,
):
    """Asigna personaje_teatro y voz_teatro a cada globo de cómic por coincidencia espacial (inmune a reordenar viñetas/globos)."""
    if not isinstance(oraciones, list) or not oraciones:
        return oraciones

    ajustes = None
    if isinstance(filtros_externos, dict) and "modo_teatro" in filtros_externos:
        modo_teatro_on = bool(filtros_externos.get("modo_teatro", False))
    else:
        ajustes = cargar_ajustes_lectura()
        modo_teatro_on = bool(ajustes.get("teatro_activo", False))

    if not modo_teatro_on:
        limpias = []
        for orac in oraciones:
            copia = dict(orac)
            copia.pop("personaje_teatro", None)
            copia.pop("voz_teatro", None)
            limpias.append(copia)
        return limpias

    globos_marcados = _cargar_marcas_globo_comic_pagina(marcas_teatro, pagina_actual, filtros_externos)
    if not globos_marcados:
        limpias = []
        for orac in oraciones:
            copia = dict(orac)
            copia.pop("personaje_teatro", None)
            copia.pop("voz_teatro", None)
            limpias.append(copia)
        return limpias

    if isinstance(filtros_externos, dict) and "obra_actual" in filtros_externos:
        obra_actual = str(filtros_externos.get("obra_actual") or "General")
    else:
        ajustes = ajustes if ajustes is not None else cargar_ajustes_lectura()
        obra_actual = str(ajustes.get("obra_actual") or "General")

    reparto = _obtener_reparto_teatro_activo(obra_actual)
    voz_narrador = _resolver_voz_para_personaje_marcado("Narrador", reparto)

    resultado = []
    for orac in oraciones:
        copia = dict(orac)
        bbox_orac = _bbox_union_oracion(copia)
        mejor_marca = None
        mejor_score = 0.0
        if bbox_orac:
            for marca in globos_marcados:
                score = _puntaje_coincidencia_globo(bbox_orac, marca["bbox"])
                if score > mejor_score:
                    mejor_score = score
                    mejor_marca = marca

        voz_actor = (
            _resolver_voz_para_personaje_marcado(mejor_marca["personaje"], reparto)
            if mejor_marca
            else None
        )
        if mejor_marca and voz_actor:
            copia["personaje_teatro"] = mejor_marca["personaje"]
            copia["voz_teatro"] = voz_actor
        else:
            copia["personaje_teatro"] = "Narrador"
            if voz_narrador:
                copia["voz_teatro"] = voz_narrador
            else:
                copia.pop("voz_teatro", None)
        resultado.append(copia)
    return resultado


def _normalizar_texto_globo_match(txt):
    return re.sub(r"\s+", " ", re.sub(r"[^\w\s]", "", str(txt or "").lower())).strip()


def _buscar_bbox_globo_en_snapshot(texto_globo, bbox_panel, snap_oraciones, indices_usados):
    """Recupera el bbox exacto de un globo desde snapshot_oraciones_raw cuando la escena viene de caché sin globos_bboxes."""
    if not snap_oraciones:
        return None
    objetivo = _normalizar_texto_globo_match(texto_globo)
    if not objetivo:
        return None

    mejor_idx = -1
    mejor_bbox = None
    mejor_prioridad = -1
    for idx_s, orac in enumerate(snap_oraciones):
        if idx_s in indices_usados:
            continue
        txt_s = _normalizar_texto_globo_match(orac.get("texto", ""))
        if not txt_s:
            continue
        coincide_exacto = txt_s == objetivo
        coincide_parcial = (not coincide_exacto) and (objetivo in txt_s or txt_s in objetivo)
        if not (coincide_exacto or coincide_parcial):
            continue
        bbox_s = _bbox_union_oracion(orac)
        if not bbox_s:
            continue
        dentro_panel = True
        if isinstance(bbox_panel, (list, tuple)) and len(bbox_panel) >= 4:
            cx = (bbox_s[0] + bbox_s[2]) * 0.5
            cy = (bbox_s[1] + bbox_s[3]) * 0.5
            dentro_panel = (
                (bbox_panel[0] - 12.0) <= cx <= (bbox_panel[2] + 12.0)
                and (bbox_panel[1] - 12.0) <= cy <= (bbox_panel[3] + 12.0)
            )
        prioridad = (2 if coincide_exacto else 1) + (2 if dentro_panel else 0)
        if prioridad > mejor_prioridad:
            mejor_prioridad = prioridad
            mejor_idx = idx_s
            mejor_bbox = bbox_s
    if mejor_idx != -1:
        indices_usados.add(mejor_idx)
        return mejor_bbox
    return None


def aplicar_marcas_comic_a_escenas_vinietas(
    escenas,
    marcas_teatro=None,
    pagina_actual=None,
    filtros_externos=None,
):
    """Enriquece cada escena de viñetas con voces_textos y personajes_textos según teatro_marcas.json."""
    if not isinstance(escenas, list) or not escenas:
        return escenas

    ajustes = None
    if isinstance(filtros_externos, dict) and "modo_teatro" in filtros_externos:
        modo_teatro_on = bool(filtros_externos.get("modo_teatro", False))
    else:
        ajustes = cargar_ajustes_lectura()
        modo_teatro_on = bool(ajustes.get("teatro_activo", False))

    if not modo_teatro_on:
        return [dict(e) for e in escenas]

    globos_marcados = _cargar_marcas_globo_comic_pagina(marcas_teatro, pagina_actual, filtros_externos)
    if not globos_marcados:
        return [dict(e) for e in escenas]

    if isinstance(filtros_externos, dict) and "obra_actual" in filtros_externos:
        obra_actual = str(filtros_externos.get("obra_actual") or "General")
    else:
        ajustes = ajustes if ajustes is not None else cargar_ajustes_lectura()
        obra_actual = str(ajustes.get("obra_actual") or "General")

    reparto = _obtener_reparto_teatro_activo(obra_actual)
    voz_narrador = _resolver_voz_para_personaje_marcado("Narrador", reparto)
    snap_oraciones = getattr(estado_app, "snapshot_oraciones_raw", None) or []
    indices_snap_usados = set()

    enriquecidas = []
    for escena in escenas:
        copia = dict(escena)
        textos = copia.get("textos") if isinstance(copia.get("textos"), list) else []
        bboxes = copia.get("globos_bboxes") if isinstance(copia.get("globos_bboxes"), list) else []
        voces_textos = []
        personajes_textos = []
        for idx_t, txt_globo in enumerate(textos):
            if idx_t < len(bboxes):
                bbox_g = bboxes[idx_t]
            else:
                bbox_g = _buscar_bbox_globo_en_snapshot(
                    txt_globo, copia.get("bbox"), snap_oraciones, indices_snap_usados
                )
                if bbox_g is None and len(textos) == 1:
                    bbox_g = copia.get("bbox")
            mejor_marca = None
            mejor_score = 0.0
            if isinstance(bbox_g, (list, tuple)) and len(bbox_g) >= 4:
                for marca in globos_marcados:
                    score = _puntaje_coincidencia_globo(bbox_g, marca["bbox"])
                    if score > mejor_score:
                        mejor_score = score
                        mejor_marca = marca
            voz_actor = (
                _resolver_voz_para_personaje_marcado(mejor_marca["personaje"], reparto)
                if mejor_marca
                else None
            )
            if mejor_marca and voz_actor:
                personajes_textos.append(mejor_marca["personaje"])
                voces_textos.append(voz_actor)
            else:
                personajes_textos.append("Narrador")
                voces_textos.append(voz_narrador)
        copia["personajes_textos"] = personajes_textos
        copia["voces_textos"] = voces_textos
        enriquecidas.append(copia)
    return enriquecidas


def _cargar_marcas_teatro_pagina(marcas_teatro, pagina_actual, filtros_externos):
    """Obtiene y normaliza la lista de marcas [{inicio, fin, personaje}] para la página activa."""
    if marcas_teatro is not None:
        raw_lista = marcas_teatro
    else:
        pag = pagina_actual if pagina_actual is not None else getattr(estado_app, "pagina_actual_global", 0)
        nombre_libro = None
        if isinstance(filtros_externos, dict) and filtros_externos.get("nombre_libro"):
            nombre_libro = str(filtros_externos["nombre_libro"])
        mapa = cargar_marcas_teatro(nombre_libro)
        raw_lista = mapa.get(str(pag), []) if isinstance(mapa, dict) else []

    normalizadas = []
    if isinstance(raw_lista, list):
        for m in raw_lista:
            if not isinstance(m, dict):
                continue
            try:
                ini = int(m["inicio"])
                fin = int(m["fin"])
            except (KeyError, TypeError, ValueError):
                continue
            pers = str(m.get("personaje") or "").strip()
            if not pers or ini < 0 or fin < 0:
                continue
            if ini > fin:
                ini, fin = fin, ini
            normalizadas.append({"inicio": ini, "fin": fin, "personaje": pers})
    normalizadas.sort(key=lambda r: (r["inicio"], r["fin"]))
    return normalizadas


def _emitir_oracion_acumulada(
    oraciones,
    texto_acumulado,
    rects_acumulados,
    palabras_objetos,
    dict_activo,
    filtros_externos,
    longitud_min=1,
    personaje_teatro=None,
    voz_teatro=None,
    incluir_meta_teatro=False,
):
    """Aplica reemplazos al texto acumulado y agrega la oración a `oraciones` si supera `longitud_min`."""
    frase_raw = " ".join(texto_acumulado).strip()
    if not frase_raw:
        return
    pack = aplicar_reemplazos(frase_raw, dict_activo, filtros_externos)
    frase_final = pack[0] if isinstance(pack, tuple) else pack
    if frase_final and len(frase_final) >= longitud_min:
        cajas = fusionar_rectangulos(rects_acumulados) if rects_acumulados else []
        orac_obj = {
            "texto": frase_final,
            "rects": cajas,
            "palabras": palabras_objetos,
        }
        if incluir_meta_teatro:
            orac_obj["personaje_teatro"] = personaje_teatro or "Narrador"
            if voz_teatro:
                orac_obj["voz_teatro"] = voz_teatro
        oraciones.append(orac_obj)


def _estado_inicial_linea(palabras, altura_moda):
    if not palabras:
        return 0.0, "", altura_moda
    p0 = palabras[0]
    return p0[0], p0[4], p0[3] - p0[1]


def procesar_oraciones_de_palabras(
    palabras,
    dict_activo,
    filtros_externos=None,
    estructura_ia=None,
    marcas_teatro=None,
    pagina_actual=None,
):
    palabras, raw_indices = _pretokenizar_palabras_con_indices(palabras)
    oraciones = []
    texto_acumulado = []
    rects_acumulados = []
    palabras_objetos = []
    parentesis_abiertos = 0

    geom_transicion, cfg_transicion, omitir_sup, omitir_sub = _preparar_contexto_segmentacion(
        palabras, filtros_externos, estructura_ia
    )
    altura_moda = geom_transicion["altura_moda"]
    modo_teatro_seg = bool(cfg_transicion.get("modo_teatro_seg", False))
    teatro_modo_captura = str(cfg_transicion.get("teatro_modo_captura") or "dos_puntos")

    marcas_pagina = []
    reparto_marcas = {}
    if modo_teatro_seg and teatro_modo_captura == "marcaje":
        marcas_pagina = _cargar_marcas_teatro_pagina(marcas_teatro, pagina_actual, filtros_externos)
        if marcas_pagina:
            obra_actual_seg = (
                str(filtros_externos.get("obra_actual", "General") or "General")
                if isinstance(filtros_externos, dict) and "obra_actual" in filtros_externos
                else str(cargar_ajustes_lectura().get("obra_actual", "General") or "General")
            )
            reparto_marcas = _obtener_reparto_teatro_para_marcas(obra_actual_seg)
            # Combinar con _obtener_reparto_teatro_activo por si fue parcheado en tests o hooks externos
            reparto_activo = _obtener_reparto_teatro_activo(obra_actual_seg)
            if isinstance(reparto_activo, dict) and reparto_activo:
                reparto_marcas.update(reparto_activo)
            # Filtrar marcas de personajes desactivados (on=False) o sin voz activa para que no corten ni cambien voz
            marcas_pagina = [
                m
                for m in marcas_pagina
                if _resolver_voz_para_personaje_marcado(m["personaje"], reparto_marcas)
            ]
    usar_marcas_teatro = bool(modo_teatro_seg and teatro_modo_captura == "marcaje" and marcas_pagina)
    personaje_acumulado = None

    patron_cierre = re.compile(r'(?:[.?!。！？।؟][)\]"\'”’»」』）]?|[)\]"\'”’»」』）][.?!。！？।؟])$')
    patron_letra = re.compile(r'[^\W\d_]')
    inicio_linea_x0, inicio_linea_txt, inicio_linea_alto = _estado_inicial_linea(palabras, altura_moda)

    for i, p in enumerate(palabras):
        x0, y0, x1, y1, txt = p[0], p[1], p[2], p[3], p[4]
        altura_palabra = y1 - y0
        tipo_script = p[8] if len(p) > 8 else None
        raw_idx = raw_indices[i]

        # --- PROCESAMIENTO DE SUPERÍNDICES Y SUBÍNDICES ---
        txt, token_omitido, cierre_por_sup, saltar = _filtrar_token_script(
            txt, tipo_script, i, palabras, omitir_sup, omitir_sub, texto_acumulado
        )
        if saltar:
            continue

        if usar_marcas_teatro:
            personaje_palabra = _resolver_personaje_en_marcas(raw_idx, marcas_pagina)
            if texto_acumulado and personaje_palabra != personaje_acumulado:
                voz_emit = _resolver_voz_para_personaje_marcado(personaje_acumulado, reparto_marcas)
                _emitir_oracion_acumulada(
                    oraciones,
                    texto_acumulado,
                    rects_acumulados,
                    palabras_objetos,
                    dict_activo,
                    filtros_externos,
                    longitud_min=1,
                    personaje_teatro=personaje_acumulado,
                    voz_teatro=voz_emit,
                    incluir_meta_teatro=True,
                )
                texto_acumulado, rects_acumulados, palabras_objetos = [], [], []
                parentesis_abiertos = 0
            if not texto_acumulado:
                personaje_acumulado = personaje_palabra

        (
            parentesis_abiertos,
            token_eval,
            es_final,
            termina_suspensivos,
            termina_punto_dentro_paren,
            termina_dos_puntos,
        ) = _acumular_token_y_senales_cierre(
            txt,
            token_omitido,
            cierre_por_sup,
            x0,
            y0,
            x1,
            y1,
            texto_acumulado,
            rects_acumulados,
            palabras_objetos,
            parentesis_abiertos,
            patron_letra,
            patron_cierre,
        )
        es_salto = False
        es_titulo_aislado = False
        sig_inicia_coma = False

        if i + 1 < len(palabras):
            (
                es_final,
                es_salto,
                es_titulo_aislado,
                sig_inicia_coma,
                parentesis_abiertos,
                inicio_linea_x0,
                inicio_linea_txt,
                inicio_linea_alto,
            ) = _evaluar_transicion_siguiente_palabra(
                i,
                p,
                palabras[i + 1],
                texto_acumulado,
                altura_palabra,
                es_final,
                termina_suspensivos,
                termina_punto_dentro_paren,
                termina_dos_puntos,
                parentesis_abiertos,
                inicio_linea_x0,
                inicio_linea_txt,
                inicio_linea_alto,
                geom_transicion,
                cfg_transicion,
            )

        # Siglas y abreviaturas comunes protegidas (exige al menos una letra)
        es_abreviatura = _es_abreviatura_protegida(token_eval, patron_letra)

        esperar = (parentesis_abiertos > 0) or es_abreviatura or sig_inicia_coma

        # Borde de marca de teatro: cortar inmediatamente si la siguiente palabra cambia de personaje
        corte_por_marca = False
        if usar_marcas_teatro and i + 1 < len(palabras):
            pers_sig = _resolver_personaje_en_marcas(raw_indices[i + 1], marcas_pagina)
            if pers_sig != personaje_acumulado:
                corte_por_marca = True

        # Cortar si termina en punto legítimo, o si es un salto de párrafo real, o un título aislado, o borde de marca
        cortar_ahora = ((es_final or es_salto) and not esperar) or es_titulo_aislado or corte_por_marca

        if cortar_ahora:
            voz_emit = (
                _resolver_voz_para_personaje_marcado(personaje_acumulado, reparto_marcas)
                if usar_marcas_teatro
                else None
            )
            _emitir_oracion_acumulada(
                oraciones,
                texto_acumulado,
                rects_acumulados,
                palabras_objetos,
                dict_activo,
                filtros_externos,
                longitud_min=1 if corte_por_marca else 2,
                personaje_teatro=personaje_acumulado if usar_marcas_teatro else None,
                voz_teatro=voz_emit,
                incluir_meta_teatro=usar_marcas_teatro,
            )
            texto_acumulado, rects_acumulados, palabras_objetos = [], [], []
            parentesis_abiertos = 0
            personaje_acumulado = None

    # Remanente
    if texto_acumulado:
        voz_emit = (
            _resolver_voz_para_personaje_marcado(personaje_acumulado, reparto_marcas)
            if usar_marcas_teatro
            else None
        )
        _emitir_oracion_acumulada(
            oraciones,
            texto_acumulado,
            rects_acumulados,
            palabras_objetos,
            dict_activo,
            filtros_externos,
            longitud_min=1,
            personaje_teatro=personaje_acumulado if usar_marcas_teatro else None,
            voz_teatro=voz_emit,
            incluir_meta_teatro=usar_marcas_teatro,
        )

    return oraciones

@eel.expose
def reaplicar_filtros_desde_snapshot(dict_activo, filtros=None, resegmentar=False):
    if not estado_app.snapshot_oraciones_raw: return None
    
    # Handshake de filtros
    if filtros is None:
        ajustes = cargar_ajustes_lectura()
        filtros = {
            'chk-urls': ajustes.get('omitirUrls', False),
            'chk-paren': ajustes.get('omitirParen', False),
            'chk-corch': ajustes.get('omitirCorch', False),
            'chk-llaves': ajustes.get('omitirLlaves', False),
            'chk-referencias': ajustes.get('omitirReferencias', True),
            'usarBloquesNativos': ajustes.get('usarBloquesNativos', True),
            'sensibilidadSalto': float(ajustes.get('sensibilidadSalto', 0.5)),
            'detectarSangria': ajustes.get('detectarSangria', True),
            'modo_teatro': bool(ajustes.get('teatro_activo', False)),
            'obra_actual': str(ajustes.get('obra_actual', 'General') or 'General'),
            'teatro_modo_captura': str(ajustes.get('teatro_modo_captura') or 'dos_puntos'),
        }

    # RE-ENSAMBLAJE (Segmentación en vivo)
    if resegmentar and estado_app.snapshot_palabras_raw:
        pagina = estado_app.doc[estado_app.pagina_actual_global] if estado_app.doc else None
        pag_num = int(getattr(estado_app, "pagina_actual_global", 0) or 0)
        _doc_key = (getattr(estado_app.doc, "name", "") if estado_app.doc else "") or "doc"
        _est_ia = estado_app.cache_estructura_layout.get((_doc_key, pag_num))
        if getattr(estado_app, "modo_lectura", "libro") == "comic":
            estado_app.snapshot_oraciones_raw = aplicar_marcas_comic_a_oraciones(
                estado_app.snapshot_oraciones_raw,
                pagina_actual=pag_num,
                filtros_externos=filtros,
            )
        elif pagina and (estado_app.snapshot_cortes_v or estado_app.snapshot_limites_h):
            palabras_organizadas = organizar_palabras_con_cortes_y_limites(
                estado_app.snapshot_palabras_raw, estado_app.snapshot_cortes_v, estado_app.snapshot_limites_h, pagina.rect.width, pagina.rect.height
            )
            estado_app.snapshot_oraciones_raw = procesar_oraciones_de_palabras(
                palabras_organizadas, dict_activo, filtros, estructura_ia=_est_ia, pagina_actual=pag_num
            )
        else:
            estado_app.snapshot_oraciones_raw = procesar_oraciones_de_palabras(
                estado_app.snapshot_palabras_raw, dict_activo, filtros, estructura_ia=_est_ia, pagina_actual=pag_num
            )

    nuevas_oraciones = []

    for oracion in estado_app.snapshot_oraciones_raw:
        palabras_limpias = [p_obj['texto'] for p_obj in oracion['palabras']]
        texto_reconstruido = " ".join(palabras_limpias).strip()
        
        # Aplicamos reemplazos globales
        pack = aplicar_reemplazos(texto_reconstruido, dict_activo, filtros)
        texto_filtrado = pack[0] if isinstance(pack, tuple) else pack
        
        item_out = {
            "texto": texto_filtrado,
            "rects": oracion['rects'],
            "palabras": oracion['palabras']
        }
        if 'personaje_teatro' in oracion:
            item_out['personaje_teatro'] = oracion['personaje_teatro']
        if 'voz_teatro' in oracion:
            item_out['voz_teatro'] = oracion['voz_teatro']
        nuevas_oraciones.append(item_out)
    
    return nuevas_oraciones

