# LiraLoud - Módulo de traducción in-place de documentos PDF
from .contexto import (
    es_bloque_traducible,
    obtener_layout_pagina_seguro,
    preparar_bloques_traduccion_pagina,
    unir_texto_parrafo_para_traduccion,
)
from .geometria import (
    calcular_caja_segura_bloque,
    calcular_tamano_fuente_adaptado,
    extraer_cortes_x_para_bbox,
    limites_columna_para_bloque,
)
from .motor import (
    traducir_pagina_pdf,
    traducir_rango_paginas_pdf,
)

__all__ = [
    "es_bloque_traducible",
    "obtener_layout_pagina_seguro",
    "preparar_bloques_traduccion_pagina",
    "unir_texto_parrafo_para_traduccion",
    "calcular_caja_segura_bloque",
    "calcular_tamano_fuente_adaptado",
    "extraer_cortes_x_para_bbox",
    "limites_columna_para_bloque",
    "traducir_pagina_pdf",
    "traducir_rango_paginas_pdf",
]
