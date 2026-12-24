import os
import sqlite3
import tempfile
import unittest
from unittest.mock import MagicMock, patch

from backend.ia.fts_store import LiraFTSStore
from backend.ia.rag_module.embeddings_local import LocalOnnxE5Embedder
from backend.ia.rag_module.nucleo import LiraRAG
from backend.ia.rag_module.reranker import CrossEncoderReranker


class TestRAGRecuperacionBackend(unittest.TestCase):
    def setUp(self):
        self.tmp_dir = tempfile.TemporaryDirectory(ignore_cleanup_errors=True)
        self.db_dir = os.path.join(self.tmp_dir.name, "lira_db")
        p = patch.object(LiraRAG, "_cargar_ajustes_guardados", return_value=None)
        p.start()
        self.addCleanup(p.stop)

    def tearDown(self):
        self.tmp_dir.cleanup()

    def test_1_fts5_diacritics_y_tokenchars_codigos(self):
        db_path = os.path.join(self.tmp_dir.name, "fts_test.sqlite")
        store = LiraFTSStore(db_path)
        chunks = [
            {
                "chunk_idx": 0,
                "pagina_inicio": 1,
                "pagina_fin": 1,
                "texto_puro": "El corazón humano responde a IL-6 y al código 010.000.5335.00 en pacientes COVID-19 hospitalizados.",
                "texto_por_pagina": {"1": "El corazón humano responde a IL-6 y al código 010.000.5335.00 en pacientes COVID-19 hospitalizados."},
            }
        ]
        store.guardar_documento("doc1.pdf", chunks, total_paginas=1)

        # Diacríticos: corazon -> corazón
        hits_acentos = store.buscar_bm25("doc1.pdf", "corazon", top_k=5)
        self.assertEqual(len(hits_acentos), 1)

        # Códigos técnicos y numéricos con '.', '-'
        for consulta in ("010.000.5335.00", "COVID-19", "IL-6"):
            hits = store.buscar_bm25("doc1.pdf", consulta, top_k=5)
            self.assertEqual(len(hits), 1, f"Fallo buscando '{consulta}'")

    def test_2_migracion_automatica_fts5_preserva_chunks(self):
        db_path = os.path.join(self.tmp_dir.name, "fts_legacy.sqlite")
        conn = sqlite3.connect(db_path)
        with conn:
            conn.execute(
                """
                CREATE TABLE chunks (
                    chunk_id TEXT PRIMARY KEY,
                    doc_id TEXT NOT NULL,
                    chunk_idx INTEGER NOT NULL,
                    pagina_inicio INTEGER NOT NULL,
                    pagina_fin INTEGER NOT NULL,
                    texto_crudo TEXT NOT NULL,
                    texto_por_pagina_json TEXT NOT NULL,
                    chars INTEGER NOT NULL,
                    total_paginas INTEGER NOT NULL,
                    updated_at REAL NOT NULL
                )
                """
            )
            conn.execute(
                """
                CREATE VIRTUAL TABLE chunks_fts USING fts5(
                    chunk_id UNINDEXED,
                    doc_id UNINDEXED,
                    texto_crudo,
                    tokenize='unicode61 remove_diacritics 2'
                )
                """
            )
            conn.execute(
                """
                INSERT INTO chunks VALUES (
                    'legacy.pdf_c0', 'legacy.pdf', 0, 1, 1,
                    'Protocolo ICD-10 y código 010.000.5335.00',
                    '{"1": "Protocolo ICD-10 y código 010.000.5335.00"}',
                    40, 1, 1000.0
                )
                """
            )
            conn.execute(
                "INSERT INTO chunks_fts VALUES ('legacy.pdf_c0', 'legacy.pdf', 'Protocolo ICD-10 y código 010.000.5335.00')"
            )
        conn.close()

        # Al instanciar LiraFTSStore debe migrar chunks_fts sin perder filas de chunks
        store = LiraFTSStore(db_path)
        self.assertEqual(store.contar_chunks("legacy.pdf"), 1)
        hits = store.buscar_bm25("legacy.pdf", "010.000.5335.00", top_k=5)
        self.assertEqual(len(hits), 1)
        self.assertEqual(hits[0]["chunk_id"], "legacy.pdf_c0")

    def test_3_e5_prefijos_y_separacion_colecciones_chroma(self):
        self.assertEqual(
            LocalOnnxE5Embedder._formatear_texto("hola mundo", tipo="passage"),
            "passage: hola mundo",
        )
        self.assertEqual(
            LocalOnnxE5Embedder._formatear_texto("hola mundo", tipo="query"),
            "query: hola mundo",
        )

        rag = LiraRAG(db_path=self.db_dir)
        self.assertEqual(rag.embed_motor, "onnx_e5_small")
        self.assertEqual(rag.collection_name, "lira_docs_e5_small")

        res = rag.configurar_recuperacion(
            embed_motor="ollama",
            embed_model="qwen3-embedding:8b",
        )
        self.assertTrue(res["exito"])
        self.assertEqual(rag.collection_name, "lira_docs_ollama_qwen3_embedding_8b")

        rag.configurar_recuperacion(embed_motor="onnx_e5_small")
        self.assertEqual(rag.collection_name, "lira_docs_e5_small")

    def test_4_modo_bm25_only_omite_chromadb_y_mantiene_formato(self):
        rag = LiraRAG(db_path=self.db_dir)
        rag.configurar_recuperacion(embed_motor="bm25_only")

        with patch.object(rag, "_inicializar_chromadb") as mock_chroma:
            res_ing = rag.ingestar_documento(
                "doc_bm25.pdf",
                [{"pagina": 1, "texto": "Análisis clínico de hipertensión arterial."}],
            )
            self.assertTrue(res_ing["exito"])
            self.assertEqual(res_ing["modo_indice"], "fts_bm25")
            mock_chroma.assert_not_called()

            hits = rag._recuperar_fragmentos_hibrido("doc_bm25.pdf", "hipertensión", top_k=5)
            self.assertEqual(len(hits), 1)
            for clave in (
                "chunk_id",
                "chunk_idx",
                "pagina_inicio",
                "pagina_fin",
                "texto",
                "texto_puro",
                "texto_por_pagina",
                "metadata",
                "distancia",
                "bm25_rank",
                "vec_rank",
                "rrf_score",
            ):
                self.assertIn(clave, hits[0])

    def test_5_rrf_k10_y_fallback_embedder_no_disponible(self):
        rag = LiraRAG(db_path=self.db_dir)
        self.assertEqual(rag.rrf_k, 10.0)

        # Simular embedder no disponible -> fallback limpio a bm25_only
        rag.local_embedder.embed = MagicMock(return_value=None)
        res_ing = rag.ingestar_documento(
            "doc_rrf.pdf",
            [{"pagina": 1, "texto": "Estudio sobre diabetes mellitus tipo 2."}],
        )
        self.assertTrue(res_ing["exito"])
        self.assertEqual(res_ing["modo_indice"], "fts_bm25")

        hits = rag._recuperar_fragmentos_hibrido("doc_rrf.pdf", "diabetes", top_k=5)
        self.assertEqual(len(hits), 1)
        self.assertAlmostEqual(hits[0]["rrf_score"], 1.0 / (10.0 + 1.0), places=6)

    def test_6_reranker_desactivado_por_defecto_y_top20_inmutable(self):
        reranker_default = CrossEncoderReranker()
        self.assertFalse(reranker_default.enabled)

        candidatos = [
            {
                "chunk_id": f"doc_c{i}",
                "chunk_idx": i,
                "pagina_inicio": 1,
                "pagina_fin": 1,
                "texto": f"[Pág. 1]\nTexto {i}",
                "texto_puro": f"Texto {i}",
                "texto_por_pagina": {"1": f"Texto {i}"},
                "metadata": {"doc_id": "doc"},
                "distancia": 0.1 * i,
            }
            for i in range(25)
        ]

        # Desactivado: retorna [:top_k] intacto
        res_off = reranker_default.rerank("consulta", candidatos, top_k=5)
        self.assertEqual([c["chunk_id"] for c in res_off], [f"doc_c{i}" for i in range(5)])

        # Activado con modelo mockeado: solo evalúa top-20 y no muta campos
        reranker_on = CrossEncoderReranker(enabled=True)
        mock_model = MagicMock()
        # Dar mayor puntaje al índice 19 (el último de los top-20)
        mock_model.rerank.side_effect = lambda q, docs: [float(idx) for idx in range(len(docs))]
        reranker_on._inicializado = True
        reranker_on._model = mock_model

        res_on = reranker_on.rerank("consulta", candidatos, top_k=3, max_candidatos=50)
        self.assertEqual(len(mock_model.rerank.call_args[0][1]), 20)
        self.assertEqual(res_on[0]["chunk_id"], "doc_c19")
        self.assertEqual(res_on[0]["texto_puro"], "Texto 19")
        self.assertEqual(res_on[0]["texto_por_pagina"], {"1": "Texto 19"})
        self.assertEqual(res_on[0]["pagina_inicio"], 1)
        self.assertEqual(res_on[0]["pagina_fin"], 1)

    def test_7_rag_rpc_y_verificar_estado_ia_modelos_embed(self):
        from backend.core.webview_bridge import puente_webview
        import backend.estudio.servicios_rpc.rag_rpc as rag_rpc  # noqa: F401

        self.assertTrue(hasattr(puente_webview.api_container, "rag_configurar_recuperacion"))

        rag = LiraRAG(db_path=self.db_dir)
        mock_ollama = MagicMock()
        mock_ollama.list.return_value = {
            "models": [
                {"name": "gemma4:12b"},
                {"name": "qwen3-embedding:8b"},
                {"name": "llama3.2:latest"},
                {"name": "bge-m3:latest"},
            ]
        }
        rag.client_ollama = mock_ollama
        estado = rag.verificar_estado_ia()
        self.assertEqual(estado["embed_motor"], "onnx_e5_small")
        self.assertFalse(estado["reranker_activo"])
        self.assertEqual(
            estado["modelos_ollama_embed"][:2],
            ["qwen3-embedding:8b", "bge-m3:latest"],
        )


if __name__ == "__main__":
    unittest.main()
