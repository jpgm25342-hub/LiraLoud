# LiraLoud
# Copyright 2026 José Pablo González Macías
# Licensed under the Apache License, Version 2.0

"""
Capa espejo y síntesis de karaoke para la extensión de navegador de LiraLoud.
Consume exclusivamente la fuente única de verdad del backend (ajustes, voces,
diccionario de abreviaturas, modo teatro, modo_privacidad y motor TTS).
"""

import base64
import io
import re
import secrets
import threading
import time
import wave
from typing import Any, Dict, List, Optional, Tuple

from backend.core.estado_global import estado_app
from backend.core.logger_config import logger

TOKEN_AUDIO_RE = re.compile(r"^[A-Za-z0-9_-]{8,64}$")
LOCALE_RE = re.compile(r"\b([a-z]{2}[-_][A-Z]{2})\b")
LOCAL_ISO_RE = re.compile(r"^Local-([a-z]{2})[-_]", re.IGNORECASE)
STANDARD_ISO_PREFIX_RE = re.compile(r"^([a-z]{2})[-_]", re.IGNORECASE)
MAX_BASE64_WAV_BYTES = 2_500_000


VALID_UI_LOCALES = {"es", "en", "pt", "fr", "de", "ru", "zh", "ar", "hi", "bn"}


class AlmacenAudioEfimero:
    """Almacén en memoria protegido por Lock para clips WAV efímeros de karaoke."""

    def __init__(self, max_items: int = 32, ttl_segundos: float = 180.0):
        self._lock = threading.Lock()
        self._max_items = max(1, int(max_items))
        self._ttl = max(0.01, float(ttl_segundos))
        self._items: Dict[str, Tuple[bytes, str, float]] = {}

    def _purgar_locked(self, ahora: float) -> None:
        expirados = [k for k, (_, _, ts) in self._items.items() if (ahora - ts) > self._ttl]
        for k in expirados:
            self._items.pop(k, None)
        while len(self._items) >= self._max_items:
            mas_viejo = min(self._items.items(), key=lambda par: par[1][2])[0]
            self._items.pop(mas_viejo, None)

    def guardar(self, data: bytes, mime_type: str = "audio/wav") -> str:
        ahora = time.monotonic()
        token = secrets.token_urlsafe(18)
        with self._lock:
            self._purgar_locked(ahora)
            self._items[token] = (data, mime_type, ahora)
        return token

    def obtener(self, token: str) -> Optional[Tuple[bytes, str]]:
        if not token or not TOKEN_AUDIO_RE.match(token):
            return None
        ahora = time.monotonic()
        with self._lock:
            entrada = self._items.get(token)
            if entrada is None:
                return None
            data, mime_type, ts = entrada
            if (ahora - ts) > self._ttl:
                self._items.pop(token, None)
                return None
            return data, mime_type


AUDIO_STORE = AlmacenAudioEfimero()


def _cargar_ajustes() -> Dict[str, Any]:
    from backend.core.gestor_archivos import cargar_ajustes_lectura
    datos = cargar_ajustes_lectura()
    return datos if isinstance(datos, dict) else {}


def _guardar_ajustes(datos: Dict[str, Any]) -> bool:
    from backend.core.gestor_archivos import guardar_ajustes_lectura
    return bool(guardar_ajustes_lectura(datos))


def _cargar_voz_default() -> str:
    from backend.core.gestor_archivos import cargar_voz_default
    return str(cargar_voz_default() or "")


def _guardar_voz_default(voz_id: str) -> bool:
    from backend.core.gestor_archivos import guardar_voz_default
    return bool(guardar_voz_default(voz_id))


def _cargar_teatro() -> Dict[str, Any]:
    from backend.core.gestor_archivos import cargar_diccionario_teatro
    datos = cargar_diccionario_teatro()
    return datos if isinstance(datos, dict) else {}


def _guardar_teatro(datos: Dict[str, Any]) -> bool:
    from backend.core.gestor_archivos import guardar_diccionario_teatro
    res = guardar_diccionario_teatro(datos)
    return "✅" in str(res) or res is True or res == "ok"


def _cargar_favoritos() -> List[str]:
    try:
        from backend.core.gestor_archivos import cargar_favoritos  # type: ignore
        favs = cargar_favoritos()
        if isinstance(favs, list):
            return [str(v) for v in favs if v]
    except (ImportError, AttributeError):
        pass

    try:
        from backend.core.gestor_archivos import cargar_lista_favoritos
        favs = cargar_lista_favoritos()
        if isinstance(favs, list):
            return [str(v) for v in favs if v]
    except Exception:
        pass
    return []


# Mapeo canónico de códigos ISO de 2 letras a nombre de idioma en español
MAPA_IDIOMAS_ISO: Dict[str, str] = {
    "es": "Español",
    "en": "Inglés",
    "pt": "Portugués",
    "fr": "Francés",
    "de": "Alemán",
    "it": "Italiano",
    "ru": "Ruso",
    "ja": "Japonés",
    "zh": "Chino",
    "ko": "Coreano",
    "ar": "Árabe",
    "hi": "Hindi",
    "bn": "Bengalí",
    "nl": "Neerlandés",
    "pl": "Polaco",
    "tr": "Turco",
    "sv": "Sueco",
    "uk": "Ucraniano",
    "vi": "Vietnamita",
    "ca": "Catalán",
    "el": "Griego",
    "cs": "Checo",
    "ro": "Rumano",
    "hu": "Húngaro",
    "th": "Tailandés",
    "id": "Indonesio",
    "he": "Hebreo",
    "da": "Danés",
    "fi": "Finés",
    "no": "Noruego",
    "nb": "Noruego",
}

# Detección de prefijos de voz Kokoro -> idioma en español
PREFIJOS_KOKORO: List[Tuple[str, str]] = [
    ("ef_", "Español"),
    ("em_", "Español"),
    ("af_", "Inglés"),
    ("am_", "Inglés"),
    ("bf_", "Inglés"),
    ("bm_", "Inglés"),
    ("ff_", "Francés"),
    ("if_", "Italiano"),
    ("im_", "Italiano"),
    ("pf_", "Portugués"),
    ("pm_", "Portugués"),
    ("jf_", "Japonés"),
    ("jm_", "Japonés"),
    ("zf_", "Chino"),
    ("zm_", "Chino"),
    ("hf_", "Hindi"),
    ("hm_", "Hindi"),
]

# Nombres en español frecuentes en voces -> español
NOMBRES_ESPANOL_A_ESPANOL: List[Tuple[str, str]] = [
    ("español", "Español"),
    ("inglés", "Inglés"),
    ("francés", "Francés"),
    ("alemán", "Alemán"),
    ("italiano", "Italiano"),
    ("portugués", "Portugués"),
    ("ruso", "Ruso"),
    ("japonés", "Japonés"),
    ("chino", "Chino"),
    ("coreano", "Coreano"),
    ("árabe", "Árabe"),
    ("hindi", "Hindi"),
    ("bengalí", "Bengalí"),
]

# Nombres en inglés frecuentes en voces Microsoft / catálogo -> español
NOMBRES_INGLES_A_ESPANOL: List[Tuple[str, str]] = [
    ("Spanish", "Español"),
    ("English", "Inglés"),
    ("Russian", "Ruso"),
    ("German", "Alemán"),
    ("Arabic", "Árabe"),
    ("French", "Francés"),
    ("Portuguese", "Portugués"),
    ("Italian", "Italiano"),
    ("Japanese", "Japonés"),
    ("Chinese", "Chino"),
    ("Korean", "Coreano"),
]


def _resolver_nombre_idioma(voz_id: str, nombre: str, idioma_iso: str) -> str:
    """Resuelve el nombre legible del idioma en español según convenciones de LiraLoud."""
    v_id = (voz_id or "").strip()
    v_nom = (nombre or "").strip()

    # 1. Chequeo de prefijos Local-<iso2>[-_] en voz_id
    m_local = LOCAL_ISO_RE.match(v_id)
    if m_local:
        iso2 = m_local.group(1).lower()
        if iso2 in MAPA_IDIOMAS_ISO:
            return MAPA_IDIOMAS_ISO[iso2]

    # 2. Chequeo de prefijo estándar ISO en voz_id
    m_std = STANDARD_ISO_PREFIX_RE.match(v_id)
    if m_std:
        iso2 = m_std.group(1).lower()
        if iso2 in MAPA_IDIOMAS_ISO:
            return MAPA_IDIOMAS_ISO[iso2]

    iso_clean = (idioma_iso or "").strip().lower()
    if iso_clean and iso_clean != "auto":
        prefix_2 = iso_clean[:2]
        if prefix_2 in MAPA_IDIOMAS_ISO:
            return MAPA_IDIOMAS_ISO[prefix_2]

    # Detección Kokoro
    # Ej: "Kokoro-af_bella", "Local-es-kokoro-em_santa", "ef_dora"
    for pref, idioma in PREFIJOS_KOKORO:
        if (
            f"-{pref}" in v_id
            or f"_{pref}" in v_id
            or v_id.startswith(pref)
            or f"Kokoro-{pref}" in v_id
            or f"kokoro-{pref}" in v_id
            or pref in v_nom
        ):
            return idioma

    # Detección de nombres de idiomas en español directamente en nombre y voz_id
    for es_label, es_name in NOMBRES_ESPANOL_A_ESPANOL:
        patron = rf"\b{re.escape(es_label)}\b"
        if re.search(patron, v_nom, re.IGNORECASE) or re.search(patron, v_id, re.IGNORECASE):
            return es_name

    # Detección de nombres en inglés completos (e.g. "Spanish", "English", etc.)
    for en_name, es_name in NOMBRES_INGLES_A_ESPANOL:
        patron = rf"\b{re.escape(en_name)}\b"
        if re.search(patron, v_nom, re.IGNORECASE) or re.search(patron, v_id, re.IGNORECASE):
            return es_name

    # Intento con ISO extraído de voz_id / nombre si idioma_iso venía como auto/vacío
    iso_extraido = _extraer_idioma_voz(v_id, v_nom)
    if iso_extraido and iso_extraido != "auto":
        prefix_2 = iso_extraido[:2].lower()
        if prefix_2 in MAPA_IDIOMAS_ISO:
            return MAPA_IDIOMAS_ISO[prefix_2]

    return "Otros"


def _guardar_teatro(datos: Dict[str, Any]) -> str:
    from backend.core.gestor_archivos import guardar_diccionario_teatro
    return str(guardar_diccionario_teatro(datos))


def _cargar_diccionario() -> Dict[str, Any]:
    from backend.core.gestor_archivos import cargar_diccionario
    datos = cargar_diccionario()
    return datos if isinstance(datos, dict) else {}


def _guardar_diccionario(datos: Dict[str, Any]) -> bool:
    from backend.core.gestor_archivos import guardar_diccionario
    return bool(guardar_diccionario(datos))


def _obtener_voces_catalogo() -> List[Dict[str, Any]]:
    from backend.audio.gestor_voces_rpc import obtener_voces_disponibles
    voces = obtener_voces_disponibles()
    return voces if isinstance(voces, list) else []


def _cocinar_audio(texto: str, voz_id: str, velocidad: float, es_prioridad_max: bool = True) -> Dict[str, Any]:
    from backend.audio.motor_audio.sintesis import cocinar_ahora_pro
    return cocinar_ahora_pro(texto, voz_id, velocidad, es_prioridad_max=es_prioridad_max)


def _construir_filtros_act(ajustes: Dict[str, Any]) -> Dict[str, Any]:
    """Construye filtros estructurales idénticos a backend/audio/motor_audio/streaming.py."""
    return {
        'chk-urls': bool(ajustes.get('omitirUrls', False)),
        'chk-paren': bool(ajustes.get('omitirParen', False)),
        'chk-corch': bool(ajustes.get('omitirCorch', False)),
        'chk-llaves': bool(ajustes.get('omitirLlaves', False)),
        'chk-barras': bool(ajustes.get('omitirBarras', False)),
        'chk-referencias': bool(ajustes.get('omitirSuperindices', ajustes.get('omitirReferencias', True))),
        'chk-superindices': bool(ajustes.get('omitirSuperindices', ajustes.get('omitirReferencias', True))),
        'chk-subindices': bool(ajustes.get('omitirSubindices', False)),
    }


def _normalizar_diccionario_activo(dicc_raw: Dict[str, Any]) -> Dict[str, Any]:
    """Asegura que el diccionario tenga el formato por categorías esperado por procesador_texto."""
    if not isinstance(dicc_raw, dict):
        return {}
    if any(isinstance(v, dict) and "terms" in v for v in dicc_raw.values()):
        return dicc_raw
    terms = {}
    for k, v in dicc_raw.items():
        if k != "__META__":
            terms[k] = {"val": str(v), "on": True}
    return {"General": {"active": True, "terms": terms}}


def _aplicar_reemplazos_backend(
    texto: str,
    dict_activo: Dict[str, Any],
    teatro_on: bool,
    obra_actual: str,
    filtros_act: Optional[Dict[str, Any]] = None,
) -> Tuple[str, Optional[str]]:
    from backend.documento.procesador_texto import aplicar_reemplazos
    dict_norm = _normalizar_diccionario_activo(dict_activo)
    return aplicar_reemplazos(
        texto,
        dict_norm,
        filtros=filtros_act,
        modo_teatro=teatro_on,
        obra_actual=obra_actual,
    )


def _extraer_palabras_visuales_sobrevivientes(
    texto_original: str,
    filtros_act: Dict[str, Any],
    modo_teatro: bool = False,
    obra_actual: str = "General",
) -> Tuple[List[str], List[Tuple[int, str]]]:
    """Extrae palabras_visuales de texto_original y localiza cuáles sobreviven a filtros estructurales y teatro."""
    n = len(texto_original)
    mascara = [True] * n

    if modo_teatro:
        try:
            from backend.documento.procesador_texto import (
                _obtener_reparto_teatro_activo,
                crear_regex_inmune_acentos,
            )
            reparto = _obtener_reparto_teatro_activo(obra_actual)
            for actor_key, data in reparto.items():
                if not data.get("on", True):
                    continue
                patron_nombre = crear_regex_inmune_acentos(actor_key)
                regex_combate = rf"^\s*[-—–•·*>\s]*(?:(?:[\w\d]+\s+){{0,3}})?\b{patron_nombre}\s*[:](?:\s*,\s*)?"
                match = re.search(regex_combate, texto_original, re.IGNORECASE)
                if match:
                    for i in range(match.start(), match.end()):
                        mascara[i] = False
                    break
        except Exception:
            pass

    patrones_filtros: List[str] = []
    if filtros_act.get("chk-paren"):
        patrones_filtros.append(r"\(.*?\)")
    if filtros_act.get("chk-corch"):
        patrones_filtros.append(r"\[.*?\]")
    if filtros_act.get("chk-llaves"):
        patrones_filtros.append(r"\{.*?\}")
    if filtros_act.get("chk-urls"):
        patrones_filtros.append(r"https?://\S+|www\.\S+|\b\w+\.(?:com|org|net|edu|gov|mx)\b")
    omitir_sup = filtros_act.get(
        "chk-superindices",
        filtros_act.get("omitirSuperindices", filtros_act.get("chk-referencias", True)),
    )
    if omitir_sup and not filtros_act.get("chk-corch"):
        patrones_filtros.append(r"\[\d{1,3}\]")
    if omitir_sup:
        patrones_filtros.append(r"[⁰¹²³⁴⁵⁶⁷⁸⁹]")
    if filtros_act.get("chk-subindices"):
        patrones_filtros.append(r"[₀₁₂₃₄₅₆₇₈₉]")

    for pat in patrones_filtros:
        for m in re.finditer(pat, texto_original):
            for i in range(m.start(), m.end()):
                mascara[i] = False

    palabras_visuales = texto_original.split()
    pos = 0
    surviving: List[Tuple[int, str]] = []
    for idx, w in enumerate(palabras_visuales):
        start = texto_original.find(w, pos)
        if start == -1:
            start = pos
        end = start + len(w)
        pos = end
        chars_sobrevivientes = "".join([texto_original[i] for i in range(start, end) if mascara[i]])
        chars_limpios = re.sub(
            r"[^a-zA-Z0-9áéíóúÁÉÍÓÚñÑüÜ\s\.\,\:\;\-\?\¿\!\¡\%\+\=]", " ", chars_sobrevivientes
        ).strip()
        if chars_limpios:
            surviving.append((idx, chars_sobrevivientes.strip()))

    return palabras_visuales, surviving


def _construir_timestamps_alineados(
    datos: Dict[str, Any],
    texto_original: str,
    dict_activo: Dict[str, Any],
    duracion_s: float,
    filtros_act: Dict[str, Any],
    modo_teatro: bool = False,
    obra_actual: str = "General",
) -> List[Dict[str, Any]]:
    """Alinea timestamps hablados a índices visuales vIdx originales saltando palabras filtradas."""
    palabras_visuales, surviving = _extraer_palabras_visuales_sobrevivientes(
        texto_original, filtros_act, modo_teatro=modo_teatro, obra_actual=obra_actual
    )
    if not surviving:
        return _construir_timestamps_backend(datos, texto_original, dict_activo, duracion_s)

    from backend.documento.procesador_texto import mapear_expansion_palabras_n_a_1
    dict_norm = _normalizar_diccionario_activo(dict_activo)
    surviving_words = [w for _, w in surviving]
    items_mapeados = mapear_expansion_palabras_n_a_1(surviving_words, dict_norm)

    for item in items_mapeados:
        surv_idx = item["vIdx"]
        if 0 <= surv_idx < len(surviving):
            item["vIdx"] = surviving[surv_idx][0]

    meta_kokoro = datos.get("meta_palabras") if isinstance(datos, dict) else None
    if meta_kokoro and len(meta_kokoro) > 0:
        tokens_hablados: List[Dict[str, Any]] = []
        for item in items_mapeados:
            v_orig = item["vIdx"]
            frags = item["frags"]
            num_frags = len(frags)
            for sub_i, frag in enumerate(frags):
                tokens_hablados.append({
                    "vIdx": v_orig,
                    "sub_i": sub_i,
                    "sub_t": num_frags,
                    "frag": frag,
                })

        res: List[Dict[str, Any]] = []
        n_tok = len(tokens_hablados)
        for i, mk in enumerate(meta_kokoro):
            tok_info = tokens_hablados[min(i, n_tok - 1)] if n_tok > 0 else {"vIdx": i, "sub_i": 0, "sub_t": 1}
            res.append({
                "w": str(mk.get("w", "")),
                "s": round(float(mk.get("s", 0.0)), 4),
                "e": round(float(mk.get("e", 0.0)), 4),
                "vIdx": tok_info["vIdx"],
                "sub_i": tok_info["sub_i"],
                "sub_t": tok_info["sub_t"],
            })
        return res

    tokens_con_peso: List[Dict[str, Any]] = []
    total_peso = 0.0
    for item in items_mapeados:
        v_orig = item["vIdx"]
        frags = item["frags"]
        num_frags = len(frags)
        for sub_i, frag in enumerate(frags):
            f_clean = re.sub(r"[^\w]", "", frag)
            peso_f = max(1.0, float(len(f_clean)))
            if any(c in frag for c in ".?!"):
                peso_f += 12.0
            elif any(c in frag for c in ",;:"):
                peso_f += 5.0
            total_peso += peso_f
            tokens_con_peso.append({
                "w": frag.strip(".,!?¿¡;:()[]{}\"'"),
                "peso": peso_f,
                "vIdx": v_orig,
                "sub_i": sub_i,
                "sub_t": num_frags,
            })

    if total_peso <= 0.0:
        total_peso = 1.0

    meta_palabras: List[Dict[str, Any]] = []
    t_acum = 0.0
    for tok in tokens_con_peso:
        dur_tok = duracion_s * (tok["peso"] / total_peso)
        meta_palabras.append({
            "w": tok["w"],
            "s": round(t_acum, 4),
            "e": round(t_acum + dur_tok, 4),
            "vIdx": tok["vIdx"],
            "sub_i": tok["sub_i"],
            "sub_t": tok["sub_t"],
        })
        t_acum += dur_tok

    if meta_palabras and duracion_s > 0:
        meta_palabras[-1]["e"] = round(duracion_s, 4)

    return meta_palabras


def _construir_timestamps_backend(
    datos: Dict[str, Any],
    texto_original: str,
    dict_activo: Dict[str, Any],
    duracion_s: float,
) -> List[Dict[str, Any]]:
    from backend.audio.motor_audio.streaming import _construir_timestamps_streaming
    return _construir_timestamps_streaming(datos, texto_original, dict_activo, duracion_s)


def clasificar_motor_y_nube(voz_id: str, tipo_catalogo: str = "") -> Tuple[str, bool]:
    """Clasifica una voz según las mismas reglas que backend/audio/motor_audio/sintesis.py."""
    v = (voz_id or "").strip()
    if "-pocket-" in v or v.startswith("Pocket-") or v.startswith("pocket_"):
        return "pocket", False
    if "-kokoro-" in v or v.startswith("Kokoro-"):
        return "kokoro", False
    if v.startswith("Local-"):
        return "piper", False
    if v.startswith("Microsoft"):
        return "onecore", False
    if tipo_catalogo == "local":
        return "sistema", False
    return "edge", True


def _extraer_idioma_voz(voz_id: str, nombre: str) -> str:
    for fuente in (voz_id, nombre):
        m = LOCALE_RE.search(fuente or "")
        if m:
            return m.group(1).replace("_", "-")
    return "auto"


def _clamp_velocidad(valor: Any, default: float = 1.0) -> float:
    try:
        num = float(valor)
    except (TypeError, ValueError):
        return default
    return round(max(0.5, min(2.0, num)), 2)


def obtener_modo_privacidad(ajustes: Optional[Dict[str, Any]] = None) -> bool:
    """Lee el estado real de privacidad estricta (fail-closed)."""
    if bool(getattr(estado_app, "modo_privacidad_estricta", False)):
        return True
    if bool(getattr(estado_app, "modo_privacidad", False)):
        return True
    cfg = ajustes if ajustes is not None else _cargar_ajustes()
    return bool(cfg.get("modo_privacidad", False))


def _pcm_a_wav_bytes(pcm_bytes: bytes, sample_rate: int) -> bytes:
    buf = io.BytesIO()
    with wave.open(buf, "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(max(8000, int(sample_rate or 24000)))
        wf.writeframes(pcm_bytes)
    return buf.getvalue()


def _limpiar_diccionario_activo(dicc_raw: Dict[str, Any]) -> Dict[str, Any]:
    if not isinstance(dicc_raw, dict):
        return {}
    res: Dict[str, Any] = {}
    for k, v in dicc_raw.items():
        if k == "__META__" or str(k).startswith("📖") or "este libro" in str(k).lower():
            continue
        if isinstance(v, dict):
            # Nested tab format: {active: bool, terms: {sigla: {val: str, on: bool}}}
            if not v.get("active", True):
                continue
            terms = v.get("terms", {})
            if isinstance(terms, dict):
                for sigla, tdata in terms.items():
                    if isinstance(tdata, dict):
                        if tdata.get("on", True):
                            res[sigla] = str(tdata.get("val", ""))
                    elif isinstance(tdata, str):
                        res[sigla] = tdata
        elif isinstance(v, str):
            # Flat format: {sigla: val}
            res[k] = v
    return res


def _clamp_pausa(valor: Any, default: int = 200) -> int:
    try:
        num = int(valor)
    except (TypeError, ValueError):
        return default
    return max(0, min(1000, num))


def _clamp_tono(valor: Any, default: float = 1.0) -> float:
    try:
        num = float(valor)
    except (TypeError, ValueError):
        return default
    return round(max(0.5, min(2.0, num)), 2)


def _validar_idioma_ui(valor: Any, default: str = "es") -> str:
    val_str = str(valor or "").strip().lower()
    return val_str if val_str in VALID_UI_LOCALES else default


def obtener_estado_espejo() -> Dict[str, Any]:
    """Construye el snapshot MirrorStateResponse desde la fuente única de verdad de LiraLoud."""
    ajustes = _cargar_ajustes()
    modo_privacidad = obtener_modo_privacidad(ajustes)
    voz_activa = _cargar_voz_default()
    velocidad = _clamp_velocidad(ajustes.get("velocidad", 1.0))
    favoritos_lista = _cargar_favoritos()
    favoritos_set = set(favoritos_lista)

    voces_raw = _obtener_voces_catalogo()
    voces: List[Dict[str, Any]] = []
    ids_vistos = set()

    for item in voces_raw:
        vid = str(item.get("id") or "").strip()
        if not vid or vid in ids_vistos:
            continue
        ids_vistos.add(vid)
        nombre = str(item.get("nombre") or vid)
        motor, requiere_nube = clasificar_motor_y_nube(vid, str(item.get("tipo") or ""))
        idioma_iso = _extraer_idioma_voz(vid, nombre)
        idioma_nombre = _resolver_nombre_idioma(vid, nombre, idioma_iso)
        es_fav = vid in favoritos_set
        voces.append({
            "id": vid,
            "nombre": nombre,
            "motor": motor,
            "idioma": idioma_iso,
            "idioma_nombre": idioma_nombre,
            "requiere_nube": requiere_nube,
            "disponible": not (modo_privacidad and requiere_nube),
            "favorito": es_fav,
        })

    if voz_activa and voz_activa not in ids_vistos:
        motor, requiere_nube = clasificar_motor_y_nube(voz_activa)
        idioma_iso = _extraer_idioma_voz(voz_activa, "")
        idioma_nombre = _resolver_nombre_idioma(voz_activa, "", idioma_iso)
        es_fav = voz_activa in favoritos_set
        voces.insert(0, {
            "id": voz_activa,
            "nombre": voz_activa,
            "motor": motor,
            "idioma": idioma_iso,
            "idioma_nombre": idioma_nombre,
            "requiere_nube": requiere_nube,
            "disponible": not (modo_privacidad and requiere_nube),
            "favorito": es_fav,
        })

    # Ordenar voces: primero favoritos en el orden exacto de favoritos.json, luego no favoritos en orden original
    fav_rank = {vid: idx for idx, vid in enumerate(favoritos_lista)}
    voces.sort(key=lambda v: (0, fav_rank[v["id"]]) if v["id"] in fav_rank else (1, 0))

    if not voz_activa and voces:
        voz_activa = voces[0]["id"]

    teatro_data = _cargar_teatro()
    obra_actual = str(ajustes.get("obra_actual") or "General")
    obra_cfg = teatro_data.get(obra_actual, {}) if isinstance(teatro_data.get(obra_actual), dict) else {}
    teatro_activo = bool(ajustes.get("teatro_activo", obra_cfg.get("active", False)))
    actors = obra_cfg.get("actors", {}) if isinstance(obra_cfg.get("actors"), dict) else {}
    activos = sum(1 for a in actors.values() if isinstance(a, dict) and a.get("on", True))
    resumen_teatro = f"Obra: {obra_actual} ({activos} voces)" if activos > 0 else f"Obra: {obra_actual}"

    dicc_raw = _cargar_diccionario()
    meta_dict = dicc_raw.get("__META__", {}) if isinstance(dicc_raw.get("__META__"), dict) else {}
    dict_activo_flag = bool(ajustes.get("diccionario_activo", meta_dict.get("activo", True)))
    total_abrev = len(_limpiar_diccionario_activo(dicc_raw))
    resumen_dict = f"{total_abrev} abreviaturas activas" if total_abrev > 0 else "Sin abreviaturas"

    pausa = _clamp_pausa(ajustes.get("pausa", 200))
    tono = _clamp_tono(ajustes.get("tono", 1.0))
    idioma_ui = _validar_idioma_ui(ajustes.get("idioma_ui", "es"))

    filtros = {
        "omitirUrls": bool(ajustes.get("omitirUrls", True)),
        "omitirParen": bool(ajustes.get("omitirParen", True)),
        "omitirCorch": bool(ajustes.get("omitirCorch", True)),
        "omitirLlaves": bool(ajustes.get("omitirLlaves", True)),
        "omitirSuperindices": bool(ajustes.get("omitirSuperindices", ajustes.get("omitirReferencias", True))),
        "omitirSubindices": bool(ajustes.get("omitirSubindices", False)),
    }

    seguir_texto = bool(ajustes.get("seguirTexto", True))

    return {
        "ok": True,
        "app": "LiraLoud",
        "version": "3.0",
        "modo_privacidad": modo_privacidad,
        "voz_activa_id": voz_activa,
        "velocidad": velocidad,
        "pausa": pausa,
        "tono": tono,
        "idioma_ui": idioma_ui,
        "seguir_texto": seguir_texto,
        "voces": voces,
        "filtros": filtros,
        "teatro": {"activo": teatro_activo, "resumen": resumen_teatro},
        "diccionario": {"activo": dict_activo_flag, "resumen": resumen_dict},
    }


def actualizar_preferencias_espejo(patch: Any) -> Tuple[int, Dict[str, Any]]:
    """Valida y persiste cambios espejo en LiraLoud; bloquea voces nube bajo privacidad."""
    if not isinstance(patch, dict):
        return 400, {"ok": False, "codigo": "INVALID_PAYLOAD", "error": "El cuerpo JSON debe ser un objeto."}

    ajustes = _cargar_ajustes()
    modo_privacidad = obtener_modo_privacidad(ajustes)

    if "voz_id" in patch:
        voz_id = str(patch.get("voz_id") or "").strip()
        if not voz_id:
            return 400, {"ok": False, "codigo": "VOICE_UNAVAILABLE", "error": "voz_id vacío."}
        _, requiere_nube = clasificar_motor_y_nube(voz_id)
        if modo_privacidad and requiere_nube:
            return 403, {
                "ok": False,
                "codigo": "PRIVACY_CLOUD_BLOCKED",
                "error": f"Modo privacidad activo en LiraLoud: '{voz_id}' requiere nube y está bloqueada.",
            }
        _guardar_voz_default(voz_id)

    ajustes_modificados = False
    if "velocidad" in patch:
        try:
            val_f = float(patch["velocidad"])
            if isinstance(patch["velocidad"], bool) or not isinstance(patch["velocidad"], (int, float, str)):
                return 400, {"ok": False, "codigo": "INVALID_PAYLOAD", "error": "velocidad inválida."}
            ajustes["velocidad"] = _clamp_velocidad(val_f)
            ajustes_modificados = True
        except (TypeError, ValueError):
            return 400, {"ok": False, "codigo": "INVALID_PAYLOAD", "error": "velocidad inválida."}

    if "pausa" in patch:
        val_pausa = patch["pausa"]
        if isinstance(val_pausa, bool) or not isinstance(val_pausa, (int, float, str)):
            return 400, {"ok": False, "codigo": "INVALID_PAYLOAD", "error": "pausa debe ser numérico."}
        try:
            ajustes["pausa"] = _clamp_pausa(int(val_pausa))
            ajustes_modificados = True
        except (TypeError, ValueError):
            return 400, {"ok": False, "codigo": "INVALID_PAYLOAD", "error": "pausa debe ser numérico."}

    if "tono" in patch:
        val_tono = patch["tono"]
        if isinstance(val_tono, bool) or not isinstance(val_tono, (int, float, str)):
            return 400, {"ok": False, "codigo": "INVALID_PAYLOAD", "error": "tono debe ser numérico."}
        try:
            ajustes["tono"] = _clamp_tono(float(val_tono))
            ajustes_modificados = True
        except (TypeError, ValueError):
            return 400, {"ok": False, "codigo": "INVALID_PAYLOAD", "error": "tono debe ser numérico."}

    if "idioma_ui" in patch:
        val_idioma = str(patch.get("idioma_ui") or "").strip().lower()
        if val_idioma not in VALID_UI_LOCALES:
            return 400, {"ok": False, "codigo": "INVALID_PAYLOAD", "error": f"idioma_ui inválido. Soportados: {sorted(list(VALID_UI_LOCALES))}"}
        ajustes["idioma_ui"] = val_idioma
        ajustes_modificados = True

    if "teatro_activo" in patch:
        teatro_on = bool(patch["teatro_activo"])
        ajustes["teatro_activo"] = teatro_on
        ajustes_modificados = True
        obra_actual = str(ajustes.get("obra_actual") or "General")
        teatro_data = _cargar_teatro()
        if isinstance(teatro_data.get(obra_actual), dict):
            teatro_data[obra_actual]["active"] = teatro_on
            _guardar_teatro(teatro_data)

    if "diccionario_activo" in patch:
        ajustes["diccionario_activo"] = bool(patch["diccionario_activo"])
        ajustes_modificados = True

    if "seguir_texto" in patch:
        ajustes["seguirTexto"] = bool(patch["seguir_texto"])
        ajustes_modificados = True

    if "filtros" in patch and isinstance(patch["filtros"], dict):
        filtros_patch = patch["filtros"]
        claves_filtros = (
            "omitirUrls",
            "omitirParen",
            "omitirCorch",
            "omitirLlaves",
            "omitirSuperindices",
            "omitirSubindices",
        )
        for clave in claves_filtros:
            if clave in filtros_patch:
                valor_bool = bool(filtros_patch[clave])
                ajustes[clave] = valor_bool
                if clave == "omitirSuperindices":
                    ajustes["omitirReferencias"] = valor_bool
                ajustes_modificados = True

    if ajustes_modificados:
        _guardar_ajustes(ajustes)

    return 200, obtener_estado_espejo()


def _es_tab_excluido_diccionario(tab_name: str) -> bool:
    t_clean = str(tab_name or "").strip()
    return t_clean == "__META__" or t_clean.startswith("📖") or "este libro" in t_clean.lower()


def obtener_diccionario_global() -> Dict[str, Any]:
    """Lee abreviaturas.json y devuelve pestañas globales normalizadas (excluyendo __META__ y libro)."""
    dicc_raw = _cargar_diccionario()
    tabs_dict: Dict[str, Dict[str, Any]] = {}

    for tab_name, cfg in dicc_raw.items():
        if _es_tab_excluido_diccionario(tab_name):
            continue
        if not isinstance(cfg, dict):
            continue
        terms_list: List[Dict[str, Any]] = []
        raw_terms = cfg.get("terms", {})
        if isinstance(raw_terms, dict):
            for sigla, v in raw_terms.items():
                if isinstance(v, dict):
                    if v.get("auto") is True:
                        continue
                    terms_list.append({
                        "sigla": str(sigla),
                        "val": str(v.get("val", "")),
                        "on": bool(v.get("on", True)),
                    })
                elif isinstance(v, str):
                    terms_list.append({
                        "sigla": str(sigla),
                        "val": v,
                        "on": True,
                    })
        tabs_dict[tab_name] = {
            "nombre": tab_name,
            "active": bool(cfg.get("active", True)),
            "terms": terms_list,
        }

    # Ensure "General" is present and first
    lista_tabs: List[Dict[str, Any]] = []
    if "General" in tabs_dict:
        lista_tabs.append(tabs_dict["General"])
    else:
        lista_tabs.append({"nombre": "General", "active": True, "terms": []})

    for tab_name, tab_info in tabs_dict.items():
        if tab_name != "General":
            lista_tabs.append(tab_info)

    return {"ok": True, "tabs": lista_tabs}


def mutar_diccionario_global(payload: Any) -> Tuple[int, Dict[str, Any]]:
    """Modifica el diccionario global preservando las pestañas y metadatos no tocados."""
    if not isinstance(payload, dict):
        return 400, {"ok": False, "codigo": "INVALID_PAYLOAD", "error": "El payload debe ser un objeto JSON."}

    accion = str(payload.get("accion") or "").strip()
    tab = str(payload.get("tab") or "").strip()

    if not accion or not tab or _es_tab_excluido_diccionario(tab):
        return 400, {"ok": False, "codigo": "INVALID_PAYLOAD", "error": f"Acción o pestaña inválida: '{tab}'"}

    dicc_raw = _cargar_diccionario()
    # Ensure tab exists in nested structure
    if tab not in dicc_raw or not isinstance(dicc_raw[tab], dict):
        dicc_raw[tab] = {"active": True, "terms": {}}
    elif "terms" not in dicc_raw[tab] or not isinstance(dicc_raw[tab]["terms"], dict):
        dicc_raw[tab]["terms"] = {}

    if accion == "toggle_tab":
        if "active" not in payload:
            return 400, {"ok": False, "codigo": "INVALID_PAYLOAD", "error": "Falta el campo 'active'."}
        dicc_raw[tab]["active"] = bool(payload["active"])

    elif accion == "toggle_term":
        sigla = str(payload.get("sigla") or "").strip()
        if not sigla:
            return 400, {"ok": False, "codigo": "INVALID_PAYLOAD", "error": "Falta 'sigla'."}
        if "on" not in payload:
            return 400, {"ok": False, "codigo": "INVALID_PAYLOAD", "error": "Falta el campo 'on'."}
        terms = dicc_raw[tab]["terms"]
        if sigla in terms:
            entry = terms[sigla]
            if isinstance(entry, dict):
                entry["on"] = bool(payload["on"])
            else:
                terms[sigla] = {"val": str(entry), "on": bool(payload["on"]), "auto": False}
        else:
            return 404, {"ok": False, "codigo": "NOT_FOUND", "error": f"Sigla '{sigla}' no encontrada en pestaña '{tab}'."}

    elif accion == "add_term":
        sigla = str(payload.get("sigla") or "").strip()
        val = str(payload.get("val") or "").strip()
        if not sigla or not val:
            return 400, {"ok": False, "codigo": "INVALID_PAYLOAD", "error": "'sigla' y 'val' no pueden estar vacíos."}
        dicc_raw[tab]["terms"][sigla] = {"val": val, "on": True, "auto": False}

    elif accion == "delete_term":
        sigla = str(payload.get("sigla") or "").strip()
        if not sigla:
            return 400, {"ok": False, "codigo": "INVALID_PAYLOAD", "error": "Falta 'sigla'."}
        terms = dicc_raw[tab]["terms"]
        if sigla in terms:
            terms.pop(sigla, None)
        else:
            return 404, {"ok": False, "codigo": "NOT_FOUND", "error": f"Sigla '{sigla}' no encontrada en pestaña '{tab}'."}

    else:
        return 400, {"ok": False, "codigo": "INVALID_PAYLOAD", "error": f"Acción desconocida: '{accion}'"}

    _guardar_diccionario(dicc_raw)
    return 200, obtener_diccionario_global()


def obtener_teatro_global() -> Dict[str, Any]:
    """Devuelve las obras y actores del reparto global de teatro."""
    teatro_data = _cargar_teatro()
    ajustes = _cargar_ajustes()
    obra_actual = str(ajustes.get("obra_actual") or "General")

    obras_dict: Dict[str, Dict[str, Any]] = {}
    for obra_name, cfg in teatro_data.items():
        if not isinstance(cfg, dict):
            continue
        actors_list: List[Dict[str, Any]] = []
        raw_actors = cfg.get("actors", {})
        if isinstance(raw_actors, dict):
            for actor_name, ac in raw_actors.items():
                if isinstance(ac, dict):
                    actors_list.append({
                        "nombre": str(actor_name),
                        "voz": str(ac.get("voz", "")),
                        "on": bool(ac.get("on", True)),
                    })
                elif isinstance(ac, str):
                    actors_list.append({
                        "nombre": str(actor_name),
                        "voz": ac,
                        "on": True,
                    })
        obras_dict[obra_name] = {
            "nombre": obra_name,
            "active": bool(cfg.get("active", False)),
            "actors": actors_list,
        }

    # Ensure "General" is in response
    lista_obras: List[Dict[str, Any]] = []
    if "General" in obras_dict:
        lista_obras.append(obras_dict["General"])
    else:
        lista_obras.append({"nombre": "General", "active": False, "actors": []})

    for obra_name, obra_info in obras_dict.items():
        if obra_name != "General":
            lista_obras.append(obra_info)

    return {
        "ok": True,
        "obra_actual": obra_actual,
        "obras": lista_obras,
    }


def mutar_teatro_global(payload: Any) -> Tuple[int, Dict[str, Any]]:
    """Modifica el reparto teatral global con validación fail-closed de modo privacidad."""
    if not isinstance(payload, dict):
        return 400, {"ok": False, "codigo": "INVALID_PAYLOAD", "error": "El payload debe ser un objeto JSON."}

    accion = str(payload.get("accion") or "").strip()
    obra = str(payload.get("obra") or "").strip()

    if not accion:
        return 400, {"ok": False, "codigo": "INVALID_PAYLOAD", "error": "Falta el campo 'accion'."}

    teatro_data = _cargar_teatro()
    ajustes = _cargar_ajustes()
    modo_privacidad = obtener_modo_privacidad(ajustes)

    if accion == "select_obra":
        if not obra:
            return 400, {"ok": False, "codigo": "INVALID_PAYLOAD", "error": "Falta el nombre de la obra."}
        ajustes["obra_actual"] = obra
        _guardar_ajustes(ajustes)
        return 200, obtener_teatro_global()

    if not obra:
        return 400, {"ok": False, "codigo": "INVALID_PAYLOAD", "error": "Falta el campo 'obra'."}

    # Ensure obra exists in teatro_data
    if obra not in teatro_data or not isinstance(teatro_data[obra], dict):
        teatro_data[obra] = {"active": False, "actors": {}}
    elif "actors" not in teatro_data[obra] or not isinstance(teatro_data[obra]["actors"], dict):
        teatro_data[obra]["actors"] = {}

    if accion == "toggle_obra":
        if "active" not in payload:
            return 400, {"ok": False, "codigo": "INVALID_PAYLOAD", "error": "Falta el campo 'active'."}
        teatro_data[obra]["active"] = bool(payload["active"])

    elif accion == "toggle_actor":
        actor = str(payload.get("actor") or "").strip()
        if not actor:
            return 400, {"ok": False, "codigo": "INVALID_PAYLOAD", "error": "Falta el campo 'actor'."}
        if "on" not in payload:
            return 400, {"ok": False, "codigo": "INVALID_PAYLOAD", "error": "Falta el campo 'on'."}
        actors = teatro_data[obra]["actors"]
        # Search either as provided or with ":"
        actor_key = actor if actor in actors else (actor + ":" if (actor + ":") in actors else actor.rstrip(":"))
        if actor_key in actors:
            entry = actors[actor_key]
            if isinstance(entry, dict):
                entry["on"] = bool(payload["on"])
            else:
                actors[actor_key] = {"voz": str(entry), "on": bool(payload["on"])}
        else:
            return 404, {"ok": False, "codigo": "NOT_FOUND", "error": f"Actor '{actor}' no encontrado en obra '{obra}'."}

    elif accion == "add_actor":
        actor = str(payload.get("actor") or "").strip()
        voz = str(payload.get("voz") or "").strip()
        if not actor or not voz:
            return 400, {"ok": False, "codigo": "INVALID_PAYLOAD", "error": "'actor' y 'voz' son obligatorios."}

        # Check privacy mode and cloud voice
        _, requiere_nube = clasificar_motor_y_nube(voz)
        if modo_privacidad and requiere_nube:
            return 403, {
                "ok": False,
                "codigo": "PRIVACY_CLOUD_BLOCKED",
                "error": f"Modo privacidad activo en LiraLoud: la voz '{voz}' requiere nube y no puede asignarse.",
            }

        actor_key = actor if actor.endswith(":") else (actor + ":")
        teatro_data[obra]["actors"][actor_key] = {"voz": voz, "on": True}

    elif accion == "delete_actor":
        actor = str(payload.get("actor") or "").strip()
        if not actor:
            return 400, {"ok": False, "codigo": "INVALID_PAYLOAD", "error": "Falta el campo 'actor'."}
        actors = teatro_data[obra]["actors"]
        actor_key = actor if actor in actors else (actor + ":" if (actor + ":") in actors else actor.rstrip(":"))
        if actor_key in actors:
            actors.pop(actor_key, None)
        else:
            return 404, {"ok": False, "codigo": "NOT_FOUND", "error": f"Actor '{actor}' no encontrado en obra '{obra}'."}

    else:
        return 400, {"ok": False, "codigo": "INVALID_PAYLOAD", "error": f"Acción desconocida: '{accion}'"}

    _guardar_teatro(teatro_data)
    return 200, obtener_teatro_global()


def sintetizar_segmento_karaoke(
    payload: Any,
    base_url: str,
    audio_store: AlmacenAudioEfimero = AUDIO_STORE,
) -> Tuple[int, Dict[str, Any]]:
    """Preprocesa con reglas reales de LiraLoud, sintetiza WAV y devuelve timestamps palabra por palabra."""
    if not isinstance(payload, dict):
        return 400, {"ok": False, "codigo": "INVALID_PAYLOAD", "error": "Payload inválido."}

    sesion_id = str(payload.get("sesion_id") or "").strip()
    segmento = payload.get("segmento")
    if not sesion_id or not isinstance(segmento, dict):
        return 400, {"ok": False, "codigo": "INVALID_PAYLOAD", "error": "Faltan sesion_id o segmento."}

    segment_id = str(segmento.get("segment_id") or "").strip()
    texto_original = str(segmento.get("texto") or "").strip()
    if not segment_id or not texto_original:
        return 400, {"ok": False, "codigo": "EMPTY_TEXT", "error": "El segmento no contiene texto."}

    ajustes = _cargar_ajustes()
    estado = obtener_estado_espejo()
    modo_privacidad = bool(estado["modo_privacidad"])
    voz_id = str(payload.get("voz_id") or "").strip() or str(estado["voz_activa_id"] or "")
    velocidad = _clamp_velocidad(payload.get("velocidad", estado["velocidad"]), estado["velocidad"])
    teatro_on = bool(estado["teatro"]["activo"])
    dict_on = bool(estado["diccionario"]["activo"])
    obra_actual = str(ajustes.get("obra_actual") or "General")

    if not voz_id:
        return 400, {"ok": False, "codigo": "VOICE_UNAVAILABLE", "error": "No hay voz configurada en LiraLoud."}

    _, requiere_nube = clasificar_motor_y_nube(voz_id)
    if modo_privacidad and requiere_nube:
        return 403, {
            "ok": False,
            "codigo": "PRIVACY_CLOUD_BLOCKED",
            "error": f"Modo privacidad activo en LiraLoud: '{voz_id}' requiere nube y está bloqueada.",
        }

    filtros_act = _construir_filtros_act(ajustes)
    dict_activo = _limpiar_diccionario_activo(_cargar_diccionario()) if dict_on else {}
    texto_limpio, nueva_voz = _aplicar_reemplazos_backend(
        texto_original, dict_activo, teatro_on, obra_actual, filtros_act=filtros_act
    )
    if not texto_limpio or not texto_limpio.strip():
        return 400, {"ok": False, "codigo": "EMPTY_TEXT", "error": "Sin texto pronunciable tras filtros."}

    voz_final = nueva_voz if (teatro_on and nueva_voz) else voz_id
    _, voz_final_nube = clasificar_motor_y_nube(voz_final)
    if modo_privacidad and voz_final_nube:
        return 403, {
            "ok": False,
            "codigo": "PRIVACY_CLOUD_BLOCKED",
            "error": f"Modo privacidad activo: la voz de teatro '{voz_final}' requiere nube y está bloqueada.",
        }

    try:
        datos = _cocinar_audio(texto_limpio, voz_final, velocidad, es_prioridad_max=True)
    except Exception as err:
        logger.error(f"❌ [EXTENSIÓN] Error sintetizando karaoke: {err}")
        return 502, {"ok": False, "codigo": "SYNTHESIS_ERROR", "error": f"Error de síntesis: {str(err)[:160]}"}

    pcm = datos.get("pcm") if isinstance(datos, dict) else b""
    sr = int(datos.get("sr") or 24000) if isinstance(datos, dict) else 24000
    if not pcm:
        return 502, {"ok": False, "codigo": "SYNTHESIS_ERROR", "error": "El motor TTS no devolvió audio."}

    wav_bytes = _pcm_a_wav_bytes(pcm, sr)
    duracion_s = round(len(pcm) / float(max(8000, sr) * 2), 4)
    raw_palabras = _construir_timestamps_alineados(
        datos,
        texto_original,
        dict_activo,
        duracion_s,
        filtros_act,
        modo_teatro=teatro_on,
        obra_actual=obra_actual,
    )
    palabras = [
        {
            "w": str(p.get("w", "")),
            "s": round(float(p.get("s", 0.0)), 4),
            "e": round(float(p.get("e", 0.0)), 4),
            "vIdx": int(p.get("vIdx", idx)),
            "sub_i": int(p.get("sub_i", 0)),
            "sub_t": int(p.get("sub_t", 1)),
        }
        for idx, p in enumerate(raw_palabras or [])
    ]

    token = audio_store.guardar(wav_bytes, "audio/wav")
    respuesta: Dict[str, Any] = {
        "ok": True,
        "sesion_id": sesion_id,
        "segment_id": segment_id,
        "audio_url": f"{base_url.rstrip('/')}/extension/karaoke/audio/{token}",
        "mime_type": "audio/wav",
        "duracion_s": duracion_s,
        "voz_usada_id": voz_final,
        "teatro_aplicado": teatro_on,
        "diccionario_aplicado": dict_on,
        "palabras": palabras,
    }
    if len(wav_bytes) <= MAX_BASE64_WAV_BYTES:
        respuesta["audio_base64"] = base64.b64encode(wav_bytes).decode("ascii")

    return 200, respuesta
