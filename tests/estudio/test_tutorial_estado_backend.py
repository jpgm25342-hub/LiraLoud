import json
import os
import tempfile
import unittest
from unittest import mock

from backend.core import gestor_archivos


class TestTutorialEstadoBackend(unittest.TestCase):
    def setUp(self):
        self._tmpdir = tempfile.TemporaryDirectory()
        self.archivo_tmp = os.path.join(self._tmpdir.name, "tutorial_estado.json")
        self._patcher = mock.patch.object(gestor_archivos, "ARCHIVO_TUTORIAL", self.archivo_tmp)
        self._patcher.start()

    def tearDown(self):
        self._patcher.stop()
        self._tmpdir.cleanup()

    def test_cargar_crea_archivo_con_progreso_vacio_si_no_existe(self):
        estado = gestor_archivos.cargar_estado_tutorial()
        self.assertEqual(estado["completado"], False)
        self.assertEqual(estado["modulos_completados"], [])
        self.assertEqual(estado["submodulos_completados"], [])
        self.assertTrue(os.path.exists(self.archivo_tmp))

    def test_cargar_migra_archivo_legado_solo_completado(self):
        with open(self.archivo_tmp, "w", encoding="utf-8") as f:
            json.dump({"completado": True}, f)

        estado = gestor_archivos.cargar_estado_tutorial()
        self.assertEqual(estado["completado"], True)
        self.assertEqual(estado["modulos_completados"], [])
        self.assertEqual(estado["submodulos_completados"], [])

    def test_guardar_progreso_modular_persiste_y_deduplica(self):
        res = gestor_archivos.guardar_estado_tutorial(
            False,
            {
                "modulos_completados": ["m1", "m1", "m2"],
                "submodulos_completados": ["m1_abrir", "m1_abrir", "m2_motores_voz"],
            },
        )
        self.assertTrue(res["ok"])
        self.assertEqual(res["completado"], False)
        self.assertEqual(res["modulos_completados"], ["m1", "m2"])
        self.assertEqual(res["submodulos_completados"], ["m1_abrir", "m2_motores_voz"])

        recargado = gestor_archivos.cargar_estado_tutorial()
        self.assertEqual(recargado["modulos_completados"], ["m1", "m2"])
        self.assertEqual(recargado["submodulos_completados"], ["m1_abrir", "m2_motores_voz"])

    def test_guardar_legado_sin_progreso_preserva_modulos_existentes(self):
        gestor_archivos.guardar_estado_tutorial(
            False,
            {
                "modulos_completados": ["m1"],
                "submodulos_completados": ["m1_abrir", "m1_lectura_filtros", "m1_modos_lectura"],
            },
        )

        res = gestor_archivos.guardar_estado_tutorial(True)
        self.assertTrue(res["ok"])
        self.assertEqual(res["completado"], True)
        self.assertEqual(res["modulos_completados"], ["m1"])
        self.assertEqual(
            res["submodulos_completados"],
            ["m1_abrir", "m1_lectura_filtros", "m1_modos_lectura"],
        )

    def test_cargar_sanea_campos_invalidos(self):
        with open(self.archivo_tmp, "w", encoding="utf-8") as f:
            json.dump(
                {
                    "completado": "yes",
                    "modulos_completados": "invalido",
                    "submodulos_completados": [123, "m1_abrir", "", "m1_abrir"],
                },
                f,
            )

        estado = gestor_archivos.cargar_estado_tutorial()
        self.assertEqual(estado["completado"], True)
        self.assertEqual(estado["modulos_completados"], [])
        self.assertEqual(estado["submodulos_completados"], ["m1_abrir"])


if __name__ == "__main__":
    unittest.main()
