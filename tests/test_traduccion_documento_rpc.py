import os
import tempfile
import threading
import unittest
from unittest.mock import patch

import fitz

from backend.core.estado_global import estado_app
from backend.documento.gestor_documento_traduccion_rpc import (
    cancelar_traduccion_documento,
    formatear_eta_traduccion,
    iniciar_traduccion_documento_batch,
    obtener_memoria_traduccion_pdf,
    traducir_documento_pagina,
)


def _crear_pdf_prueba(ruta_pdf, paginas=3):
    doc = fitz.open()
    for idx in range(paginas):
        page = doc.new_page(width=595, height=842)
        page.insert_text(
            (60, 100),
            f"Sample paragraph on page {idx + 1} for RPC translation.",
            fontname="helv",
            fontsize=11,
            color=(0.1, 0.1, 0.1),
        )
    doc.save(ruta_pdf)
    doc.close()


class TestGestorDocumentoTraduccionRPC(unittest.TestCase):
    def setUp(self):
        self._prev_doc = estado_app.doc
        self._prev_ruta = estado_app.ruta_pdf_actual
        estado_app.doc = None
        estado_app.ruta_pdf_actual = ""

    def tearDown(self):
        if estado_app.doc is not None and not getattr(estado_app.doc, "is_closed", False):
            try:
                estado_app.doc.close()
            except Exception:
                pass
        estado_app.doc = self._prev_doc
        estado_app.ruta_pdf_actual = self._prev_ruta

    def test_formatear_eta_traduccion(self):
        self.assertEqual(formatear_eta_traduccion(0, 1.5), "Finalizando...")
        self.assertEqual(formatear_eta_traduccion(5, 2.0), "~10s")
        self.assertEqual(formatear_eta_traduccion(65, 2.0), "~2m 10s")
        self.assertEqual(formatear_eta_traduccion(3660, 1.0), "~1h 1m")

    def test_traducir_documento_pagina_valida_errores(self):
        res_sin_doc = traducir_documento_pagina(1, "en", "es", "hibrido")
        self.assertFalse(res_sin_doc["success"])

        with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as tmpdir:
            ruta = os.path.join(tmpdir, "doc.pdf")
            _crear_pdf_prueba(ruta, paginas=1)
            estado_app.ruta_pdf_actual = ruta
            estado_app.doc = fitz.open(ruta)

            res_igual = traducir_documento_pagina(1, "es", "es", "hibrido")
            self.assertFalse(res_igual["success"])

    def test_traducir_documento_pagina_muta_pdf_y_registra_undo(self):
        with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as tmpdir:
            ruta = os.path.join(tmpdir, "doc.pdf")
            _crear_pdf_prueba(ruta, paginas=2)
            estado_app.ruta_pdf_actual = ruta
            estado_app.doc = fitz.open(ruta)

            with (
                patch(
                    "backend.documento.traduccion_pdf.motor._traducir_bloque_texto",
                    side_effect=lambda txt, o, d, m, traducir_fn=None: txt.replace(
                        "Sample paragraph", "Párrafo de prueba"
                    ),
                ),
                patch(
                    "backend.documento.traduccion_pdf.contexto.obtener_layout_pagina_seguro",
                    return_value={"exito": False, "cortesV": [], "zonasExcluidas": []},
                ),
            ):
                res = traducir_documento_pagina(1, "en", "es", "hibrido")

            self.assertTrue(res["success"], res)
            self.assertEqual(res["pagina"], 1)
            self.assertGreaterEqual(res["bloques_traducidos"], 1)
            self.assertTrue(res.get("puede_deshacer", False))
            self.assertIn("Párrafo de prueba", estado_app.doc[0].get_text("text"))
            self.assertIn("Sample paragraph", estado_app.doc[1].get_text("text"))

    def test_batch_rango_emite_progreso_y_finaliza(self):
        with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as tmpdir:
            ruta = os.path.join(tmpdir, "batch.pdf")
            _crear_pdf_prueba(ruta, paginas=3)
            estado_app.ruta_pdf_actual = ruta
            estado_app.doc = fitz.open(ruta)

            progreso_calls = []
            fin_event = threading.Event()
            fin_result = []

            class DummyEel:
                def actualizar_progreso_traduccion_doc(self, actual, total, pct, eta, pag):
                    def _run():
                        progreso_calls.append((actual, total, pct, eta, pag))
                    return _run

                def finalizar_traduccion_documento(self, ok, paginas_ok, err):
                    def _run():
                        fin_result.append((ok, paginas_ok, err))
                        fin_event.set()
                    return _run

            with (
                patch("backend.documento.gestor_documento_traduccion_rpc.eel", DummyEel()),
                patch(
                    "backend.documento.traduccion_pdf.motor._traducir_bloque_texto",
                    side_effect=lambda txt, o, d, m, traducir_fn=None: txt.replace(
                        "Sample paragraph", "Texto traducido"
                    ),
                ),
                patch(
                    "backend.documento.traduccion_pdf.contexto.obtener_layout_pagina_seguro",
                    return_value={"exito": False, "cortesV": [], "zonasExcluidas": []},
                ),
            ):
                inicio = iniciar_traduccion_documento_batch("rango", "en", "es", "hibrido", desde=2, hasta=3)
                self.assertTrue(inicio["success"], inicio)
                self.assertTrue(fin_event.wait(timeout=15), "El hilo batch no finalizó a tiempo")

            self.assertEqual(len(progreso_calls), 2)
            self.assertEqual(fin_result[0][0], True)
            self.assertEqual(fin_result[0][1], 2)
            self.assertIn("Sample paragraph", estado_app.doc[0].get_text("text"))
            self.assertIn("Texto traducido", estado_app.doc[1].get_text("text"))
            self.assertIn("Texto traducido", estado_app.doc[2].get_text("text"))

    def test_cancelar_traduccion_documento_retorna_true(self):
        self.assertTrue(cancelar_traduccion_documento())

    def test_rpcs_expuestos_en_puente_webview(self):
        import backend.documento.gestor_documento_rpc  # noqa: F401
        from backend.core.webview_bridge import puente_webview

        for nombre in (
            "traducir_documento_pagina",
            "iniciar_traduccion_documento_batch",
            "cancelar_traduccion_documento",
            "obtener_memoria_traduccion_pdf",
        ):
            self.assertIn(nombre, puente_webview._funciones_expuestas)
            self.assertTrue(callable(getattr(puente_webview.api_container, nombre, None)))

    def test_memoria_skip_forzar_y_obtener_memoria_rpc(self):
        with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as tmpdir:
            ruta = os.path.join(tmpdir, "doc.pdf")
            ruta_mem = os.path.join(tmpdir, "traduccion_doc_memoria.json")
            _crear_pdf_prueba(ruta, paginas=2)
            estado_app.ruta_pdf_actual = ruta
            estado_app.doc = fitz.open(ruta)

            llamadas = []

            def _fake_traducir(txt, o, d, m, traducir_fn=None):
                llamadas.append(txt)
                return txt.replace("Sample paragraph", "Párrafo traducido")

            with (
                patch("backend.documento.traduccion_pdf.memoria.RUTA_MEMORIA_TRADUCCION", ruta_mem),
                patch("backend.documento.traduccion_pdf.motor._traducir_bloque_texto", side_effect=_fake_traducir),
            ):
                res_mem_vacia = obtener_memoria_traduccion_pdf("es")
                self.assertTrue(res_mem_vacia["success"])
                self.assertEqual(res_mem_vacia["paginas"], [])

                res1 = traducir_documento_pagina(1, "en", "es", "hibrido", forzar=False)
                self.assertTrue(res1["success"])
                self.assertFalse(res1.get("omitida_por_memoria", False))
                self.assertGreater(len(llamadas), 0)
                llamadas_antes_skip = len(llamadas)

                # Segunda llamada con forzar=False debe omitirse por memoria sin re-traducir
                res_skip = traducir_documento_pagina(1, "en", "es", "hibrido", forzar=False)
                self.assertTrue(res_skip["success"])
                self.assertTrue(res_skip.get("ya_traducida"))
                self.assertTrue(res_skip.get("omitida_por_memoria"))
                self.assertEqual(len(llamadas), llamadas_antes_skip)

                # Con forzar=True debe volver a traducir
                res_forzar = traducir_documento_pagina(1, "en", "es", "hibrido", forzar=True)
                self.assertTrue(res_forzar["success"])
                self.assertFalse(res_forzar.get("omitida_por_memoria", False))
                self.assertGreater(len(llamadas), llamadas_antes_skip)

                res_mem = obtener_memoria_traduccion_pdf("es")
                self.assertTrue(res_mem["success"])
                self.assertEqual(res_mem["paginas"], [1])


if __name__ == "__main__":
    unittest.main()
