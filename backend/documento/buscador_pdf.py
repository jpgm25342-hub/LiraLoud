import unicodedata
import pymupdf as fitz


DEFAULT_MAX_RESULTADOS = 150


def _norm_busq(s):
    return "".join(c for c in unicodedata.normalize("NFKD", str(s).lower()) if not unicodedata.combining(c))


def _buscar_instancias_pagina(pagina, query, q_norm):
    """Obtiene los rectángulos de coincidencia en una página (búsqueda exacta o flexible sin tildes)."""
    instancias = pagina.search_for(query)
    if instancias or not q_norm:
        return instancias
    return [
        fitz.Rect(w[0], w[1], w[2], w[3])
        for w in pagina.get_text("words")
        if q_norm in _norm_busq(w[4])
    ]


def _construir_snippet(texto_puro, texto_norm, query, q_norm, prev_idx):
    """Calcula el siguiente índice en texto_norm y devuelve (nuevo_idx, snippet)."""
    idx = texto_norm.find(q_norm, prev_idx + 1) if q_norm else -1
    if idx == -1:
        return idx, f"...{query}..."
    inicio = max(0, idx - 35)
    fin = min(len(texto_puro), idx + len(q_norm) + 35)
    return idx, "..." + texto_puro[inicio:fin].strip() + "..."


def _normalizar_limite_busqueda(max_resultados):
    try:
        limite = int(max_resultados)
    except (TypeError, ValueError):
        limite = DEFAULT_MAX_RESULTADOS
    return max(1, limite)


def _recolectar_coincidencias_pagina(pagina, num_pagina, query, q_norm, skip, limite, resultados):
    """Agrega coincidencias de una página a `resultados`; devuelve el offset siguiente si alcanza `limite`, o None."""
    instancias = _buscar_instancias_pagina(pagina, query, q_norm)
    if not instancias or skip >= len(instancias):
        return None

    texto_puro = pagina.get_text("text").replace("\n", " ")
    texto_norm = _norm_busq(texto_puro)
    idx = -1

    for j, inst in enumerate(instancias):
        idx, snippet = _construir_snippet(texto_puro, texto_norm, query, q_norm, idx)
        if j < skip:
            continue
        if len(resultados) >= limite:
            return j
        resultados.append({
            "pagina": num_pagina,
            "frase": snippet,
            "coords": [inst.x0, inst.y0, inst.x1, inst.y1],
        })
    return None


def buscar_texto_en_doc_paginado(
    doc,
    query,
    max_resultados=DEFAULT_MAX_RESULTADOS,
    pagina_inicio=0,
    offset_en_pagina=0,
):
    """Busca coincidencias de query por lotes y retorna metadatos de continuación (`hay_mas`, `siguiente_pagina`, `siguiente_offset`)."""
    vacio = {
        "resultados": [],
        "hay_mas": False,
        "siguiente_pagina": None,
        "siguiente_offset": 0,
    }
    if not doc or not query:
        return vacio

    limite = _normalizar_limite_busqueda(max_resultados)
    pag_ini = max(0, int(pagina_inicio or 0))
    off_ini = max(0, int(offset_en_pagina or 0))
    q_norm = _norm_busq(query).strip()
    resultados = []

    for i in range(pag_ini, len(doc)):
        skip = off_ini if i == pag_ini else 0
        siguiente_off = _recolectar_coincidencias_pagina(
            doc[i], i + 1, query, q_norm, skip, limite, resultados
        )
        if siguiente_off is not None:
            return {
                "resultados": resultados,
                "hay_mas": True,
                "siguiente_pagina": i,
                "siguiente_offset": siguiente_off,
            }

    return {
        "resultados": resultados,
        "hay_mas": False,
        "siguiente_pagina": None,
        "siguiente_offset": 0,
    }


def buscar_texto_en_doc(doc, query, max_resultados=DEFAULT_MAX_RESULTADOS):
    """Busca hasta max_resultados coincidencias de query en doc (compatible con llamadores legados)."""
    lote = buscar_texto_en_doc_paginado(doc, query, max_resultados=max_resultados)
    return lote["resultados"]

