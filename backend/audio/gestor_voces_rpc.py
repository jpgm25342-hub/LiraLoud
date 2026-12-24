import os
import re
import gc
import time
import base64
import tempfile
import numpy as np
import onnxruntime as ort
from piper.voice import PiperVoice

from backend.core.webview_bridge import eel
from backend.core.estado_global import estado_app
from backend.core.utils import normalizar_texto, safe_async_run, resolver_nombre_voz_unico
from backend.core.gestor_archivos import cargar_kokoro_blends, guardar_kokoro_blends
from backend.ia.traductor import traductor_global
from backend.audio.kokoro_engine import (
    DIRECTORIO_KOKORO,
    kokoro_engine_global,
    obtener_voces_kokoro,
    obtener_catalogo_base_kokoro,
    es_voz_kokoro,
)
from backend.audio.pocket_engine import (
    pocket_engine_global,
    obtener_voces_pocket,
    cargar_clones_pocket,
    es_voz_pocket,
)
from backend.audio.voice_catalogue import (
    obtener_catalogo_tienda as _obtener_catalogo_tienda,
    descargar_voz_hf as _descargar_voz_hf,
    eliminar_voz_local as _eliminar_voz_local,
)
from backend.audio.tts.live_bridge import get_live_tts_bridge
from backend.audio.tts.compute_budget import (
    COLCHON_RAM_LIBRE_MB,
    obtener_ram_disponible_mb as _obtener_ram_disponible_mb,
    puede_precargar_modelo_ram,
)
from backend.audio.tts.model_catalog import get_model_spec

DIRECTORIO_PIPER = estado_app.directorio_piper
os.makedirs(DIRECTORIO_PIPER, exist_ok=True)


# ==========================================
# 1. ESCANEO Y CATÁLOGO DE VOCES
# ==========================================
@eel.expose
def escanear_voces_piper():
    voces_locales = obtener_voces_kokoro() + obtener_voces_pocket()
    try:
        from backend.audio.tts.multilingual_engines import obtener_voces_multilingues_integradas

        voces_locales.extend(obtener_voces_multilingues_integradas())
    except Exception:
        pass
    try:
        from backend.audio.tts.catalog_extended import escanear_voces_extendidas_instaladas

        voces_locales.extend(escanear_voces_extendidas_instaladas())
    except Exception:
        pass
    if not os.path.exists(DIRECTORIO_PIPER):
        return voces_locales
    for archivo in os.listdir(DIRECTORIO_PIPER):
        if archivo.endswith(".onnx") and os.path.exists(
            os.path.join(DIRECTORIO_PIPER, archivo + ".json")
        ):
            nombre = (
                archivo.replace(".onnx", "")
                .replace("es_MX", "🇲🇽")
                .replace("-", " ")
                .title()
            )
            voces_locales.append(
                {
                    "id": f"Local-{archivo}",
                    "nombre": f"💻🪈 {nombre} (Local)",
                    "tipo": "local",
                }
            )
    return voces_locales


@eel.expose
def establecer_modo_privacidad(activo: bool):
    """Activa o desactiva el modo de aislamiento estricto offline."""
    estado_app.modo_privacidad_estricta = bool(activo)
    try:
        traductor_global.modo_privacidad_offline = estado_app.modo_privacidad_estricta
    except Exception as e:
        print(f"⚠️ Error actualizando estado en traductor: {e}")
    print(
        f"🛡️ [PRIVACIDAD BACKEND] Modo 100% Offline: {'ACTIVADO' if estado_app.modo_privacidad_estricta else 'DESACTIVADO'}"
    )
    return estado_app.modo_privacidad_estricta


@eel.expose
def obtener_voces_disponibles():
    try:
        if estado_app.modo_privacidad_estricta:
            return escanear_voces_piper()

        if estado_app.voces_disponibles:
            return escanear_voces_piper() + estado_app.voces_disponibles

        import edge_tts

        async def _fetch():
            try:
                voces_edge = await edge_tts.list_voices()
                estado_app.voces_disponibles = [
                    {
                        "id": v["ShortName"],
                        "nombre": f"🌐 {v.get('FriendlyName', v['ShortName'])}",
                        "tipo": "nube",
                    }
                    for v in voces_edge
                ]
                print(
                    f"🌐 [EDGE] Catálogo cargado: {len(estado_app.voces_disponibles)} voces."
                )
            except Exception as e:
                print(f"⚠️ [EDGE] No se pudo descargar catálogo: {e}")

        safe_async_run(_fetch())
        return escanear_voces_piper() + estado_app.voces_disponibles
    except Exception as e:
        print(f"🔥 Error en el catálogo de voces: {e}")
        return escanear_voces_piper()


@eel.expose
def obtener_todas_las_voces_descarga(voces_sistema_cliente=None):
    """Mezcla las voces locales de Kokoro, Piper y motores extendidos con las detectadas por navegador."""
    print("📥 [PY] Sincronizando catálogo con el navegador...")
    lista_final = []
    lista_final.extend(obtener_voces_kokoro())
    lista_final.extend(obtener_voces_pocket())

    try:
        from backend.audio.tts.multilingual_engines import obtener_voces_multilingues_integradas

        lista_final.extend(obtener_voces_multilingues_integradas())
    except Exception:
        pass

    try:
        from backend.audio.tts.catalog_extended import escanear_voces_extendidas_instaladas

        lista_final.extend(escanear_voces_extendidas_instaladas())
    except Exception:
        pass

    if voces_sistema_cliente:
        for v in voces_sistema_cliente:
            lista_final.append(
                {"id": v["name"], "nombre": f"🌐 {v['name']}", "tipo": "nube"}
            )

    if os.path.exists(DIRECTORIO_PIPER):
        for f in os.listdir(DIRECTORIO_PIPER):
            if f.endswith(".onnx"):
                nombre = f.replace(".onnx", "").replace("_", " ").title()
                lista_final.append(
                    {
                        "id": f"Local-{f}",
                        "nombre": f"⚡ Piper: {nombre}",
                        "tipo": "local",
                    }
                )

    print(f"✅ [PY] Catálogo unificado con {len(lista_final)} voces.")
    return lista_final


def _clasificar_rutas_favoritas(favoritos_ids):
    """Separa favoritos en flag de Kokoro y lista de rutas ONNX locales."""
    rutas_favoritas = []
    tiene_kokoro = False
    for vid in favoritos_ids:
        if es_voz_kokoro(vid):
            tiene_kokoro = True
        elif vid.startswith("Local-"):
            nombre = vid.replace("Local-", "")
            ruta_candidata = os.path.join(DIRECTORIO_PIPER, nombre)
            if nombre.endswith(".onnx") and os.path.isfile(ruta_candidata):
                rutas_favoritas.append(ruta_candidata)
    return tiene_kokoro, rutas_favoritas


def _precargar_modelo_piper_favorito(ruta_onnx):
    """Carga una sesión Piper ONNX en RAM para una voz favorita."""
    nombre_modelo = os.path.basename(ruta_onnx)
    eel.actualizar_log_carga(f"Cargando modelo: {nombre_modelo}")
    try:
        from backend.audio.espeak_lock import ESPEAK_GLOBAL_LOCK

        sess_opts = ort.SessionOptions()
        sess_opts.intra_op_num_threads = 2
        with ESPEAK_GLOBAL_LOCK:
            voice = PiperVoice.load(ruta_onnx, use_cuda=False)
        voice.session = ort.InferenceSession(ruta_onnx, sess_opts)
        estado_app.voces_cargadas[ruta_onnx] = voice
    except Exception as e:
        eel.actualizar_log_carga(f"Error en: {nombre_modelo}")
        print(f"❌ Error precargando {ruta_onnx}: {e}")


PESO_ESTIMADO_KOKORO_MB = get_model_spec("kokoro-82m").ram_estimate_mb
PESO_ESTIMADO_PIPER_DEFAULT_MB = 85


def _estimar_peso_piper_mb(ruta_onnx):
    """Estima el consumo en RAM (MB) de un modelo Piper ONNX."""
    try:
        if ruta_onnx and os.path.isfile(ruta_onnx):
            return max(60, int((os.path.getsize(ruta_onnx) / (1024 * 1024)) * 1.6))
    except Exception:
        pass
    return PESO_ESTIMADO_PIPER_DEFAULT_MB


def _liberar_voces_no_favoritas(rutas_favoritas):
    """Libera de RAM las voces Piper que ya no están en favoritos."""
    rutas_set = set(rutas_favoritas)
    liberadas = False
    for ruta in list(estado_app.voces_cargadas.keys()):
        if ruta not in rutas_set:
            nombre_voz = os.path.basename(ruta)
            eel.actualizar_log_carga(f"Liberando memoria: {nombre_voz}...")
            del estado_app.voces_cargadas[ruta]
            if hasattr(estado_app, "voces_uso_tiempo") and ruta in estado_app.voces_uso_tiempo:
                del estado_app.voces_uso_tiempo[ruta]
            liberadas = True
    if liberadas:
        gc.collect()


def _kokoro_esta_cargado():
    """Indica si el motor Kokoro-82M ya está cargado en RAM."""
    return (
        getattr(kokoro_engine_global, "session", None) is not None
        and bool(getattr(kokoro_engine_global, "vocab", None))
    )


def _intentar_precargar_kokoro():
    """Precarga Kokoro-82M si ya está en RAM o cabe dentro del colchón seguro."""
    if _kokoro_esta_cargado():
        return True
    if not puede_precargar_modelo_ram(_obtener_ram_disponible_mb(), PESO_ESTIMADO_KOKORO_MB):
        return False
    try:
        eel.actualizar_log_carga("Cargando motor neuronal Kokoro-82M en RAM...")
        return bool(
            kokoro_engine_global.asegurar_modelo_cargado(
                log_callback=eel.actualizar_log_carga
            )
        )
    except Exception as e:
        print(f"❌ Error precargando Kokoro-82M: {e}")
        return False


def _intentar_precargar_piper(ruta_onnx):
    """Precarga una voz Piper si ya está en RAM o cabe dentro del colchón seguro."""
    if ruta_onnx in estado_app.voces_cargadas:
        if hasattr(estado_app, "voces_uso_tiempo"):
            estado_app.voces_uso_tiempo[ruta_onnx] = time.time()
        return True
    peso_mb = _estimar_peso_piper_mb(ruta_onnx)
    if not puede_precargar_modelo_ram(_obtener_ram_disponible_mb(), peso_mb):
        return False
    _precargar_modelo_piper_favorito(ruta_onnx)
    if ruta_onnx in estado_app.voces_cargadas:
        if hasattr(estado_app, "voces_uso_tiempo"):
            estado_app.voces_uso_tiempo[ruta_onnx] = time.time()
        return True
    return False


def _clasificar_favoritos_extendidos(favoritos_ids, bridge):
    """Retorna lista deduplicada de (preload_key, sample_voice_id, est_mb) para voces extendidas."""
    vistos = set()
    resultado = []
    for vid in favoritos_ids:
        if not bridge.is_preloadable_extended_voice(vid):
            continue
        key = bridge.get_extended_preload_key(vid)
        if key in vistos:
            continue
        vistos.add(key)
        est_mb = bridge.get_voice_ram_estimate_mb(vid)
        resultado.append((key, vid, est_mb))
    return resultado


@eel.expose
def gestionar_ram_favoritos(favoritos_ids):
    """Mantiene en RAM las voces favoritas respetando el colchón seguro de RAM libre."""
    tiene_kokoro_fav, rutas_favoritas = _clasificar_rutas_favoritas(favoritos_ids)
    estado_app.rutas_favoritas_ram = set(rutas_favoritas)

    _liberar_voces_no_favoritas(rutas_favoritas)

    bridge = get_live_tts_bridge()
    extendidas_fav = _clasificar_favoritos_extendidos(favoritos_ids, bridge)

    cargadas = 0
    modelos_cargados = []
    omitidas = []
    total_modelos = len(rutas_favoritas) + (1 if tiene_kokoro_fav else 0) + len(extendidas_fav)

    if tiene_kokoro_fav:
        if _intentar_precargar_kokoro():
            cargadas += 1
            modelos_cargados.append("Kokoro-82M")
        else:
            omitidas.append("Kokoro-82M")

    for ruta_onnx in rutas_favoritas:
        nombre_piper = os.path.basename(ruta_onnx)
        if _intentar_precargar_piper(ruta_onnx):
            cargadas += 1
            modelos_cargados.append(nombre_piper)
        else:
            omitidas.append(nombre_piper)

    for preload_key, sample_vid, est_mb in extendidas_fav:
        if bridge.is_extended_voice_loaded(sample_vid):
            cargadas += 1
            modelos_cargados.append(preload_key)
            continue
        if not puede_precargar_modelo_ram(_obtener_ram_disponible_mb(), est_mb, COLCHON_RAM_LIBRE_MB):
            omitidas.append(preload_key)
            continue
        if bridge.preload_extended_voice(sample_vid):
            cargadas += 1
            modelos_cargados.append(preload_key)
        else:
            total_modelos = max(0, total_modelos - 1)

    ram_libre_final = _obtener_ram_disponible_mb()
    ram_txt = f"{ram_libre_final:.0f} MB" if ram_libre_final is not None else "N/D"
    print(
        f"🧠 [RAM-PRECARGA] Cargados ({cargadas}/{total_modelos}): {modelos_cargados} "
        f"| Omitidos ({len(omitidas)}): {omitidas} | RAM libre: {ram_txt} (colchón {COLCHON_RAM_LIBRE_MB} MB)"
    )

    if omitidas:
        eel.actualizar_log_carga(
            f"Límite seguro de RAM ({COLCHON_RAM_LIBRE_MB} MB libres): "
            f"precargadas {cargadas}/{total_modelos} voces favoritas."
        )
    else:
        eel.actualizar_log_carga("¡Todos los modelos listos!")
    gc.collect()
    return {
        "ok": True,
        "cargadas": cargadas,
        "total": total_modelos,
        "omitidas": len(omitidas),
        "modelos_cargados": modelos_cargados,
        "modelos_omitidos": omitidas,
        "colchon_mb": COLCHON_RAM_LIBRE_MB,
        "motivo": "ram_limit" if omitidas else "ok",
    }


# ==========================================
# 2. TIENDA DE VOCES (HUGGING FACE)
# ==========================================
@eel.expose
def obtener_compatibilidad_tts():
    """Retorna información de hardware y compatibilidad de modelos TTS para la UI."""
    return get_live_tts_bridge().build_compatibility_payload()


@eel.expose
def obtener_catalogo_tienda_voces():
    catalogo = _obtener_catalogo_tienda(DIRECTORIO_PIPER)
    bridge = get_live_tts_bridge()
    for item in catalogo:
        if isinstance(item, dict):
            item["compatibilidad"] = bridge.build_voice_compatibility(
                item.get("motor", ""), item.get("id", "")
            )
    return catalogo


@eel.expose
def descargar_voz_tienda(motor, voz_id):
    def _cb(vid, pct):
        try:
            eel.actualizarProgresoVozTienda(vid, pct)()
        except Exception:
            pass

    res = _descargar_voz_hf(motor, voz_id, DIRECTORIO_PIPER, callback_progreso=_cb)
    if res.get("ok"):
        try:
            escanear_voces_piper()
        except Exception:
            pass
    return res


@eel.expose
def pausar_descarga_voz_tienda(voz_id):
    from backend.audio.voice_catalogue import pausar_descarga_voz
    return pausar_descarga_voz(voz_id)


@eel.expose
def reanudar_descarga_voz_tienda(voz_id):
    from backend.audio.voice_catalogue import reanudar_descarga_voz
    return reanudar_descarga_voz(voz_id)


@eel.expose
def cancelar_descarga_voz_tienda(voz_id):
    from backend.audio.voice_catalogue import cancelar_descarga_voz
    return cancelar_descarga_voz(voz_id)


@eel.expose
def obtener_token_hf_tienda():
    from backend.audio.voice_catalogue import obtener_hf_token, obtener_hf_usuario
    tok = obtener_hf_token()
    usuario = obtener_hf_usuario() if tok else ""
    return {"has_token": bool(tok), "usuario": usuario}


@eel.expose
def guardar_token_hf_tienda(token):
    from backend.audio.voice_catalogue import guardar_hf_token
    guardar_hf_token(token)
    return obtener_token_hf_tienda()


@eel.expose
def abrir_url_hf_tienda(url):
    import webbrowser
    if isinstance(url, str) and url.startswith("https://huggingface.co/"):
        webbrowser.open(url)
        return True
    return False


@eel.expose
def eliminar_voz_tienda(motor, voz_id):
    res = _eliminar_voz_local(motor, voz_id, DIRECTORIO_PIPER)
    if res.get("ok"):
        try:
            escanear_voces_piper()
        except Exception:
            pass
    return res


@eel.expose
def desinstalar_motor_multilingue(motor_id):
    """Desinstala los pesos locales de un motor multilingüe (Kitten Pico, Kitten Mini, Supertonic)."""
    from backend.audio.tts.multilingual_engines import desinstalar_motor_multilingue as _desinstalar

    res = _desinstalar(motor_id)
    if res.get("ok"):
        try:
            escanear_voces_piper()
        except Exception:
            pass
    return res


# ==========================================
# 3. LABORATORIO DE MEZCLAS Y MUESTRAS KOKORO
# ==========================================

# Reexportación de endpoints Voice Lab (Kokoro Blends + Pocket Clones)
from backend.audio.voice_lab_rpc import (  # noqa: E402, F401
    obtener_voces_base_kokoro_blend,
    probar_muestra_kokoro_blend,
    _construir_registro_mezcla_kokoro,
    guardar_nueva_mezcla_kokoro,
    _extraer_timbre_desde_audio_b64,
    crear_voz_desde_muestra,
    eliminar_mezcla_kokoro,
    clonar_voz_pocket,
    listar_clones_pocket,
    eliminar_clon_pocket,
    probar_muestra_clon_pocket,
)
