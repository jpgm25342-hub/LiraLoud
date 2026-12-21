# LiraLoud
# Copyright 2026 José Pablo González Macías
# Licensed under the Apache License, Version 2.0

"""
Motor de detección de globos y lectura guiada para Cómics y Manga (RT-DETR INT8 ONNX).
Fachada de compatibilidad que re-exporta los submódulos:
- backend.documento.comic_ordenamiento
- backend.documento.comic_deteccion
- backend.documento.comic_escenas
"""

from backend.documento.comic_ordenamiento import (
    _unir_guiones_salto_linea,
    DIRECCIONES_VALIDAS,
    _agrupar_en_bandas_verticales,
    _agrupar_huerfanos_en_vinietas_virtuales,
    _agrupar_pilas_horizontales,
    _buscar_corte_cajas,
    agrupar_palabras_comic_en_oraciones,
    detectar_categoria_comic_por_ruta,
    normalizar_direccion_comic,
    ordenar_globos_comic,
    ordenar_globos_por_vinietas,
    ordenar_vinietas_arbol,
)
from backend.documento.comic_deteccion import (
    COMIC_OCR_CACHE_TAG,
    DIR_LAYOUT_MODELOS,
    MIN_MODEL_BYTES,
    MIN_PANEL_MODEL_BYTES,
    MODELO_COMIC_FILENAME,
    MODELO_COMIC_URL,
    MODELO_PANELES_FILENAME,
    MODELO_PANELES_URL,
    RTDETR_LABELS,
    _area_interseccion_dict,
    _bubble_cubierta_por_texto,
    _dedup_lineas_bandas,
    _descargar_archivo_atomico,
    _detectar_globos_crudos_rtdetr,
    _download_lock,
    _ejecutar_ocr_una_pasada_pagina,
    _filtrar_subcajas_contenidas,
    _nms_boxes,
    _ocr_recorte_globo,
    _panel_download_lock,
    _panel_session_lock,
    _preparar_recorte_globo_para_ocr,
    _ruta_cache_comic_ocr,
    _session_comic,
    _session_lock,
    _session_paneles,
    asegurar_modelo_comic,
    asegurar_modelo_paneles,
    asignar_lineas_ocr_a_globos,
    deduplicar_detecciones_rtdetr,
    detectar_globos_comic,
    detectar_vinietas_rfdetr,
    filtrar_paneles_limpios,
    get_comic_session,
    get_panel_session,
    guardar_palabras_cache_comic,
    invalidar_cache_comic_pagina,
    modelo_comic_descargado,
    modelo_paneles_descargado,
    obtener_palabras_cache_comic,
    ordenar_lineas_en_globo,
    procesar_ocr_comic_pagina,
    remapear_palabras_globo_a_pdf,
    ruta_modelo_comic_local,
    ruta_modelo_paneles_local,
)
from backend.documento.comic_escenas import (
    COMIC_ESCENAS_CACHE_TAG,
    ESPERA_SILENCIO_MAX_MS,
    ESPERA_SILENCIO_MIN_MS,
    VINIETA_ESCALADO_MAX_ALTO,
    VINIETA_ESCALADO_MAX_ANCHO,
    _agrupar_globos_en_nodos,
    _bbox_norm_de_dict,
    _clamp_bbox_norm,
    _construir_escenas_desde_override,
    _crear_escena_pagina_completa,
    _extraer_globos_y_textos_ordenados,
    _extraer_textos_ordenados,
    _huerfanos_override_a_escena,
    _mejor_nodo_para_globo,
    _nodo_a_escena_comic,
    _override_a_cajas_px,
    _resolver_huerfanos_por_proximidad_nodos,
    _ruta_cache_comic_escenas,
    _vinieta_override_a_escena,
    calcular_espera_silencio_ms,
    construir_escenas_vinietas_comic,
    construir_layout_editable_desde_deteccion,
    escalar_vinieta_imagen_rgb,
    guardar_escenas_cache_comic,
    obtener_escenas_cache_comic,
    procesar_escenas_vinietas_comic_pagina,
    renderizar_vinieta_escalada_pagina,
)

from backend.core.estado_global import estado_app
from backend.documento.comic_diagonales import ajustar_poligono_diagonal_vinieta
