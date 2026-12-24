import inspect
import unittest
from unittest.mock import patch

import numpy as np

from backend.documento import comic_layout_engine as cle


class TestComicLayoutCaracterizacion(unittest.TestCase):
    def test_reexports_y_firmas_exactas(self):
        firmas_esperadas = {
            "normalizar_direccion_comic": "(direccion: Optional[str]) -> str",
            "detectar_categoria_comic_por_ruta": "(ruta: str) -> Dict[str, Any]",
            "ordenar_globos_comic": "(globos: List[Dict[str, Any]], direccion: str = 'ltr', page_h: float = 1000.0, panel_w: Optional[float] = None) -> List[Dict[str, Any]]",
            "ordenar_vinietas_arbol": "(panels: List[Dict[str, Any]], direccion: str = 'ltr', page_h: float = 1000.0) -> List[Dict[str, Any]]",
            "ordenar_globos_por_vinietas": "(globos: List[Dict[str, Any]], vinietas: List[Dict[str, Any]], direccion: str = 'ltr', page_h: float = 1000.0, vinietas_preordenadas: bool = False) -> List[Dict[str, Any]]",
            "agrupar_palabras_comic_en_oraciones": "(palabras_raw: List[Tuple]) -> List[Dict[str, Any]]",
            "calcular_espera_silencio_ms": "(bbox_px: List[float], ancho_img: float, alto_img: float) -> int",
            "construir_escenas_vinietas_comic": "(vinietas: List[Dict[str, Any]], globos_con_texto: List[Dict[str, Any]], direccion: str = 'ltr', ancho_img: float = 1000.0, alto_img: float = 1400.0, scale_x: float = 1.0, scale_y: float = 1.0) -> List[Dict[str, Any]]",
            "construir_layout_editable_desde_deteccion": "(img_rgb: numpy.ndarray, direccion: str = 'ltr', solo_globos: bool = True) -> Dict[str, Any]",
            "escalar_vinieta_imagen_rgb": "(img_rgb: numpy.ndarray, max_ancho: int = 1600, max_alto: int = 1080, puntos_norm: Optional[List[List[float]]] = None) -> numpy.ndarray",
            "deduplicar_detecciones_rtdetr": "(raw_items: List[Dict[str, Any]], iou_text: float = 0.45, containment_thresh: float = 0.8) -> List[Dict[str, Any]]",
            "filtrar_paneles_limpios": "(panels: List[Dict[str, Any]], page_w: int, page_h: int) -> List[Dict[str, Any]]",
            "detectar_vinietas_rfdetr": "(img_rgb: numpy.ndarray, direccion: str = 'ltr', conf: float = 0.4, descargar_si_falta: bool = True) -> List[Dict[str, Any]]",
            "detectar_globos_comic": "(img_rgb: numpy.ndarray, direccion: str = 'ltr', conf_bubble: float = 0.35, conf_free: float = 0.55, solo_globos: bool = True) -> List[Dict[str, Any]]",
            "procesar_ocr_comic_pagina": "(pixmap_bytes: bytes, ancho_pdf: float, alto_pdf: float, ancho_px: int, alto_px: int, doc_path: str = '', num_pagina: int = 0, direccion: str = 'ltr', forzar: bool = False, solo_globos: bool = True) -> List[Tuple[float, float, float, float, str, int, int, int]]",
            "procesar_escenas_vinietas_comic_pagina": "(pixmap_bytes: bytes, ancho_pdf: float, alto_pdf: float, doc_path: str = '', num_pagina: int = 0, direccion: str = 'ltr', forzar: bool = False, solo_globos: bool = True) -> List[Dict[str, Any]]",
            "renderizar_vinieta_escalada_pagina": "(pagina: Any, bbox_norm: List[float], max_ancho: int = 1600, max_alto: int = 1080, puntos_norm: Optional[List[List[float]]] = None) -> Dict[str, Any]",
            "invalidar_cache_comic_pagina": "(doc_path: str, num_pagina: int) -> None",
        }
        for nombre, firma_esperada in firmas_esperadas.items():
            fn = getattr(cle, nombre, None)
            self.assertIsNotNone(fn, f"Falta re-export: {nombre}")
            self.assertTrue(callable(fn), f"{nombre} debe ser callable")
            self.assertEqual(str(inspect.signature(fn)), firma_esperada, f"Firma cambiada en {nombre}")

    def test_normalizar_direccion_comic(self):
        self.assertEqual(cle.normalizar_direccion_comic("ltr"), "ltr")
        self.assertEqual(cle.normalizar_direccion_comic("RTL"), "rtl")
        self.assertEqual(cle.normalizar_direccion_comic("invalida"), "ltr")
        self.assertEqual(cle.normalizar_direccion_comic(None), "ltr")

    def test_detectar_categoria_comic_por_ruta(self):
        self.assertEqual(
            cle.detectar_categoria_comic_por_ruta("/biblioteca/manga/one_piece.cbz"),
            {"es_comic": True, "categoria": "comic", "direccion": "ltr"},
        )
        self.assertEqual(
            cle.detectar_categoria_comic_por_ruta("/biblioteca/libros/novela.pdf"),
            {"es_comic": False, "categoria": "libro", "direccion": "ltr"},
        )

    def test_ordenar_globos_comic_ltr_rtl_ttb(self):
        globos = [
            {"x1": 600, "y1": 50, "x2": 750, "y2": 150, "id": "der"},
            {"x1": 50, "y1": 50, "x2": 200, "y2": 150, "id": "izq"},
            {"x1": 50, "y1": 300, "x2": 200, "y2": 400, "id": "abajo"},
        ]
        ltr = [g["id"] for g in cle.ordenar_globos_comic(globos, "ltr", page_h=1000)]
        rtl = [g["id"] for g in cle.ordenar_globos_comic(globos, "rtl", page_h=1000)]
        ttb = [g["id"] for g in cle.ordenar_globos_comic(globos, "ttb", page_h=1000)]
        self.assertEqual(ltr, ["izq", "der", "abajo"])
        self.assertEqual(rtl, ["der", "izq", "abajo"])
        self.assertEqual(ttb[2], "abajo")

    def test_ordenar_vinietas_arbol_ltr_y_rtl(self):
        vinietas = [
            {"x1": 420, "y1": 20, "x2": 780, "y2": 400, "id": "der"},
            {"x1": 20, "y1": 20, "x2": 380, "y2": 400, "id": "izq"},
        ]
        ltr = [v["id"] for v in cle.ordenar_vinietas_arbol(vinietas, "ltr")]
        rtl = [v["id"] for v in cle.ordenar_vinietas_arbol(vinietas, "rtl")]
        self.assertEqual(ltr, ["izq", "der"])
        self.assertEqual(rtl, ["der", "izq"])

    def test_calcular_espera_silencio_ms_en_rango(self):
        espera_chica = cle.calcular_espera_silencio_ms([0, 0, 100, 100], 1000, 1000)
        espera_grande = cle.calcular_espera_silencio_ms([0, 0, 1000, 1000], 1000, 1000)
        self.assertGreaterEqual(espera_chica, cle.ESPERA_SILENCIO_MIN_MS)
        self.assertLessEqual(espera_grande, cle.ESPERA_SILENCIO_MAX_MS)
        self.assertLess(espera_chica, espera_grande)

    def test_agrupar_palabras_comic_en_oraciones(self):
        palabras = [
            (10.0, 10.0, 30.0, 20.0, "Hola", 0, 0, 0),
            (35.0, 10.0, 60.0, 20.0, "mundo!", 0, 0, 1),
            (100.0, 10.0, 125.0, 20.0, "Adios", 1, 0, 0),
        ]
        oraciones = cle.agrupar_palabras_comic_en_oraciones(palabras)
        self.assertEqual(len(oraciones), 2)
        self.assertEqual(oraciones[0]["texto"], "Hola mundo!")
        self.assertEqual(oraciones[1]["texto"], "Adios")

    def test_construir_layout_editable_desde_deteccion(self):
        img = np.zeros((1000, 1000, 3), dtype=np.uint8)
        vinietas_fake = [{"x1": 0.0, "y1": 0.0, "x2": 500.0, "y2": 500.0, "conf": 0.9}]
        globos_fake = [{"x1": 50.0, "y1": 50.0, "x2": 200.0, "y2": 150.0, "label": "text_bubble", "conf": 0.95}]
        with patch.object(cle, "detectar_vinietas_rfdetr", return_value=vinietas_fake), \
             patch.object(cle, "detectar_globos_comic", return_value=globos_fake):
            layout = cle.construir_layout_editable_desde_deteccion(img, direccion="ltr", solo_globos=True)
        self.assertIn("vinietas", layout)
        self.assertIn("globos", layout)
        self.assertEqual(len(layout["vinietas"]), 1)
        self.assertIsInstance(layout["globos"], list)

    def test_procesar_escenas_con_override_no_lanza_unboundlocal_fn_crudos(self):
        import cv2

        img = np.full((600, 800, 3), 255, dtype=np.uint8)
        ok_enc, png_buf = cv2.imencode(".png", img)
        self.assertTrue(ok_enc)
        override_fake = {
            "vinietas": [{"id": "v1", "orden": 0, "bbox_norm": [0.05, 0.05, 0.95, 0.95]}],
            "globos": [{"id": "g1", "orden": 0, "bbox_norm": [0.1, 0.1, 0.4, 0.3], "vinieta_id": "v1", "label": "text_bubble"}],
        }
        with patch("backend.documento.comic_escenas.cargar_override_comic_pagina", return_value=override_fake), \
             patch("backend.documento.comic_escenas._get_ocr_engine", return_value=None), \
             patch("backend.documento.comic_escenas.guardar_escenas_cache_comic"):
            escenas = cle.procesar_escenas_vinietas_comic_pagina(
                pixmap_bytes=png_buf.tobytes(),
                ancho_pdf=800.0,
                alto_pdf=600.0,
                doc_path="demo_comic.pdf",
                num_pagina=0,
                direccion="ltr",
                forzar=True,
            )
        self.assertEqual(len(escenas), 1)
        self.assertEqual(escenas[0]["indice"], 0)


if __name__ == "__main__":
    unittest.main()
