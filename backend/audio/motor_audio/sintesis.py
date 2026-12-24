import os
import re
import unicodedata
import gc
import sys
import shutil
import time
import subprocess
from contextlib import contextmanager
import numpy as np
import onnxruntime as ort
from piper.voice import PiperVoice

from backend.core.estado_global import estado_app
from backend.core.utils import safe_async_run
from backend.audio.gestor_voces_rpc import DIRECTORIO_PIPER
from backend.audio.kokoro_engine import kokoro_engine_global, es_voz_kokoro
from backend.audio.pocket_engine import pocket_engine_global, es_voz_pocket
from backend.audio.motor_audio.comun import (
    TIENE_PSUTIL,
    psutil,
    _pkg_attr,
    _obtener_edge_tts,
    _obtener_onecore,
    _aplicar_fade_pcm,
)
from backend.audio.tts.live_bridge import get_live_tts_bridge, is_extended_voice


@contextmanager
def _con_prioridad_proceso(p, prioridad_clase):
    """Eleva temporalmente la prioridad del proceso en Windows y la restaura al salir."""
    try:
        if p and prioridad_clase is not None:
            p.nice(prioridad_clase)
        yield
    finally:
        if p:
            try:
                p.nice(psutil.NORMAL_PRIORITY_CLASS)
            except Exception:
                pass


def _convertir_audio_a_pcm_ffmpeg(audio_bytes):
    """Convierte MP3/WAV en memoria a PCM crudo (s16le, mono, 22050 Hz) usando FFmpeg, o None si falta."""
    if not shutil.which("ffmpeg"):
        return None
    flags_proc = 0x08000000 if sys.platform == "win32" else 0
    process = subprocess.Popen(
        ['ffmpeg', '-i', 'pipe:0', '-f', 's16le', '-ac', '1', '-ar', '22050', 'pipe:1'],
        stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL,
        creationflags=flags_proc
    )
    pcm_data, _ = process.communicate(input=audio_bytes)
    return pcm_data


def _sintetizar_edge(texto, voz_id, vel, safe_async_run_fn, get_edge_tts_fn):
    """Sintetiza audio en la nube con Edge TTS (bloqueado en Modo 100 % Offline) y convierte MP3 a PCM."""
    if getattr(estado_app, "modo_privacidad_estricta", False):
        print(f"🔒 [PRIVACIDAD] Modo 100% Offline activo: bloqueada síntesis Edge TTS para '{voz_id}'.")
        return {"pcm": b"", "texto": "", "sr": 24000}

    _edge = get_edge_tts_fn()

    async def generar_edge_pcm():
        tasa = f"{int((vel - 1) * 100):+d}%"

        # 1. TRADUCCIÓN DE NOMBRE
        v_lower = voz_id.lower()
        voz_tecnica = None

        # Identificación directa si ya es nombre técnico de voz Neural
        if "neural" in v_lower and "-" in voz_id:
            voz_tecnica = voz_id
        # Mapeo manual rápido
        elif "salome" in v_lower:
            voz_tecnica = "es-CO-SalomeNeural"
        elif "ramona" in v_lower:
            voz_tecnica = "es-DO-RamonaNeural"
        elif "dalia" in v_lower:
            voz_tecnica = "es-MX-DaliaNeural"
        elif "jorge" in v_lower:
            voz_tecnica = "es-MX-JorgeNeural"
        elif "elena" in v_lower:
            voz_tecnica = "es-AR-ElenaNeural"
        elif "tomas" in v_lower:
            voz_tecnica = "es-AR-TomasNeural"

        # Auto-descubrimiento (Fallback)
        if not voz_tecnica:
            if not estado_app.catalogo_edge_cache:
                try:
                    voces_edge = await _edge.list_voices()
                    for v in voces_edge:
                        estado_app.catalogo_edge_cache[v['FriendlyName']] = v['ShortName']
                        estado_app.catalogo_edge_cache[v['ShortName']] = v['ShortName']
                except Exception:
                    pass
            voz_tecnica = estado_app.catalogo_edge_cache.get(voz_id, "es-MX-DaliaNeural")

        # 2. DESCARGA (Esto baja MP3) con 1 reintento inteligente ante fallos/rechazo de símbolos
        import asyncio
        texto_envio = re.sub(r"[\x00-\x08\x0b\x0c\x0e-\x1f]", " ", texto).strip()
        es_voz_cjk = bool(re.match(r"^(zh|ja|ko)-", str(voz_tecnica or ""), re.IGNORECASE))

        def _sanitizar_fallback_edge(txt):
            limpio = "".join(
                ch if unicodedata.category(ch)[0] in ("L", "N", "Z", "P") else " "
                for ch in txt
            )
            if not es_voz_cjk:
                limpio = re.sub(r"[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff\uac00-\ud7af]+", " ", limpio)
            return re.sub(r"\s+", " ", limpio).strip()

        backoffs = (0.4, 1.0)
        for intento in range(3):
            candidato = texto_envio if intento == 0 else _sanitizar_fallback_edge(texto_envio)
            if not candidato:
                return None
            try:
                com = _edge.Communicate(candidato, voz_tecnica, rate=tasa)
                mp3_data = b""
                async for chunk in com.stream():
                    if chunk["type"] == "audio":
                        mp3_data += chunk["data"]
                if mp3_data:
                    return mp3_data
            except Exception as e:
                if intento < len(backoffs):
                    await asyncio.sleep(backoffs[intento])
                    continue
                print(f"🔥 Error descarga Edge: {e}")
                return None
        return None

    def _tiene_contenido_pronunciable(txt):
        return any(unicodedata.category(ch)[0] in ("L", "N") for ch in str(txt or ""))

    if not _tiene_contenido_pronunciable(texto):
        return {"pcm": b"", "texto": "", "sr": 24000}

    try:
        mp3_bytes = safe_async_run_fn(generar_edge_pcm())

        if not mp3_bytes:
            return {"pcm": b"", "texto": "", "sr": 24000}

        # 3. LA MAGIA: CONVERTIR MP3 A PCM (Adiós Pitido)
        pcm_data = _convertir_audio_a_pcm_ffmpeg(mp3_bytes)
        if pcm_data is not None:
            return {
                "pcm": pcm_data,
                "texto": texto,
                "sr": 22050
            }
        print("⚠️ [ALERTA] FFmpeg no encontrado. Se enviará MP3 (Sonará como pitido).")
        return {"pcm": mp3_bytes, "texto": texto, "sr": 24000}

    except Exception as e:
        print(f"🔥 Error Proceso Edge: {e}")
        return {"pcm": b"", "texto": "", "sr": 24000}


def _sintetizar_pocket(texto, voz_id, vel, es_prioridad_max, p, pocket_engine):
    """Sintetiza audio con Pocket TTS (clonación zero-shot) gestionando prioridad de proceso."""
    prio = psutil.ABOVE_NORMAL_PRIORITY_CLASS if (p and es_prioridad_max) else None
    with _con_prioridad_proceso(p, prio):
        return pocket_engine.sintetizar(
            texto=texto,
            voz_id=voz_id,
            velocidad=vel,
        )


def _resolver_fallback_kokoro_zh(voz_id, kokoro_engine):
    """Mapea a XiaoxiaoNeural si es voz china y el engine local carece de G2P misaki."""
    v_low = (voz_id or "").lower()
    es_zh = ("-zh-" in v_low or v_low.startswith("local-zh-"))
    if es_zh and not getattr(estado_app, "modo_privacidad_estricta", False):
        if not getattr(kokoro_engine, "tiene_g2p_zh", False):
            print("⚠️ [KOKORO ZH] G2P chino nativo no disponible; fallback a zh-CN-XiaoxiaoNeural.")
            return "zh-CN-XiaoxiaoNeural"
    return voz_id


def _calcular_hilos_kokoro(es_prioridad_max, hilos_presupuesto):
    """Calcula hilos para Kokoro usando el presupuesto adaptativo o la heurística de núcleos."""
    if hilos_presupuesto is not None and hilos_presupuesto > 0:
        return hilos_presupuesto
    hilos_so = os.cpu_count() or 4
    if es_prioridad_max:
        return max(4, min(8, hilos_so // 2)) if hilos_so > 4 else max(1, hilos_so)
    return max(2, min(6, hilos_so // 2)) if hilos_so > 2 else 1


def _sintetizar_kokoro(texto, voz_id, vel, es_prioridad_max, p, kokoro_engine, es_voz_kokoro_fn, hilos_presupuesto=None):
    """Sintetiza con Kokoro-82M gestionando fallback chino (respetando privacidad estricta), hilos y prioridad."""
    voz_id = _resolver_fallback_kokoro_zh(voz_id, kokoro_engine)
    if not es_voz_kokoro_fn(voz_id):
        return None, voz_id

    hilos_kokoro = _calcular_hilos_kokoro(es_prioridad_max, hilos_presupuesto)
    prio = psutil.ABOVE_NORMAL_PRIORITY_CLASS if (p and es_prioridad_max) else None
    with _con_prioridad_proceso(p, prio):
        res = kokoro_engine.sintetizar(
            texto=texto,
            voz_id=voz_id,
            velocidad=vel,
            hilos=hilos_kokoro,
        )
        return res, voz_id


def _construir_input_feed_piper(voice, texto, vel):
    """Fonemiza el texto y arma el diccionario input_feed para la sesión ONNX de Piper."""
    from backend.audio.espeak_lock import ESPEAK_GLOBAL_LOCK, limpiar_texto_para_espeak

    scale = 1.0 / vel
    texto_seguro = limpiar_texto_para_espeak(texto)
    with ESPEAK_GLOBAL_LOCK:
        phonemes = voice.phonemize(texto_seguro)
    id_map = voice.config.phoneme_id_map
    phoneme_ids = []
    for item in phonemes:
        if isinstance(item, list):
            for sub in item:
                if sub in id_map:
                    phoneme_ids.extend(id_map[sub])
        elif item in id_map:
            phoneme_ids.extend(id_map[item])

    final_ids = [0]
    for pid in phoneme_ids:
        final_ids.extend([pid, 0])
    id_tensor = np.expand_dims(np.array(final_ids, dtype=np.int64), 0)
    scales = np.array([0.667, scale, 0.8], dtype=np.float32)

    input_feed = {
        "input": id_tensor,
        "input_lengths": np.array([id_tensor.shape[1]], dtype=np.int64),
        "scales": scales,
    }
    if "sid" in [i.name for i in voice.session.get_inputs()]:
        input_feed["sid"] = np.array([0], dtype=np.int64)
    return input_feed


def _calcular_perfil_hilos_piper(es_prioridad_max, es_carga_nueva):
    """Determina el perfil de hardware y cantidad de hilos ONNX según CPUs y prioridad."""
    es_turbo = es_prioridad_max or es_carga_nueva
    hilos_so = os.cpu_count() or 4
    if not es_turbo:
        return hilos_so, (1 if hilos_so <= 4 else 2), "Bajo Consumo"
    if hilos_so <= 2:
        return hilos_so, 1, "Tostadora"
    if hilos_so <= 4:
        return hilos_so, 2, "Ofimática"
    return hilos_so, min(8, max(4, hilos_so // 2)), "Entusiasta/Ryzen"


def _obtener_ram_disponible_mb():
    """Retorna la RAM disponible en MB o None si no hay telemetría."""
    if not TIENE_PSUTIL or psutil is None:
        return None
    try:
        return psutil.virtual_memory().available / (1024 * 1024)
    except Exception:
        return None


def _recolectar_lru_piper_ram(path_onnx):
    """Libera la voz Piper más antigua en RAM si se supera el límite o el colchón seguro."""
    LIMITE_VOCES_RAM = 3
    COLCHON_RAM_MB = 1536
    estado_app.voces_uso_tiempo[path_onnx] = time.time()
    favoritas_ram = getattr(estado_app, "rutas_favoritas_ram", set()) or set()
    ram_disp_mb = _obtener_ram_disponible_mb()
    bajo_colchon = ram_disp_mb is not None and ram_disp_mb < COLCHON_RAM_MB

    no_favoritas_cargadas = [
        p for p in estado_app.voces_cargadas if p != path_onnx and p not in favoritas_ram
    ]
    if not bajo_colchon and len(no_favoritas_cargadas) < LIMITE_VOCES_RAM and len(estado_app.voces_cargadas) >= LIMITE_VOCES_RAM:
        if favoritas_ram:
            return
    elif len(estado_app.voces_cargadas) < LIMITE_VOCES_RAM and not bajo_colchon:
        return

    voces_ordenadas = sorted(estado_app.voces_uso_tiempo.items(), key=lambda x: x[1])
    candidatos_no_fav = [
        v_path for v_path, _ in voces_ordenadas
        if v_path != path_onnx and v_path in estado_app.voces_cargadas and v_path not in favoritas_ram
    ]
    candidatos_todos = [
        v_path for v_path, _ in voces_ordenadas
        if v_path != path_onnx and v_path in estado_app.voces_cargadas
    ]
    objetivo = candidatos_no_fav[0] if candidatos_no_fav else (candidatos_todos[0] if candidatos_todos else None)
    if objetivo:
        print(f"🧹 [GC] Liberando memoria RAM: {os.path.basename(objetivo)}")
        del estado_app.voces_cargadas[objetivo]
        if objetivo in estado_app.voces_uso_tiempo:
            del estado_app.voces_uso_tiempo[objetivo]
        gc.collect()


def _asegurar_sesion_piper(path_onnx, nombre, hilos_nitro, es_carga_nueva):
    """Carga o recrea la sesión ONNX de Piper sólo cuando cambian los hilos o es carga fría."""
    voice_entry = estado_app.voces_cargadas.get(path_onnx)
    necesita_recrear = es_carga_nueva or (
        voice_entry and getattr(voice_entry, "_hilos_activos", None) != hilos_nitro
    )
    if not necesita_recrear:
        return
    sess_opts = ort.SessionOptions()
    sess_opts.intra_op_num_threads = hilos_nitro
    sess_opts.inter_op_num_threads = 1
    if es_carga_nueva:
        from backend.audio.espeak_lock import ESPEAK_GLOBAL_LOCK

        with ESPEAK_GLOBAL_LOCK:
            estado_app.voces_cargadas[path_onnx] = PiperVoice.load(path_onnx, use_cuda=False)
    estado_app.voces_cargadas[path_onnx].session = ort.InferenceSession(path_onnx, sess_opts)
    estado_app.voces_cargadas[path_onnx]._hilos_activos = hilos_nitro


def _sintetizar_piper(texto, voz_id, vel, es_prioridad_max, p, hilos_presupuesto=None):
    """Sintetiza audio local con Piper ONNX gestionando caché LRU en RAM, hilos y prioridad."""
    t_inicio = time.perf_counter()
    nombre = voz_id.replace("Local-", "")
    path_onnx = os.path.join(DIRECTORIO_PIPER, nombre)
    es_carga_nueva = path_onnx not in estado_app.voces_cargadas

    if es_carga_nueva:
        _recolectar_lru_piper_ram(path_onnx)

    if hilos_presupuesto is not None and hilos_presupuesto > 0:
        hilos_nitro = hilos_presupuesto
    else:
        _, hilos_nitro, _ = _calcular_perfil_hilos_piper(es_prioridad_max, es_carga_nueva)

    prio_piper = (
        (psutil.HIGH_PRIORITY_CLASS if es_carga_nueva else psutil.ABOVE_NORMAL_PRIORITY_CLASS)
        if p else None
    )
    with _con_prioridad_proceso(p, prio_piper):
        _asegurar_sesion_piper(path_onnx, nombre, hilos_nitro, es_carga_nueva)
        voice = estado_app.voces_cargadas[path_onnx]
        input_feed = _construir_input_feed_piper(voice, texto, vel)
        audio_output = voice.session.run(None, input_feed)[0]

        pcm_raw = (audio_output.squeeze() * 32767).clip(-32768, 32767).astype(np.int16).tobytes()
        return {
            "pcm": _aplicar_fade_pcm(pcm_raw, voice.config.sample_rate, vel),
            "texto": texto,
            "sr": voice.config.sample_rate
        }


def _sintetizar_onecore(texto, voz_id, vel, safe_async_run_fn):
    """Sintetiza audio con voces locales Windows OneCore y convierte WAV en memoria a PCM vía FFmpeg."""
    from winsdk.windows.storage.streams import DataReader
    _SpeechSynth, _ = _obtener_onecore()

    async def generar_win_pcm():
        try:
            synth = _SpeechSynth()

            # Buscar la voz exacta (Soporta voces OneCore modernas como Raul)
            for v in _SpeechSynth.all_voices:
                if v.display_name in voz_id or voz_id in v.display_name:
                    synth.voice = v
                    break

            # Velocidad nativa (1.0 = normal, 1.5 = rápida)
            synth.options.speaking_rate = max(0.5, min(6.0, float(vel)))

            # Generar WAV en memoria (Sin archivos temporales)
            stream = await synth.synthesize_text_to_stream_async(texto)
            size = stream.size
            reader = DataReader(stream.get_input_stream_at(0))
            await reader.load_async(size)
            buffer = reader.read_buffer(size)
            wav_bytes = bytes(memoryview(buffer))

            # Convertir WAV de memoria a PCM crudo (s16le 22050Hz) con FFMPEG
            pcm_data = _convertir_audio_a_pcm_ffmpeg(wav_bytes)
            return {"pcm": pcm_data if pcm_data is not None else b"", "texto": texto, "sr": 22050}
        except Exception as e:
            print(f"🔥 Error en motor OneCore: {e}")
            return {"pcm": b"", "texto": texto, "sr": 22050}

    return safe_async_run_fn(generar_win_pcm())


def _es_voz_onecore_valida(voz_id):
    """Verifica si la voz pertenece a Microsoft OneCore nativo."""
    return voz_id.startswith("Microsoft") and any(nombre in voz_id for nombre in _obtener_onecore()[1])


def _ejecutar_sintesis_local(texto, voz_id, vel, es_prioridad_max, p, hilos_presupuesto, hooks, idioma="es"):
    """Ejecuta el motor local correspondiente respetando el presupuesto de hilos y serialización."""
    if is_extended_voice(voz_id):
        bridge = get_live_tts_bridge()
        privacy_strict = getattr(estado_app, "modo_privacidad_estricta", False)
        lang_iso = (idioma or "es").strip().lower()[:2] or "es"
        return bridge.synthesize_extended_voice(
            texto=texto,
            voz_id=voz_id,
            vel=vel,
            privacy_strict=privacy_strict,
            language=lang_iso,
        )

    _es_voz_pocket, _pocket_engine, _es_voz_kokoro, _kokoro_engine, _safe_async_run, _get_edge_tts = hooks

    if _es_voz_pocket(voz_id):
        return _sintetizar_pocket(texto, voz_id, vel, es_prioridad_max, p, _pocket_engine)

    if _es_voz_kokoro(voz_id):
        res_kokoro, voz_id = _sintetizar_kokoro(
            texto, voz_id, vel, es_prioridad_max, p, _kokoro_engine, _es_voz_kokoro, hilos_presupuesto
        )
        if res_kokoro is not None:
            return res_kokoro

    if voz_id.startswith("Local-"):
        return _sintetizar_piper(texto, voz_id, vel, es_prioridad_max, p, hilos_presupuesto)

    if _es_voz_onecore_valida(voz_id):
        return _sintetizar_onecore(texto, voz_id, vel, _safe_async_run)

    return _sintetizar_edge(texto, voz_id, vel, _safe_async_run, _get_edge_tts)


def cocinar_ahora_pro(texto, voz_id, vel, es_prioridad_max=False, idioma="es"):
    p = psutil.Process(os.getpid()) if (TIENE_PSUTIL and sys.platform == "win32") else None

    hooks = (
        _pkg_attr("es_voz_pocket", es_voz_pocket),
        _pkg_attr("pocket_engine_global", pocket_engine_global),
        _pkg_attr("es_voz_kokoro", es_voz_kokoro),
        _pkg_attr("kokoro_engine_global", kokoro_engine_global),
        _pkg_attr("safe_async_run", safe_async_run),
        _pkg_attr("_obtener_edge_tts", _obtener_edge_tts),
    )

    bridge = get_live_tts_bridge()
    t_inicio = time.perf_counter()
    with bridge.synthesis_slot_for_voice(voz_id, es_prioridad_max) as (_, hilos_presupuesto):
        res = _ejecutar_sintesis_local(
            texto, voz_id, vel, es_prioridad_max, p, hilos_presupuesto, hooks, idioma=idioma
        )

    dur_inf = max(0.001, time.perf_counter() - t_inicio)
    if res and res.get("pcm"):
        buffer_ahead = bridge.estimate_buffer_ahead_s(getattr(estado_app, "pasteleria_dict", {}))
        bridge.record_paragraph_metrics(
            voz_id=voz_id,
            pcm_bytes=res["pcm"],
            sample_rate=res.get("sr", 22050),
            inference_s=dur_inf,
            buffer_ahead_s=buffer_ahead,
        )

    return res
