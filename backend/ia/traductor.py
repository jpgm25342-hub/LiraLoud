# LiraLoud
# Copyright 2026 José Pablo González Macías
# Licensed under the Apache License, Version 2.0

# -*- coding: utf-8 -*-
"""
Módulo de Traducción Híbrida y Resiliente para LiraLoud
Soporta:
- Online Multi-Fuente (Google GTX -> Google ClientDict -> MyMemory API)
- Offline Ultrarrápido (Argos Translate / Modelos locales CTranslate2)
- Híbrido Inteligente (Online con fallback automático a Offline)
- Caché persistente con validación anti-corrupción (nunca guarda textos sin traducir)
"""

import os
import json
import re
import urllib.request
import urllib.parse
import hashlib
import time
import threading
from backend.core.estado_global import estado_app

RUTA_CACHE = os.path.join(estado_app.base_dir, "traducciones_cache.json")

_PATRONES_ERROR_PROVEEDOR = (
    "QUERY LENGTH LIMIT EXCEEDED",
    "MYMEMORY WARNING",
    "INVALID LANGUAGE PAIR",
    "PLEASE SELECT TWO DISTINCT LANGUAGES",
    "IS AN INVALID TARGET LANGUAGE",
    "IS AN INVALID SOURCE LANGUAGE",
)


def _es_mensaje_error_proveedor(texto: str) -> bool:
    """Detecta respuestas de error que proveedores como MyMemory devuelven dentro de translatedText."""
    if not texto or not isinstance(texto, str):
        return False
    upper = texto.strip().upper()
    return any(pat in upper for pat in _PATRONES_ERROR_PROVEEDOR)


def _dividir_texto_en_chunks(texto: str, max_chars: int) -> list:
    """Divide texto largo en fragmentos <= max_chars respetando saltos, oraciones y palabras."""
    texto = (texto or "").strip()
    if not texto or len(texto) <= max_chars:
        return [texto] if texto else []

    chunks = []
    restante = texto
    while len(restante) > max_chars:
        ventana = restante[:max_chars]
        corte = -1
        for sep in ("\n\n", "\n"):
            idx = ventana.rfind(sep)
            if idx >= max_chars // 3:
                corte = idx + len(sep)
                break
        if corte < 0:
            for m in re.finditer(r"[.?!。！？।؟](?:\s+|$)", ventana):
                if m.end() >= max_chars // 3:
                    corte = m.end()
        if corte < 0:
            idx_esp = ventana.rfind(" ")
            if idx_esp > 0:
                corte = idx_esp + 1
        if corte <= 0:
            corte = max_chars

        parte = restante[:corte].strip()
        if parte:
            chunks.append(parte)
        restante = restante[corte:].strip()

    if restante:
        chunks.append(restante)
    return chunks

# Catálogo estándar de idiomas compatibles (autónimo al inicio)
IDIOMAS_SOPORTADOS = [
    {"codigo": "es", "nombre": "Español (Spanish)"},
    {"codigo": "en", "nombre": "English (Inglés)"},
    {"codigo": "fr", "nombre": "Français (Francés)"},
    {"codigo": "de", "nombre": "Deutsch (Alemán)"},
    {"codigo": "it", "nombre": "Italiano (Italian)"},
    {"codigo": "pt", "nombre": "Português (Portugués)"},
    {"codigo": "ru", "nombre": "Русский (Ruso)"},
    {"codigo": "zh-CN", "nombre": "中文 (Chino Simplificado)"},
    {"codigo": "ja", "nombre": "日本語 (Japonés)"},
    {"codigo": "ko", "nombre": "한국어 (Coreano)"},
    {"codigo": "ar", "nombre": "العربية (Árabe)"},
    {"codigo": "hi", "nombre": "हिन्दी (Hindi)"},
    {"codigo": "bn", "nombre": "বাংলা (Bengalí)"}
]

# Catálogo extendido completo soportado por Google Translate GTX (~120 idiomas extra -> 133 en total)
IDIOMAS_EXTENDIDOS = [
    {"codigo": "af", "nombre": "Afrikaans (Afrikáans)"},
    {"codigo": "ak", "nombre": "Akan (Akan)"},
    {"codigo": "sq", "nombre": "Shqip (Albanés)"},
    {"codigo": "am", "nombre": "አማርኛ (Amárico)"},
    {"codigo": "hy", "nombre": "Հայերեն (Armenio)"},
    {"codigo": "as", "nombre": "অসমীয়া (Asamés)"},
    {"codigo": "ay", "nombre": "Aymar aru (Aimara)"},
    {"codigo": "az", "nombre": "Azərbaycan (Azerbaiyano)"},
    {"codigo": "bm", "nombre": "Bamanankan (Bambara)"},
    {"codigo": "eu", "nombre": "Euskara (Euskera)"},
    {"codigo": "be", "nombre": "Беларуская (Bielorruso)"},
    {"codigo": "bho", "nombre": "भोजपुरी (Bhojpuri)"},
    {"codigo": "bs", "nombre": "Bosanski (Bosnio)"},
    {"codigo": "bg", "nombre": "Български (Búlgaro)"},
    {"codigo": "my", "nombre": "မြန်မာ (Birmano)"},
    {"codigo": "ca", "nombre": "Català (Catalán)"},
    {"codigo": "ceb", "nombre": "Cebuano (Cebuano)"},
    {"codigo": "ny", "nombre": "Chichewa (Chichewa)"},
    {"codigo": "zh-TW", "nombre": "繁體中文 (Chino Tradicional)"},
    {"codigo": "co", "nombre": "Corsu (Corso)"},
    {"codigo": "hr", "nombre": "Hrvatski (Croata)"},
    {"codigo": "cs", "nombre": "Čeština (Checo)"},
    {"codigo": "da", "nombre": "Dansk (Danés)"},
    {"codigo": "dv", "nombre": "ދިވެހި (Dhivehi)"},
    {"codigo": "doi", "nombre": "डोगरी (Dogri)"},
    {"codigo": "nl", "nombre": "Nederlands (Neerlandés)"},
    {"codigo": "eo", "nombre": "Esperanto (Esperanto)"},
    {"codigo": "et", "nombre": "Eesti (Estonio)"},
    {"codigo": "ee", "nombre": "Eʋegbe (Ewe)"},
    {"codigo": "tl", "nombre": "Filipino (Tagalo)"},
    {"codigo": "fi", "nombre": "Suomi (Finés)"},
    {"codigo": "fy", "nombre": "Frysk (Frisón)"},
    {"codigo": "gl", "nombre": "Galego (Gallego)"},
    {"codigo": "ka", "nombre": "ქართული (Georgiano)"},
    {"codigo": "el", "nombre": "Ελληνικά (Griego)"},
    {"codigo": "gn", "nombre": "Avañe'ẽ (Guaraní)"},
    {"codigo": "gu", "nombre": "ગુજરાતી (Guyaratí)"},
    {"codigo": "ht", "nombre": "Kreyòl ayisyen (Criollo Haitiano)"},
    {"codigo": "ha", "nombre": "Hausa (Hausa)"},
    {"codigo": "haw", "nombre": "ʻŌlelo Hawaiʻi (Hawaiano)"},
    {"codigo": "he", "nombre": "עברית (Hebreo)"},
    {"codigo": "hmn", "nombre": "Hmoob (Hmong)"},
    {"codigo": "hu", "nombre": "Magyar (Húngaro)"},
    {"codigo": "is", "nombre": "Íslenska (Islandés)"},
    {"codigo": "ig", "nombre": "Igbo (Igbo)"},
    {"codigo": "ilo", "nombre": "Ilokano (Ilocano)"},
    {"codigo": "id", "nombre": "Bahasa Indonesia (Indonesio)"},
    {"codigo": "ga", "nombre": "Gaeilge (Irlandés)"},
    {"codigo": "jw", "nombre": "Basa Jawa (Javanés)"},
    {"codigo": "kn", "nombre": "ಕನ್ನಡ (Canarés)"},
    {"codigo": "kk", "nombre": "Қазақ тілі (Kazajo)"},
    {"codigo": "km", "nombre": "ខ្មែរ (Jemer)"},
    {"codigo": "rw", "nombre": "Kinyarwanda (Kiñaruanda)"},
    {"codigo": "gom", "nombre": "कोंकणी (Konkani)"},
    {"codigo": "kri", "nombre": "Krio (Krio)"},
    {"codigo": "ku", "nombre": "Kurdî (Kurdo Kurmanji)"},
    {"codigo": "ckb", "nombre": "کوردی (Kurdo Sorani)"},
    {"codigo": "ky", "nombre": "Кыргызча (Kirguís)"},
    {"codigo": "lo", "nombre": "ລາວ (Lao)"},
    {"codigo": "la", "nombre": "Latina (Latín)"},
    {"codigo": "lv", "nombre": "Latviešu (Letón)"},
    {"codigo": "ln", "nombre": "Lingála (Lingala)"},
    {"codigo": "lt", "nombre": "Lietuvių (Lituano)"},
    {"codigo": "lg", "nombre": "Luganda (Luganda)"},
    {"codigo": "lb", "nombre": "Lëtzebuergesch (Luxemburgués)"},
    {"codigo": "mk", "nombre": "Македонски (Macedonio)"},
    {"codigo": "mai", "nombre": "मैथिली (Maithili)"},
    {"codigo": "mg", "nombre": "Malagasy (Malgache)"},
    {"codigo": "ms", "nombre": "Bahasa Melayu (Malayo)"},
    {"codigo": "ml", "nombre": "മലയാളം (Malayalam)"},
    {"codigo": "mt", "nombre": "Malti (Maltés)"},
    {"codigo": "mi", "nombre": "Māori (Maorí)"},
    {"codigo": "mr", "nombre": "मराठी (Maratí)"},
    {"codigo": "mni-Mtei", "nombre": "ꯃꯩꯇꯩꯂꯣꯟ (Meiteilon)"},
    {"codigo": "lus", "nombre": "Mizo ṭawng (Mizo)"},
    {"codigo": "mn", "nombre": "Монгол (Mongol)"},
    {"codigo": "ne", "nombre": "नेपाली (Nepalí)"},
    {"codigo": "no", "nombre": "Norsk (Noruego)"},
    {"codigo": "or", "nombre": "ଓଡ଼ିଆ (Odia)"},
    {"codigo": "om", "nombre": "Afaan Oromoo (Oromo)"},
    {"codigo": "ps", "nombre": "پښتو (Pastún)"},
    {"codigo": "fa", "nombre": "فارسی (Persa)"},
    {"codigo": "pl", "nombre": "Polski (Polaco)"},
    {"codigo": "pa", "nombre": "ਪੰਜਾਬੀ (Panyabí)"},
    {"codigo": "qu", "nombre": "Runasimi (Quechua)"},
    {"codigo": "ro", "nombre": "Română (Rumano)"},
    {"codigo": "sm", "nombre": "Gagana Samoa (Samoano)"},
    {"codigo": "sa", "nombre": "संस्कृतम् (Sánscrito)"},
    {"codigo": "gd", "nombre": "Gàidhlig (Gaélico Escocés)"},
    {"codigo": "nso", "nombre": "Sepedi (Sepedi)"},
    {"codigo": "sr", "nombre": "Српски (Serbio)"},
    {"codigo": "st", "nombre": "Sesotho (Sesoto)"},
    {"codigo": "sn", "nombre": "ChiShona (Shona)"},
    {"codigo": "sd", "nombre": "سنڌي (Sindhi)"},
    {"codigo": "si", "nombre": "සිංහල (Cingalés)"},
    {"codigo": "sk", "nombre": "Slovenčina (Eslovaco)"},
    {"codigo": "sl", "nombre": "Slovenščina (Esloveno)"},
    {"codigo": "so", "nombre": "Soomaali (Somalí)"},
    {"codigo": "su", "nombre": "Basa Sunda (Sundanés)"},
    {"codigo": "sw", "nombre": "Kiswahili (Suajili)"},
    {"codigo": "sv", "nombre": "Svenska (Sueco)"},
    {"codigo": "tg", "nombre": "Тоҷикӣ (Tayiko)"},
    {"codigo": "ta", "nombre": "தமிழ் (Tamil)"},
    {"codigo": "tt", "nombre": "Татарча (Tártaro)"},
    {"codigo": "te", "nombre": "తెలుగు (Telugu)"},
    {"codigo": "th", "nombre": "ไทย (Tailandés)"},
    {"codigo": "ti", "nombre": "ትግርኛ (Tigriña)"},
    {"codigo": "ts", "nombre": "Xitsonga (Tsonga)"},
    {"codigo": "tr", "nombre": "Türkçe (Turco)"},
    {"codigo": "tk", "nombre": "Türkmençe (Turcomano)"},
    {"codigo": "uk", "nombre": "Українська (Ucraniano)"},
    {"codigo": "ur", "nombre": "اردو (Urdu)"},
    {"codigo": "ug", "nombre": "ئۇيغۇرچە (Uigur)"},
    {"codigo": "uz", "nombre": "Oʻzbekcha (Uzbeko)"},
    {"codigo": "vi", "nombre": "Tiếng Việt (Vietnamita)"},
    {"codigo": "cy", "nombre": "Cymraeg (Galés)"},
    {"codigo": "xh", "nombre": "isiXhosa (Xhosa)"},
    {"codigo": "yi", "nombre": "ייִדיש (Yidis)"},
    {"codigo": "yo", "nombre": "Yorùbá (Yoruba)"},
    {"codigo": "zu", "nombre": "isiZulu (Zulú)"},
]


# Códigos de idioma oficialmente soportados por el motor offline Argos Translate (~46 idiomas)
IDIOMAS_ARGOS_SOPORTADOS = frozenset({
    "es", "en", "fr", "de", "it", "pt", "ru", "zh-CN", "ja", "ko", "ar", "hi", "bn",
    "sq", "az", "eu", "bg", "ca", "zh-TW", "cs", "da", "nl", "eo", "et", "fi", "el",
    "he", "hu", "id", "ga", "lv", "lt", "ms", "no", "fa", "pl", "ro", "sk", "sl",
    "sv", "tl", "th", "tr", "uk", "ur", "vi",
})


def obtener_idiomas_offline_instalados() -> list:
    """Devuelve códigos de idiomas con al menos un paquete offline local (Argos Translate) instalado."""
    try:
        import argostranslate.package as argos_pkg
        instalados = set()
        for pkg in argos_pkg.get_installed_packages():
            if getattr(pkg, "from_code", None):
                instalados.add(str(pkg.from_code))
            if getattr(pkg, "to_code", None):
                instalados.add(str(pkg.to_code))
        return sorted(instalados)
    except Exception:
        return []


def obtener_catalogo_idiomas_traduccion(
    modo_privacidad: bool = False,
    motor: str = "online",
    idiomas_offline=None,
) -> dict:
    """
    Devuelve el catálogo de idiomas según el nivel activo:
    - Online / Híbrido: 133 idiomas (13 base + 120 extendidos).
    - Offline con red: ~46 idiomas soportados por Argos, marcando `descargado` (True/False).
    - Privacidad estricta: únicamente los paquetes Argos ya instalados en disco.
    """
    es_priv = bool(modo_privacidad)
    es_offline = str(motor or "").strip().lower() == "offline"
    if not es_priv and not es_offline:
        return {
            "base": list(IDIOMAS_SOPORTADOS),
            "extendidos": list(IDIOMAS_EXTENDIDOS),
            "modo_privacidad": False,
            "solo_offline": False,
        }

    disponibles = set(idiomas_offline) if idiomas_offline is not None else set(obtener_idiomas_offline_instalados())
    disponibles_lower = {str(c).lower() for c in disponibles}

    def _esta_descargado(codigo: str) -> bool:
        c = codigo.lower()
        return c in disponibles_lower or c.split("-")[0] in disponibles_lower

    if es_priv:
        return {
            "base": [{**i, "descargado": True} for i in IDIOMAS_SOPORTADOS if _esta_descargado(i["codigo"])],
            "extendidos": [{**i, "descargado": True} for i in IDIOMAS_EXTENDIDOS if _esta_descargado(i["codigo"])],
            "modo_privacidad": True,
            "solo_offline": True,
            "offline_disponibles": sorted(disponibles),
        }

    # Motor offline CON red: catálogo completo de Argos marcando cuáles requieren descarga
    return {
        "base": [
            {**i, "descargado": _esta_descargado(i["codigo"])}
            for i in IDIOMAS_SOPORTADOS
            if i["codigo"] in IDIOMAS_ARGOS_SOPORTADOS
        ],
        "extendidos": [
            {**i, "descargado": _esta_descargado(i["codigo"])}
            for i in IDIOMAS_EXTENDIDOS
            if i["codigo"] in IDIOMAS_ARGOS_SOPORTADOS
        ],
        "modo_privacidad": False,
        "solo_offline": True,
        "offline_disponibles": sorted(disponibles),
    }

def _log(msg: str):
    try:
        print(msg)
    except Exception:
        try:
            print(msg.encode('ascii', errors='replace').decode('ascii'))
        except Exception:
            pass

# Configurar Stanza / Argos en modo 100% Offline de forma diferida (evita importar torch/stanza en el arranque)
_stanza_patch_lock = threading.Lock()
_stanza_patcheado = False


def _asegurar_stanza_offline():
    """Parchea stanza.Pipeline una sola vez (thread-safe) justo antes de usar ArgosTranslate."""
    global _stanza_patcheado
    if _stanza_patcheado:
        return
    with _stanza_patch_lock:
        if _stanza_patcheado:
            return
        try:
            import logging
            logging.getLogger('stanza').setLevel(logging.ERROR)
            import stanza
            from stanza.pipeline.core import DownloadMethod
            _orig_stanza_init = stanza.Pipeline.__init__

            def _patched_stanza_init(self, *args, **kwargs):
                if 'download_method' not in kwargs:
                    kwargs['download_method'] = DownloadMethod.REUSE_RESOURCES
                if 'logging_level' not in kwargs:
                    kwargs['logging_level'] = 'ERROR'
                return _orig_stanza_init(self, *args, **kwargs)

            stanza.Pipeline.__init__ = _patched_stanza_init
        except Exception:
            pass
        _stanza_patcheado = True


class GestorTraduccionHibrida:
    def __init__(self):
        self.cache = {}
        self._modelos_argos = {}
        self._lock = threading.Lock()
        self._argos_init_lock = threading.Lock()
        self._rate_limiter_lock = threading.Lock()
        self._ultimo_request_time = 0.0
        self._online_reintento_despues = 0.0
        self._timer_guardado = None
        self._precarga_iniciada = False
        self.modo_privacidad_offline = getattr(estado_app, "modo_privacidad_estricta", False)
        self._cargar_y_sanitizar_cache()

    def iniciar_precarga_en_fondo(self):
        """Dispara de forma explícita y no bloqueante la pre-carga de ArgosTranslate (post-arranque)."""
        with self._lock:
            if self._precarga_iniciada:
                return
            self._precarga_iniciada = True
        self._iniciar_calentamiento_argos()

    def _iniciar_calentamiento_argos(self):
        """Carga en segundo plano el modelo local de ArgosTranslate para que la traducción offline sea instantánea."""
        def _warmup():
            try:
                _asegurar_stanza_offline()
                with self._argos_init_lock:
                    if ('en', 'es') in self._modelos_argos:
                        return
                    import argostranslate.translate
                    installed = argostranslate.translate.get_installed_languages()
                    from_lang = next((l for l in installed if l.code == 'en'), None)
                    to_lang = next((l for l in installed if l.code == 'es'), None)
                    if from_lang and to_lang:
                        trans = from_lang.get_translation(to_lang)
                        if trans:
                            with self._lock:
                                self._modelos_argos[('en', 'es')] = trans
                            trans.translate("Hello")
                            _log("[TRADUCCION OFFLINE] Motor Argos (en->es) pre-cargado y listo en RAM.")
            except Exception as e:
                _log(f"[TRADUCCION OFFLINE] Aviso pre-carga Argos: {e}")

        t = threading.Thread(target=_warmup, daemon=True)
        t.start()

    def _cargar_y_sanitizar_cache(self):
        if os.path.exists(RUTA_CACHE):
            try:
                with open(RUTA_CACHE, "r", encoding="utf-8") as f:
                    raw_cache = json.load(f)
                    self.cache = {}
                    # Códigos de idioma estándar que el endpoint dict-chrome-ex puede haber filtrado
                    codigos_idioma = {'es', 'en', 'fr', 'de', 'it', 'pt', 'ru', 'ja', 'ko', 'zh', 'ar', 'hi', 'bn', 'pl', 'uk', 'nl', 'sv', 'el', 'ro', 'hu', 'cs', 'tr'}
                    # Sanitizar entradas corruptas o no strings y desinfectar sufijos .es/.en pegados
                    for k, v in raw_cache.items():
                        if v and isinstance(v, str) and v.strip():
                            v_clean = v.strip()
                            if _es_mensaje_error_proveedor(v_clean):
                                continue
                            for cod in codigos_idioma:
                                patron = rf'([.:,;!?¿¡])\s*{cod}$'
                                if re.search(patron, v_clean):
                                    v_clean = re.sub(patron, r'\1', v_clean).strip()
                                    break
                            self.cache[k] = v_clean
            except Exception as e:
                _log(f"[TRADUCCION] No se pudo leer cache de traduccion: {e}")
                self.cache = {}
        else:
            self.cache = {}

    def limpiar_cache(self):
        """Borra la caché tanto de la memoria RAM activa como del archivo en disco."""
        with self._lock:
            self.cache = {}
            if self._timer_guardado and self._timer_guardado.is_alive():
                try:
                    self._timer_guardado.cancel()
                except Exception:
                    pass
            try:
                with open(RUTA_CACHE, "w", encoding="utf-8") as f:
                    json.dump({}, f, indent=2)
                _log("[TRADUCCION] Cache de traduccion limpiada al 100% (RAM y Disco).")
                return True
            except Exception as e:
                _log(f"[TRADUCCION] Error al limpiar archivo de cache: {e}")
                return False

    def _guardar_cache(self):
        with self._lock:
            try:
                with open(RUTA_CACHE, "w", encoding="utf-8") as f:
                    json.dump(self.cache, f, ensure_ascii=False, indent=2)
            except Exception as e:
                _log(f"[TRADUCCION] Error al guardar cache: {e}")

    def _programar_guardado_cache(self):
        """Guarda la caché a disco de forma diferida (debounced) para no ahogar la I/O."""
        if self._timer_guardado and self._timer_guardado.is_alive():
            return
        self._timer_guardado = threading.Timer(1.5, self._guardar_cache)
        self._timer_guardado.daemon = True
        self._timer_guardado.start()

    def _generar_key(self, texto: str, origen: str, destino: str) -> str:
        clave_cruda = f"{origen.strip().lower()}->{destino.strip().lower()}::{texto.strip()}"
        return hashlib.md5(clave_cruda.encode("utf-8")).hexdigest()

    def _pacing_online(self):
        """Previene llamadas simultáneas explosivas contra la API online."""
        with self._rate_limiter_lock:
            ahora = time.time()
            delta = ahora - self._ultimo_request_time
            if delta < 0.04:  # Mínimo 40ms entre peticiones online
                time.sleep(0.04 - delta)
            self._ultimo_request_time = time.time()

    def _traducir_online_google_gtx(self, texto: str, sl: str, tl: str) -> str:
        url = f"https://translate.googleapis.com/translate_a/single?client=gtx&sl={urllib.parse.quote(sl)}&tl={urllib.parse.quote(tl)}&dt=t&q={urllib.parse.quote(texto)}"
        req = urllib.request.Request(
            url, 
            headers={"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"}
        )
        with urllib.request.urlopen(req, timeout=3.0) as resp:
            data = json.loads(resp.read().decode("utf-8"))
            if data and isinstance(data, list) and len(data) > 0 and isinstance(data[0], list):
                frases_traducidas = [frag[0] for frag in data[0] if frag and len(frag) > 0 and frag[0]]
                res = "".join(frases_traducidas).strip()
                if res: return res
        raise ValueError("Respuesta vacía de Google GTX")

    def _traducir_online_google_dict(self, texto: str, sl: str, tl: str) -> str:
        url = f"https://clients5.google.com/translate_a/t?client=dict-chrome-ex&sl={urllib.parse.quote(sl)}&tl={urllib.parse.quote(tl)}&q={urllib.parse.quote(texto)}"
        req = urllib.request.Request(
            url, 
            headers={"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)"}
        )
        with urllib.request.urlopen(req, timeout=3.0) as resp:
            data = json.loads(resp.read().decode("utf-8"))
            if isinstance(data, list) and len(data) > 0:
                # Estructura de clients5.google.com dict-chrome-ex:
                # Respuesta típica: [['Texto traducido', 'en']]
                # O múltiple: [['Frag 1', 'en'], ['Frag 2', 'en']]
                # O simple: ['Texto traducido']
                if isinstance(data[0], str) and data[0]:
                    return data[0].strip()
                
                frases = []
                for item in data:
                    if isinstance(item, list) and len(item) > 0 and isinstance(item[0], str):
                        frases.append(item[0])
                    elif isinstance(item, str):
                        frases.append(item)
                
                if frases:
                    return "".join(frases).strip()
        raise ValueError("Respuesta vacía de Google Dict")

    def _traducir_online_mymemory_chunk(self, texto: str, src: str, tl: str) -> str:
        url = f"https://api.mymemory.translated.net/get?q={urllib.parse.quote(texto)}&langpair={urllib.parse.quote(src)}|{urllib.parse.quote(tl)}"
        req = urllib.request.Request(
            url,
            headers={"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)"}
        )
        with urllib.request.urlopen(req, timeout=3.0) as resp:
            data = json.loads(resp.read().decode("utf-8"))
            status = data.get("responseStatus", 200)
            try:
                status_code = int(status)
            except (TypeError, ValueError):
                status_code = 500
            res = data.get("responseData", {}).get("translatedText")
            if status_code != 200 or _es_mensaje_error_proveedor(res or ""):
                raise ValueError(f"Error de MyMemory ({status_code}): {res}")
            if res and isinstance(res, str) and res.strip():
                return res.strip()
        raise ValueError("Respuesta vacía de MyMemory")

    def _traducir_online_mymemory(self, texto: str, sl: str, tl: str) -> str:
        tl_base = tl.lower().split("-")[0] if tl else "es"
        src = ("es" if tl_base == "en" else "en") if sl == "auto" else sl
        chunks = _dividir_texto_en_chunks(texto, 450)
        if not chunks:
            raise ValueError("Respuesta vacía de MyMemory")
        if len(chunks) == 1:
            return self._traducir_online_mymemory_chunk(chunks[0], src, tl)
        partes = []
        for idx, ch in enumerate(chunks):
            if idx > 0:
                self._pacing_online()
            partes.append(self._traducir_online_mymemory_chunk(ch, src, tl))
        return " ".join(partes).strip()

    def _traducir_online(self, texto: str, origen: str = "auto", destino: str = "es") -> str:
        """Traducción online robusta con multi-fallback, chunking seguro y bypass instantáneo si estamos desconectados."""
        if time.time() < self._online_reintento_despues:
            raise RuntimeError("Sin conexión a internet (Bypass rápido a Offline)")

        sl = "auto" if not origen or origen == "auto" else origen.lower()
        tl = destino.lower() if destino else "es"

        if len(texto) > 1400:
            chunks = _dividir_texto_en_chunks(texto, 1400)
            return " ".join(self._traducir_online(ch, sl, tl) for ch in chunks).strip()

        self._pacing_online()

        # Intento 1: Google GTX
        try:
            res = self._traducir_online_google_gtx(texto, sl, tl)
            self._online_reintento_despues = 0.0  # Conexión confirmada exitosa
            return res
        except Exception:
            pass

        # Intento 2: Google Dict API
        try:
            res = self._traducir_online_google_dict(texto, sl, tl)
            self._online_reintento_despues = 0.0
            return res
        except Exception:
            pass

        # Intento 3: MyMemory API
        try:
            res = self._traducir_online_mymemory(texto, sl, tl)
            self._online_reintento_despues = 0.0
            return res
        except Exception:
            pass

        # Si todos fallaron, activar cooldown offline por 20 segundos para no bloquear la app
        self._online_reintento_despues = time.time() + 20.0
        raise RuntimeError("Todos los endpoints de traducción online fallaron")

    def _asegurar_paquete_argos(self, from_code: str, to_code: str):
        """Descarga e instala el modelo offline de ArgosTranslate si no está disponible y hay internet."""
        try:
            _asegurar_stanza_offline()
            import argostranslate.package
            import argostranslate.translate
            
            installed_languages = argostranslate.translate.get_installed_languages()
            from_lang = next((l for l in installed_languages if l.code == from_code), None)
            to_lang = next((l for l in installed_languages if l.code == to_code), None)
            
            if from_lang and to_lang and from_lang.get_translation(to_lang):
                return True

            if time.time() < self._online_reintento_despues:
                return False

            _log(f"📥 [TRADUCCIÓN OFFLINE] Descargando modelo {from_code} -> {to_code}...")
            argostranslate.package.update_package_index()
            available = argostranslate.package.get_available_packages()
            pkg = next(filter(lambda x: x.from_code == from_code and x.to_code == to_code, available), None)
            if pkg:
                download_path = pkg.download()
                argostranslate.package.install_from_path(download_path)
                _log(f"✅ [TRADUCCIÓN OFFLINE] Modelo {from_code} -> {to_code} instalado con éxito.")
                return True
        except Exception as e:
            _log(f"⚠️ [TRADUCCIÓN OFFLINE] No se pudo auto-instalar modelo {from_code}->{to_code}: {e}")
        return False

    def _obtener_traductor_argos(self, argos_translate_mod, from_code: str, to_code: str):
        """Obtiene o carga de forma thread-safe el traductor ArgosTranslate para (from_code, to_code)."""
        par = (from_code, to_code)
        with self._lock:
            translation = self._modelos_argos.get(par)
        if translation:
            return translation

        def _buscar_par_instalado():
            installed_languages = argos_translate_mod.get_installed_languages()
            from_lang = next((l for l in installed_languages if l.code == from_code), None)
            to_lang = next((l for l in installed_languages if l.code == to_code), None)
            if from_lang and to_lang:
                return from_lang.get_translation(to_lang)
            return None

        with self._argos_init_lock:
            translation = self._modelos_argos.get(par)
            if not translation:
                translation = _buscar_par_instalado()
                if not translation and self._asegurar_paquete_argos(from_code, to_code):
                    translation = _buscar_par_instalado()
                if translation:
                    with self._lock:
                        self._modelos_argos[par] = translation
        return translation

    def _traducir_offline(self, texto: str, origen: str = "auto", destino: str = "es") -> str:
        """Traducción offline ultrarrápida mediante ArgosTranslate (CTranslate2 local) con caché en RAM."""
        try:
            _asegurar_stanza_offline()
            import argostranslate.translate

            to_code = destino.lower().split('-')[0] if destino else "es"
            if not origen or origen == "auto":
                from_code = "es" if to_code == "en" else "en"
            else:
                from_code = origen.lower().split('-')[0]
            translation = self._obtener_traductor_argos(argostranslate.translate, from_code, to_code)

            if translation:
                res = translation.translate(texto).strip()
                if res:
                    return res
        except Exception as e:
            _log(f"❌ [TRADUCCIÓN OFFLINE] Error en motor local: {e}")

        raise RuntimeError("Motor offline no disponible o sin modelo para el par solicitado")

    def _es_traduccion_valida(self, texto_original: str, texto_traducido: str, origen: str, destino: str) -> bool:
        """Valida que la traducción realmente transformó el texto y no devolvió el original ni un error del proveedor."""
        if not texto_traducido or not isinstance(texto_traducido, str) or not texto_traducido.strip():
            return False
        if _es_mensaje_error_proveedor(texto_traducido):
            return False
        
        t_orig = texto_original.strip().lower()
        t_trad = texto_traducido.strip().lower()
        
        from_code = "auto" if not origen else origen.lower().split('-')[0]
        to_code = "es" if not destino else destino.lower().split('-')[0]
        if from_code != "auto" and from_code == to_code:
            return True
            
        # Si origen != destino pero el texto resultante es idéntico al original de más de 5 letras, no es traducción válida
        if len(t_orig) > 5 and t_orig == t_trad:
            return False
            
        return True

    def _ejecutar_cascada_traduccion(self, texto_limpio: str, origen: str, destino: str, motor: str) -> tuple:
        """Ejecuta la cascada de traducción según motor ('online', 'offline', 'hibrido') respetando privacidad."""
        if motor == "offline":
            try:
                return self._traducir_offline(texto_limpio, origen, destino), "offline"
            except Exception as e:
                if getattr(self, "modo_privacidad_offline", False):
                    _log(f"⚠️ [TRADUCCIÓN OFFLINE] Modo Privacidad activo: omitiendo fallback online ({e}).")
                    return texto_limpio, "offline (sin red)"
                _log(f"⚠️ [TRADUCCIÓN OFFLINE] Falló offline ({e}), recurriendo a online...")
                try:
                    return self._traducir_online(texto_limpio, origen, destino), "online (fallback)"
                except Exception as e_on:
                    _log(f"❌ [TRADUCCIÓN] Fallaron offline y online: {e_on}")
                    return texto_limpio, "original"

        etiqueta_fb = "offline (fallback)" if motor == "online" else "offline"
        try:
            return self._traducir_online(texto_limpio, origen, destino), "online"
        except Exception as e:
            _log(f"⚠️ [TRADUCCIÓN {motor.upper()}] Online no disponible ({e}), pasando a Argos offline...")
            try:
                return self._traducir_offline(texto_limpio, origen, destino), etiqueta_fb
            except Exception as e_off:
                _log(f"❌ [TRADUCCIÓN {motor.upper()}] Falló offline: {e_off}")
                return texto_limpio, "original"

    def traducir(self, texto: str, origen: str = "auto", destino: str = "es", motor: str = "hibrido") -> dict:
        """
        Traduce un fragmento de texto con la estrategia especificada.
        motor: 'hibrido', 'online', 'offline'
        """
        if not texto or not texto.strip():
            return {"traducido": "", "texto_traducido": "", "origen": origen, "destino": destino, "motor_usado": motor, "exito": True}

        texto_limpio = texto.strip()
        key_cache = self._generar_key(texto_limpio, origen, destino)

        # 🛡️ CERROJO DE PRIVACIDAD: Si está activado el modo estricto offline, prohibir llamadas de red
        if getattr(self, "modo_privacidad_offline", False):
            motor = "offline"

        # 1. Verificar Caché en Memoria / Disco
        if key_cache in self.cache:
            valor_cache = self.cache[key_cache]
            if self._es_traduccion_valida(texto_limpio, valor_cache, origen, destino):
                return {
                    "traducido": valor_cache,
                    "texto_traducido": valor_cache,
                    "origen": origen,
                    "origen_detectado": origen,
                    "destino": destino,
                    "motor_usado": "cache",
                    "exito": True
                }
            else:
                # Entrada corrupta o idéntica al original: eliminar de caché
                with self._lock:
                    self.cache.pop(key_cache, None)

        # 2. Ejecutar según motor con cascada de seguridad inteligente
        resultado_texto, motor_utilizado = self._ejecutar_cascada_traduccion(
            texto_limpio, origen, destino, motor
        )

        # 3. Guardar en Caché SÓLO SI LA TRADUCCIÓN ES VÁLIDA
        if self._es_traduccion_valida(texto_limpio, resultado_texto, origen, destino):
            with self._lock:
                self.cache[key_cache] = resultado_texto
            self._programar_guardado_cache()
            exito = True
        else:
            exito = False

        return {
            "traducido": resultado_texto,
            "texto_traducido": resultado_texto,
            "origen": origen,
            "origen_detectado": origen,
            "destino": destino,
            "motor_usado": motor_utilizado,
            "exito": exito
        }

    def pretraducir_textos_async(self, lista_textos: list, origen: str = "auto", destino: str = "es", motor: str = "online"):
        """
        Pre-traduce una lista de textos en segundo plano de forma no bloqueante.
        """
        def _tarea():
            if not lista_textos:
                return
            count = 0
            for txt in lista_textos:
                if not txt or not isinstance(txt, str) or not txt.strip():
                    continue
                txt_limpio = txt.strip()
                key = self._generar_key(txt_limpio, origen, destino)
                if key not in self.cache:
                    try:
                        self.traducir(txt_limpio, origen, destino, motor)
                        count += 1
                        time.sleep(0.02)
                    except Exception as e:
                        _log(f"⚠️ [PRE-TRADUCCIÓN] Error en fragmento: {e}")
            if count > 0:
                _log(f"✨ [PRE-TRADUCCIÓN] {count} oraciones cacheadas con éxito.")

        t = threading.Thread(target=_tarea, daemon=True)
        t.start()

# Instancia singleton para uso en todo el backend
traductor_global = GestorTraduccionHibrida()
