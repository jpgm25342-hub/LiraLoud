import unittest
from unittest.mock import MagicMock, patch

import backend.documento.procesador_texto as pt
from backend.audio.motor_audio.comun import _cache_reemplazos_ram
from backend.audio.motor_audio.streaming import _preparar_texto_y_voz_streaming
from backend.core.estado_global import estado_app
from backend.documento.gestor_documento_lectura import _segmentar_y_filtrar_oraciones_pagina


def _linea_palabras(tokens, y0=10.0, y1=22.0, bloque=0):
    out = []
    x = 10.0
    for idx, tok in enumerate(tokens):
        w = max(8.0, len(tok) * 6.0)
        out.append((x, y0, x + w, y1, tok, bloque, 0, idx))
        x += w + 4.0
    return out


class TestTeatroDosPuntos(unittest.TestCase):
    def setUp(self):
        self._prev_voz = getattr(estado_app, "voz_teatro_persistente", None)
        self._prev_obra = getattr(estado_app, "_ultima_obra_teatro", None)
        self._prev_modo = getattr(estado_app, "modo_lectura", "libro")
        self._prev_snap = getattr(estado_app, "snapshot_oraciones_raw", None)
        estado_app.voz_teatro_persistente = None
        estado_app._ultima_obra_teatro = None
        estado_app.modo_lectura = "libro"
        _cache_reemplazos_ram.clear()

    def tearDown(self):
        estado_app.voz_teatro_persistente = self._prev_voz
        estado_app._ultima_obra_teatro = self._prev_obra
        estado_app.modo_lectura = self._prev_modo
        estado_app.snapshot_oraciones_raw = self._prev_snap
        _cache_reemplazos_ram.clear()

    def _filtros_dos_puntos(self, obra="General"):
        return {
            "chk-urls": False,
            "chk-paren": False,
            "chk-corch": False,
            "chk-llaves": False,
            "chk-referencias": False,
            "usarBloquesNativos": True,
            "sensibilidadSalto": 0.5,
            "detectarSangria": True,
            "modo_teatro": True,
            "obra_actual": obra,
            "teatro_modo_captura": "dos_puntos",
        }

    def test_corta_oraciones_en_nombre_espacio_dos_puntos_guion_y_nombre_compuesto(self):
        reparto = {
            "Sergio": {"voz": "voz_sergio", "on": True},
            "María": {"voz": "voz_maria", "on": True},
            "Don Quijote": {"voz": "voz_quijote", "on": True},
        }
        palabras = _linea_palabras([
            "Intro", "del", "Dr.", "Sergio", ":", "Hola", "a", "todos",
            "—Maria:", "Qué", "tal",
            "Don", "Quijote:", "En", "un", "lugar",
        ])
        with patch.object(pt, "_obtener_reparto_teatro_activo", return_value=reparto):
            oraciones = pt.procesar_oraciones_de_palabras(
                palabras, {}, filtros_externos=self._filtros_dos_puntos()
            )

        textos = [o["texto"] for o in oraciones]
        self.assertEqual(
            len(textos),
            4,
            f"Debe cortar antes de 'Sergio :', '—Maria:' y 'Don Quijote:'; obtuvo: {textos}",
        )
        self.assertTrue(textos[1].startswith("Sergio"), f"Esperaba cue Sergio en [1]: {textos}")
        self.assertTrue("Maria:" in textos[2], f"Esperaba cue —Maria: en [2]: {textos}")
        self.assertTrue(textos[3].startswith("Don Quijote:"), f"Esperaba cue Don Quijote: en [3]: {textos}")

    def test_cambio_de_voz_en_dos_puntos_soporta_clave_con_colon_y_override_de_modo(self):
        reparto = {
            "Sergio:": {"voz": "voz_sergio", "on": True},
            "María": {"voz": "voz_maria", "on": True},
        }
        # Aunque ajustes en disco tenga 'marcaje', pasar teatro_modo_captura='dos_puntos' debe resolver voz
        with patch.object(pt, "cargar_ajustes_lectura", return_value={"teatro_modo_captura": "marcaje"}), \
             patch.object(pt, "_obtener_reparto_teatro_activo", return_value=reparto):
            txt1, voz1 = pt.aplicar_reemplazos(
                "Sergio : El problema es el escape.",
                {},
                filtros=self._filtros_dos_puntos(),
                modo_teatro=True,
                obra_actual="General",
            )
            txt2, voz2 = pt.aplicar_reemplazos(
                "—Maria: Siempre buscas la falla.",
                {},
                filtros=self._filtros_dos_puntos(),
                modo_teatro=True,
                obra_actual="General",
            )

        self.assertEqual(voz1, "voz_sergio")
        self.assertEqual(txt1, "El problema es el escape.")
        self.assertEqual(voz2, "voz_maria")
        self.assertEqual(txt2, "Siempre buscas la falla.")

    def test_streaming_no_envenena_cache_al_cambiar_de_marcaje_a_dos_puntos_ni_al_cambiar_reparto(self):
        reparto_v1 = {"Sergio": {"voz": "voz_sergio_v1", "on": True}}
        reparto_v2 = {"Sergio": {"voz": "voz_sergio_v2", "on": True}}

        # 1) Primero corre en modo marcaje (no debe envenenar la caché para dos_puntos)
        with patch("backend.audio.motor_audio.streaming.cargar_ajustes_lectura", return_value={"teatro_modo_captura": "marcaje"}), \
             patch("backend.audio.motor_audio.streaming.cargar_diccionario", return_value={}), \
             patch.object(pt, "cargar_ajustes_lectura", return_value={"teatro_modo_captura": "marcaje"}), \
             patch.object(pt, "_obtener_reparto_teatro_activo", return_value=reparto_v1):
            _, voz_marcaje, _ = _preparar_texto_y_voz_streaming(
                "Sergio: Hola mundo.", "voz_hud", True, "General"
            )
        self.assertEqual(voz_marcaje, "voz_hud")

        # 2) Usuario cambia a modo dos_puntos con la misma oración -> DEBE cambiar a voz_sergio_v1
        with patch("backend.audio.motor_audio.streaming.cargar_ajustes_lectura", return_value={"teatro_modo_captura": "dos_puntos"}), \
             patch("backend.audio.motor_audio.streaming.cargar_diccionario", return_value={}), \
             patch.object(pt, "cargar_ajustes_lectura", return_value={"teatro_modo_captura": "dos_puntos"}), \
             patch.object(pt, "_obtener_reparto_teatro_activo", return_value=reparto_v1):
            txt_dp, voz_dp, _ = _preparar_texto_y_voz_streaming(
                "Sergio: Hola mundo.", "voz_hud", True, "General"
            )
        self.assertEqual(voz_dp, "voz_sergio_v1")
        self.assertEqual(txt_dp, "Hola mundo.")

        # 3) Usuario cambia la voz del actor en el reparto -> DEBE tomar voz_sergio_v2 sin reiniciar
        with patch("backend.audio.motor_audio.streaming.cargar_ajustes_lectura", return_value={"teatro_modo_captura": "dos_puntos"}), \
             patch("backend.audio.motor_audio.streaming.cargar_diccionario", return_value={}), \
             patch.object(pt, "cargar_ajustes_lectura", return_value={"teatro_modo_captura": "dos_puntos"}), \
             patch.object(pt, "_obtener_reparto_teatro_activo", return_value=reparto_v2):
            _, voz_dp2, _ = _preparar_texto_y_voz_streaming(
                "Sergio: Hola mundo.", "voz_hud", True, "General"
            )
        self.assertEqual(voz_dp2, "voz_sergio_v2")

    def test_primera_carga_de_pagina_pasa_filtros_ui_dos_puntos_a_segmentacion(self):
        fake_doc = MagicMock()
        fake_doc.name = "obra.pdf"
        palabras = _linea_palabras(["Texto", "previo", "Sergio", ":", "Diálogo", "uno"])
        reparto = {"Sergio": {"voz": "voz_sergio", "on": True}}

        # Aunque ajustes en disco tenga teatro_activo=False, filtros_ui con modo_teatro=True y dos_puntos debe cortar
        with patch.object(pt, "cargar_ajustes_lectura", return_value={"teatro_activo": False, "teatro_modo_captura": "marcaje"}), \
             patch.object(pt, "_obtener_reparto_teatro_activo", return_value=reparto):
            oraciones = _segmentar_y_filtrar_oraciones_pagina(
                fake_doc, 0, palabras, {}, self._filtros_dos_puntos()
            )

        self.assertEqual(len(oraciones), 2, f"Primera carga debe respetar filtros_ui dos_puntos: {[o['texto'] for o in oraciones]}")
        self.assertTrue(oraciones[1]["texto"].startswith("Sergio"))


if __name__ == "__main__":
    unittest.main()
