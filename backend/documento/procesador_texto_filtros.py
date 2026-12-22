import os
import re
import sys

from backend.core.webview_bridge import eel
from backend.core.estado_global import estado_app
from backend.core.gestor_archivos import (
    cargar_ajustes_lectura,
    cargar_diccionario_teatro,
    cargar_reglas_libro,
)
from backend.core.utils import crear_regex_inmune_acentos


def _facade_attr(name, default):
    facade = sys.modules.get("backend.documento.procesador_texto")
    return getattr(facade, name, default) if facade is not None else default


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
    app_state = _facade_attr("estado_app", estado_app)
    obra = str(obra_actual or "General").strip()
    if obra == "Este Libro":
        if app_state.doc and getattr(app_state.doc, "name", None):
            reg_lib = _facade_attr("cargar_reglas_libro", cargar_reglas_libro)(
                os.path.basename(app_state.doc.name)
            )
            bloque = reg_lib.get("teatro", {}) if isinstance(reg_lib, dict) else {}
            if isinstance(bloque, dict) and bloque.get("active", True):
                actores = bloque.get("actors", {})
                return dict(actores) if isinstance(actores, dict) else {}
        return {}

    db = _facade_attr("cargar_diccionario_teatro", cargar_diccionario_teatro)()
    bloque = db.get(obra, {}) if isinstance(db, dict) else {}
    if isinstance(bloque, dict) and bloque.get("active", True):
        actores = bloque.get("actors", {})
        return dict(actores) if isinstance(actores, dict) else {}
    return {}


def _aplicar_teatro_a_texto(texto, obra_actual, filtros=None):
    """Detecta un pie de personaje en Modo Teatro por 'Nombre:' y devuelve (texto, voz). Inactivo en modo 'marcaje'."""
    voz_detectada = None
    try:
        modo_captura = None
        if isinstance(filtros, dict) and filtros.get("teatro_modo_captura"):
            modo_captura = str(filtros.get("teatro_modo_captura"))
        if not modo_captura:
            ajustes = _facade_attr("cargar_ajustes_lectura", cargar_ajustes_lectura)()
            modo_captura = str(ajustes.get("teatro_modo_captura") or "dos_puntos")
        if modo_captura == "marcaje":
            return texto, None
        reparto = _facade_attr("_obtener_reparto_teatro_activo", _obtener_reparto_teatro_activo)(obra_actual)
        app_state = _facade_attr("estado_app", estado_app)
        regex_fn = _facade_attr("crear_regex_inmune_acentos", crear_regex_inmune_acentos)
        actores_ordenados = sorted(
            reparto.items(),
            key=lambda kv: len(str(kv[0]).rstrip(":").strip()),
            reverse=True,
        )
        for actor_key, data in actores_ordenados:
            if not isinstance(data, dict) or not data.get("on", True):
                continue
            actor_limpio = str(actor_key).rstrip(":").strip()
            if not actor_limpio:
                continue

            patron_nombre = regex_fn(actor_limpio)
            # Regex de francotirador tolerante a guiones/viñetas iniciales y espacio antes de ':'
            regex_combate = rf"^\s*[-—–•·*>\s]*(?:(?:[\w\d]+\s+){{0,3}})?\b{patron_nombre}\s*[:](?:\s*,\s*)?"
            match = re.search(regex_combate, texto, re.IGNORECASE)

            if match:
                voz_detectada = data["voz"]
                texto = texto[match.end():].strip()
                if not texto or re.match(r'^[\.,;]+$', texto) or texto == "...":
                    texto = "..."

                # Persistencia global para el hilo actual
                app_state.voz_teatro_persistente = voz_detectada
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
        app_state = _facade_attr("estado_app", estado_app)
        if app_state.doc and getattr(app_state.doc, "name", None):
            _reglas_lib = _facade_attr("cargar_reglas_libro", cargar_reglas_libro)(
                os.path.basename(app_state.doc.name)
            )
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
        try:
            texto = " ".join([str(p.get('texto', p)) if isinstance(p, dict) else str(p) for p in texto])
        except Exception:
            texto = str(texto)

    if not isinstance(texto, str):
        texto = str(texto) if texto is not None else ""

    if not texto:
        return "", None
    voz_detectada = None

    # 🎯 CARGA DE FILTROS
    if filtros is None:
        ajustes = _facade_attr("cargar_ajustes_lectura", cargar_ajustes_lectura)()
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
        texto, voz_detectada = _aplicar_teatro_a_texto(texto, obra_actual, filtros=filtros)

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
