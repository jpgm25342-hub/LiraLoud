import os
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch

import pymupdf as fitz

from backend.core.estado_global import estado_app
from backend.core.webview_bridge import puente_webview
import backend.documento.gestor_documento_rpc as gestor_documento_rpc
import backend.documento.guardado_seguro as guardado_seguro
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
    editar_figura_pdf_rpc,
    editar_texto_pdf,
    eliminar_elemento_pdf,
    obtener_elementos_pagina,
    obtener_estado_cambios_pdf,
    recortar_zona_como_imagen_rpc,
)
from backend.documento.gestor_documento_traduccion_rpc import traducir_documento_pagina
from backend.documento.traduccion_pdf.memoria import (
    obtener_paginas_traducidas_pdf,
    registrar_pagina_traducida_pdf,
)


def _crear_pdf_prueba(ruta: str, texto: str = "Hello world from LiraLoud.", con_figura: bool = False) -> bytes:
    doc = fitz.open()
    page = doc.new_page(width=595, height=842)
    page.insert_text((72, 100), texto, fontsize=14, color=(0, 0, 0))
    if con_figura:
        annot = page.add_rect_annot(fitz.Rect(100, 220, 220, 300))
        annot.set_colors(stroke=(0.8, 0.1, 0.1))
        annot.set_border(width=2)
        annot.update()
    doc.save(ruta)
    doc.close()
    with open(ruta, "rb") as fh:
        return fh.read()


class TestGuardadoSeguroPDF(unittest.TestCase):
    def setUp(self):
        self.tmpdir = tempfile.TemporaryDirectory(ignore_cleanup_errors=True)
        self.pdf_path = os.path.join(self.tmpdir.name, "doc_prueba.pdf")
        self.memoria_path = os.path.join(self.tmpdir.name, "traduccion_doc_memoria.json")
        self.journal_dir = os.path.join(self.tmpdir.name, "safe_save_journal")
        self._journal_patch = patch.object(
            guardado_seguro, "RUTA_JOURNAL_GUARDADO_SEGURO", self.journal_dir, create=True
        )
        self._journal_patch.start()
        self.bytes_originales = _crear_pdf_prueba(self.pdf_path)

        self._prev_doc = estado_app.doc
        self._prev_ruta = estado_app.ruta_pdf_actual
        estado_app.ruta_pdf_actual = self.pdf_path
        estado_app.doc = fitz.open(self.pdf_path)
        limpiar_respaldo_pdf()

    def tearDown(self):
        limpiar_respaldo_pdf()
        self._journal_patch.stop()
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

    def test_happy_path_multidocumento_escenarios_edicion_y_guardado_seguro(self):
        """Valida múltiples PDFs con pre-traducción, texto no modificable, figuras y recorte."""
        doc_trad = os.path.join(self.tmpdir.name, "doc_pre_traducir.pdf")
        doc_texto_fig = os.path.join(self.tmpdir.name, "doc_texto_fijo_figuras.pdf")
        doc_borrar_fig = os.path.join(self.tmpdir.name, "doc_borrar_figuras.pdf")

        bytes_trad_orig = _crear_pdf_prueba(doc_trad, "Original paragraph to translate.")
        bytes_texto_orig = _crear_pdf_prueba(doc_texto_fig, "Base content for fixed text.")
        bytes_borrar_orig = _crear_pdf_prueba(doc_borrar_fig, "Document with figure.", con_figura=True)

        with patch("backend.documento.traduccion_pdf.memoria.RUTA_MEMORIA_TRADUCCION", self.memoria_path):
            # 1) Doc pre-traducir (traducción in-place + edición de texto) -> Guardar confirma
            estado_app.doc.close()
            estado_app.ruta_pdf_actual = doc_trad
            estado_app.doc = fitz.open(doc_trad)

            res_ed = editar_texto_pdf(
                doc_trad,
                0,
                {
                    "bbox": [70, 85, 320, 115],
                    "bbox_original": [70, 85, 320, 115],
                    "texto": "Párrafo pre-traducido editado",
                    "fuente": "helv",
                    "tamano": 12,
                    "color": "#000000",
                },
            )
            self.assertTrue(res_ed.get("success"), res_ed)
            with patch(
                "backend.documento.gestor_documento_traduccion_rpc.traducir_pagina_pdf",
                return_value={"success": True, "bloques_traducidos": 1},
            ):
                res_tr = traducir_documento_pagina(1, origen="en", destino="es")
                self.assertTrue(res_tr.get("success"), res_tr)

            est1 = obtener_estado_cambios_pdf()
            self.assertTrue(est1["pendiente"])
            self.assertEqual(est1["tipos"], ["texto", "traduccion"])
            self.assertTrue(confirmar_guardado_pdf_rpc().get("success"))
            self.assertFalse(obtener_estado_cambios_pdf()["pendiente"])
            with open(doc_trad, "rb") as fh:
                self.assertNotEqual(fh.read(), bytes_trad_orig)

            # 2) Doc insertar texto no modificable + crear/editar figura -> Descartar restaura byte a byte
            estado_app.doc.close()
            estado_app.ruta_pdf_actual = doc_texto_fig
            estado_app.doc = fitz.open(doc_texto_fig)

            res_fijo = editar_texto_pdf(
                doc_texto_fig,
                0,
                {
                    "bbox": [72, 160, 340, 195],
                    "bbox_original": [72, 160, 340, 195],
                    "texto": "Texto incrustado no modificable",
                    "fuente": "helv",
                    "tamano": 13,
                    "color": "#111111",
                },
            )
            self.assertTrue(res_fijo.get("success"), res_fijo)
            res_fig = crear_figura_pdf_rpc(doc_texto_fig, 0, 90, 240, 210, 310, tipo="rect")
            self.assertTrue(res_fig.get("success"), res_fig)
            elems_fig = obtener_elementos_pagina(doc_texto_fig, 0).get("elementos") or []
            self.assertTrue(elems_fig)
            res_fig_ed = editar_figura_pdf_rpc(doc_texto_fig, 0, elems_fig[0], color_borde="#0055ff", grosor=3)
            self.assertTrue(res_fig_ed.get("success"), res_fig_ed)

            est2 = obtener_estado_cambios_pdf()
            self.assertTrue(est2["pendiente"])
            self.assertEqual(est2["tipos"], ["texto", "figura"])
            self.assertTrue(descartar_cambios_pdf_rpc().get("restaurado"))
            with open(doc_texto_fig, "rb") as fh:
                self.assertEqual(fh.read(), bytes_texto_orig)

            # 3) Doc borrar figura preexistente + recortar zona como imagen -> Descartar restaura
            estado_app.doc.close()
            estado_app.ruta_pdf_actual = doc_borrar_fig
            estado_app.doc = fitz.open(doc_borrar_fig)

            elems_orig = obtener_elementos_pagina(doc_borrar_fig, 0).get("elementos") or []
            self.assertTrue(elems_orig, "El PDF de entrada debe contener la figura preexistente")
            res_del = eliminar_elemento_pdf(doc_borrar_fig, 0, elems_orig[0])
            self.assertTrue(res_del.get("success"), res_del)
            res_crop = recortar_zona_como_imagen_rpc(doc_borrar_fig, 0, 60, 80, 220, 140, duplicar=False)
            self.assertTrue(res_crop.get("success"), res_crop)

            est3 = obtener_estado_cambios_pdf()
            self.assertTrue(est3["pendiente"])
            self.assertEqual(est3["cantidad"], 2)
            self.assertIn("elemento", est3["tipos"])
            self.assertTrue(descartar_cambios_pdf_rpc().get("restaurado"))
            with open(doc_borrar_fig, "rb") as fh:
                self.assertEqual(fh.read(), bytes_borrar_orig)

    def test_cierre_app_sin_confirmar_restaura_cambios_no_deseados(self):
        """Al cerrar la app sin confirmar guardado, los cambios pendientes se revierten automáticamente."""
        res_fig = crear_figura_pdf_rpc(self.pdf_path, 0, 100, 200, 220, 280, tipo="rect")
        self.assertTrue(res_fig.get("success"), res_fig)
        with open(self.pdf_path, "rb") as fh:
            self.assertNotEqual(fh.read(), self.bytes_originales)

        restaurados = guardado_seguro.restaurar_respaldos_sin_confirmar()
        self.assertEqual(restaurados, 1)
        self.assertFalse(tiene_cambios_sin_guardar_pdf(self.pdf_path)["pendiente"])
        with open(self.pdf_path, "rb") as fh:
            self.assertEqual(fh.read(), self.bytes_originales)

    def test_apagon_pc_crash_duro_recupera_multiples_documentos_al_reiniciar(self):
        """Simula apagón repentino (os._exit) tras editar varios PDFs y valida recuperación al reiniciar."""
        doc_a = os.path.join(self.tmpdir.name, "crash_pre_traducir.pdf")
        doc_b = os.path.join(self.tmpdir.name, "crash_texto_no_modificable.pdf")
        doc_c = os.path.join(self.tmpdir.name, "crash_borrar_figura.pdf")

        bytes_a = _crear_pdf_prueba(doc_a, "Paragraph before power outage.")
        bytes_b = _crear_pdf_prueba(doc_b, "Original clean PDF.")
        bytes_c = _crear_pdf_prueba(doc_c, "PDF with figure to delete.", con_figura=True)
        registrar_pagina_traducida_pdf(doc_a, 1, "es", origen="en", ruta_memoria=self.memoria_path)

        script = (
            "import os\n"
            "import pymupdf as fitz\n"
            "from unittest.mock import patch\n"
            "import backend.documento.guardado_seguro as gs\n"
            "from backend.core.estado_global import estado_app\n"
            "from backend.documento.gestor_documento_edicion_rpc import (\n"
            "    crear_figura_pdf_rpc, editar_texto_pdf, eliminar_elemento_pdf, obtener_elementos_pagina\n"
            ")\n"
            "from backend.documento.gestor_documento_traduccion_rpc import traducir_documento_pagina\n"
            f"gs.RUTA_JOURNAL_GUARDADO_SEGURO = {self.journal_dir!r}\n"
            f"mem = {self.memoria_path!r}\n"
            f"doc_a, doc_b, doc_c = {doc_a!r}, {doc_b!r}, {doc_c!r}\n"
            "with patch('backend.documento.traduccion_pdf.memoria.RUTA_MEMORIA_TRADUCCION', mem):\n"
            "    estado_app.ruta_pdf_actual = doc_a\n"
            "    estado_app.doc = fitz.open(doc_a)\n"
            "    with patch('backend.documento.gestor_documento_traduccion_rpc.traducir_pagina_pdf', return_value={'success': True, 'bloques_traducidos': 1}):\n"
            "        traducir_documento_pagina(2, origen='en', destino='es')\n"
            "    editar_texto_pdf(doc_a, 0, {'bbox': [70, 85, 300, 115], 'bbox_original': [70, 85, 300, 115], 'texto': 'Traducido sin guardar', 'fuente': 'helv', 'tamano': 12, 'color': '#000000'})\n"
            "    estado_app.doc.close()\n"
            "    estado_app.ruta_pdf_actual = doc_b\n"
            "    estado_app.doc = fitz.open(doc_b)\n"
            "    editar_texto_pdf(doc_b, 0, {'bbox': [72, 180, 320, 215], 'bbox_original': [72, 180, 320, 215], 'texto': 'Texto no modificable no guardado', 'fuente': 'helv', 'tamano': 12, 'color': '#000000'})\n"
            "    crear_figura_pdf_rpc(doc_b, 0, 100, 250, 220, 320, tipo='rect')\n"
            "    estado_app.doc.close()\n"
            "    estado_app.ruta_pdf_actual = doc_c\n"
            "    estado_app.doc = fitz.open(doc_c)\n"
            "    elems = obtener_elementos_pagina(doc_c, 0).get('elementos') or []\n"
            "    eliminar_elemento_pdf(doc_c, 0, elems[0])\n"
            "    os._exit(9)\n"
        )
        proc = subprocess.run([sys.executable, "-c", script], cwd=os.getcwd(), capture_output=True, text=True)
        self.assertEqual(proc.returncode, 9, f"El subproceso debía simular corte brusco: {proc.stderr}")

        # Antes de recuperar al reiniciar, los 3 archivos tenían cambios no confirmados escritos en disco
        for ruta, orig in ((doc_a, bytes_a), (doc_b, bytes_b), (doc_c, bytes_c)):
            with open(ruta, "rb") as fh:
                self.assertNotEqual(fh.read(), orig, f"{ruta} debía estar alterado tras el apagón simulado")

        # Al reiniciar LiraLoud, la recuperación del journal restaura los 3 PDFs byte a byte + memoria
        recuperados = guardado_seguro.recuperar_respaldos_pendientes_en_disco()
        self.assertEqual(recuperados, 3)

        for ruta, orig in ((doc_a, bytes_a), (doc_b, bytes_b), (doc_c, bytes_c)):
            with open(ruta, "rb") as fh:
                self.assertEqual(fh.read(), orig, f"{ruta} debe restaurarse byte a byte tras reinicio")

        self.assertEqual(
            obtener_paginas_traducidas_pdf(doc_a, "es", ruta_memoria=self.memoria_path),
            [1],
        )

    def test_seleccionar_archivo_cancelado_no_cierra_documento_actual(self):
        """Cancelar el diálogo nativo de abrir archivo no debe cerrar ni romper estado_app.doc."""
        with patch.object(gestor_documento_rpc, "_dialogo_archivo_nativo", return_value=None):
            res = gestor_documento_rpc.seleccionar_archivo()
        self.assertIsNone(res)
        self.assertIsNotNone(estado_app.doc)
        self.assertFalse(getattr(estado_app.doc, "is_closed", True))
        self.assertEqual(estado_app.ruta_pdf_actual, self.pdf_path)


if __name__ == "__main__":
    unittest.main()
