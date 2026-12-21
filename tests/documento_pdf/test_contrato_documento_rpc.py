import inspect
import unittest

import backend.documento.gestor_documento_rpc as rpc
from backend.core.estado_global import estado_app
from backend.core.webview_bridge import puente_webview


EXPECTED_EXPOSED_RPCS = {
    "_obtener_reparto_teatro_activo",
    "abrir_archivo_legal",
    "agregar_anotacion_freetext",
    "agregar_subrayados_lote",
    "aplicar_fusion_pdf_actual",
    "aplicar_orden_paginas_pdf_actual",
    "autodetectar_layout_pagina",
    "buscar_fuentes_editor",
    "cambiar_capa_elemento_rpc",
    "cancelar_batch_ocr",
    "cancelar_traduccion_documento",
    "cargar_ajustes_lectura",
    "cargar_api_keys_json",
    "cargar_atajos_desde_python",
    "cargar_diccionario",
    "cargar_diccionario_teatro",
    "cargar_documento",
    "cargar_estado_tutorial",
    "cargar_kokoro_blends",
    "cargar_lista_favoritos",
    "cargar_marcas_teatro",
    "cargar_progreso_libro",
    "cargar_prompts_personalizados",
    "cargar_reglas_libro",
    "cargar_voz_default",
    "cerrar_aplicacion_confirmado",
    "confirmar_guardado_pdf_rpc",
    "crear_cuadro_texto_pdf",
    "crear_figura_pdf_rpc",
    "descargar_fuente_editor",
    "descartar_cambios_pdf_rpc",
    "deshacer_edicion_pdf",
    "detectar_si_documento_es_escaneado",
    "editar_figura_pdf_rpc",
    "editar_texto_pdf",
    "ejecutar_batch_ocr",
    "eliminar_audio_sfx_comic_rpc",
    "eliminar_elemento_pdf",
    "eliminar_subrayado_punto",
    "eliminar_subrayados_area",
    "establecer_comic_solo_globos",
    "establecer_idioma_ocr_rpc",
    "establecer_modo_lectura",
    "establecer_modo_ocr_precision",
    "exportar_pdf_configurado",
    "forzar_ocr_pagina_actual",
    "guardar_ajustes_lectura",
    "guardar_api_keys_json",
    "guardar_atajos_en_python",
    "guardar_diccionario",
    "guardar_diccionario_teatro",
    "guardar_estado_tutorial",
    "guardar_kokoro_blends",
    "guardar_layout_editable_comic",
    "guardar_lista_favoritos",
    "guardar_marcas_teatro",
    "guardar_orden_paginas_como_copia",
    "guardar_progreso_libro",
    "guardar_prompts_personalizados",
    "guardar_reglas_libro",
    "guardar_voz_default",
    "iniciar_lookahead_layout",
    "iniciar_traduccion_documento_batch",
    "insertar_imagen_pdf_rpc",
    "invalidar_layout_pagina",
    "juntar_pdfs_como_copia",
    "limpiar_historial_edicion_pdf",
    "listar_audios_sfx_comic_rpc",
    "listar_fuentes_editor",
    "mover_elemento_pdf",
    "obtener_archivo_inicial",
    "obtener_audio_sfx_comic_rpc",
    "obtener_bloques_texto_pagina",
    "obtener_elementos_pagina",
    "obtener_escenas_vinietas_pagina",
    "obtener_estado_cambios_pdf",
    "obtener_estado_modo_lectura",
    "obtener_fuente_local_css",
    "obtener_idiomas_ocr_rpc",
    "obtener_imagen_vinieta_escalada",
    "obtener_info_pdf_organizador",
    "obtener_layout_editable_comic",
    "obtener_memoria_traduccion_pdf",
    "obtener_miniatura_pagina",
    "obtener_miniaturas_organizador",
    "obtener_pagina_data",
    "obtener_todos_subrayados",
    "obtener_todos_subrayados_biblioteca",
    "obtener_vista_rapida_pagina",
    "pre_cache_ocr_pagina",
    "reaplicar_filtros_desde_snapshot",
    "recortar_zona_como_imagen_rpc",
    "redimensionar_elemento_pdf",
    "reemplazar_imagen_pdf",
    "restaurar_layout_editable_comic",
    "rotar_imagen_pdf",
    "seleccionar_archivo",
    "seleccionar_e_importar_audio_sfx_comic",
    "seleccionar_imagen_reemplazo",
    "seleccionar_pdfs_multiples",
    "sugerir_equivalente_descargable_editor",
    "traducir_documento_pagina",
}

EXPECTED_CORE_DOCUMENT_SIGNATURES = {
    "obtener_archivo_inicial": "()",
    "establecer_modo_lectura": "(modo='libro', direccion=None)",
    "establecer_comic_solo_globos": "(activo=True)",
    "obtener_estado_modo_lectura": "()",
    "obtener_layout_editable_comic": "(num_pagina, direccion=None)",
    "guardar_layout_editable_comic": "(num_pagina, vinietas, globos, direccion=None)",
    "restaurar_layout_editable_comic": "(num_pagina, direccion=None)",
    "obtener_escenas_vinietas_pagina": "(num_pagina, direccion=None, forzar=False)",
    "obtener_imagen_vinieta_escalada": "(num_pagina, bbox_norm, max_ancho=1600, max_alto=1080, puntos_norm=None)",
    "cargar_documento": "(ruta, tipo_documento=None)",
    "seleccionar_archivo": "()",
    "obtener_vista_rapida_pagina": "(num, incluir_palabras=False)",
    "obtener_pagina_data": "(num, lista_cortes_v=None, limites_h=None, dict_activo=None, forzar_ocr=False, auto_ocr=None, zonas_excluidas=None, recorte_pdf=None, incluir_imagen=True, *args, **kwargs)",
    "obtener_solo_texto_pagina_ligera": "(num, dict_activo, layout_pagina=None, auto_layout=False)",
    "forzar_ocr_pagina_actual": "(num=None, lista_cortes_v=None, limites_h=None, dict_activo=None, zonas_excluidas=None, recorte_pdf=None, *args, **kwargs)",
}


class TestContratoDocumentoRPC(unittest.TestCase):
    def setUp(self):
        self._prev_doc = estado_app.doc
        self._prev_archivo_inicial = getattr(estado_app, "archivo_inicial", "")
        self._prev_modo = getattr(estado_app, "modo_lectura", "libro")
        self._prev_dir = getattr(estado_app, "direccion_comic", "ltr")
        self._prev_solo_globos = getattr(estado_app, "comic_solo_globos", True)
        self._prev_es_comic = getattr(estado_app, "es_documento_comic", False)
        self._prev_dir_sug = getattr(estado_app, "direccion_comic_sugerida", "ltr")

    def tearDown(self):
        estado_app.doc = self._prev_doc
        estado_app.archivo_inicial = self._prev_archivo_inicial
        estado_app.modo_lectura = self._prev_modo
        estado_app.direccion_comic = self._prev_dir
        estado_app.comic_solo_globos = self._prev_solo_globos
        estado_app.es_documento_comic = self._prev_es_comic
        estado_app.direccion_comic_sugerida = self._prev_dir_sug

    def test_todos_los_rpcs_expuestos_en_puente_webview_y_api_container(self):
        expuestos = set(puente_webview._funciones_expuestas.keys())
        faltantes = EXPECTED_EXPOSED_RPCS - expuestos
        self.assertEqual(faltantes, set(), f"Faltan RPCs en puente_webview: {sorted(faltantes)}")

        for nombre in sorted(EXPECTED_EXPOSED_RPCS):
            self.assertTrue(
                hasattr(puente_webview.api_container, nombre),
                f"puente_webview.api_container no expone {nombre}",
            )
            fn_container = getattr(puente_webview.api_container, nombre)
            self.assertTrue(callable(fn_container), f"{nombre} en api_container no es callable")
            self.assertIs(fn_container, puente_webview._funciones_expuestas[nombre])

    def test_reexports_y_firmas_en_gestor_documento_rpc(self):
        for nombre, firma_esperada in EXPECTED_CORE_DOCUMENT_SIGNATURES.items():
            self.assertTrue(hasattr(rpc, nombre), f"gestor_documento_rpc no exporta {nombre}")
            fn = getattr(rpc, nombre)
            self.assertTrue(callable(fn), f"{nombre} no es callable")
            self.assertEqual(str(inspect.signature(fn)), firma_esperada, f"Firma modificada en {nombre}")
            if nombre in EXPECTED_EXPOSED_RPCS:
                self.assertIs(
                    getattr(puente_webview.api_container, nombre),
                    fn,
                    f"api_container.{nombre} difiere del re-export en gestor_documento_rpc",
                )

    def test_contrato_funcional_basico_sin_documento_y_modo_lectura(self):
        estado_app.doc = None
        estado_app.archivo_inicial = "demo.pdf"
        self.assertEqual(rpc.obtener_archivo_inicial(), "demo.pdf")
        self.assertEqual(rpc.obtener_archivo_inicial(), "")

        estado_app.es_documento_comic = True
        estado_app.direccion_comic_sugerida = "rtl"
        res_modo = rpc.establecer_modo_lectura("comic")
        self.assertEqual(res_modo["modo_lectura"], "comic")
        self.assertEqual(res_modo["direccion_comic"], "rtl")

        res_globos = rpc.establecer_comic_solo_globos(False)
        self.assertFalse(res_globos["comic_solo_globos"])

        self.assertEqual(rpc.establecer_modo_lectura("invalido")["modo_lectura"], "libro")
        self.assertIsNone(rpc.obtener_vista_rapida_pagina(0))
        self.assertIsNone(rpc.obtener_pagina_data(0))
        self.assertEqual(rpc.obtener_solo_texto_pagina_ligera(0, {}), [])
        self.assertFalse(rpc.forzar_ocr_pagina_actual()["exito"])
        self.assertFalse(rpc.obtener_layout_editable_comic("no-num")["ok"])
        self.assertFalse(rpc.obtener_layout_editable_comic(0)["ok"])
        self.assertFalse(rpc.obtener_imagen_vinieta_escalada(0, [0, 0])["ok"])
        self.assertFalse(rpc.obtener_escenas_vinietas_pagina(0)["ok"])


if __name__ == "__main__":
    unittest.main()
