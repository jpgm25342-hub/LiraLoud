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
from .memoria import (
    esta_pagina_traducida_pdf,
    obtener_paginas_traducidas_pdf,
    registrar_pagina_traducida_pdf,
    registrar_paginas_traducidas_pdf,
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
    "esta_pagina_traducida_pdf",
    "obtener_paginas_traducidas_pdf",
    "registrar_pagina_traducida_pdf",
    "registrar_paginas_traducidas_pdf",
    "traducir_pagina_pdf",
    "traducir_rango_paginas_pdf",
]
