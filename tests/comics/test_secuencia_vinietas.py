import unittest

from backend.documento.comic_layout_engine import (
    ESPERA_SILENCIO_MAX_MS,
    ESPERA_SILENCIO_MIN_MS,
    calcular_espera_silencio_ms,
    construir_escenas_vinietas_comic,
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


if __name__ == "__main__":
    unittest.main()
