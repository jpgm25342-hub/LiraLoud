import re
import sys

from backend.core.estado_global import estado_app
from backend.core.gestor_archivos import (
    cargar_ajustes_lectura,
    cargar_marcas_teatro,
)
from backend.documento.procesador_texto_filtros import _obtener_reparto_teatro_activo


def _facade_attr(name, default):
    facade = sys.modules.get("backend.documento.procesador_texto")
    return getattr(facade, name, default) if facade is not None else default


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
    return _facade_attr("_obtener_reparto_teatro_activo", _obtener_reparto_teatro_activo)(obra_actual)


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
    app_state = _facade_attr("estado_app", estado_app)
    if marcas_teatro is not None:
        raw_lista = marcas_teatro
    else:
        pag = pagina_actual if pagina_actual is not None else getattr(app_state, "pagina_actual_global", 0)
        nombre_libro = None
        if isinstance(filtros_externos, dict) and filtros_externos.get("nombre_libro"):
            nombre_libro = str(filtros_externos["nombre_libro"])
        mapa = _facade_attr("cargar_marcas_teatro", cargar_marcas_teatro)(nombre_libro)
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
        ajustes = _facade_attr("cargar_ajustes_lectura", cargar_ajustes_lectura)()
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
        ajustes = ajustes if ajustes is not None else _facade_attr("cargar_ajustes_lectura", cargar_ajustes_lectura)()
        obra_actual = str(ajustes.get("obra_actual") or "General")

    reparto = _facade_attr("_obtener_reparto_teatro_activo", _obtener_reparto_teatro_activo)(obra_actual)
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
        ajustes = _facade_attr("cargar_ajustes_lectura", cargar_ajustes_lectura)()
        modo_teatro_on = bool(ajustes.get("teatro_activo", False))

    if not modo_teatro_on:
        return [dict(e) for e in escenas]

    globos_marcados = _cargar_marcas_globo_comic_pagina(marcas_teatro, pagina_actual, filtros_externos)
    if not globos_marcados:
        return [dict(e) for e in escenas]

    if isinstance(filtros_externos, dict) and "obra_actual" in filtros_externos:
        obra_actual = str(filtros_externos.get("obra_actual") or "General")
    else:
        ajustes = ajustes if ajustes is not None else _facade_attr("cargar_ajustes_lectura", cargar_ajustes_lectura)()
        obra_actual = str(ajustes.get("obra_actual") or "General")

    reparto = _facade_attr("_obtener_reparto_teatro_activo", _obtener_reparto_teatro_activo)(obra_actual)
    voz_narrador = _resolver_voz_para_personaje_marcado("Narrador", reparto)
    app_state = _facade_attr("estado_app", estado_app)
    snap_oraciones = getattr(app_state, "snapshot_oraciones_raw", None) or []
    indices_snap_usados = set()

    enriquecidas = []
    for escena in escenas:
        copia = dict(escena)
        textos = copia.get("textos") if isinstance(copia.get("textos"), list) else []
        bboxes = copia.get("globos_bboxes") if isinstance(copia.get("globos_bboxes"), list) else []
        bbox_vinieta = copia.get("bbox")
        marcas_en_vinieta = []
        if isinstance(bbox_vinieta, (list, tuple)) and len(bbox_vinieta) >= 4:
            vx0, vy0, vx1, vy1 = [float(v) for v in bbox_vinieta[:4]]
            for m in globos_marcados:
                mb = m["bbox"]
                mcx = (mb[0] + mb[2]) * 0.5
                mcy = (mb[1] + mb[3]) * 0.5
                if (vx0 - 10.0) <= mcx <= (vx1 + 10.0) and (vy0 - 10.0) <= mcy <= (vy1 + 10.0):
                    marcas_en_vinieta.append(m)
            marcas_en_vinieta.sort(key=lambda m: (round(m["bbox"][1] / 20.0), m["bbox"][0]))

        voces_textos = []
        personajes_textos = []
        for idx_t, txt_globo in enumerate(textos):
            if idx_t < len(bboxes):
                bbox_g = bboxes[idx_t]
            else:
                bbox_g = _buscar_bbox_globo_en_snapshot(
                    txt_globo, bbox_vinieta, snap_oraciones, indices_snap_usados
                )
                if bbox_g is None and idx_t < len(marcas_en_vinieta):
                    bbox_g = marcas_en_vinieta[idx_t]["bbox"]
                elif bbox_g is None and len(textos) == 1:
                    bbox_g = bbox_vinieta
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
    app_state = _facade_attr("estado_app", estado_app)
    if marcas_teatro is not None:
        raw_lista = marcas_teatro
    else:
        pag = pagina_actual if pagina_actual is not None else getattr(app_state, "pagina_actual_global", 0)
        nombre_libro = None
        if isinstance(filtros_externos, dict) and filtros_externos.get("nombre_libro"):
            nombre_libro = str(filtros_externos["nombre_libro"])
        mapa = _facade_attr("cargar_marcas_teatro", cargar_marcas_teatro)(nombre_libro)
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
