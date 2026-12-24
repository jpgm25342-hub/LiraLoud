#!/usr/bin/env python3
"""
Standalone, isolated RAG retrieval benchmark for LiraLoud.

Compares:
  (1) Solo BM25: actual (d2) vs nuevo (d0 + tokenchars '-_.' + encabezado x8) vs nuevo (d2 + tokenchars '-_.' + encabezado x8)
  (2) BM25 + Dense (RRF k=60 baseline) for e5-small & qwen3-embedding:8b
  (3) BM25 + Dense (Convexo alpha=0.5, Convexo alpha=0.7, RRF k=10) for e5-small & qwen3-embedding:8b
  (4) Híbrido + Cross-Encoder Reranker for e5-small & qwen3-embedding:8b

All SQLite FTS5 databases and ChromaDB persistent stores live strictly inside
a temporary directory (`tempfile.TemporaryDirectory(prefix="lira_bench_rag_")`).
Never touches `./lira_db/` or mutates production files.
"""

from __future__ import annotations

import argparse
import copy
import json
import os
import re
import sqlite3
import sys
import tempfile
import threading
import time
import unicodedata
from pathlib import Path
from typing import Any, Callable, Dict, List, Optional, Sequence, Tuple

import fitz  # PyMuPDF
import numpy as np

# Ensure repository root is on sys.path when invoked from anywhere
REPO_ROOT = Path(__file__).resolve().parent
if str(REPO_ROOT) not in sys.path:
    sys.path.insert(0, str(REPO_ROOT))

from backend.ia.fts_store import STOPWORDS_ES_EN  # noqa: E402
from backend.ia.rag_module.ingesta import RAGIngestaMixin  # noqa: E402


class _ReadOnlyChunker(RAGIngestaMixin):
    """Read-only adapter to reuse LiraLoud's exact `_agrupar_oraciones` chunker."""
    pass


# ---------------------------------------------------------------------------
# Helpers: Text, Diacritics, Headings, Traceability
# ---------------------------------------------------------------------------

SPANISH_DIACRITICS_RE = re.compile(r"[áéíóúüñÁÉÍÓÚÜÑ]")
TRACEABILITY_FIELDS = (
    "chunk_id",
    "chunk_idx",
    "pagina_inicio",
    "pagina_fin",
    "texto",
    "texto_puro",
    "texto_por_pagina",
    "metadata",
    "distancia",
)


def strip_diacritics(text: str) -> str:
    """Remove combining diacritical marks (e.g. 'corazón' -> 'corazon')."""
    nfd = unicodedata.normalize("NFD", text)
    return "".join(ch for ch in nfd if unicodedata.category(ch) != "Mn")


def extract_heading(texto_puro: str) -> str:
    """
    Heuristically extract a short heading/title from the first non-empty line
    (<= 120 chars) without mutating `texto_puro` or `texto_por_pagina`.
    """
    for raw_line in texto_puro.splitlines():
        line = raw_line.strip()
        if not line:
            continue
        if len(line) <= 120:
            # Looks like a heading if it doesn't end with sentence punctuation
            # or is short/title-like/uppercase/numbered section
            if (
                not line.endswith((".", ";", ","))
                or line.isupper()
                or re.match(r"^(?:\d+(?:\.\d+)*|[IVX]+|[A-Z])[\.\)\s:-]+\S+", line)
            ):
                return line
        break
    return ""


def sanitize_collection_name(name: str) -> str:
    cleaned = re.sub(r"[^a-zA-Z0-9_-]+", "_", name).strip("_")
    return cleaned[:55] or "bench_col"


def make_hit_dict(chunk: Dict[str, Any], distancia: float = 0.0) -> Dict[str, Any]:
    """Build a hit dict with 1:1 traceability fields."""
    return {
        "chunk_id": chunk["chunk_id"],
        "chunk_idx": chunk["chunk_idx"],
        "pagina_inicio": chunk["pagina_inicio"],
        "pagina_fin": chunk["pagina_fin"],
        "texto": chunk["texto"],
        "texto_puro": chunk["texto_puro"],
        "texto_por_pagina": copy.deepcopy(chunk["texto_por_pagina"]),
        "metadata": copy.deepcopy(chunk["metadata"]),
        "distancia": float(distancia),
    }


def assert_hit_immutability(before: Dict[str, Any], after: Dict[str, Any]) -> None:
    """Verify reranking/fusion did not mutate traceability fields."""
    for key in ("chunk_id", "texto_puro", "texto_por_pagina", "pagina_inicio", "pagina_fin"):
        if before[key] != after[key]:
            raise AssertionError(
                f"Traceability field '{key}' mutated for chunk_id={before['chunk_id']}"
            )


# ---------------------------------------------------------------------------
# PDF Extraction & Chunking (via LiraLoud's exact chunker)
# ---------------------------------------------------------------------------

def extract_and_chunk_pdf(pdf_path: Path) -> List[Dict[str, Any]]:
    doc = fitz.open(str(pdf_path))
    pages: List[Dict[str, Any]] = []
    try:
        for idx, page in enumerate(doc, start=1):
            text = page.get_text("text") or ""
            if text.strip():
                pages.append({"texto": text, "pagina": idx})
    finally:
        doc.close()

    chunker = _ReadOnlyChunker()
    raw_chunks = chunker._agrupar_oraciones(pages)
    doc_id = pdf_path.stem
    chunks: List[Dict[str, Any]] = []
    for idx, ch in enumerate(raw_chunks):
        texto_puro = ch.get("texto") or ch.get("texto_puro") or ""
        p_ini = int(ch.get("pagina_inicio", 1))
        p_fin = int(ch.get("pagina_fin", p_ini))
        t_pag = ch.get("texto_por_pagina") or {str(p_ini): texto_puro}
        chunk_id = f"{doc_id}_c{idx}"
        encabezado = extract_heading(texto_puro)
        chunks.append(
            {
                "chunk_id": chunk_id,
                "chunk_idx": idx,
                "doc_id": doc_id,
                "pagina_inicio": p_ini,
                "pagina_fin": p_fin,
                "texto": texto_puro,
                "texto_puro": texto_puro,
                "texto_por_pagina": t_pag,
                "encabezado": encabezado,
                "metadata": {
                    "doc_id": doc_id,
                    "chunk_idx": idx,
                    "pagina_inicio": p_ini,
                    "pagina_fin": p_fin,
                    "encabezado": encabezado,
                },
            }
        )
    return chunks


# ---------------------------------------------------------------------------
# Questions Loader
# ---------------------------------------------------------------------------

def load_questions(path: Path) -> List[Dict[str, Any]]:
    with open(path, "r", encoding="utf-8") as f:
        data = json.load(f)

    items = data.get("preguntas", data) if isinstance(data, dict) else data
    if not isinstance(items, list):
        raise ValueError(f"Invalid questions JSON format in {path}")

    parsed: List[Dict[str, Any]] = []
    for i, item in enumerate(items):
        if not isinstance(item, dict):
            continue
        q = item.get("pregunta") or item.get("query") or item.get("question")
        p_raw = (
            item.get("paginas_esperadas")
            if "paginas_esperadas" in item
            else item.get("pagina_esperada", item.get("pagina"))
        )
        if not q or p_raw is None:
            raise ValueError(f"Question #{i} missing query or expected page: {item}")
        if isinstance(p_raw, int):
            expected_pages = [p_raw]
        elif isinstance(p_raw, list):
            expected_pages = [int(p) for p in p_raw]
        else:
            raise ValueError(f"Invalid expected page type in question #{i}: {p_raw!r}")
        parsed.append({"id": i, "query": str(q), "expected_pages": expected_pages})
    return parsed


# ---------------------------------------------------------------------------
# Isolated FTS5 Store Variants
# ---------------------------------------------------------------------------

class IsolatedFTS5Index:
    """
    Isolated SQLite FTS5 index inside temp dir.
    Variants:
      - 'actual': replicates fts_store.py (remove_diacritics 2, [^\W_]+, bm25(chunks_fts))
      - 'nuevo_d0': remove_diacritics 0, tokenchars '-_.', encabezado x8, texto_crudo x1
      - 'nuevo_d2': remove_diacritics 2, tokenchars '-_.', encabezado x8, texto_crudo x1
    """

    def __init__(self, db_path: Path, variant: str, chunks_by_id: Dict[str, Dict[str, Any]]):
        self.db_path = db_path
        self.variant = variant
        self.chunks_by_id = chunks_by_id
        self.conn = sqlite3.connect(str(db_path))
        self.index_time_s = 0.0
        self._build(list(chunks_by_id.values()))

    def _build(self, chunks: List[Dict[str, Any]]) -> None:
        t0 = time.perf_counter()
        cur = self.conn.cursor()
        if self.variant == "actual":
            cur.execute(
                """
                CREATE VIRTUAL TABLE chunks_fts USING fts5(
                    chunk_id UNINDEXED,
                    doc_id UNINDEXED,
                    texto_crudo,
                    tokenize='unicode61 remove_diacritics 2'
                )
                """
            )
            cur.executemany(
                "INSERT INTO chunks_fts (chunk_id, doc_id, texto_crudo) VALUES (?, ?, ?)",
                [(c["chunk_id"], c["doc_id"], c["texto_puro"]) for c in chunks],
            )
        elif self.variant in ("nuevo_d0", "nuevo_d2"):
            diacritics = "0" if self.variant == "nuevo_d0" else "2"
            cur.execute(
                f"""
                CREATE VIRTUAL TABLE chunks_fts USING fts5(
                    chunk_id UNINDEXED,
                    doc_id UNINDEXED,
                    encabezado,
                    texto_crudo,
                    tokenize="unicode61 remove_diacritics {diacritics} tokenchars '-_.'"
                )
                """
            )
            cur.executemany(
                "INSERT INTO chunks_fts (chunk_id, doc_id, encabezado, texto_crudo) VALUES (?, ?, ?, ?)",
                [(c["chunk_id"], c["doc_id"], c["encabezado"], c["texto_puro"]) for c in chunks],
            )
        else:
            raise ValueError(f"Unknown FTS5 variant: {self.variant}")

        self.conn.commit()
        self.index_time_s = time.perf_counter() - t0

    def _tokenize_query(self, query: str) -> List[str]:
        q_low = query.lower()
        if self.variant == "actual":
            raw = re.findall(r"[^\W_]+", q_low)
        else:
            raw = [
                tok.strip("-_.")
                for tok in re.findall(r"[^\W_]+(?:[-_.][^\W_]+)*", q_low)
            ]
            raw = [t for t in raw if t]

        filtered = [t for t in raw if t not in STOPWORDS_ES_EN and len(t) > 1]
        if not filtered:
            filtered = [t for t in raw if len(t) > 0]
        return filtered

    def search(self, query: str, top_k: int = 50) -> List[Tuple[Dict[str, Any], float]]:
        tokens = self._tokenize_query(query)
        if not tokens:
            return []

        fts_query = " OR ".join(f'"{t}"' for t in tokens)
        if self.variant == "actual":
            sql = """
                SELECT chunk_id, bm25(chunks_fts) AS score
                FROM chunks_fts
                WHERE chunks_fts MATCH ?
                ORDER BY score ASC
                LIMIT ?
            """
        else:
            sql = """
                SELECT chunk_id, bm25(chunks_fts, 0.0, 0.0, 8.0, 1.0) AS score
                FROM chunks_fts
                WHERE chunks_fts MATCH ?
                ORDER BY score ASC
                LIMIT ?
            """

        cur = self.conn.cursor()
        rows = cur.execute(sql, (fts_query, top_k)).fetchall()
        results: List[Tuple[Dict[str, Any], float]] = []
        for chunk_id, score in rows:
            ch = self.chunks_by_id.get(chunk_id)
            if ch is not None:
                results.append((make_hit_dict(ch, distancia=float(score)), float(score)))
        return results

    def close(self) -> None:
        self.conn.close()


# ---------------------------------------------------------------------------
# Dual Embedding Engines
# ---------------------------------------------------------------------------

class E5SmallEmbedder:
    """
    Local lightweight ONNX embedder for intfloat/multilingual-e5-small.
    Prepends 'passage: ' for indexing and 'query: ' for queries.
    Lazy, thread-safe loading with threading.Lock.
    """

    def __init__(self, model_id: str = "intfloat/multilingual-e5-small", onnx_file: str = "onnx/model.onnx"):
        self.model_id = model_id
        self.onnx_file = onnx_file
        self._lock = threading.Lock()
        self._session = None
        self._tokenizer = None
        self.dim: Optional[int] = None

    def _ensure_loaded(self) -> None:
        if self._session is not None and self._tokenizer is not None:
            return
        with self._lock:
            if self._session is not None and self._tokenizer is not None:
                return
            import onnxruntime as ort
            from huggingface_hub import hf_hub_download
            from tokenizers import Tokenizer

            model_path = hf_hub_download(repo_id=self.model_id, filename=self.onnx_file)
            tok_path = hf_hub_download(repo_id=self.model_id, filename="onnx/tokenizer.json")

            tok = Tokenizer.from_file(tok_path)
            tok.enable_truncation(max_length=512)
            tok.enable_padding(length=None)

            sess = ort.InferenceSession(model_path, providers=["CPUExecutionProvider"])
            self._tokenizer = tok
            self._session = sess

    def _encode_batch(self, texts: List[str]) -> np.ndarray:
        self._ensure_loaded()
        assert self._tokenizer is not None and self._session is not None
        encodings = self._tokenizer.encode_batch(texts)
        input_ids = np.array([e.ids for e in encodings], dtype=np.int64)
        attention_mask = np.array([e.attention_mask for e in encodings], dtype=np.int64)

        input_names = {inp.name for inp in self._session.get_inputs()}
        feed: Dict[str, Any] = {
            "input_ids": input_ids,
            "attention_mask": attention_mask,
        }
        if "token_type_ids" in input_names:
            feed["token_type_ids"] = np.zeros_like(input_ids, dtype=np.int64)

        outputs = self._session.run(None, feed)
        token_embeddings = outputs[0]  # (B, T, H)

        mask_expanded = np.expand_dims(attention_mask, axis=-1).astype(np.float32)
        summed = np.sum(token_embeddings * mask_expanded, axis=1)
        counts = np.clip(mask_expanded.sum(axis=1), a_min=1e-9, a_max=None)
        pooled = summed / counts

        norms = np.linalg.norm(pooled, axis=1, keepdims=True)
        normalized = pooled / np.clip(norms, a_min=1e-12, a_max=None)
        self.dim = int(normalized.shape[1])
        return normalized.astype(np.float32)

    def encode_passages(self, texts: List[str], batch_size: int = 16) -> List[List[float]]:
        prefixed = [f"passage: {t}" for t in texts]
        all_vecs: List[List[float]] = []
        for i in range(0, len(prefixed), batch_size):
            batch = prefixed[i : i + batch_size]
            vecs = self._encode_batch(batch)
            all_vecs.extend(vecs.tolist())
        return all_vecs

    def encode_query(self, query: str) -> List[float]:
        vec = self._encode_batch([f"query: {query}"])[0]
        return vec.tolist()


class OllamaEmbedder:
    """Ollama reference embedder (e.g. qwen3-embedding:8b) with graceful availability check."""

    def __init__(self, model: str = "qwen3-embedding:8b", host: str = "http://127.0.0.1:11434"):
        self.model = model
        self.host = host
        self._client = None
        self.dim: Optional[int] = None

    def _get_client(self):
        if self._client is None:
            import ollama
            self._client = ollama.Client(host=self.host)
        return self._client

    def check_available(self) -> Tuple[bool, str]:
        try:
            client = self._get_client()
            resp = client.list()
            models_raw = resp.get("models", []) if isinstance(resp, dict) else getattr(resp, "models", [])
            names: List[str] = []
            for m in models_raw:
                name = m.get("model") or m.get("name") if isinstance(m, dict) else getattr(m, "model", None) or getattr(m, "name", None)
                if name:
                    names.append(str(name))
            if not any(n == self.model or n.startswith(f"{self.model}:") for n in names):
                return False, f"Model '{self.model}' not found in Ollama at {self.host} (available: {names[:5]})"
            return True, "ok"
        except Exception as exc:
            return False, f"Ollama unreachable at {self.host}: {exc}"

    def _embed_one(self, text: str) -> List[float]:
        client = self._get_client()
        if hasattr(client, "embed"):
            res = client.embed(model=self.model, input=text)
            embs = res.get("embeddings") if isinstance(res, dict) else getattr(res, "embeddings", None)
            if embs and len(embs) > 0:
                vec = [float(x) for x in embs[0]]
                self.dim = len(vec)
                return vec
        res = client.embeddings(model=self.model, prompt=text)
        emb = res.get("embedding") if isinstance(res, dict) else getattr(res, "embedding", None)
        vec = [float(x) for x in emb]
        self.dim = len(vec)
        return vec

    def encode_passages(self, texts: List[str], batch_size: int = 16) -> List[List[float]]:
        client = self._get_client()
        all_vecs: List[List[float]] = []
        for i in range(0, len(texts), batch_size):
            batch = texts[i : i + batch_size]
            if hasattr(client, "embed"):
                res = client.embed(model=self.model, input=batch)
                embs = res.get("embeddings") if isinstance(res, dict) else getattr(res, "embeddings", None)
                if embs:
                    for e in embs:
                        vec = [float(x) for x in e]
                        self.dim = len(vec)
                        all_vecs.append(vec)
                    continue
            for t in batch:
                all_vecs.append(self._embed_one(t))
        return all_vecs

    def encode_query(self, query: str) -> List[float]:
        return self._embed_one(query)


# ---------------------------------------------------------------------------
# Isolated ChromaDB Vector Store
# ---------------------------------------------------------------------------

class IsolatedChromaIndex:
    def __init__(
        self,
        chroma_dir: Path,
        collection_name: str,
        embedder: Any,
        chunks_by_id: Dict[str, Dict[str, Any]],
    ):
        import chromadb
        from chromadb.config import Settings

        self._chroma_dir = chroma_dir
        self.client = chromadb.EphemeralClient(
            settings=Settings(anonymized_telemetry=False, allow_reset=True)
        )
        try:
            self.client.delete_collection(name=collection_name)
        except Exception:
            pass
        self.collection = self.client.get_or_create_collection(
            name=collection_name,
            metadata={"hnsw:space": "cosine"},
        )
        self.embedder = embedder
        self.chunks_by_id = chunks_by_id
        self.index_time_s = 0.0
        self.dim: Optional[int] = None
        self._build(list(chunks_by_id.values()))

    def _build(self, chunks: List[Dict[str, Any]]) -> None:
        t0 = time.perf_counter()
        texts = [c["texto_puro"] for c in chunks]
        embeddings = self.embedder.encode_passages(texts, batch_size=16)
        if embeddings:
            self.dim = len(embeddings[0])
        self.collection.add(
            ids=[c["chunk_id"] for c in chunks],
            documents=texts,
            embeddings=embeddings,
            metadatas=[c["metadata"] for c in chunks],
        )
        self.index_time_s = time.perf_counter() - t0

    def search(self, query: str, top_k: int = 50) -> List[Tuple[Dict[str, Any], float]]:
        q_vec = self.embedder.encode_query(query)
        n = min(top_k, self.collection.count())
        if n <= 0:
            return []
        res = self.collection.query(
            query_embeddings=[q_vec],
            n_results=n,
            include=["distances"],
        )
        ids = (res.get("ids") or [[]])[0]
        dists = (res.get("distances") or [[]])[0]
        results: List[Tuple[Dict[str, Any], float]] = []
        for cid, dist in zip(ids, dists):
            ch = self.chunks_by_id.get(cid)
            if ch is not None:
                results.append((make_hit_dict(ch, distancia=float(dist)), float(dist)))
        return results


# ---------------------------------------------------------------------------
# Hybrid Fusion Strategies
# ---------------------------------------------------------------------------

def fuse_rrf(
    bm25_hits: List[Tuple[Dict[str, Any], float]],
    dense_hits: List[Tuple[Dict[str, Any], float]],
    k: float = 60.0,
    top_n: int = 50,
) -> List[Dict[str, Any]]:
    scores: Dict[str, float] = {}
    hits_by_id: Dict[str, Dict[str, Any]] = {}

    for rank, (hit, _) in enumerate(bm25_hits, start=1):
        cid = hit["chunk_id"]
        hits_by_id[cid] = hit
        scores[cid] = scores.get(cid, 0.0) + 1.0 / (k + rank)

    for rank, (hit, _) in enumerate(dense_hits, start=1):
        cid = hit["chunk_id"]
        if cid not in hits_by_id:
            hits_by_id[cid] = hit
        scores[cid] = scores.get(cid, 0.0) + 1.0 / (k + rank)

    ranked_ids = sorted(scores.keys(), key=lambda cid: scores[cid], reverse=True)[:top_n]
    out: List[Dict[str, Any]] = []
    for cid in ranked_ids:
        h = copy.deepcopy(hits_by_id[cid])
        h["distancia"] = float(scores[cid])
        out.append(h)
    return out


def _minmax_normalize(pairs: List[Tuple[str, float]]) -> Tuple[Dict[str, float], bool]:
    if not pairs:
        return {}, False
    vals = [v for _, v in pairs]
    v_min, v_max = min(vals), max(vals)
    if v_max - v_min < 1e-9:
        return {}, False
    span = v_max - v_min
    return {cid: (v - v_min) / span for cid, v in pairs}, True


def fuse_convex(
    bm25_hits: List[Tuple[Dict[str, Any], float]],
    dense_hits: List[Tuple[Dict[str, Any], float]],
    alpha: float = 0.5,
    top_n: int = 50,
) -> List[Dict[str, Any]]:
    if not bm25_hits or not dense_hits:
        return fuse_rrf(bm25_hits, dense_hits, k=10.0, top_n=top_n)

    # SQLite BM25 is negative (more negative = better) -> negate to positive relevance
    bm25_pos = [(h["chunk_id"], -float(score)) for h, score in bm25_hits]
    # Chroma cosine distance -> similarity = 1.0 - dist
    dense_sim = [(h["chunk_id"], 1.0 - float(dist)) for h, dist in dense_hits]

    bm25_norm, ok_b = _minmax_normalize(bm25_pos)
    dense_norm, ok_d = _minmax_normalize(dense_sim)
    if not ok_b or not ok_d:
        return fuse_rrf(bm25_hits, dense_hits, k=10.0, top_n=top_n)

    hits_by_id: Dict[str, Dict[str, Any]] = {}
    for h, _ in bm25_hits:
        hits_by_id[h["chunk_id"]] = h
    for h, _ in dense_hits:
        hits_by_id.setdefault(h["chunk_id"], h)

    all_ids = set(bm25_norm.keys()) | set(dense_norm.keys())
    combined: Dict[str, float] = {
        cid: alpha * dense_norm.get(cid, 0.0) + (1.0 - alpha) * bm25_norm.get(cid, 0.0)
        for cid in all_ids
    }
    ranked_ids = sorted(combined.keys(), key=lambda cid: combined[cid], reverse=True)[:top_n]
    out: List[Dict[str, Any]] = []
    for cid in ranked_ids:
        h = copy.deepcopy(hits_by_id[cid])
        h["distancia"] = float(combined[cid])
        out.append(h)
    return out


# ---------------------------------------------------------------------------
# Optional Cross-Encoder Reranker
# ---------------------------------------------------------------------------

class CrossEncoderReranker:
    """Lazy, thread-safe wrapper around fastembed.rerank.cross_encoder.TextCrossEncoder."""

    def __init__(self, model_name: str = "jinaai/jina-reranker-v2-base-multilingual"):
        self.model_name = model_name
        self._lock = threading.Lock()
        self._model = None

    def _ensure_loaded(self) -> None:
        if self._model is not None:
            return
        with self._lock:
            if self._model is not None:
                return
            from fastembed.rerank.cross_encoder import TextCrossEncoder
            self._model = TextCrossEncoder(model_name=self.model_name)

    def check_available(self) -> Tuple[bool, str]:
        try:
            self._ensure_loaded()
            return True, "ok"
        except Exception as exc:
            return False, f"CrossEncoder '{self.model_name}' unavailable: {exc}"

    def rerank(self, query: str, candidates: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
        if not candidates:
            return []
        self._ensure_loaded()
        assert self._model is not None
        docs = [c["texto_puro"] for c in candidates]
        scores = list(self._model.rerank(query, docs))
        paired = sorted(
            zip(candidates, scores),
            key=lambda pair: float(pair[1]),
            reverse=True,
        )
        reordered: List[Dict[str, Any]] = []
        for orig, sc in paired:
            h = copy.deepcopy(orig)
            h["distancia"] = float(sc)
            assert_hit_immutability(orig, h)
            reordered.append(h)
        return reordered


# ---------------------------------------------------------------------------
# Evaluation Metrics
# ---------------------------------------------------------------------------

def hit_matches_pages(hit: Dict[str, Any], expected_pages: Sequence[int]) -> bool:
    p_ini = int(hit["pagina_inicio"])
    p_fin = int(hit["pagina_fin"])
    return any(p_ini <= ep <= p_fin for ep in expected_pages)


def evaluate_strategy(
    questions: List[Dict[str, Any]],
    retrieve_fn: Callable[[str], List[Dict[str, Any]]],
    index_time_s: float,
) -> Dict[str, Any]:
    recall_5_hits = 0
    mrr_3_sum = 0.0
    latencies_ms: List[float] = []
    per_question: List[Dict[str, Any]] = []

    for q in questions:
        t0 = time.perf_counter()
        hits = retrieve_fn(q["query"])
        lat_ms = (time.perf_counter() - t0) * 1000.0
        latencies_ms.append(lat_ms)

        top5 = hits[:5]
        top3 = hits[:3]

        r5 = any(hit_matches_pages(h, q["expected_pages"]) for h in top5)
        if r5:
            recall_5_hits += 1

        rr3 = 0.0
        for rank, h in enumerate(top3, start=1):
            if hit_matches_pages(h, q["expected_pages"]):
                rr3 = 1.0 / rank
                break
        mrr_3_sum += rr3

        per_question.append(
            {
                "id": q["id"],
                "query": q["query"],
                "expected_pages": q["expected_pages"],
                "recall_at_5": r5,
                "mrr_at_3": rr3,
                "latency_ms": round(lat_ms, 2),
                "top5_pages": [(h["pagina_inicio"], h["pagina_fin"]) for h in top5],
            }
        )

    n = max(len(questions), 1)
    return {
        "recall_at_5": recall_5_hits / n,
        "mrr_at_3": mrr_3_sum / n,
        "avg_latency_ms": sum(latencies_ms) / n,
        "index_time_s": index_time_s,
        "num_questions": len(questions),
        "per_question": per_question,
    }


# ---------------------------------------------------------------------------
# Reporting
# ---------------------------------------------------------------------------

def print_indexing_table(rows: List[Tuple[str, int, str, float]]) -> None:
    print("\n=== Indexing Summary ===")
    header = f"{'Index / Engine':<32} | {'Chunks':>6} | {'Dim':>6} | {'Time (s)':>8}"
    print(header)
    print("-" * len(header))
    for name, n_chunks, dim_str, t_s in rows:
        print(f"{name:<32} | {n_chunks:>6} | {dim_str:>6} | {t_s:>8.3f}")


def print_main_table(rows: List[Tuple[str, Dict[str, Any]]]) -> None:
    print("\n=== Retrieval Benchmark Comparison ===")
    header = f"{'Strategy':<48} | {'Recall@5':>8} | {'MRR@3':>8} | {'Latency (ms)':>12} | {'Index (s)':>9}"
    print(header)
    print("-" * len(header))
    for name, res in rows:
        print(
            f"{name:<48} | "
            f"{res['recall_at_5'] * 100:>7.1f}% | "
            f"{res['mrr_at_3']:>8.3f} | "
            f"{res['avg_latency_ms']:>12.2f} | "
            f"{res['index_time_s']:>9.3f}"
        )


def print_diacritic_diagnostic(
    questions: List[Dict[str, Any]],
    fts_actual: IsolatedFTS5Index,
    fts_nuevo_d0: IsolatedFTS5Index,
    fts_nuevo_d2: IsolatedFTS5Index,
) -> Optional[Dict[str, Any]]:
    accented = [q for q in questions if SPANISH_DIACRITICS_RE.search(q["query"])]
    if not accented:
        print("\n=== Spanish Accent-Free Diagnostic ===")
        print("No questions with Spanish diacritics (áéíóúüñ) found; skipping.")
        return None

    stripped_qs = [
        {
            "id": q["id"],
            "query": strip_diacritics(q["query"]),
            "expected_pages": q["expected_pages"],
        }
        for q in accented
    ]

    res_actual = evaluate_strategy(
        stripped_qs, lambda q: [h for h, _ in fts_actual.search(q, 50)], fts_actual.index_time_s
    )
    res_d0 = evaluate_strategy(
        stripped_qs, lambda q: [h for h, _ in fts_nuevo_d0.search(q, 50)], fts_nuevo_d0.index_time_s
    )
    res_d2 = evaluate_strategy(
        stripped_qs, lambda q: [h for h, _ in fts_nuevo_d2.search(q, 50)], fts_nuevo_d2.index_time_s
    )

    print(f"\n=== Spanish Accent-Free Diagnostic ({len(stripped_qs)} stripped queries) ===")
    header = f"{'FTS5 Variant':<36} | {'Recall@5':>8} | {'MRR@3':>8}"
    print(header)
    print("-" * len(header))
    for label, r in (
        ("BM25 actual (d2)", res_actual),
        ("BM25 nuevo (d0 + -_. + enc x8)", res_d0),
        ("BM25 nuevo (d2 + -_. + enc x8)", res_d2),
    ):
        print(f"{label:<36} | {r['recall_at_5'] * 100:>7.1f}% | {r['mrr_at_3']:>8.3f}")

    return {
        "num_accented_queries": len(stripped_qs),
        "bm25_actual_d2": res_actual,
        "bm25_nuevo_d0": res_d0,
        "bm25_nuevo_d2": res_d2,
    }


# ---------------------------------------------------------------------------
# Synthetic Self-Test PDF & Questions
# ---------------------------------------------------------------------------

def create_synthetic_pdf_and_questions(tmp_dir: Path) -> Tuple[Path, Path]:
    pdf_path = tmp_dir / "synthetic_test.pdf"
    q_path = tmp_dir / "synthetic_questions.json"

    pages_text = [
        (
            "FISIOLOGÍA CARDÍACA\n\n"
            "El corazón humano bombea sangre oxigenada a través de la aorta hacia toda la circulación sistémica. "
            "En este párrafo se describe la función ventricular izquierda, el volumen sistólico y la presión arterial media. "
            + ("Durante la sístole ventricular las válvulas auriculoventriculares se cierran para evitar el reflujo hacia las aurículas y mantener el gasto cardíaco estable. " * 9)
        ),
        (
            "PROTOCOLO CLÍNICO COVID-19\n\n"
            "Los pacientes con COVID-19 grave presentan elevación marcada de interleucina IL-6 y ferritina sérica. "
            "El código diagnóstico correspondiente en la clasificación ICD-10 es U07.1 para infección confirmada. "
            + ("El seguimiento laboratorial de biomarcadores inflamatorios guía la terapia inmunomoduladora y el soporte hemodinámico hospitalario. " * 9)
        ),
        (
            "SISTEMA RESPIRATORIO\n\n"
            "El intercambio gaseoso ocurre en los alvéolos pulmonares mediante difusión simple a través de la membrana alveolocapilar. "
            "La ventilación mecánica protectora evita la sobredistensión y protege el parénquima pulmonar. "
            + ("El gradiente de presión parcial de oxígeno y dióxido de carbono impulsa la hematosis continua durante cada ciclo inspiratorio y espiratorio. " * 9)
        ),
    ]

    doc = fitz.open()
    for text in pages_text:
        page = doc.new_page()
        page.insert_text((72, 72), text, fontsize=11)
    doc.save(str(pdf_path))
    doc.close()

    questions = {
        "preguntas": [
            {"pregunta": "¿Qué función cumple el corazón en este párrafo?", "pagina_esperada": 1},
            {"pregunta": "¿Qué marcador se eleva en COVID-19 y cuál es su código ICD-10?", "pagina_esperada": 2},
            {"pregunta": "¿Dónde ocurre el intercambio gaseoso pulmonar?", "pagina_esperada": 3},
        ]
    }
    with open(q_path, "w", encoding="utf-8") as f:
        json.dump(questions, f, ensure_ascii=False, indent=2)

    return pdf_path, q_path


# ---------------------------------------------------------------------------
# Main Benchmark Runner
# ---------------------------------------------------------------------------

def run_benchmark(args: argparse.Namespace) -> int:
    with tempfile.TemporaryDirectory(prefix="lira_bench_rag_", ignore_cleanup_errors=True) as tmp_str:
        tmp_dir = Path(tmp_str)
        if args.self_test:
            pdf_path, q_path = create_synthetic_pdf_and_questions(tmp_dir)
            print(f"[self-test] Created synthetic PDF & questions in {tmp_dir}")
        else:
            if not args.pdf or not args.preguntas:
                print("ERROR: --pdf and --preguntas are required unless --self-test is set.", file=sys.stderr)
                return 2
            pdf_path = Path(args.pdf)
            q_path = Path(args.preguntas)

        chunks = extract_and_chunk_pdf(pdf_path)
        questions = load_questions(q_path)
        chunks_by_id = {c["chunk_id"]: c for c in chunks}
        print(f"Loaded {len(chunks)} chunks from '{pdf_path.name}' and {len(questions)} questions.")

        # 1. Build 3 isolated FTS5 indexes
        fts_actual = IsolatedFTS5Index(tmp_dir / "fts_actual.db", "actual", chunks_by_id)
        fts_nuevo_d0 = IsolatedFTS5Index(tmp_dir / "fts_nuevo_d0.db", "nuevo_d0", chunks_by_id)
        fts_nuevo_d2 = IsolatedFTS5Index(tmp_dir / "fts_nuevo_d2.db", "nuevo_d2", chunks_by_id)

        fts_map = {
            "actual": fts_actual,
            "d0": fts_nuevo_d0,
            "d2": fts_nuevo_d2,
        }
        hybrid_fts = fts_map[args.hybrid_fts]

        indexing_rows: List[Tuple[str, int, str, float]] = [
            ("FTS5 actual (d2)", len(chunks), "-", fts_actual.index_time_s),
            ("FTS5 nuevo (d0 + -_. + enc x8)", len(chunks), "-", fts_nuevo_d0.index_time_s),
            ("FTS5 nuevo (d2 + -_. + enc x8)", len(chunks), "-", fts_nuevo_d2.index_time_s),
        ]

        # 2. Build optional dense indexes
        dense_engines: List[Tuple[str, IsolatedChromaIndex]] = []

        if not args.skip_e5:
            try:
                e5 = E5SmallEmbedder(model_id=args.e5_model, onnx_file=args.e5_onnx_file)
                chroma_e5 = IsolatedChromaIndex(
                    tmp_dir / "chroma_e5",
                    sanitize_collection_name("bench_e5_small"),
                    e5,
                    chunks_by_id,
                )
                dense_engines.append(("e5-small", chroma_e5))
                indexing_rows.append(("Dense e5-small", len(chunks), str(chroma_e5.dim or "?"), chroma_e5.index_time_s))
            except Exception as exc:
                print(f"[WARN] Skipping e5-small: {exc}", file=sys.stderr)

        if not args.skip_ollama:
            ol = OllamaEmbedder(model=args.ollama_model, host=args.ollama_host)
            ok, msg = ol.check_available()
            if not ok:
                print(f"[WARN] Skipping Ollama ({args.ollama_model}): {msg}", file=sys.stderr)
            else:
                try:
                    chroma_ol = IsolatedChromaIndex(
                        tmp_dir / "chroma_ollama",
                        sanitize_collection_name(f"bench_{args.ollama_model}"),
                        ol,
                        chunks_by_id,
                    )
                    dense_engines.append((args.ollama_model, chroma_ol))
                    indexing_rows.append(
                        (f"Dense {args.ollama_model}", len(chunks), str(chroma_ol.dim or "?"), chroma_ol.index_time_s)
                    )
                except Exception as exc:
                    print(f"[WARN] Skipping Ollama ({args.ollama_model}) during indexing: {exc}", file=sys.stderr)

        # 3. Optional Cross-Encoder Reranker
        reranker: Optional[CrossEncoderReranker] = None
        if not args.skip_reranker and dense_engines:
            rr = CrossEncoderReranker(model_name=args.reranker_model)
            ok, msg = rr.check_available()
            if ok:
                reranker = rr
            else:
                print(f"[WARN] Skipping reranker: {msg}", file=sys.stderr)

        print_indexing_table(indexing_rows)

        # 4. Evaluate all 4 groups
        main_rows: List[Tuple[str, Dict[str, Any]]] = []

        # Group (1): Solo BM25
        for label, fts_idx in (
            ("BM25 actual (d2)", fts_actual),
            ("BM25 nuevo (d0 + -_. + enc x8)", fts_nuevo_d0),
            ("BM25 nuevo (d2 + -_. + enc x8)", fts_nuevo_d2),
        ):
            res = evaluate_strategy(
                questions,
                lambda q, idx=fts_idx: [h for h, _ in idx.search(q, 50)],
                fts_idx.index_time_s,
            )
            main_rows.append((label, res))

        # Groups (2), (3), (4): Per dense engine
        for eng_name, chroma_idx in dense_engines:
            # Group (2): RRF k=60 baseline (using bm25_actual)
            res_rrf60 = evaluate_strategy(
                questions,
                lambda q, c=chroma_idx: fuse_rrf(fts_actual.search(q, 50), c.search(q, 50), k=60.0, top_n=50),
                fts_actual.index_time_s + chroma_idx.index_time_s,
            )
            main_rows.append((f"[RRF k=60] BM25 actual + {eng_name}", res_rrf60))

            # Group (3): Convexo alpha=0.5, alpha=0.7, RRF k=10 (using hybrid_fts)
            res_c05 = evaluate_strategy(
                questions,
                lambda q, c=chroma_idx: fuse_convex(hybrid_fts.search(q, 50), c.search(q, 50), alpha=0.5, top_n=50),
                hybrid_fts.index_time_s + chroma_idx.index_time_s,
            )
            main_rows.append((f"[Convexo a=0.5] {args.hybrid_fts} + {eng_name}", res_c05))

            res_c07 = evaluate_strategy(
                questions,
                lambda q, c=chroma_idx: fuse_convex(hybrid_fts.search(q, 50), c.search(q, 50), alpha=0.7, top_n=50),
                hybrid_fts.index_time_s + chroma_idx.index_time_s,
            )
            main_rows.append((f"[Convexo a=0.7] {args.hybrid_fts} + {eng_name}", res_c07))

            res_rrf10 = evaluate_strategy(
                questions,
                lambda q, c=chroma_idx: fuse_rrf(hybrid_fts.search(q, 50), c.search(q, 50), k=10.0, top_n=50),
                hybrid_fts.index_time_s + chroma_idx.index_time_s,
            )
            main_rows.append((f"[RRF k=10] {args.hybrid_fts} + {eng_name}", res_rrf10))

            # Group (4): Híbrido + Reranker
            if reranker is not None:
                res_rr_05 = evaluate_strategy(
                    questions,
                    lambda q, c=chroma_idx, r=reranker: r.rerank(
                        q,
                        fuse_convex(hybrid_fts.search(q, 50), c.search(q, 50), alpha=0.5, top_n=args.rerank_top_n),
                    ),
                    hybrid_fts.index_time_s + chroma_idx.index_time_s,
                )
                main_rows.append((f"[Rerank] Convexo a=0.5 + {eng_name}", res_rr_05))

        print_main_table(main_rows)
        diag = print_diacritic_diagnostic(questions, fts_actual, fts_nuevo_d0, fts_nuevo_d2)

        if args.export_json:
            export_payload = {
                "pdf": str(pdf_path),
                "num_chunks": len(chunks),
                "num_questions": len(questions),
                "hybrid_fts": args.hybrid_fts,
                "indexing": [
                    {"name": n, "chunks": c, "dim": d, "time_s": round(t, 4)}
                    for n, c, d, t in indexing_rows
                ],
                "results": {name: res for name, res in main_rows},
                "diacritic_diagnostic": diag,
            }
            out_path = Path(args.export_json)
            out_path.parent.mkdir(parents=True, exist_ok=True)
            with open(out_path, "w", encoding="utf-8") as f:
                json.dump(export_payload, f, ensure_ascii=False, indent=2)
            print(f"\nExported JSON report to {out_path}")

        if args.self_test:
            # Verify fusion math & immutability
            sample_hits_a = [(make_hit_dict(c, -1.5), -1.5) for c in chunks]
            sample_hits_b = [(make_hit_dict(c, 0.2), 0.2) for c in chunks]
            fused_c = fuse_convex(sample_hits_a, sample_hits_b, alpha=0.5, top_n=5)
            fused_r60 = fuse_rrf(sample_hits_a, sample_hits_b, k=60.0, top_n=5)
            fused_r10 = fuse_rrf(sample_hits_a, sample_hits_b, k=10.0, top_n=5)
            assert len(fused_c) == len(chunks)
            assert len(fused_r60) == len(chunks)
            assert len(fused_r10) == len(chunks)
            for orig, _ in sample_hits_a:
                matched = next(h for h in fused_c if h["chunk_id"] == orig["chunk_id"])
                assert_hit_immutability(orig, matched)
            print("\n[self-test] All assertions passed.")

        fts_actual.close()
        fts_nuevo_d0.close()
        fts_nuevo_d2.close()

    return 0


def build_parser() -> argparse.ArgumentParser:
    p = argparse.ArgumentParser(description="Isolated RAG retrieval benchmark for LiraLoud.")
    p.add_argument("--pdf", type=str, default=None, help="Path to PDF file (optional if --self-test).")
    p.add_argument("--preguntas", type=str, default=None, help="Path to JSON file with questions & expected pages.")
    p.add_argument("--ollama-model", type=str, default="qwen3-embedding:8b", help="Ollama embedding model.")
    p.add_argument("--ollama-host", type=str, default="http://127.0.0.1:11434", help="Ollama host URL.")
    p.add_argument("--e5-model", type=str, default="intfloat/multilingual-e5-small", help="HuggingFace E5 model ID.")
    p.add_argument("--e5-onnx-file", type=str, default="onnx/model.onnx", help="ONNX file path in HF repo.")
    p.add_argument(
        "--reranker-model",
        type=str,
        default="jinaai/jina-reranker-v2-base-multilingual",
        help="FastEmbed CrossEncoder reranker model.",
    )
    p.add_argument("--rerank-top-n", type=int, default=50, help="Top-N hybrid candidates to rerank.")
    p.add_argument(
        "--hybrid-fts",
        type=str,
        choices=("d0", "d2", "actual"),
        default="d0",
        help="FTS5 variant for improved hybrid runs (default: d0).",
    )
    p.add_argument("--skip-e5", action="store_true", help="Skip local e5-small ONNX engine.")
    p.add_argument("--skip-ollama", action="store_true", help="Skip Ollama embedding engine.")
    p.add_argument("--skip-reranker", action="store_true", help="Skip Cross-Encoder reranker.")
    p.add_argument("--export-json", type=str, default=None, help="Optional path to export JSON metrics.")
    p.add_argument("--self-test", action="store_true", help="Run automated synthetic PDF self-test.")
    return p


if __name__ == "__main__":
    raise SystemExit(run_benchmark(build_parser().parse_args()))
