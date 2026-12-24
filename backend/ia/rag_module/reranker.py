# LiraLoud
# Copyright 2026 José Pablo González Macías
# Licensed under the Apache License, Version 2.0

"""
Reranker Cross-Encoder opcional basado en `fastembed` para
`jinaai/jina-reranker-v2-base-multilingual` (desactivado por defecto).
"""

import logging
import threading
from typing import Any, Dict, List, Optional

logger = logging.getLogger("LiraRAG")


class CrossEncoderReranker:
    """
    Reordena únicamente los top-K candidatos (máx. 20) sin mutar los campos
    de trazabilidad (`chunk_id`, `texto_puro`, `texto_por_pagina`, `pagina_inicio`, `pagina_fin`).
    """

    MODEL_ID = "jinaai/jina-reranker-v2-base-multilingual"
    MAX_CANDIDATOS_TOPE = 20

    def __init__(self, enabled: bool = False):
        self.enabled = bool(enabled)
        self._lock = threading.Lock()
        self._inicializado = False
        self._model: Optional[Any] = None

    def _cargar_modelo(self) -> bool:
        if self._inicializado:
            return self._model is not None

        with self._lock:
            if self._inicializado:
                return self._model is not None

            self._inicializado = True
            try:
                from fastembed.rerank.cross_encoder import TextCrossEncoder

                self._model = TextCrossEncoder(model_name=self.MODEL_ID)
                logger.info(f"🎯 [RAG] CrossEncoderReranker cargado: {self.MODEL_ID}")
                return True
            except Exception as e:
                logger.warning(f"⚠️ [RAG] No se pudo cargar CrossEncoderReranker ({self.MODEL_ID}): {e}")
                self._model = None
                return False

    def rerank(
        self,
        consulta: str,
        candidatos: List[Dict[str, Any]],
        top_k: int,
        max_candidatos: int = 20,
    ) -> List[Dict[str, Any]]:
        """
        Reordena los primeros `min(len(candidatos), max_candidatos)` candidatos
        (con tope estricto de 20) y retorna `[:top_k]` sin mutar los dicts originales.
        """
        limite_k = max(1, int(top_k or 10))
        if not self.enabled or not candidatos:
            return list(candidatos[:limite_k])

        if not self._cargar_modelo():
            return list(candidatos[:limite_k])

        tope_cand = min(len(candidatos), max(1, min(int(max_candidatos or 20), self.MAX_CANDIDATOS_TOPE)))
        subconjunto = list(candidatos[:tope_cand])
        docs = [str(c.get("texto_puro") or c.get("texto") or "") for c in subconjunto]

        try:
            scores = list(self._model.rerank(str(consulta or ""), docs))
            if len(scores) != len(subconjunto):
                return list(candidatos[:limite_k])

            pares = sorted(
                enumerate(subconjunto),
                key=lambda par: (-float(scores[par[0]]), par[0]),
            )
            reordenados = [par[1] for par in pares]
            return reordenados[:limite_k]
        except Exception as e:
            logger.warning(f"⚠️ [RAG] Error en CrossEncoderReranker; usando orden RRF original: {e}")
            return list(candidatos[:limite_k])
