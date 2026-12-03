# LiraLoud - Operaciones sobre imágenes incrustadas en PDF
import math
import os
import re

import cv2
import numpy as np
import pymupdf as fitz

from backend.documento.edicion_pdf import asegurar_permiso_escritura
from .comun import (
    _abrir_doc_pagina,
    _bbox_l1,
    _cerrar_si_propio,
    _detectar_rotacion_recta_90,
    _llamar_guardar_cambio_pdf,
    _normalizar_rect_entrada,
    _recargar_pagina_segura,
    _rect_a_visible,
    _rect_para_insert_image,
    _transform_visible,
)
from .stream_xobjects import _recolectar_instancias_do, _remover_instancia_imagen
from .imagenes_raster import (
    _codificar_png,
    _detectar_overlay_imagen,
    _extraer_bgra_de_elemento,
    _extraer_bgra_de_xref,
    _filtrar_candidatos_imagen,
    _hornear_transform_bgra,
    _localizar_info_imagen,
    _muestrear_color_fondo_borde,
    _obtener_smask_xref,
    _rotar_bgra_multiplo_90,
    _transform_es_recto,
)


_ORIG_ROTACION_IMAGENES = {}


def _clave_doc_rotacion(doc, pdf_path=None):
    ruta = pdf_path or getattr(doc, "name", "") or ""
    if ruta:
        return os.path.normcase(os.path.abspath(str(ruta)))
    return f"mem:{id(doc)}"


def obtener_meta_rotacion_imagen(doc, pagina_idx, xref, pdf_path=None):
    """Devuelve metadatos de rotación acumulada de una imagen si existen en memoria."""
    if not xref:
        return None
    clave = (_clave_doc_rotacion(doc, pdf_path), int(pagina_idx), int(xref))
    return _ORIG_ROTACION_IMAGENES.get(clave)


def _registrar_meta_rotacion_imagen(doc, pagina_idx, xref, meta, pdf_path=None):
    if not xref or not meta:
        return
    clave = (_clave_doc_rotacion(doc, pdf_path), int(pagina_idx), int(xref))
    _ORIG_ROTACION_IMAGENES[clave] = meta


def _propagar_meta_rotacion_tras_reubicacion(
    doc, pagina_idx, old_xref, new_xref, vis_rect_orig, rect_dest_vis, pdf_path=None
):
    meta = obtener_meta_rotacion_imagen(doc, pagina_idx, old_xref, pdf_path=pdf_path)
    if not meta:
        return
    sx = float(rect_dest_vis.width) / max(1e-4, float(vis_rect_orig.width))
    sy = float(rect_dest_vis.height) / max(1e-4, float(vis_rect_orig.height))
    nueva_meta = {
        "bgra_orig": meta["bgra_orig"],
        "w_orig": max(2.0, float(meta["w_orig"]) * sx),
        "h_orig": max(2.0, float(meta["h_orig"]) * sy),
        "angulo_acum": float(meta.get("angulo_acum", 0.0)),
    }
    _registrar_meta_rotacion_imagen(doc, pagina_idx, new_xref, nueva_meta, pdf_path=pdf_path)


def _recortar_margen_transparente(bgra, rect_vis):
    """Recorta filas/columnas totalmente transparentes y ajusta rect_vis proporcionalmente."""
    if bgra is None or bgra.ndim != 3 or bgra.shape[2] < 4:
        return bgra, rect_vis
    alpha = bgra[:, :, 3]
    ys, xs = np.where(alpha > 0)
    if len(xs) == 0 or len(ys) == 0:
        return bgra, rect_vis
    h, w = bgra.shape[:2]
    x0, x1 = int(xs.min()), int(xs.max()) + 1
    y0, y1 = int(ys.min()), int(ys.max()) + 1
    if x0 == 0 and y0 == 0 and x1 == w and y1 == h:
        return bgra, rect_vis
    rw = float(rect_vis.width)
    rh = float(rect_vis.height)
    nuevo_rect = fitz.Rect(
        float(rect_vis.x0) + (x0 / float(w)) * rw,
        float(rect_vis.y0) + (y0 / float(h)) * rh,
        float(rect_vis.x0) + (x1 / float(w)) * rw,
        float(rect_vis.y0) + (y1 / float(h)) * rh,
    )
    return bgra[y0:y1, x0:x1].copy(), nuevo_rect


def _reubicar_imagen(pdf_path, pagina_idx, elemento, nuevo_bbox, doc_obj=None):
    doc = None
    owns_doc = False
    try:
        if pdf_path:
            asegurar_permiso_escritura(pdf_path)
        rect_dest_vis = _normalizar_rect_entrada(nuevo_bbox)
        doc, page, owns_doc = _abrir_doc_pagina(pdf_path, pagina_idx, doc_obj=doc_obj)

        idx_info, info = _localizar_info_imagen(page, elemento)
        target_xref = int(info.get("xref") or 0)
        bbox_unrot = tuple(info["bbox"])
        vis_bbox = tuple(_rect_a_visible(bbox_unrot, page))
        transform_vis = _transform_visible(info.get("transform"), page)
        rot_pag = getattr(page, "rotation", 0) % 360

        vis_rot_90 = _detectar_rotacion_recta_90(transform_vis)
        png_bytes = None
        if vis_rot_90 is None or target_xref <= 0:
            bgra = _extraer_bgra_de_elemento(doc, page, info)
            if target_xref > 0:
                bgra = _hornear_transform_bgra(bgra, transform_vis, vis_bbox)
            png_bytes = _codificar_png(bgra)

        usar_overlay = _detectar_overlay_imagen(doc, page, target_xref, bbox_unrot)
        page, _ = _remover_instancia_imagen(
            doc, page, target_xref, bbox_unrot, index=idx_info
        )

        rect_insert = _rect_para_insert_image(rect_dest_vis, page)
        if png_bytes is not None:
            new_xref = page.insert_image(
                rect_insert,
                stream=png_bytes,
                rotate=rot_pag,
                keep_proportion=False,
                overlay=usar_overlay,
            )
        else:
            fitz_rotate = (rot_pag - vis_rot_90) % 360
            new_xref = page.insert_image(
                rect_insert,
                xref=target_xref,
                rotate=fitz_rotate,
                keep_proportion=False,
                overlay=usar_overlay,
            )

        _propagar_meta_rotacion_tras_reubicacion(
            doc, pagina_idx, target_xref, new_xref, fitz.Rect(*vis_bbox), rect_dest_vis, pdf_path=pdf_path
        )
        return _guardar_resultado_imagen(doc, page, pdf_path, doc_obj, rect_dest_vis, new_xref)
    except Exception as e:
        return {"success": False, "error": str(e)}
    finally:
        _cerrar_si_propio(doc, owns_doc)


def _guardar_resultado_imagen(
    doc, page, pdf_path, doc_obj, rect_dest, new_xref, incluir_tipo=False, extra_fields=None
):
    """Recarga la página, guarda el cambio del PDF y construye el payload estándar de imagen."""
    _recargar_pagina_segura(doc, page)
    extra = {
        "bbox": [
            float(rect_dest.x0),
            float(rect_dest.y0),
            float(rect_dest.x1),
            float(rect_dest.y1),
        ],
        "xref": int(new_xref),
    }
    if incluir_tipo:
        extra["tipo"] = "imagen"
    if extra_fields:
        extra.update(extra_fields)
    return _llamar_guardar_cambio_pdf(doc, pdf_path, doc_obj, extra_result=extra)


def _reemplazar_instancia_por_stream(doc, page, target_xref, bbox_unrot, idx_info, rect_dest_vis, stream_bytes, rot_pag):
    page, _ = _remover_instancia_imagen(doc, page, target_xref, bbox_unrot, index=idx_info)
    rect_insert = _rect_para_insert_image(rect_dest_vis, page)
    new_xref = page.insert_image(
        rect_insert,
        stream=stream_bytes,
        rotate=rot_pag,
        keep_proportion=False,
        overlay=True,
    )
    return page, new_xref


def insertar_imagen_pdf(pdf_path, pagina_idx, ruta_imagen, bbox=None, doc_obj=None):
    """Inserta una nueva imagen en la página indicada, centrada y manteniendo su proporción."""
    if not ruta_imagen or not os.path.isfile(ruta_imagen):
        return {"success": False, "error": "Archivo de imagen no encontrado."}

    doc = None
    owns_doc = False
    try:
        if pdf_path:
            asegurar_permiso_escritura(pdf_path)
        doc, page, owns_doc = _abrir_doc_pagina(pdf_path, pagina_idx, doc_obj=doc_obj)

        if bbox is not None:
            rect_dest_vis = _normalizar_rect_entrada(bbox)
        else:
            img_w, img_h = 300.0, 200.0
            try:
                pix_tmp = fitz.Pixmap(ruta_imagen)
                if pix_tmp.width > 0 and pix_tmp.height > 0:
                    img_w = float(pix_tmp.width)
                    img_h = float(pix_tmp.height)
            except Exception:
                pass

            pw = float(page.rect.width)
            ph = float(page.rect.height)
            max_w = pw * 0.45
            max_h = ph * 0.45
            escala = min(max_w / max(1.0, img_w), max_h / max(1.0, img_h))
            w_pt = max(36.0, img_w * escala)
            h_pt = max(36.0, img_h * escala)
            x0 = (pw - w_pt) / 2.0
            y0 = (ph - h_pt) / 2.0
            rect_dest_vis = fitz.Rect(x0, y0, x0 + w_pt, y0 + h_pt)

        rot_pag = getattr(page, "rotation", 0) % 360
        rect_insert = _rect_para_insert_image(rect_dest_vis, page)
        new_xref = page.insert_image(
            rect_insert,
            filename=ruta_imagen,
            rotate=rot_pag,
            keep_proportion=False,
            overlay=True,
        )
        return _guardar_resultado_imagen(
            doc, page, pdf_path, doc_obj, rect_dest_vis, new_xref, incluir_tipo=True
        )
    except Exception as e:
        return {"success": False, "error": str(e)}
    finally:
        _cerrar_si_propio(doc, owns_doc)






def mover_imagen(pdf_path, pagina_idx, elemento, nuevo_bbox, doc_obj=None):
    return _reubicar_imagen(pdf_path, pagina_idx, elemento, nuevo_bbox, doc_obj=doc_obj)


def redimensionar_imagen(pdf_path, pagina_idx, elemento, nuevo_bbox, doc_obj=None):
    return _reubicar_imagen(pdf_path, pagina_idx, elemento, nuevo_bbox, doc_obj=doc_obj)


def reemplazar_imagen(pdf_path, pagina_idx, elemento, ruta_imagen, doc_obj=None):
    if not ruta_imagen or not os.path.isfile(ruta_imagen):
        return {"success": False, "error": "El archivo de imagen seleccionado no existe."}

    doc = None
    owns_doc = False
    try:
        if pdf_path:
            asegurar_permiso_escritura(pdf_path)
        raw_bytes = np.fromfile(ruta_imagen, dtype=np.uint8)
        img = cv2.imdecode(raw_bytes, cv2.IMREAD_UNCHANGED)
        if img is None:
            return {"success": False, "error": "No se pudo decodificar la imagen seleccionada."}

        ext = os.path.splitext(ruta_imagen)[1].lower()
        if ext in (".jpg", ".jpeg", ".png"):
            with open(ruta_imagen, "rb") as f:
                stream_bytes = f.read()
        else:
            stream_bytes = _codificar_png(img)

        doc, page, owns_doc = _abrir_doc_pagina(pdf_path, pagina_idx, doc_obj=doc_obj)
        idx_info, info = _localizar_info_imagen(page, elemento)
        target_xref = int(info.get("xref") or 0)
        bbox_unrot = tuple(info["bbox"])
        vis_rect = _rect_a_visible(bbox_unrot, page)
        rot_pag = getattr(page, "rotation", 0) % 360

        rect_dest_vis = fitz.Rect(elemento.get("bbox") or vis_rect).normalize()
        if rect_dest_vis.width < 2.0 or rect_dest_vis.height < 2.0:
            rect_dest_vis = vis_rect

        page, _ = _remover_instancia_imagen(
            doc, page, target_xref, bbox_unrot, index=idx_info
        )

        rect_insert = _rect_para_insert_image(rect_dest_vis, page)
        new_xref = page.insert_image(
            rect_insert,
            stream=stream_bytes,
            rotate=rot_pag,
            keep_proportion=False,
            overlay=True,
        )
        return _guardar_resultado_imagen(doc, page, pdf_path, doc_obj, rect_dest_vis, new_xref)
    except Exception as e:
        return {"success": False, "error": str(e)}
    finally:
        _cerrar_si_propio(doc, owns_doc)






def _rotar_imagen_multiplo_90(
    doc, page, info, idx_info, target_xref, bbox_unrot, vis_bbox, transform_vis, rot_pag, w_pdf, h_pdf, cx, cy, ang
):
    """Aplica una rotación exacta múltiplo de 90° reutilizando xref nativo o rotando píxeles BGRA."""
    vis_rot_90 = _detectar_rotacion_recta_90(transform_vis)
    ang_90 = int(round(ang / 90.0) * 90) % 360
    if ang_90 in (90, 270):
        new_w, new_h = h_pdf, w_pdf
    else:
        new_w, new_h = w_pdf, h_pdf
    rect_dest_vis = fitz.Rect(
        cx - new_w / 2.0,
        cy - new_h / 2.0,
        cx + new_w / 2.0,
        cy + new_h / 2.0,
    )
    rect_insert = _rect_para_insert_image(rect_dest_vis, page)

    if vis_rot_90 is not None and target_xref > 0:
        new_vis_rot = (vis_rot_90 + ang_90) % 360
        fitz_rotate = (rot_pag - new_vis_rot) % 360
        page, _ = _remover_instancia_imagen(
            doc, page, target_xref, bbox_unrot, index=idx_info
        )
        new_xref = page.insert_image(
            rect_insert,
            xref=target_xref,
            rotate=fitz_rotate,
            keep_proportion=False,
            overlay=True,
        )
        return page, rect_dest_vis, new_xref

    bgra = _extraer_bgra_de_elemento(doc, page, info)
    if target_xref > 0:
        bgra = _hornear_transform_bgra(bgra, transform_vis, vis_bbox)
    if ang_90 == 90:
        bgra = cv2.rotate(bgra, cv2.ROTATE_90_CLOCKWISE)
    elif ang_90 == 180:
        bgra = cv2.rotate(bgra, cv2.ROTATE_180)
    elif ang_90 == 270:
        bgra = cv2.rotate(bgra, cv2.ROTATE_90_COUNTERCLOCKWISE)
    png_bytes = _codificar_png(bgra)
    page, _ = _remover_instancia_imagen(
        doc, page, target_xref, bbox_unrot, index=idx_info
    )
    new_xref = page.insert_image(
        rect_insert,
        stream=png_bytes,
        rotate=rot_pag,
        keep_proportion=False,
        overlay=True,
    )
    return page, rect_dest_vis, new_xref


def _normalizar_angulo_360(ang):
    a = float(ang) % 360.0
    if abs(a) < 1e-4 or abs(a - 360.0) < 1e-4:
        return 0.0
    return a


def _es_multiplo_90(ang):
    dist = min(ang % 90.0, 90.0 - (ang % 90.0))
    return dist < 1e-3


_CV2_ROTATE_POR_ANGULO = {
    90: cv2.ROTATE_90_CLOCKWISE,
    180: cv2.ROTATE_180,
    270: cv2.ROTATE_90_COUNTERCLOCKWISE,
}


def _rotar_bgra_por_grados_90(bgra, ang_90):
    code = _CV2_ROTATE_POR_ANGULO.get(int(ang_90) % 360)
    return cv2.rotate(bgra, code) if code is not None else bgra.copy()


def _renderizar_bgra_rotado(bgra_base, w_base, h_base, ang_total, cx, cy, recortar_alpha=False):
    """Genera (rot_bgra, rect_dest_vis) rotando `bgra_base` desde su estado sin rotar."""
    ang = _normalizar_angulo_360(ang_total)
    if _es_multiplo_90(ang):
        ang_90 = int(round(ang / 90.0) * 90) % 360
        rot_bgra = _rotar_bgra_por_grados_90(bgra_base, ang_90)
        new_w, new_h = (h_base, w_base) if ang_90 in (90, 270) else (w_base, h_base)
        rect_dest = fitz.Rect(cx - new_w / 2.0, cy - new_h / 2.0, cx + new_w / 2.0, cy + new_h / 2.0)
        return rot_bgra, rect_dest

    src_h, src_w = bgra_base.shape[:2]
    px_scale = max(1.0, min(4.0, max(src_w / w_base, src_h / h_base)))
    if max(w_base, h_base) * px_scale > 2400.0:
        px_scale = max(1.0, 2400.0 / max(w_base, h_base))

    base_w = max(2, int(round(w_base * px_scale)))
    base_h = max(2, int(round(h_base * px_scale)))
    if (src_w, src_h) != (base_w, base_h):
        interp = cv2.INTER_AREA if (base_w < src_w and base_h < src_h) else cv2.INTER_CUBIC
        base_bgra = cv2.resize(bgra_base, (base_w, base_h), interpolation=interp)
    else:
        base_bgra = bgra_base

    rad = math.radians(ang)
    cos_a = abs(math.cos(rad))
    sin_a = abs(math.sin(rad))

    new_cw = max(2, int(round(base_w * cos_a + base_h * sin_a)))
    new_ch = max(2, int(round(base_w * sin_a + base_h * cos_a)))
    M = cv2.getRotationMatrix2D((base_w / 2.0, base_h / 2.0), -ang, 1.0)
    M[0, 2] += (new_cw - base_w) / 2.0
    M[1, 2] += (new_ch - base_h) / 2.0

    rot_bgra = cv2.warpAffine(
        base_bgra,
        M,
        (new_cw, new_ch),
        flags=cv2.INTER_CUBIC,
        borderMode=cv2.BORDER_CONSTANT,
        borderValue=(0, 0, 0, 0),
    )

    new_w_pdf = w_base * cos_a + h_base * sin_a
    new_h_pdf = w_base * sin_a + h_base * cos_a
    rect_dest = fitz.Rect(
        cx - new_w_pdf / 2.0,
        cy - new_h_pdf / 2.0,
        cx + new_w_pdf / 2.0,
        cy + new_h_pdf / 2.0,
    )
    if recortar_alpha:
        rot_bgra, rect_dest = _recortar_margen_transparente(rot_bgra, rect_dest)
    return rot_bgra, rect_dest


def _rotar_imagen_desde_meta(
    doc, page, idx_info, target_xref, bbox_unrot, rot_pag, cx, cy, meta, ang_total, pagina_idx, pdf_path
):
    """Rota una imagen re-renderizando desde su estado original para evitar crecimiento acumulativo del bbox."""
    rot_bgra, rect_dest_vis = _renderizar_bgra_rotado(
        meta["bgra_orig"], meta["w_orig"], meta["h_orig"], ang_total, cx, cy, recortar_alpha=False
    )
    png_bytes = _codificar_png(rot_bgra)
    page, new_xref = _reemplazar_instancia_por_stream(
        doc, page, target_xref, bbox_unrot, idx_info, rect_dest_vis, png_bytes, rot_pag
    )
    nueva_meta = {
        "bgra_orig": meta["bgra_orig"],
        "w_orig": meta["w_orig"],
        "h_orig": meta["h_orig"],
        "angulo_acum": ang_total,
    }
    _registrar_meta_rotacion_imagen(doc, pagina_idx, new_xref, nueva_meta, pdf_path=pdf_path)
    return page, rect_dest_vis, new_xref


def _respuesta_sin_cambio_rotacion(vis_rect, target_xref, angulo):
    return {
        "success": True,
        "bbox": [float(vis_rect.x0), float(vis_rect.y0), float(vis_rect.x1), float(vis_rect.y1)],
        "xref": target_xref,
        "angulo_rotacion": round(angulo, 2),
    }


def _rotar_imagen_sin_meta(
    doc, page, info, idx_info, target_xref, bbox_unrot, vis_bbox, transform_vis,
    rot_pag, w_pdf, h_pdf, cx, cy, ang_delta, ang_final, pagina_idx, pdf_path
):
    """Aplica rotación inicial (múltiplo de 90° o ángulo libre) cuando no hay estado original en memoria."""
    if _es_multiplo_90(ang_delta):
        return _rotar_imagen_multiplo_90(
            doc, page, info, idx_info, target_xref, bbox_unrot, vis_bbox,
            transform_vis, rot_pag, w_pdf, h_pdf, cx, cy, ang_delta,
        )

    bgra_orig = _extraer_bgra_de_elemento(doc, page, info)
    if target_xref > 0:
        bgra_orig = _hornear_transform_bgra(bgra_orig, transform_vis, vis_bbox)
    rot_bgra, rect_dest_vis = _renderizar_bgra_rotado(
        bgra_orig, w_pdf, h_pdf, ang_delta, cx, cy, recortar_alpha=True
    )
    png_bytes = _codificar_png(rot_bgra)
    page, new_xref = _reemplazar_instancia_por_stream(
        doc, page, target_xref, bbox_unrot, idx_info, rect_dest_vis, png_bytes, rot_pag
    )
    _registrar_meta_rotacion_imagen(
        doc,
        pagina_idx,
        new_xref,
        {"bgra_orig": bgra_orig, "w_orig": w_pdf, "h_orig": h_pdf, "angulo_acum": ang_final},
        pdf_path=pdf_path,
    )
    return page, rect_dest_vis, new_xref


def rotar_imagen(pdf_path, pagina_idx, elemento, angulo_grados, absoluto=False, doc_obj=None):
    """
    Rota una imagen alrededor de su centro original.
    Convención: `angulo_grados > 0` = sentido horario ("a la derecha").
    Si `absoluto=True`, lleva la imagen al ángulo objetivo (ej. `0°`) restaurando sus dimensiones originales.
    """
    doc = None
    owns_doc = False
    try:
        if pdf_path:
            asegurar_permiso_escritura(pdf_path)
        doc, page, owns_doc = _abrir_doc_pagina(pdf_path, pagina_idx, doc_obj=doc_obj)
        idx_info, info = _localizar_info_imagen(page, elemento)
        target_xref = int(info.get("xref") or 0)
        bbox_unrot = tuple(info["bbox"])
        vis_rect = _rect_a_visible(bbox_unrot, page)
        vis_bbox = tuple(vis_rect)
        transform_vis = _transform_visible(info.get("transform"), page)
        rot_pag = getattr(page, "rotation", 0) % 360

        w_pdf = max(2.0, float(vis_rect.width))
        h_pdf = max(2.0, float(vis_rect.height))
        cx = (float(vis_rect.x0) + float(vis_rect.x1)) / 2.0
        cy = (float(vis_rect.y0) + float(vis_rect.y1)) / 2.0

        meta = obtener_meta_rotacion_imagen(doc, pagina_idx, target_xref, pdf_path=pdf_path)
        if meta is not None:
            ang_actual = _normalizar_angulo_360(meta.get("angulo_acum", 0.0))
            ang_total = _normalizar_angulo_360(angulo_grados if absoluto else (ang_actual + float(angulo_grados)))
            if _normalizar_angulo_360(ang_total - ang_actual) == 0.0:
                return _respuesta_sin_cambio_rotacion(vis_rect, target_xref, ang_actual)
            page, rect_dest_vis, new_xref = _rotar_imagen_desde_meta(
                doc, page, idx_info, target_xref, bbox_unrot, rot_pag, cx, cy, meta, ang_total, pagina_idx, pdf_path
            )
            return _guardar_resultado_imagen(
                doc, page, pdf_path, doc_obj, rect_dest_vis, new_xref,
                extra_fields={"angulo_rotacion": round(ang_total, 2)},
            )

        ang_base = float(_detectar_rotacion_recta_90(transform_vis) or 0.0)
        ang_delta = _normalizar_angulo_360((float(angulo_grados) - ang_base) if absoluto else float(angulo_grados))
        if ang_delta == 0.0:
            return _respuesta_sin_cambio_rotacion(vis_rect, target_xref, ang_base)

        ang_final = _normalizar_angulo_360(ang_base + ang_delta)
        page, rect_dest_vis, new_xref = _rotar_imagen_sin_meta(
            doc, page, info, idx_info, target_xref, bbox_unrot, vis_bbox, transform_vis,
            rot_pag, w_pdf, h_pdf, cx, cy, ang_delta, ang_final, pagina_idx, pdf_path,
        )
        return _guardar_resultado_imagen(
            doc, page, pdf_path, doc_obj, rect_dest_vis, new_xref,
            extra_fields={"angulo_rotacion": round(ang_final, 2)},
        )
    except Exception as e:
        return {"success": False, "error": str(e)}
    finally:
        _cerrar_si_propio(doc, owns_doc)






def eliminar_imagen(pdf_path, pagina_idx, elemento, doc_obj=None):
    doc = None
    owns_doc = False
    try:
        if pdf_path:
            asegurar_permiso_escritura(pdf_path)
        doc, page, owns_doc = _abrir_doc_pagina(pdf_path, pagina_idx, doc_obj=doc_obj)
        idx_info, info = _localizar_info_imagen(page, elemento)
        target_xref = int(info.get("xref") or 0)
        bbox_orig = tuple(info["bbox"])

        page, _ = _remover_instancia_imagen(
            doc, page, target_xref, bbox_orig, index=idx_info
        )
        return _llamar_guardar_cambio_pdf(doc, pdf_path, doc_obj)
    except Exception as e:
        return {"success": False, "error": str(e)}
    finally:
        _cerrar_si_propio(doc, owns_doc)






def recortar_zona_como_imagen_pdf(
    pdf_path, pagina_idx, x0, y0, x1, y1, duplicar=False, doc_obj=None
):
    """
    Captura una región del PDF (diagrama, tabla, ilustración) a 300 DPI y la inserta como
    imagen movible/redimensionable. Si `duplicar=False`, cubre la zona original con el color
    de fondo muestreado del borde.
    """
    doc = None
    owns_doc = False
    try:
        if pdf_path:
            asegurar_permiso_escritura(pdf_path)
        rect_vis = _normalizar_rect_entrada([x0, y0, x1, y1])
        doc, page, owns_doc = _abrir_doc_pagina(pdf_path, pagina_idx, doc_obj=doc_obj)

        # Limitar al área visible de la página
        rect_vis = rect_vis & page.rect
        if rect_vis.is_empty or rect_vis.width < 6 or rect_vis.height < 6:
            return {"success": False, "error": "La zona seleccionada es demasiado pequeña."}

        # 1. Capturar la región original a 300 DPI antes de modificar nada
        pix_crop = page.get_pixmap(dpi=300, clip=rect_vis, alpha=False)
        png_bytes = pix_crop.tobytes("png")

        rot_pag = getattr(page, "rotation", 0) % 360

        # 2. Si es cortar (no duplicar), cubrir el área original con el color de fondo muestreado
        if not duplicar:
            bg_rgb = _muestrear_color_fondo_borde(page, rect_vis)
            rect_unrot = (
                (rect_vis * page.derotation_matrix).normalize()
                if rot_pag != 0
                else rect_vis
            )
            page.draw_rect(rect_unrot, color=None, fill=bg_rgb, overlay=True)
            rect_dest = rect_vis
        else:
            dx = min(14.0, max(0.0, float(page.rect.width) - rect_vis.x1))
            dy = min(14.0, max(0.0, float(page.rect.height) - rect_vis.y1))
            rect_dest = fitz.Rect(
                rect_vis.x0 + dx, rect_vis.y0 + dy, rect_vis.x1 + dx, rect_vis.y1 + dy
            )

        # 3. Insertar el recorte nítido como imagen manipulable
        rect_insert = _rect_para_insert_image(rect_dest, page)
        new_xref = page.insert_image(
            rect_insert,
            stream=png_bytes,
            rotate=rot_pag,
            keep_proportion=False,
            overlay=True,
        )
        return _guardar_resultado_imagen(
            doc, page, pdf_path, doc_obj, rect_dest, new_xref, incluir_tipo=True
        )
    except Exception as e:
        return {"success": False, "error": str(e)}
    finally:
        _cerrar_si_propio(doc, owns_doc)
