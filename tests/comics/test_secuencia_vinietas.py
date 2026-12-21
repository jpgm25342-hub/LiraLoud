import numpy as np
import unittest

from backend.documento.comic_layout_engine import (
    ESPERA_SILENCIO_MAX_MS,
    ESPERA_SILENCIO_MIN_MS,
    calcular_espera_silencio_ms,
    construir_escenas_vinietas_comic,
    escalar_vinieta_imagen_rgb,
)


class TestSecuenciaVinietasComic(unittest.TestCase):
    def test_conserva_vinietas_sin_texto_y_asigna_espera_entre_3_y_5_segundos(self):
        vinietas = [
            {"x1": 20, "y1": 20, "x2": 480, "y2": 420},
            {"x1": 520, "y1": 20, "x2": 980, "y2": 420},
            {"x1": 20, "y1": 460, "x2": 980, "y2": 1360},
        ]
        globos_con_texto = [
            {"x1": 40, "y1": 40, "x2": 240, "y2": 140, "texto": "Hola mundo."},
            {"x1": 100, "y1": 520, "x2": 420, "y2": 640, "texto": "¡Vamos ya!"},
        ]

        escenas = construir_escenas_vinietas_comic(
            vinietas=vinietas,
            globos_con_texto=globos_con_texto,
            direccion="ltr",
            ancho_img=1000.0,
            alto_img=1400.0,
            scale_x=0.5,
            scale_y=0.5,
        )

        self.assertEqual(len(escenas), 3)
        # Escena 0: izquierda arriba con texto
        self.assertTrue(escenas[0]["tiene_texto"])
        self.assertEqual(escenas[0]["textos"], ["Hola mundo."])
        self.assertEqual(escenas[0]["espera_silencio_ms"], 0)

        # Escena 1: derecha arriba SIN texto -> debe conservarse y esperar 3000..5000 ms
        self.assertFalse(escenas[1]["tiene_texto"])
        self.assertEqual(escenas[1]["textos"], [])
        self.assertEqual(escenas[1]["texto"], "")
        self.assertGreaterEqual(escenas[1]["espera_silencio_ms"], ESPERA_SILENCIO_MIN_MS)
        self.assertLessEqual(escenas[1]["espera_silencio_ms"], ESPERA_SILENCIO_MAX_MS)

        # Escena 2: abajo ancha con texto
        self.assertTrue(escenas[2]["tiene_texto"])
        self.assertEqual(escenas[2]["textos"], ["¡Vamos ya!"])

        # Coordenadas normalizadas en [0, 1] y PDF escaladas por 0.5
        for idx, esc in enumerate(escenas):
            self.assertEqual(esc["indice"], idx)
            nx1, ny1, nx2, ny2 = esc["bbox_norm"]
            self.assertGreaterEqual(nx1, 0.0)
            self.assertGreaterEqual(ny1, 0.0)
            self.assertLessEqual(nx2, 1.0)
            self.assertLessEqual(ny2, 1.0)
            self.assertGreater(nx2, nx1)
            self.assertGreater(ny2, ny1)

    def test_orden_rtl_para_manga_invierte_columna_derecha_primero(self):
        vinietas = [
            {"x1": 20, "y1": 20, "x2": 480, "y2": 500},    # izquierda
            {"x1": 520, "y1": 20, "x2": 980, "y2": 500},   # derecha (primero en RTL)
        ]
        globos_con_texto = [
            {"x1": 60, "y1": 60, "x2": 260, "y2": 160, "texto": "Segundo en manga"},
            {"x1": 560, "y1": 60, "x2": 760, "y2": 160, "texto": "Primero en manga"},
        ]

        escenas = construir_escenas_vinietas_comic(
            vinietas=vinietas,
            globos_con_texto=globos_con_texto,
            direccion="rtl",
            ancho_img=1000.0,
            alto_img=1400.0,
        )

        self.assertEqual(len(escenas), 2)
        self.assertEqual(escenas[0]["texto"], "Primero en manga")
        self.assertEqual(escenas[1]["texto"], "Segundo en manga")

    def test_orden_vertical_para_manhwa_preserva_secuencia_de_arriba_a_abajo(self):
        vinietas = [
            {"x1": 30, "y1": 1600, "x2": 770, "y2": 2300},
            {"x1": 30, "y1": 40, "x2": 770, "y2": 700},
            {"x1": 30, "y1": 760, "x2": 770, "y2": 1520},
        ]
        globos_con_texto = [
            {"x1": 80, "y1": 100, "x2": 400, "y2": 220, "texto": "Escena 1"},
            {"x1": 80, "y1": 1700, "x2": 400, "y2": 1820, "texto": "Escena 3"},
        ]

        escenas = construir_escenas_vinietas_comic(
            vinietas=vinietas,
            globos_con_texto=globos_con_texto,
            direccion="ltr",
            ancho_img=800.0,
            alto_img=2400.0,
        )

        self.assertEqual(len(escenas), 3)
        self.assertEqual(escenas[0]["texto"], "Escena 1")
        self.assertFalse(escenas[1]["tiene_texto"])
        self.assertGreaterEqual(escenas[1]["espera_silencio_ms"], 3000)
        self.assertLessEqual(escenas[1]["espera_silencio_ms"], 5000)
        self.assertEqual(escenas[2]["texto"], "Escena 3")

    def test_pagina_sin_vinietas_ni_globos_devuelve_escena_completa_silenciosa(self):
        escenas = construir_escenas_vinietas_comic(
            vinietas=[],
            globos_con_texto=[],
            direccion="ltr",
            ancho_img=1000.0,
            alto_img=1400.0,
        )

        self.assertEqual(len(escenas), 1)
        self.assertFalse(escenas[0]["tiene_texto"])
        self.assertEqual(escenas[0]["bbox_norm"], [0.0, 0.0, 1.0, 1.0])
        self.assertGreaterEqual(escenas[0]["espera_silencio_ms"], 3000)
        self.assertLessEqual(escenas[0]["espera_silencio_ms"], 5000)

    def test_calculo_espera_silencio_siempre_en_rango_3000_5000(self):
        pequena = calcular_espera_silencio_ms([0, 0, 100, 100], 1000.0, 1400.0)
        grande = calcular_espera_silencio_ms([0, 0, 1000, 1400], 1000.0, 1400.0)
        self.assertGreaterEqual(pequena, 3000)
        self.assertLessEqual(pequena, 5000)
        self.assertGreaterEqual(grande, 3000)
        self.assertLessEqual(grande, 5000)
        self.assertGreaterEqual(grande, pequena)

    def test_globos_huerfanos_generan_escena_virtual_sin_perder_texto(self):
        vinietas = [
            {"x1": 20, "y1": 20, "x2": 460, "y2": 420},
        ]
        globos_con_texto = [
            {"x1": 540, "y1": 60, "x2": 900, "y2": 200, "texto": "Narración fuera de viñeta"},
        ]

        escenas = construir_escenas_vinietas_comic(
            vinietas=vinietas,
            globos_con_texto=globos_con_texto,
            direccion="ltr",
            ancho_img=1000.0,
            alto_img=1400.0,
        )

        self.assertEqual(len(escenas), 2)
        self.assertFalse(escenas[0]["tiene_texto"])
        self.assertTrue(escenas[1]["tiene_texto"])
        self.assertTrue(escenas[1]["es_virtual"])
        self.assertEqual(escenas[1]["texto"], "Narración fuera de viñeta")

    def test_rpc_obtener_escenas_sin_documento_devuelve_error_controlado(self):
        from backend.documento.gestor_documento_rpc import obtener_escenas_vinietas_pagina
        from backend.core.estado_global import estado_app

        prev_doc = estado_app.doc
        try:
            estado_app.doc = None
            res = obtener_escenas_vinietas_pagina(0)
            self.assertFalse(res["ok"])
            self.assertEqual(res["escenas"], [])
            res_inv = obtener_escenas_vinietas_pagina("no-num")
            self.assertFalse(res_inv["ok"])
        finally:
            estado_app.doc = prev_doc

    def test_escalar_vinieta_imagen_rgb_escala_sin_deformar_y_respeta_limites(self):
        pequena = np.full((150, 200, 3), 200, dtype=np.uint8)
        escalada = escalar_vinieta_imagen_rgb(pequena, max_ancho=1200, max_alto=800)
        h, w = escalada.shape[:2]
        self.assertLessEqual(w, 1200)
        self.assertLessEqual(h, 800)
        self.assertEqual(h, 800)
        self.assertAlmostEqual(w / float(h), 200.0 / 150.0, delta=0.02)

        enorme = np.full((2400, 3600, 3), 180, dtype=np.uint8)
        reducida = escalar_vinieta_imagen_rgb(enorme, max_ancho=1600, max_alto=1080)
        rh, rw = reducida.shape[:2]
        self.assertLessEqual(rw, 1600)
        self.assertLessEqual(rh, 1080)

    def test_ajustar_poligono_diagonal_vinieta_detecta_trapezoide_y_fallback_sin_borde(self):
        import cv2
        from backend.documento.comic_layout_engine import ajustar_poligono_diagonal_vinieta

        # Página blanca 600x800 con una viñeta trapezoidal negra diagonal
        page = np.full((800, 600, 3), 255, dtype=np.uint8)
        pts = np.array([[80, 100], [500, 100], [380, 500], [80, 500]], dtype=np.int32)
        cv2.polylines(page, [pts], isClosed=True, color=(0, 0, 0), thickness=6)

        poly = ajustar_poligono_diagonal_vinieta(page, [75, 95, 505, 505])
        self.assertIsNotNone(poly)
        self.assertEqual(len(poly), 4)
        # Esquina BR (~380/600=0.633) debe ser claramente distinta de TR (~500/600=0.833)
        self.assertLess(poly[2][0], poly[1][0] - 0.08)

        # Imagen plana sin bordes -> debe retornar None de forma conservadora
        plana = np.full((800, 600, 3), 245, dtype=np.uint8)
        self.assertIsNone(ajustar_poligono_diagonal_vinieta(plana, [80, 100, 500, 500]))

    def test_escalar_vinieta_imagen_rgb_con_puntos_norm_genera_rgba_con_mascara(self):
        img = np.full((200, 200, 3), 120, dtype=np.uint8)
        # Triángulo/trapezoide que deja la esquina inferior derecha fuera del polígono
        puntos = [[0.0, 0.0], [1.0, 0.0], [0.4, 1.0], [0.0, 1.0]]
        salida = escalar_vinieta_imagen_rgb(img, max_ancho=400, max_alto=400, puntos_norm=puntos)
        self.assertEqual(salida.shape[2], 4)
        h, w = salida.shape[:2]
        # Esquina inferior derecha fuera del polígono -> transparente (alpha == 0)
        self.assertEqual(int(salida[h - 5, w - 5, 3]), 0)
        # Interior del polígono (arriba izquierda) -> opaco (alpha == 255)
        self.assertEqual(int(salida[10, 10, 3]), 255)
        self.assertEqual((w, h), (400, 400))

    def test_rpc_obtener_imagen_vinieta_escalada_valida_entrada_y_sin_documento(self):
        from backend.documento.gestor_documento_rpc import obtener_imagen_vinieta_escalada
        from backend.core.estado_global import estado_app

        prev_doc = estado_app.doc
        try:
            estado_app.doc = None
            res = obtener_imagen_vinieta_escalada(0, [0.1, 0.1, 0.5, 0.5], 1280, 720)
            self.assertFalse(res["ok"])
            res_bad = obtener_imagen_vinieta_escalada(0, [0.5, 0.5], 1280, 720)
            self.assertFalse(res_bad["ok"])
        finally:
            estado_app.doc = prev_doc

    def test_sincronia_direccion_rtl_en_rpc_escenas_cuando_frontend_pasa_none(self):
        from unittest.mock import MagicMock, patch
        import cv2
        import numpy as np
        from backend.core.estado_global import estado_app
        from backend.documento import gestor_documento_rpc as rpc

        prev_doc = estado_app.doc
        prev_dir = getattr(estado_app, "direccion_comic", "ltr")
        try:
            img = np.full((600, 800, 3), 255, dtype=np.uint8)
            _, png_bytes = cv2.imencode(".png", img)
            fake_pix = MagicMock()
            fake_pix.tobytes.return_value = png_bytes.tobytes()
            fake_page = MagicMock()
            fake_page.rect.width = 800.0
            fake_page.rect.height = 600.0
            fake_page.get_pixmap.return_value = fake_pix

            fake_doc = MagicMock()
            fake_doc.__len__.return_value = 1
            fake_doc.__getitem__.return_value = fake_page
            fake_doc.name = ""

            estado_app.doc = fake_doc
            estado_app.direccion_comic = "rtl"

            capturado = {}

            def _fake_procesar(*_args, **kwargs):
                capturado["direccion"] = kwargs.get("direccion")
                return [{"indice": 0, "bbox": [0, 0, 800, 600], "bbox_norm": [0, 0, 1, 1], "textos": ["Der", "Izq"], "texto": "Der Izq", "tiene_texto": True, "espera_silencio_ms": 0}]

            with patch.object(rpc, "procesar_escenas_vinietas_comic_pagina", side_effect=_fake_procesar):
                res = rpc.obtener_escenas_vinietas_pagina(0, None, False)

            self.assertTrue(res["ok"])
            self.assertEqual(res["direccion"], "rtl")
            self.assertEqual(capturado["direccion"], "rtl")
        finally:
            estado_app.doc = prev_doc
            estado_app.direccion_comic = prev_dir


if __name__ == "__main__":
    unittest.main()
