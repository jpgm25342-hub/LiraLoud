import os
import tempfile
import threading
import unittest

import fitz

from backend.documento.traduccion_pdf import (
    calcular_caja_segura_bloque,
    calcular_tamano_fuente_adaptado,
    es_bloque_traducible,
    preparar_bloques_traduccion_pagina,
    traducir_pagina_pdf,
    traducir_rango_paginas_pdf,
    unir_texto_parrafo_para_traduccion,
)


def _crear_pdf_dos_columnas(ruta_pdf):
    """Crea un PDF sintético de 2 columnas con paleta de colores, estilos y número de página."""
    doc = fitz.open()
    page = doc.new_page(width=595, height=842)

    # Título azul en negrita
    page.insert_text(
        (50, 70),
        "Quarterly Research Report",
        fontname="hebo",
        fontsize=16,
        color=(0.1, 0.25, 0.65),
    )

    # Columna izquierda: párrafo multilínea con contexto (gris oscuro, 10pt)
    izq_lineas = [
        "This paragraph explains how modern",
        "neural networks process long docu-",
        "ments with full context awareness.",
    ]
    y = 120
    for linea in izq_lineas:
        page.insert_text((50, y), linea, fontname="helv", fontsize=10, color=(0.15, 0.15, 0.15))
        y += 14

    # Párrafo 2 en columna izquierda justo debajo (para probar anti-solapamiento)
    page.insert_text(
        (50, 190),
        "Second paragraph stays separated below.",
        fontname="helv",
        fontsize=10,
        color=(0.15, 0.15, 0.15),
    )

    # Columna derecha: párrafo en cursiva y color vino (para probar columnas y paleta)
    der_lineas = [
        "Right column summary describes the",
        "compact architectural layout results.",
    ]
    y = 120
    for linea in der_lineas:
        page.insert_text((320, y), linea, fontname="heit", fontsize=10, color=(0.55, 0.1, 0.15))
        y += 14

    # Número de página puro (no debe traducirse)
    page.insert_text((290, 810), "1", fontname="helv", fontsize=9, color=(0.3, 0.3, 0.3))

    doc.save(ruta_pdf)
    doc.close()


def _crear_pdf_multipagina(ruta_pdf, num_paginas=4):
    """Crea un PDF multipágina para pruebas de rango y cancelación."""
    doc = fitz.open()
    for idx in range(num_paginas):
        page = doc.new_page(width=595, height=842)
        page.insert_text(
            (60, 100),
            f"Hello world on page {idx + 1} with context.",
            fontname="helv",
            fontsize=12,
            color=(0.1, 0.1, 0.1),
        )
    doc.save(ruta_pdf)
    doc.close()


class TestContextoTraduccionPDF(unittest.TestCase):
    def test_unir_texto_parrafo_repara_guiones_y_mantiene_contexto(self):
        crudo = "This is a long docu-\nment that spans two\nlines without break.\n\nSecond paragraph."
        limpio = unir_texto_parrafo_para_traduccion(crudo)
        self.assertEqual(
            limpio,
            "This is a long document that spans two lines without break.\n\nSecond paragraph.",
        )

    def test_unir_texto_preserva_listas(self):
        crudo = "Intro line:\n- First item here\n- Second item here"
        limpio = unir_texto_parrafo_para_traduccion(crudo)
        self.assertIn("- First item here", limpio)
        self.assertIn("- Second item here", limpio)
        self.assertIn("\n- First item here", limpio)

    def test_filtrar_bloques_no_traducibles_y_zonas_excluidas(self):
        self.assertFalse(es_bloque_traducible("42", [280, 800, 300, 815], []))
        self.assertFalse(es_bloque_traducible("   ---  ", [50, 50, 100, 65], []))
        self.assertFalse(es_bloque_traducible("https://example.com", [50, 50, 200, 65], []))
        # Bloque dentro de zona excluida YOLO (ej. figura o fórmula)
        self.assertFalse(
            es_bloque_traducible("E = mc^2 formula", [100, 200, 200, 240], [[90, 190, 210, 250]])
        )
        # Bloque normal traducible
        self.assertTrue(
            es_bloque_traducible("Hello world paragraph.", [50, 100, 250, 140], [[300, 300, 500, 500]])
        )


class TestGeometriaYAdaptacionFuente(unittest.TestCase):
    def test_caja_segura_respeta_columna_yolo_y_vecinos(self):
        page_rect = fitz.Rect(0, 0, 595, 842)
        b_izq = {"id": "b1", "bbox": [50, 100, 270, 150]}
        b_abajo = {"id": "b2", "bbox": [50, 168, 270, 200]}
        b_der = {"id": "b3", "bbox": [315, 100, 540, 150]}
        layout = {"cortesV": [295.0], "zonasExcluidas": [[50, 220, 270, 350]]}

        caja = calcular_caja_segura_bloque(b_izq, [b_izq, b_abajo, b_der], page_rect, layout)
        # Nunca cruza el corte de columna (295.0)
        self.assertLess(caja.x1, 295.0)
        # Nunca se solapa con el párrafo inferior (y0=168)
        self.assertLess(caja.y1, 168.0)
        # Mantiene el bloque original cubierto
        self.assertLessEqual(caja.x0, 50.0)
        self.assertLessEqual(caja.y0, 100.0)

    def test_tamano_fuente_se_reduce_cuando_traduccion_es_mas_larga(self):
        doc = fitz.open()
        page = doc.new_page(width=595, height=842)
        try:
            from backend.documento.edicion_pdf.fuentes import resolver_fuente_completa

            fuente_info = resolver_fuente_completa(doc, page, "Helvetica", 0, texto="Texto largo")
            rect = fitz.Rect(50, 100, 200, 128)
            texto_largo = (
                "Esta traducción es considerablemente más extensa que el texto original "
                "y debe encogerse automáticamente para caber sin salirse de la caja."
            )
            tam_adaptado, cabe = calcular_tamano_fuente_adaptado(
                texto_largo, fuente_info, 12.0, rect, interlineado=1.18
            )
            self.assertLess(tam_adaptado, 12.0)
            self.assertTrue(cabe)
        finally:
            doc.close()

    def test_tamano_fuente_crece_controladamente_cuando_traduccion_es_mas_corta(self):
        doc = fitz.open()
        page = doc.new_page(width=595, height=842)
        try:
            from backend.documento.edicion_pdf.fuentes import resolver_fuente_completa

            fuente_info = resolver_fuente_completa(doc, page, "Helvetica", 0, texto="Short")
            rect = fitz.Rect(50, 100, 260, 165)
            tam_adaptado, cabe = calcular_tamano_fuente_adaptado(
                "Resumen breve.",
                fuente_info,
                10.0,
                rect,
                interlineado=1.18,
                longitud_original=95,
            )
            self.assertGreater(tam_adaptado, 10.0)
            self.assertLessEqual(tam_adaptado, 12.5)
            self.assertTrue(cabe)
        finally:
            doc.close()


class TestMotorTraduccionPDFRoundTrip(unittest.TestCase):
    def test_traduccion_pagina_dos_columnas_preserva_paleta_y_no_solapa(self):
        with tempfile.TemporaryDirectory() as tmpdir:
            ruta_pdf = os.path.join(tmpdir, "dos_col.pdf")
            _crear_pdf_dos_columnas(ruta_pdf)

            def traductor_stub(texto, origen, destino, motor):
                t = texto.strip()
                if "Quarterly Research Report" in t:
                    return "Informe Trimestral de Investigación"
                if "modern neural networks" in t:
                    return (
                        "Este párrafo explica en profundidad cómo las redes neuronales modernas "
                        "procesan documentos extensos conservando todo el contexto semántico completo."
                    )
                if "Second paragraph" in t:
                    return "El segundo párrafo permanece debajo sin colisionar."
                if "Right column" in t:
                    return "Resumen compacto."
                return t

            layout_stub = {
                "exito": True,
                "cortesV": [295.0],
                "limitesH": {"0": [0, 842], "1": [0, 842]},
                "zonasExcluidas": [],
                "detecciones_count": 3,
            }

            res = traducir_pagina_pdf(
                ruta_pdf,
                0,
                origen="en",
                destino="es",
                motor="hibrido",
                traducir_fn=traductor_stub,
                layout_fn=lambda doc, idx: layout_stub,
            )
            self.assertTrue(res["success"], res)
            self.assertGreaterEqual(res["bloques_traducidos"], 4)

            doc = fitz.open(ruta_pdf)
            try:
                page = doc[0]
                texto_final = page.get_text("text")
                # Traducciones inyectadas y originales removidos
                self.assertIn("Informe Trimestral", texto_final)
                self.assertIn("redes neuronales modernas", texto_final)
                self.assertIn("segundo párrafo permanece", texto_final)
                self.assertIn("Resumen compacto", texto_final)
                self.assertNotIn("Quarterly Research Report", texto_final)
                self.assertNotIn("Right column summary", texto_final)
                # Número de página preservado
                self.assertIn("1", texto_final)

                # Verificar geometría: columna izquierda < 295, columna derecha > 295, color del título preservado
                spans = []
                for b in page.get_text("dict").get("blocks", []):
                    for ln in b.get("lines", []):
                        for sp in ln.get("spans", []):
                            if sp.get("text", "").strip():
                                spans.append(sp)

                titulo_spans = [s for s in spans if "Informe" in s["text"]]
                self.assertTrue(titulo_spans)
                # Color azul original (r < b) preservado
                c_int = titulo_spans[0]["color"]
                r = (c_int >> 16) & 255
                b_ch = c_int & 255
                self.assertGreater(b_ch, r + 40)

                izq_spans = [s for s in spans if "redes" in s["text"] or "neuronales" in s["text"]]
                izq_p2_spans = [s for s in spans if "segundo" in s["text"] or "colisionar" in s["text"]]
                self.assertTrue(izq_spans)
                self.assertTrue(izq_p2_spans)
                for sp in izq_spans:
                    self.assertLessEqual(sp["bbox"][2], 295.0, f"Cruzó columna: {sp}")
                # Sin solape vertical entre párrafo 1 y párrafo 2 de columna izquierda
                self.assertLess(
                    max(s["bbox"][3] for s in izq_spans),
                    min(s["bbox"][1] for s in izq_p2_spans) + 1.0,
                )

                der_spans = [s for s in spans if "Resumen" in s["text"] or "compacto" in s["text"]]
                self.assertTrue(der_spans)
                for sp in der_spans:
                    self.assertGreaterEqual(sp["bbox"][0], 295.0, f"Cruzó columna: {sp}")
                # Color vino original (r > b) preservado en columna derecha
                c_der = der_spans[0]["color"]
                self.assertGreater((c_der >> 16) & 255, (c_der & 255) + 40)
            finally:
                doc.close()

    def test_traduccion_rango_y_cancelacion(self):
        with tempfile.TemporaryDirectory() as tmpdir:
            ruta_pdf = os.path.join(tmpdir, "multi.pdf")
            _crear_pdf_multipagina(ruta_pdf, num_paginas=4)

            progreso_eventos = []
            res = traducir_rango_paginas_pdf(
                ruta_pdf,
                desde_pagina=2,
                hasta_pagina=3,
                origen="en",
                destino="es",
                traducir_fn=lambda txt, o, d, m: txt.replace("Hello world", "Hola mundo"),
                layout_fn=lambda doc, idx: {"error": "sin modelo"},
                progreso_cb=lambda actual, total, pag: progreso_eventos.append((actual, total, pag)),
            )
            self.assertTrue(res["success"], res)
            self.assertEqual(res["paginas_traducidas"], 2)
            self.assertEqual(len(progreso_eventos), 2)

            doc = fitz.open(ruta_pdf)
            try:
                self.assertIn("Hello world", doc[0].get_text("text"))
                self.assertIn("Hola mundo", doc[1].get_text("text"))
                self.assertIn("Hola mundo", doc[2].get_text("text"))
                self.assertIn("Hello world", doc[3].get_text("text"))
            finally:
                doc.close()

            # Probar cancelación tras la primera página
            cancel_ev = threading.Event()
            llamadas = []

            def cb_cancel(actual, total, pag):
                llamadas.append(pag)
                cancel_ev.set()

            res_cancel = traducir_rango_paginas_pdf(
                ruta_pdf,
                desde_pagina=1,
                hasta_pagina=4,
                origen="en",
                destino="es",
                traducir_fn=lambda txt, o, d, m: txt.replace("Hello world", "Cancelado"),
                layout_fn=lambda doc, idx: {"error": "sin modelo"},
                progreso_cb=cb_cancel,
                cancel_event=cancel_ev,
            )
            self.assertTrue(res_cancel["cancelado"])
            self.assertEqual(len(llamadas), 1)


if __name__ == "__main__":
    unittest.main()
