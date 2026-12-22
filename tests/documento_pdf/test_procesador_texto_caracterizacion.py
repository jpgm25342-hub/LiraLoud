import os
import sys
import unittest
from types import SimpleNamespace
from unittest.mock import patch

ROOT_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
if ROOT_DIR not in sys.path:
    sys.path.insert(0, ROOT_DIR)

from backend.core.webview_bridge import puente_webview
import backend.documento.procesador_texto as pt


class TestProcesadorTextoCaracterizacion(unittest.TestCase):
    def test_aplicar_reemplazos_filtros_decimales_indices_abreviaturas_y_unicode(self):
        dict_activo = {
            "General": {
                "active": True,
                "terms": {
                    "Dr.": {"on": True, "val": "Doctor"},
                    "Sr.": {"on": False, "val": "Señor"},
                },
            }
        }
        filtros = {
            "chk-paren": True,
            "chk-corch": True,
            "chk-llaves": True,
            "chk-urls": True,
            "chk-superindices": True,
            "chk-subindices": True,
        }
        texto = (
            "Dr. García (nota) [12] {extra} https://ejemplo.com "
            "midió 36.5°C¹ y CO₂ con Sr. López. Привет 世界"
        )
        res, voz = pt.aplicar_reemplazos(texto, dict_activo, filtros=filtros, modo_teatro=False)
        self.assertIsNone(voz)
        self.assertIn("Doctor García", res)
        self.assertNotIn("nota", res)
        self.assertNotIn("[12]", res)
        self.assertNotIn("extra", res)
        self.assertNotIn("https://ejemplo.com", res)
        self.assertIn("36 punto 5°C", res)
        self.assertNotIn("¹", res)
        self.assertNotIn("₂", res)
        self.assertIn("Sr. López", res)
        self.assertIn("Привет 世界", res)

    def test_aplicar_reemplazos_modo_teatro_dos_puntos(self):
        reparto = {"Ana": {"on": True, "voz": "es-ES-ElviraNeural"}}
        with patch.object(pt, "cargar_ajustes_lectura", return_value={"teatro_modo_captura": "dos_puntos"}), \
             patch.object(pt, "_obtener_reparto_teatro_activo", return_value=reparto):
            res, voz = pt.aplicar_reemplazos(
                "— Ana: Hola mundo.",
                {},
                filtros={},
                modo_teatro=True,
                obra_actual="ObraTest",
            )
        self.assertEqual(res, "Hola mundo.")
        self.assertEqual(voz, "es-ES-ElviraNeural")

    def test_mapear_expansion_palabras_n_a_1(self):
        dict_activo = {
            "General": {
                "active": True,
                "terms": {"Dr.": "Doctor"},
            }
        }
        items = pt.mapear_expansion_palabras_n_a_1(["Dr.", "36.5", "fin."], dict_activo)
        self.assertEqual(len(items), 3)
        self.assertEqual(items[0]["vIdx"], 0)
        self.assertEqual(items[0]["frags"], ["Doctor"])
        self.assertEqual(items[1]["frags"], ["36", "punto", "5"])
        self.assertGreater(items[2]["peso"], 12)

    def test_puntaje_coincidencia_globo_y_cargar_marcas_teatro_pagina(self):
        self.assertGreaterEqual(pt._puntaje_coincidencia_globo([0, 0, 100, 100], [0, 0, 100, 100]), 0.99)
        self.assertGreater(pt._puntaje_coincidencia_globo([40, 40, 60, 60], [0, 0, 100, 100]), 0.0)
        self.assertEqual(pt._puntaje_coincidencia_globo([0, 0, 10, 10], [200, 200, 220, 220]), 0.0)

        marcas = pt._cargar_marcas_teatro_pagina(
            [
                {"inicio": 5, "fin": 2, "personaje": "Ana"},
                {"inicio": -1, "fin": 3, "personaje": "Invalida"},
                {"inicio": 0, "fin": 1, "personaje": ""},
            ],
            pagina_actual=0,
            filtros_externos=None,
        )
        self.assertEqual(marcas, [{"inicio": 2, "fin": 5, "personaje": "Ana"}])

    def test_aplicar_marcas_comic_a_oraciones_y_escenas_vinietas(self):
        reparto = {
            "Heroe": {"on": True, "voz": "es-MX-JorgeNeural"},
            "Narrador": {"on": True, "voz": "es-ES-AlvaroNeural"},
        }
        marcas = [{"tipo": "globo", "bbox": [10, 10, 110, 60], "personaje": "Heroe"}]
        filtros = {"modo_teatro": True, "obra_actual": "ComicTest"}

        with patch.object(pt, "_obtener_reparto_teatro_activo", return_value=reparto):
            oraciones = pt.aplicar_marcas_comic_a_oraciones(
                [
                    {"texto": "¡Vamos!", "rects": [[12, 12, 108, 58]], "palabras": []},
                    {"texto": "Mientras tanto...", "rects": [[200, 200, 300, 240]], "palabras": []},
                ],
                marcas_teatro=marcas,
                pagina_actual=0,
                filtros_externos=filtros,
            )
            self.assertEqual(oraciones[0]["personaje_teatro"], "Heroe")
            self.assertEqual(oraciones[0]["voz_teatro"], "es-MX-JorgeNeural")
            self.assertEqual(oraciones[1]["personaje_teatro"], "Narrador")
            self.assertEqual(oraciones[1]["voz_teatro"], "es-ES-AlvaroNeural")

            escenas = pt.aplicar_marcas_comic_a_escenas_vinietas(
                [
                    {
                        "bbox": [0, 0, 400, 400],
                        "textos": ["¡Vamos!", "Mientras tanto..."],
                        "globos_bboxes": [[12, 12, 108, 58], [200, 200, 300, 240]],
                    }
                ],
                marcas_teatro=marcas,
                pagina_actual=0,
                filtros_externos=filtros,
            )
            self.assertEqual(escenas[0]["personajes_textos"], ["Heroe", "Narrador"])
            self.assertEqual(escenas[0]["voces_textos"], ["es-MX-JorgeNeural", "es-ES-AlvaroNeural"])

    def test_procesar_oraciones_de_palabras_y_reaplicar_filtros_desde_snapshot(self):
        palabras = [
            (10, 10, 40, 22, "Hola", 0, 0, 0),
            (45, 10, 90, 22, "mundo.", 0, 0, 1),
            (10, 40, 45, 52, "Segunda", 1, 0, 0),
            (50, 40, 95, 52, "frase.", 1, 0, 1),
        ]
        filtros = {
            "chk-paren": False,
            "chk-corch": False,
            "chk-llaves": False,
            "chk-urls": False,
            "chk-superindices": True,
            "chk-subindices": False,
            "usarBloquesNativos": True,
            "sensibilidadSalto": 0.5,
            "detectarSangria": True,
            "modo_teatro": False,
        }
        oraciones = pt.procesar_oraciones_de_palabras(palabras, {}, filtros_externos=filtros)
        self.assertEqual([o["texto"] for o in oraciones], ["Hola mundo.", "Segunda frase."])

        estado_previo = (
            pt.estado_app.snapshot_oraciones_raw,
            pt.estado_app.snapshot_palabras_raw,
            pt.estado_app.doc,
        )
        try:
            pt.estado_app.snapshot_oraciones_raw = oraciones
            pt.estado_app.snapshot_palabras_raw = palabras
            pt.estado_app.doc = SimpleNamespace(name="dummy.pdf")
            reaplicadas = pt.reaplicar_filtros_desde_snapshot(
                {"General": {"active": True, "terms": {"Hola": "Saludos"}}},
                filtros=filtros,
                resegmentar=False,
            )
            self.assertEqual([o["texto"] for o in reaplicadas], ["Saludos mundo.", "Segunda frase."])
        finally:
            (
                pt.estado_app.snapshot_oraciones_raw,
                pt.estado_app.snapshot_palabras_raw,
                pt.estado_app.doc,
            ) = estado_previo

    def test_reexports_y_registro_eel_expose(self):
        for nombre in (
            "fusionar_rectangulos",
            "organizar_palabras_con_cortes_y_limites",
            "_pretokenizar_palabras",
            "_calcular_geometria_local_palabras",
            "IDIOMAS_NO_LATINOS",
            "_REGEX_NORMALIZACION_UNICODE",
            "_obtener_reparto_teatro_activo",
            "aplicar_reemplazos",
            "mapear_expansion_palabras_n_a_1",
            "aplicar_marcas_comic_a_oraciones",
            "aplicar_marcas_comic_a_escenas_vinietas",
            "procesar_oraciones_de_palabras",
            "reaplicar_filtros_desde_snapshot",
        ):
            self.assertTrue(hasattr(pt, nombre), f"Falta re-export {nombre}")

        self.assertTrue(callable(getattr(puente_webview.api_container, "_obtener_reparto_teatro_activo", None)))
        self.assertTrue(callable(getattr(puente_webview.api_container, "reaplicar_filtros_desde_snapshot", None)))

    def test_cambio_obra_teatro_resetea_voz_persistente_y_actualiza_snapshot(self):
        from backend.audio.motor_audio.streaming import _preparar_texto_y_voz_streaming
        from backend.core.estado_global import estado_app

        prev_voz = getattr(estado_app, "voz_teatro_persistente", None)
        prev_obra = getattr(estado_app, "_ultima_obra_teatro", None)
        prev_orac = estado_app.snapshot_oraciones_raw
        prev_pal = estado_app.snapshot_palabras_raw
        prev_doc = estado_app.doc
        try:
            estado_app.voz_teatro_persistente = "voz_actor_este_libro"
            estado_app._ultima_obra_teatro = "Este Libro"
            with patch("backend.audio.motor_audio.streaming.cargar_ajustes_lectura", return_value={}), \
                 patch("backend.audio.motor_audio.streaming.cargar_diccionario", return_value={}), \
                 patch("backend.audio.motor_audio.streaming.aplicar_reemplazos", return_value=("Hola mundo sin cue", None)):
                _, voz_usada, _ = _preparar_texto_y_voz_streaming(
                    "Hola mundo sin cue", "voz_hud_general", True, "General"
                )
            self.assertEqual(voz_usada, "voz_hud_general")
            self.assertIsNone(estado_app.voz_teatro_persistente)

            estado_app.voz_teatro_persistente = "voz_vieja"
            estado_app.snapshot_oraciones_raw = [
                {"texto": "Hola.", "rects": [[0, 0, 10, 10]], "palabras": [{"texto": "Hola.", "bbox": [0, 0, 10, 10]}]}
            ]
            estado_app.snapshot_palabras_raw = [(0.0, 0.0, 10.0, 10.0, "Hola.", 0, 0, 0)]
            estado_app.doc = None
            with patch.object(pt, "cargar_ajustes_lectura", return_value={"obra_actual": "Este Libro", "teatro_activo": True, "teatro_modo_captura": "dos_puntos"}):
                nuevas = pt.reaplicar_filtros_desde_snapshot(
                    {}, {"obra_actual": "General", "modo_teatro": True, "teatro_modo_captura": "dos_puntos"}, resegmentar=True
                )
            self.assertIsInstance(nuevas, list)
            self.assertIsNone(estado_app.voz_teatro_persistente)
        finally:
            estado_app.voz_teatro_persistente = prev_voz
            estado_app._ultima_obra_teatro = prev_obra
            estado_app.snapshot_oraciones_raw = prev_orac
            estado_app.snapshot_palabras_raw = prev_pal
            estado_app.doc = prev_doc


if __name__ == "__main__":
    unittest.main()
