# LiraLoud
# Copyright 2026 José Pablo González Macías
# Licensed under the Apache License, Version 2.0

"""
Embedder local ligero basado en ONNX Runtime para `intfloat/multilingual-e5-small`
(384 dimensiones, máx. 512 tokens, mean pooling + normalización L2).
"""

import logging
import os
import threading
from typing import Any, List, Optional

logger = logging.getLogger("LiraRAG")


class LocalOnnxE5Embedder:
    """
    Carga diferida y thread-safe de `intfloat/multilingual-e5-small` en ONNX.
    Si faltan dependencias o el modelo no está disponible offline, retorna `None`
    limpiamente para que el sistema haga fallback a `bm25_only`.
    """

    MODEL_ID = "intfloat/multilingual-e5-small"
    DIMENSION = 384
    MAX_LENGTH = 512

    def __init__(self, local_dir: Optional[str] = None):
        self.local_dir = local_dir
        self._lock = threading.Lock()
        self._inicializado = False
        self._session: Optional[Any] = None
        self._tokenizer: Optional[Any] = None
        self._np: Optional[Any] = None

    def _cargar_modelo(self) -> bool:
        if self._inicializado:
            return self._session is not None and self._tokenizer is not None

        with self._lock:
            if self._inicializado:
                return self._session is not None and self._tokenizer is not None

            self._inicializado = True
            try:
                import numpy as np
                import onnxruntime as ort
                from tokenizers import Tokenizer

                if self.local_dir and os.path.isdir(self.local_dir):
                    model_path = os.path.join(self.local_dir, "onnx", "model.onnx")
                    tok_path = os.path.join(self.local_dir, "onnx", "tokenizer.json")
                    if not os.path.exists(model_path):
                        model_path = os.path.join(self.local_dir, "model.onnx")
                    if not os.path.exists(tok_path):
                        tok_path = os.path.join(self.local_dir, "tokenizer.json")
                else:
                    from huggingface_hub import hf_hub_download

                    model_path = hf_hub_download(
                        repo_id=self.MODEL_ID,
                        filename="onnx/model.onnx",
                    )
                    tok_path = hf_hub_download(
                        repo_id=self.MODEL_ID,
                        filename="onnx/tokenizer.json",
                    )

                tokenizer = Tokenizer.from_file(tok_path)
                tokenizer.enable_truncation(max_length=self.MAX_LENGTH)
                tokenizer.enable_padding(length=None)

                session = ort.InferenceSession(
                    model_path,
                    providers=["CPUExecutionProvider"],
                )

                self._np = np
                self._tokenizer = tokenizer
                self._session = session
                logger.info(f"🧠 [RAG] Embedder ONNX local cargado: {self.MODEL_ID} ({self.DIMENSION}d)")
                return True
            except Exception as e:
                logger.warning(f"⚠️ [RAG] No se pudo cargar embedder ONNX local ({self.MODEL_ID}): {e}")
                self._session = None
                self._tokenizer = None
                return False

    @staticmethod
    def _formatear_texto(texto: str, tipo: str = "passage") -> str:
        limpio = str(texto or "").strip()
        prefijo = "query: " if tipo == "query" else "passage: "
        if limpio.startswith(("query: ", "passage: ")):
            return limpio
        return f"{prefijo}{limpio}"

    def embed_batch(self, textos: List[str], tipo: str = "passage") -> Optional[List[List[float]]]:
        """Calcula embeddings normalizados L2 para una lista de textos."""
        if not textos:
            return []
        if not self._cargar_modelo():
            return None

        try:
            np = self._np
            preparados = [self._formatear_texto(t, tipo=tipo) for t in textos]
            encodings = self._tokenizer.encode_batch(preparados)

            input_ids = np.array([e.ids for e in encodings], dtype=np.int64)
            attention_mask = np.array([e.attention_mask for e in encodings], dtype=np.int64)

            inputs_ort = {
                "input_ids": input_ids,
                "attention_mask": attention_mask,
            }
            nombres_entrada = {inp.name for inp in self._session.get_inputs()}
            if "token_type_ids" in nombres_entrada:
                inputs_ort["token_type_ids"] = np.zeros_like(input_ids, dtype=np.int64)

            outputs = self._session.run(None, inputs_ort)
            token_embeddings = outputs[0]

            mask_expanded = np.expand_dims(attention_mask, axis=-1).astype(np.float32)
            sum_embeddings = np.sum(token_embeddings * mask_expanded, axis=1)
            sum_mask = np.clip(mask_expanded.sum(axis=1), a_min=1e-9, a_max=None)
            pooled = sum_embeddings / sum_mask

            norms = np.linalg.norm(pooled, axis=1, keepdims=True)
            normalized = pooled / np.clip(norms, a_min=1e-9, a_max=None)
            return normalized.tolist()
        except Exception as e:
            logger.warning(f"⚠️ [RAG] Error generando embedding ONNX local: {e}")
            return None

    def embed(self, texto: str, tipo: str = "passage") -> Optional[List[float]]:
        """Calcula el embedding normalizado L2 para un texto (`tipo='query'` o `'passage'`)."""
        res = self.embed_batch([texto], tipo=tipo)
        if not res:
            return None
        return res[0]

    def embed_query(self, texto: str) -> Optional[List[float]]:
        """Calcula el embedding de una consulta anteponiendo `'query: '`."""
        return self.embed(texto, tipo="query")

    def embed_passage(self, texto: str) -> Optional[List[float]]:
        """Calcula el embedding de un pasaje anteponiendo `'passage: '`."""
        return self.embed(texto, tipo="passage")
