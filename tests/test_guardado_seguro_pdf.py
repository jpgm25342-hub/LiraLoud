import os
import tempfile
import unittest
from unittest.mock import patch

import pymupdf as fitz

from backend.core.estado_global import estado_app
from backend.core.webview_bridge import puente_webview
import backend.documento.gestor_documento_rpc  # noqa: F401
from backend.documento.guardado_seguro import (
    confirmar_guardado_pdf,
    descartar_cambios_pdf,
    limpiar_respaldo_pdf,
    tiene_cambios_sin_guardar_pdf,
)
from backend.documento.gestor_documento_edicion_rpc import (
    agregar_anotacion_freetext,
    agregar_subrayados_lote,
    cerrar_aplicacion_confirmado,
    confirmar_guardado_pdf_rpc,
    crear_figura_pdf_rpc,
    descartar_cambios_pdf_rpc,
    editar_texto_pdf,
    eliminar_elemento_pdf,
    obtener_estado_cambios_pdf,
)
from backend.documento.gestor_documento_traduccion_rpc import traducir_documento_pagina
from backend.documento.traduccion_pdf.memoria import (
    obtener_paginas_traducidas_pdf,
    registrar_pagina_traducida_pdf,
)


def _crear_pdf_prueba(ruta: str) -> bytes:
    doc = fitz.open()
    page = doc.new_page(width=595, height=842)
    page.insert_text((72, 100), "Hello world from LiraLoud.", fontsize=14, color=(0, 0, 0))
    doc.save(ruta)
    doc.close()
    with open(ruta, "rb") as fh:
        return fh.read()


class TestGuardadoSeguroPDF(unittest.TestCase):
    def setUp(self):
        self.tmpdir = tempfile.TemporaryDirectory(ignore_cleanup_errors=True)
        self.pdf_path = os.path.join(self.tmpdir.name, "doc_prueba.pdf")
        self.memoria_path = os.path.join(self.tmpdir.name, "traduccion_doc_memoria.json")
        self.bytes_originales = _crear_pdf_prueba(self.pdf_path)

        self._prev_doc = estado_app.doc
        self._prev_ruta = estado_app.ruta_pdf_actual
        estado_app.ruta_pdf_actual = self.pdf_path
        estado_app.doc = fitz.open(self.pdf_path)
        limpiar_respaldo_pdf()

    def tearDown(self):
        limpiar_respaldo_pdf()
        if estado_app.doc:
            try:
                estado_app.doc.close()
            except Exception:
                pass
        estado_app.doc = self._prev_doc
        estado_app.ruta_pdf_actual = self._prev_ruta
        self.tmpdir.cleanup()

    def test_rpcs_expuestos_en_puente_webview(self):
        esperados = (
            "obtener_estado_cambios_pdf",
            "confirmar_guardado_pdf_rpc",
            "descartar_cambios_pdf_rpc",
            "cerrar_aplicacion_confirmado",
        )
        for nombre in esperados:
            self.assertIn(nombre, puente_webview._funciones_expuestas)
            self.assertTrue(hasattr(puente_webview.api_container, nombre))

    def test_clase_a_no_marca_cambios_pendientes(self):
        res_hl = agregar_subrayados_lote(
            self.pdf_path,
            0,
            [{"x0": 70, "y0": 88, "x1": 180, "y1": 106}],
            "#ffff00",
        )
        self.assertTrue(res_hl.get("success"), res_hl)

        res_ft = agregar_anotacion_freetext(
            self.pdf_path,
            0,
            [72, 140, 220, 180],
            "Nota rápida",
            {"fuente": "helv", "tamano": 12, "color": "#000000", "negrita": False, "cursiva": False},
        )
        self.assertTrue(res_ft.get("success"), res_ft)

        estado = tiene_cambios_sin_guardar_pdf(self.pdf_path)
        self.assertFalse(estado["pendiente"])
        self.assertEqual(estado["cantidad"], 0)
        self.assertEqual(estado["tipos"], [])

    def test_clase_b_marca_tipos_y_descartar_restaura_byte_a_byte_y_memoria(self):
        registrar_pagina_traducida_pdf(
            self.pdf_path, 2, "es", origen="en", ruta_memoria=self.memoria_path
        )

        with patch("backend.documento.traduccion_pdf.memoria.RUTA_MEMORIA_TRADUCCION", self.memoria_path):
            res_txt = editar_texto_pdf(
                self.pdf_path,
                0,
                {
                    "bbox": [70, 85, 280, 115],
                    "bbox_original": [70, 85, 280, 115],
                    "texto": "Texto editado",
                    "fuente": "helv",
                    "tamano": 12,
                    "color": "#000000",
                },
            )
            self.assertTrue(res_txt.get("success"), res_txt)

            res_fig = crear_figura_pdf_rpc(
                self.pdf_path, 0, 100, 200, 200, 260, tipo="rect"
            )
            self.assertTrue(res_fig.get("success"), res_fig)

            from backend.documento.gestor_documento_edicion_rpc import obtener_elementos_pagina
            elems = obtener_elementos_pagina(self.pdf_path, 0).get("elementos") or []
            self.assertTrue(elems, "Debe existir la figura recién creada para probar eliminación")
            res_el = eliminar_elemento_pdf(self.pdf_path, 0, elems[0])
            self.assertTrue(res_el.get("success"), res_el)

            with patch(
                "backend.documento.gestor_documento_traduccion_rpc.traducir_pagina_pdf",
                return_value={"success": True, "bloques_traducidos": 1},
            ):
                res_trad = traducir_documento_pagina(1, origen="en", destino="es")
                self.assertTrue(res_trad.get("success"), res_trad)

            estado = obtener_estado_cambios_pdf()
            self.assertTrue(estado["pendiente"])
            self.assertEqual(estado["cantidad"], 4)
            self.assertEqual(estado["tipos"], ["texto", "figura", "elemento", "traduccion"])

            res_desc = descartar_cambios_pdf_rpc()
            self.assertTrue(res_desc.get("success"), res_desc)
            self.assertTrue(res_desc.get("restaurado"))

        with open(self.pdf_path, "rb") as fh:
            bytes_restaurados = fh.read()
        self.assertEqual(bytes_restaurados, self.bytes_originales)
        self.assertEqual(
            obtener_paginas_traducidas_pdf(self.pdf_path, "es", ruta_memoria=self.memoria_path),
            [2],
        )
        self.assertFalse(tiene_cambios_sin_guardar_pdf(self.pdf_path)["pendiente"])

    def test_confirmar_guardado_mantiene_cambios_y_limpia_pendiente(self):
        res_fig = crear_figura_pdf_rpc(
            self.pdf_path, 0, 100, 200, 200, 260, tipo="rect"
        )
        self.assertTrue(res_fig.get("success"), res_fig)
        self.assertTrue(tiene_cambios_sin_guardar_pdf(self.pdf_path)["pendiente"])

        res_conf = confirmar_guardado_pdf_rpc()
        self.assertTrue(res_conf.get("success"), res_conf)
        self.assertFalse(tiene_cambios_sin_guardar_pdf(self.pdf_path)["pendiente"])

        with open(self.pdf_path, "rb") as fh:
            bytes_actuales = fh.read()
        self.assertNotEqual(bytes_actuales, self.bytes_originales)
        self.assertTrue(cerrar_aplicacion_confirmado())


if __name__ == "__main__":
    unittest.main()
