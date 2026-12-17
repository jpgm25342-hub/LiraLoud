import os
import tempfile
import threading
import unittest

import fitz

from backend.documento.traduccion_pdf import (
    calcular_caja_segura_bloque,
    calcular_tamano_fuente_adaptado,
    es_bloque_traducible,
    esta_pagina_traducida_pdf,
    extraer_cortes_x_para_bbox,
    obtener_paginas_traducidas_pdf,
    preparar_bloques_traduccion_pagina,
    registrar_pagina_traducida_pdf,
    registrar_paginas_traducidas_pdf,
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

    def test_cortes_v_formato_dict_yolo_y_banda_vertical(self):
        page_rect = fitz.Rect(0, 0, 595, 842)
        cortes_yolo = [{"x": 307, "yMin": 254.1, "yMax": 691.8}]
        b_titulo_arriba = {"id": "t1", "bbox": [79, 120, 520, 158]}
        b_col_izq = {"id": "c1", "bbox": [80, 400, 295, 498]}
        b_col_der = {"id": "c2", "bbox": [338, 400, 535, 510]}
        layout = {"cortesV": cortes_yolo, "zonasExcluidas": []}

        # Arriba de yMin el corte no aplica al bloque de ancho completo
        self.assertEqual(extraer_cortes_x_para_bbox(cortes_yolo, b_titulo_arriba["bbox"]), [])
        # Dentro de [yMin, yMax] sí aplica x=307
        self.assertEqual(extraer_cortes_x_para_bbox(cortes_yolo, b_col_izq["bbox"]), [307.0])

        caja_izq = calcular_caja_segura_bloque(b_col_izq, [b_titulo_arriba, b_col_izq, b_col_der], page_rect, layout)
        caja_der = calcular_caja_segura_bloque(b_col_der, [b_titulo_arriba, b_col_izq, b_col_der], page_rect, layout)
        self.assertLess(caja_izq.x1, 307.0)
        self.assertGreater(caja_der.x0, 307.0)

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

    def test_caja_segura_no_invade_margen_derecho_ni_corte_columna(self):
        page_rect = fitz.Rect(0, 0, 595, 842)
        b_der = {"id": "b_der", "bbox": [320, 100, 540, 160]}
        caja = calcular_caja_segura_bloque(b_der, [b_der], page_rect, {"cortesV": [300.0]})
        # No debe expandirse +24pt hacia el borde derecho de la hoja
        self.assertLessEqual(caja.x1, 544.0)
        self.assertGreaterEqual(caja.x0, 304.0)

    def test_ajuste_compacta_interlineado_antes_de_achicar_fuente(self):
        from backend.documento.traduccion_pdf.geometria import calcular_ajuste_texto_adaptado
        from backend.documento.edicion_pdf.fuentes import resolver_fuente_completa

        doc = fitz.open()
        page = doc.new_page(width=595, height=842)
        try:
            fuente_info = resolver_fuente_completa(doc, page, "Helvetica", 0, texto="Texto")
            texto = "Uno dos tres cuatro cinco seis siete ocho nueve diez once doce trece catorce."
            # 3 líneas a 10pt: con interlineado 1.25 requiere (2*1.25+1.12)*10 = 36.2pt;
            # con interlineado 1.13 requiere (2*1.13+1.12)*10 = 33.8pt -> cabe en 34pt sin achicar fuente
            rect = fitz.Rect(50, 100, 200, 134)
            tam, inter, cabe = calcular_ajuste_texto_adaptado(
                texto, fuente_info, 10.0, rect, interlineado=1.25
            )
            self.assertTrue(cabe)
            self.assertEqual(tam, 10.0)
            self.assertLess(inter, 1.25)
        finally:
            doc.close()

    def test_extraer_texto_traduccion_decodifica_entidades_html(self):
        from backend.documento.traduccion_pdf.motor import _extraer_texto_traduccion

        self.assertEqual(
            _extraer_texto_traduccion({"exito": True, "texto_traducido": "Taylor &amp; Francis (&lt; 120 ms)"}),
            "Taylor & Francis (< 120 ms)",
        )
        self.assertEqual(
            _extraer_texto_traduccion("Clínica &amp; Fonética"),
            "Clínica & Fonética",
        )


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

    def test_happy_path_real_multicolumna_yolo_y_traductor_sin_artefactos(self):
        """Happy path real: PDF multicolumna + DocLayout-YOLO real + traductor real, sin artefactos ni solapes."""
        with tempfile.TemporaryDirectory() as tmpdir:
            ruta_pdf = os.path.join(tmpdir, "happy_multicolumna.pdf")
            doc = fitz.open()
            page = doc.new_page(width=595, height=842)

            # Título de ancho completo
            page.insert_text(
                (55, 72),
                "Modern Software Architecture Guide",
                fontname="hebo",
                fontsize=17,
                color=(0.12, 0.24, 0.55),
            )
            # Columna 1 (izquierda) - Párrafo A y Párrafo B
            for i, ln in enumerate([
                "Good software design separates each",
                "responsibility into clear and small",
                "modules that are easy to maintain.",
            ]):
                page.insert_text((55, 130 + i * 14), ln, fontname="helv", fontsize=10, color=(0.15, 0.15, 0.15))

            for i, ln in enumerate([
                "Automated tests verify that every",
                "change preserves existing behavior.",
            ]):
                page.insert_text((55, 210 + i * 14), ln, fontname="helv", fontsize=10, color=(0.15, 0.15, 0.15))

            # Columna 2 (derecha) - Párrafo C y Párrafo D
            for i, ln in enumerate([
                "Distributed systems require careful",
                "error handling and clear boundaries",
                "between independent components.",
            ]):
                page.insert_text((320, 130 + i * 14), ln, fontname="helv", fontsize=10, color=(0.45, 0.12, 0.18))

            for i, ln in enumerate([
                "Clear documentation helps new",
                "engineers understand the system.",
            ]):
                page.insert_text((320, 210 + i * 14), ln, fontname="helv", fontsize=10, color=(0.45, 0.12, 0.18))

            doc.save(ruta_pdf)
            doc.close()

            # Ejecutar el pipeline REAL (sin mock de layout_fn ni traducir_fn)
            res = traducir_pagina_pdf(ruta_pdf, 0, origen="en", destino="es", motor="hibrido")
            self.assertTrue(res["success"], res)
            self.assertGreaterEqual(res["bloques_traducidos"], 4)

            doc_out = fitz.open(ruta_pdf)
            try:
                page_out = doc_out[0]
                texto_out = page_out.get_text("text")
                # Debe producir texto real traducido al español y eliminar el inglés original
                texto_low = texto_out.lower()
                self.assertIn("arquitectura", texto_low)
                self.assertIn("diseño", texto_low)
                self.assertIn("pruebas", texto_low)
                self.assertIn("sistemas distribuidos", texto_low)
                self.assertIn("documentación", texto_low)
                self.assertNotIn("Good software design separates", texto_out)
                self.assertNotIn("Distributed systems require careful", texto_out)
                self.assertNotIn("Clear documentation helps", texto_out)
                # Cero artefactos de dict/JSON, metadatos o caracteres de control
                for artefacto in ("traducido", "texto_traducido", "motor_usado", "origen_detectado", "exito", "{", "}", "\ufffd"):
                    self.assertNotIn(artefacto, texto_out, f"Artefacto '{artefacto}' encontrado en PDF: {texto_out}")
                for ch in texto_out:
                    if ord(ch) < 32 and ch not in ("\n", "\r", "\t"):
                        self.fail(f"Artefacto de control detectado en salida PDF: {repr(ch)}")

                # Verificar que los bloques de columna izquierda y derecha no cruzan x=300,
                # mantienen tamaños legibles y preservan paleta de colores
                spans_titulo = []
                spans_col_izq = []
                spans_col_der = []
                for b in page_out.get_text("dict").get("blocks", []):
                    for ln in b.get("lines", []):
                        for sp in ln.get("spans", []):
                            txt = sp.get("text", "").strip()
                            if not txt:
                                continue
                            if sp["bbox"][1] < 100:
                                spans_titulo.append(sp)
                            elif sp["bbox"][0] < 290:
                                spans_col_izq.append(sp)
                            else:
                                spans_col_der.append(sp)

                self.assertTrue(spans_titulo, f"Sin título traducido: {texto_out}")
                self.assertGreaterEqual(spans_titulo[0]["size"], 12.0, f"Título encogido de más: {spans_titulo[0]}")
                self.assertTrue(spans_col_izq, f"Sin texto en columna izquierda: {texto_out}")
                self.assertTrue(spans_col_der, f"Sin texto en columna derecha: {texto_out}")
                for sp in spans_col_izq:
                    self.assertLessEqual(sp["bbox"][2], 312.0, f"Columna izquierda invadió derecha: {sp}")
                    self.assertGreaterEqual(sp["size"], 7.5, f"Texto columna izquierda demasiado chico: {sp}")
                for sp in spans_col_der:
                    self.assertGreaterEqual(sp["bbox"][0], 300.0, f"Columna derecha invadió izquierda: {sp}")
                    self.assertGreaterEqual(sp["size"], 7.5, f"Texto columna derecha demasiado chico: {sp}")
            finally:
                doc_out.close()


class TestMemoriaTraduccionPDF(unittest.TestCase):
    def test_memoria_persiste_deduplica_y_aisla_por_idioma(self):
        with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as tmpdir:
            ruta_mem = os.path.join(tmpdir, "memoria.json")
            ruta_pdf = os.path.join(tmpdir, "Libro.pdf")

            self.assertEqual(obtener_paginas_traducidas_pdf(ruta_pdf, "es", ruta_memoria=ruta_mem), [])
            self.assertFalse(esta_pagina_traducida_pdf(ruta_pdf, 1, "es", ruta_memoria=ruta_mem))

            pags_es = registrar_paginas_traducidas_pdf(
                ruta_pdf, [3, 1, 3, 2, 0, -1], "ES", origen="en", ruta_memoria=ruta_mem
            )
            self.assertEqual(pags_es, [1, 2, 3])

            pags_es_extra = registrar_pagina_traducida_pdf(ruta_pdf, 5, " es ", origen="en", ruta_memoria=ruta_mem)
            self.assertEqual(pags_es_extra, [1, 2, 3, 5])
            self.assertTrue(esta_pagina_traducida_pdf(ruta_pdf, 2, "es", ruta_memoria=ruta_mem))
            self.assertFalse(esta_pagina_traducida_pdf(ruta_pdf, 4, "es", ruta_memoria=ruta_mem))

            # Aislamiento por idioma destino
            self.assertEqual(obtener_paginas_traducidas_pdf(ruta_pdf, "fr", ruta_memoria=ruta_mem), [])
            registrar_pagina_traducida_pdf(ruta_pdf, 2, "fr", origen="en", ruta_memoria=ruta_mem)
            self.assertEqual(obtener_paginas_traducidas_pdf(ruta_pdf, "fr", ruta_memoria=ruta_mem), [2])
            self.assertEqual(obtener_paginas_traducidas_pdf(ruta_pdf, "es", ruta_memoria=ruta_mem), [1, 2, 3, 5])


if __name__ == "__main__":
    unittest.main()
