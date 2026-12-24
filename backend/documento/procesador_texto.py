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
    _normalizar_clave_actor_teatro,
    _es_inicio_cue_teatro_en_indice,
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
from backend.documento.procesador_texto_filtros import (
    IDIOMAS_NO_LATINOS,
    _REGEX_NORMALIZACION_UNICODE,
    _obtener_reparto_teatro_activo,
    _aplicar_teatro_a_texto,
    _combinar_diccionario_libro,
    _aplicar_filtros_estructurales_texto,
    aplicar_reemplazos,
    _compilar_patrones_abreviaturas,
    mapear_expansion_palabras_n_a_1,
)
from backend.documento.procesador_texto_marcas import (
    _resolver_personaje_en_marcas,
    _obtener_reparto_teatro_para_marcas,
    _resolver_voz_para_personaje_marcado,
    _bbox_union_oracion,
    _puntaje_coincidencia_globo,
    _cargar_marcas_globo_comic_pagina,
    aplicar_marcas_comic_a_oraciones,
    _normalizar_texto_globo_match,
    _buscar_bbox_globo_en_snapshot,
    aplicar_marcas_comic_a_escenas_vinietas,
    _cargar_marcas_teatro_pagina,
)


def _cargar_actores_teatro_normalizados(obra_actual_seg):
    """Carga y normaliza el conjunto de nombres de actores activos para la obra y el libro actual."""
    actores_teatro_norm = set()
    try:
        reparto_seg = _obtener_reparto_teatro_activo(obra_actual_seg)
        for a_k, a_v in reparto_seg.items():
            if isinstance(a_v, dict) and a_v.get("on", True):
                clave_norm = _normalizar_clave_actor_teatro(a_k)
                if clave_norm:
                    actores_teatro_norm.add(clave_norm)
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

        # Corte en modo clásico 'Nombre:' (soporta 'Nombre :', '—Nombre:', nombres compuestos y no se bloquea por abreviaturas previas)
        corte_teatro_cue = False
        if (
            modo_teatro_seg
            and teatro_modo_captura == "dos_puntos"
            and parentesis_abiertos == 0
            and len(texto_acumulado) > 0
            and i + 1 < len(palabras)
        ):
            corte_teatro_cue = _es_inicio_cue_teatro_en_indice(
                palabras, i + 1, cfg_transicion["actores_teatro_norm"], texto_acumulado=texto_acumulado
            )

        # Cortar si termina en punto legítimo, o si es un salto de párrafo real, o un título aislado, o borde de marca/cue teatro
        cortar_ahora = ((es_final or es_salto) and not esperar) or es_titulo_aislado or corte_por_marca or corte_teatro_cue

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
    if not estado_app.snapshot_oraciones_raw:
        return None

    estado_app.voz_teatro_persistente = None

    # Handshake de filtros (siempre completa valores base desde ajustes y aplica overrides explícitos)
    ajustes = cargar_ajustes_lectura()
    filtros_base = {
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
    if isinstance(filtros, dict):
        filtros = {**filtros_base, **filtros}
    else:
        filtros = filtros_base
    estado_app._ultima_obra_teatro = str(filtros.get('obra_actual', 'General') or 'General')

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
