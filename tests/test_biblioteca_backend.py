import json
import os
import tempfile
import unittest
from unittest.mock import MagicMock, patch

import requests

import fitz
from backend.core.estado_global import estado_app
from backend.estudio import biblioteca_apis, biblioteca_apis_extra, gestor_biblioteca


class TestBibliotecaApisUnit(unittest.TestCase):
    def test_normalizar_gutendex_prefiere_epub_sobre_pdf_y_txt_y_excluye_zip(self):
        raw = {
            "id": 1342,
            "title": "Pride and Prejudice",
            "authors": [{"name": "Austen, Jane"}],
            "languages": ["en"],
            "subjects": ["Courtship -- Fiction", "England -- Social life and customs"],
            "download_count": 54321,
            "formats": {
                "text/plain; charset=utf-8": "https://www.gutenberg.org/files/1342/1342-0.txt",
                "application/pdf": "https://www.gutenberg.org/files/1342/1342-pdf.pdf",
                "application/epub+zip": "https://www.gutenberg.org/ebooks/1342.epub.images",
                "application/zip": "https://www.gutenberg.org/files/1342/1342-0.zip",
                "image/jpeg": "https://www.gutenberg.org/cache/epub/1342/pg1342.cover.medium.jpg",
            },
        }
        libro = biblioteca_apis.normalizar_libro_gutendex(raw)
        self.assertEqual(libro["id"], "gutendex:1342")
        self.assertEqual(libro["fuente"], "gutendex")
        self.assertTrue(libro["leible_en_app"])
        self.assertEqual(libro["formato_descarga"], "epub")
        self.assertEqual(libro["url_descarga"], "https://www.gutenberg.org/ebooks/1342.epub.images")
        self.assertEqual(libro["portada_url"], "https://www.gutenberg.org/cache/epub/1342/pg1342.cover.medium.jpg")
        self.assertEqual(libro["autores"], ["Austen, Jane"])

    def test_normalizar_gutendex_excluye_zip_no_epub(self):
        raw = {
            "id": 999,
            "title": "Solo Zip",
            "authors": [{"name": "Autor"}],
            "languages": ["es"],
            "subjects": [],
            "download_count": 10,
            "formats": {
                "application/zip": "https://www.gutenberg.org/files/999/999.zip",
            },
        }
        libro = biblioteca_apis.normalizar_libro_gutendex(raw)
        self.assertFalse(libro["leible_en_app"])
        self.assertEqual(libro["formato_descarga"], "")
        self.assertEqual(libro["url_descarga"], "")

    def test_normalizar_openlibrary_y_deduplicacion_prefiere_leible(self):
        ol_raw = {
            "key": "/works/OL123W",
            "title": "Pride and Prejudice",
            "author_name": ["Jane Austen"],
            "language": ["eng"],
            "subject": ["Romance"],
            "first_publish_year": 1813,
            "cover_i": 8231990,
        }
        ol_libro = biblioteca_apis.normalizar_libro_openlibrary(ol_raw)
        self.assertEqual(ol_libro["id"], "openlibrary:OL123W")
        self.assertEqual(ol_libro["fuente"], "openlibrary")
        self.assertFalse(ol_libro["leible_en_app"])
        self.assertEqual(ol_libro["anio"], 1813)

        gut_libro = {
            "id": "gutendex:1342",
            "fuente": "gutendex",
            "titulo": "Pride and Prejudice",
            "autores": ["Jane Austen"],
            "idiomas": ["en"],
            "temas": ["Fiction"],
            "portada_url": "https://www.gutenberg.org/cover.jpg",
            "sinopsis": "",
            "anio": None,
            "descargas": 5000,
            "leible_en_app": True,
            "formato_descarga": "epub",
            "url_descarga": "https://www.gutenberg.org/ebooks/1342.epub.images",
            "url_externa": "https://www.gutenberg.org/ebooks/1342",
            "ruta_local": "",
            "ultima_pagina": 0,
            "es_favorito": False,
            "en_leidos": False,
        }
        dedup = biblioteca_apis.deduplicar_libros([ol_libro, gut_libro])
        self.assertEqual(len(dedup), 1)
        self.assertEqual(dedup[0]["id"], "gutendex:1342")
        self.assertTrue(dedup[0]["leible_en_app"])


class TestGestorBibliotecaUnit(unittest.TestCase):
    def setUp(self):
        self._tmpdir = tempfile.TemporaryDirectory()
        self._orig_base_dir = estado_app.base_dir
        estado_app.base_dir = self._tmpdir.name

    def tearDown(self):
        estado_app.base_dir = self._orig_base_dir
        self._tmpdir.cleanup()

    def test_unifica_biblioteca_json_solo_lectura_y_persiste_favoritos_y_leidos(self):
        libro_local = os.path.join(self._tmpdir.name, "mi_novela.pdf")
        with open(libro_local, "wb") as f:
            f.write(b"%PDF-1.4 test")
        libro_inexistente = os.path.join(self._tmpdir.name, "borrado.pdf")

        bib_path = os.path.join(self._tmpdir.name, "biblioteca.json")
        contenido_bib = {
            libro_local: {"ultima_pagina": 12, "titulo": "Mi Novela"},
            libro_inexistente: {"ultima_pagina": 5, "titulo": "Borrado"},
        }
        with open(bib_path, "w", encoding="utf-8") as f:
            json.dump(contenido_bib, f)

        libro_api = {
            "id": "gutendex:10",
            "fuente": "gutendex",
            "titulo": "Don Quijote",
            "autores": ["Cervantes"],
            "idiomas": ["es"],
            "temas": ["Adventure", "Classics"],
            "portada_url": "",
            "sinopsis": "",
            "anio": 1605,
            "descargas": 1000,
            "leible_en_app": True,
            "formato_descarga": "epub",
            "url_descarga": "https://www.gutenberg.org/ebooks/10.epub.images",
            "url_externa": "https://www.gutenberg.org/ebooks/10",
            "ruta_local": "",
            "ultima_pagina": 0,
            "es_favorito": False,
            "en_leidos": False,
        }

        res_fav = gestor_biblioteca.alternar_favorito_biblioteca(libro_api)
        self.assertTrue(res_fav["ok"])
        self.assertTrue(res_fav["es_favorito"])

        res_leido = gestor_biblioteca.marcar_libro_leido_biblioteca(libro_api)
        self.assertTrue(res_leido["ok"])
        self.assertTrue(res_leido["en_leidos"])
        self.assertIn("Adventure", res_leido["perfil"]["temas"])

        with patch.object(biblioteca_apis, "obtener_famosos_gutendex", return_value=([libro_api], None)), \
             patch.object(biblioteca_apis, "buscar_por_tema_gutendex", return_value=([libro_api], None)), \
             patch.object(biblioteca_apis, "obtener_trending_openlibrary", return_value=([], None)), \
             patch.object(biblioteca_apis, "buscar_por_tema_openlibrary", return_value=([], None)):
            cat = gestor_biblioteca.obtener_catalogo_biblioteca(idioma_ui="es", forzar_refresco=True)

        self.assertTrue(cat["ok"])
        self.assertFalse(cat["modo_offline"])
        carriles_por_id = {c["id"]: c for c in cat["carriles"]}
        seguir = carriles_por_id["seguir_leyendo"]["libros"]
        self.assertTrue(any(x["ruta_local"] == libro_local and x["ultima_pagina"] == 12 for x in seguir))
        self.assertTrue(any(x["id"] == "gutendex:10" for x in seguir))
        self.assertFalse(any(x["ruta_local"] == libro_inexistente for x in seguir))
        self.assertEqual(carriles_por_id["favoritos"]["libros"][0]["id"], "gutendex:10")
        self.assertEqual(carriles_por_id["sugerencias"]["razon_personalizacion"]["tipo"], "actividad")

        # biblioteca.json debe permanecer intacto
        with open(bib_path, "r", encoding="utf-8") as f:
            self.assertEqual(json.load(f), contenido_bib)

    def test_prioriza_descargables_en_carruseles_y_separa_no_descargables_en_apartado(self):
        descargable = {
            "id": "gutendex:2000",
            "fuente": "gutendex",
            "titulo": "Don Quijote",
            "autores": ["Cervantes"],
            "idiomas": ["es"],
            "temas": ["Fiction"],
            "portada_url": "",
            "sinopsis": "",
            "anio": 1605,
            "descargas": 9000,
            "leible_en_app": True,
            "formato_descarga": "epub",
            "url_descarga": "https://www.gutenberg.org/ebooks/2000.epub.images",
            "url_externa": "https://www.gutenberg.org/ebooks/2000",
            "ruta_local": "",
            "ultima_pagina": 0,
            "es_favorito": False,
            "en_leidos": False,
        }
        solo_ficha = {
            "id": "openlibrary:OL99W",
            "fuente": "openlibrary",
            "titulo": "Libro Solo Referencia",
            "autores": ["Autor Comercial"],
            "idiomas": ["es"],
            "temas": ["Fiction"],
            "portada_url": "",
            "sinopsis": "",
            "anio": 2020,
            "descargas": 50,
            "leible_en_app": False,
            "formato_descarga": "",
            "url_descarga": "",
            "url_externa": "https://openlibrary.org/works/OL99W",
            "ruta_local": "",
            "ultima_pagina": 0,
            "es_favorito": False,
            "en_leidos": False,
        }

        with patch.object(biblioteca_apis, "obtener_famosos_gutendex", return_value=([descargable], None)), \
             patch.object(biblioteca_apis, "buscar_por_tema_gutendex", return_value=([descargable], None)), \
             patch.object(biblioteca_apis, "obtener_trending_openlibrary", return_value=([solo_ficha], None)), \
             patch.object(biblioteca_apis, "buscar_por_tema_openlibrary", return_value=([solo_ficha], None)):
            cat = gestor_biblioteca.obtener_catalogo_biblioteca(idioma_ui="es", forzar_refresco=True)

        carriles = {c["id"]: c for c in cat["carriles"]}
        self.assertTrue(all(b["leible_en_app"] for b in carriles["famosos"]["libros"]))
        self.assertTrue(all(b["leible_en_app"] for b in carriles["sugerencias"]["libros"]))
        self.assertIn("catalogo_externo", carriles)
        self.assertEqual([b["id"] for b in carriles["catalogo_externo"]["libros"]], ["openlibrary:OL99W"])
        self.assertTrue(carriles["catalogo_externo"].get("solo_referencia"))
        self.assertTrue(cat["destacado"]["leible_en_app"])

        with patch.object(biblioteca_apis, "buscar_en_apis", return_value=([solo_ficha, descargable], [])):
            busq = gestor_biblioteca.buscar_libros_biblioteca("libro")
        self.assertEqual([b["id"] for b in busq["libros"]], ["gutendex:2000", "openlibrary:OL99W"])

    def test_resiliente_offline_cuando_apis_fallan(self):
        libro_cache = {
            "id": "gutendex:42",
            "fuente": "gutendex",
            "titulo": "Libro Cacheado",
            "autores": ["Autor Cache"],
            "idiomas": ["es"],
            "temas": ["Science"],
            "portada_url": "",
            "sinopsis": "",
            "anio": 1900,
            "descargas": 50,
            "leible_en_app": True,
            "formato_descarga": "txt",
            "url_descarga": "https://www.gutenberg.org/files/42/42.txt",
            "url_externa": "https://www.gutenberg.org/ebooks/42",
            "ruta_local": "",
            "ultima_pagina": 0,
            "es_favorito": False,
            "en_leidos": False,
        }
        gestor_biblioteca.alternar_favorito_biblioteca(libro_cache)

        with patch.object(biblioteca_apis, "obtener_famosos_gutendex", return_value=([], "gutendex: timeout")), \
             patch.object(biblioteca_apis, "buscar_por_tema_gutendex", return_value=([], "gutendex: timeout")), \
             patch.object(biblioteca_apis, "obtener_trending_openlibrary", return_value=([], "openlibrary: HTTP 500")), \
             patch.object(biblioteca_apis, "buscar_por_tema_openlibrary", return_value=([], "openlibrary: invalid JSON")):
            cat = gestor_biblioteca.obtener_catalogo_biblioteca(idioma_ui="es", forzar_refresco=True)

        self.assertTrue(cat["ok"])
        self.assertTrue(cat["modo_offline"])
        self.assertGreaterEqual(len(cat["errores_api"]), 2)
        carriles_por_id = {c["id"]: c for c in cat["carriles"]}
        self.assertTrue(len(carriles_por_id["favoritos"]["libros"]) >= 1)

        with patch.object(biblioteca_apis, "buscar_en_apis", return_value=([], ["gutendex: RequestException", "openlibrary: RequestException"])):
            busq = gestor_biblioteca.buscar_libros_biblioteca("Cacheado")
        self.assertTrue(busq["ok"])
        self.assertTrue(busq["modo_offline"])
        self.assertGreaterEqual(len(busq["errores_api"]), 1)
        self.assertEqual(busq["libros"][0]["id"], "gutendex:42")

    def test_seguridad_descarga_rechaza_ssrf_y_path_traversal(self):
        urls_invalidas = [
            "http://www.gutenberg.org/ebooks/1.epub",
            "https://127.0.0.1/secret.epub",
            "https://localhost/secret.epub",
            "https://evil.com/malware.epub",
        ]
        for url in urls_invalidas:
            res = gestor_biblioteca.descargar_y_preparar_libro_biblioteca({
                "id": "gutendex:1",
                "titulo": "../../evil",
                "formato_descarga": "epub",
                "url_descarga": url,
            })
            self.assertFalse(res["ok"], f"Debió rechazar URL: {url}")
            self.assertTrue(bool(res.get("error")))

    def test_seguridad_descarga_valida_contencion_y_limite_tamano(self):
        mock_resp = MagicMock()
        mock_resp.status_code = 200
        mock_resp.is_redirect = False
        mock_resp.headers = {"Content-Length": str(60 * 1024 * 1024)}
        mock_resp.iter_content.return_value = [b"a" * 1024]

        with patch("backend.estudio.gestor_biblioteca.requests.get", return_value=mock_resp):
            res = gestor_biblioteca.descargar_y_preparar_libro_biblioteca({
                "id": "gutendex:1342",
                "titulo": "../../../etc/passwd",
                "formato_descarga": "epub",
                "url_descarga": "https://www.gutenberg.org/ebooks/1342.epub.images",
            })
        self.assertFalse(res["ok"])
        self.assertIn("50", res["error"])

    def test_seguridad_descarga_rechaza_redireccion_a_host_no_permitido(self):
        mock_redir = MagicMock()
        mock_redir.status_code = 302
        mock_redir.headers = {"Location": "https://evil.example/payload.epub"}

        with patch("backend.estudio.gestor_biblioteca.requests.get", return_value=mock_redir):
            res = gestor_biblioteca.descargar_y_preparar_libro_biblioteca({
                "id": "gutendex:99",
                "titulo": "Redirect Test",
                "formato_descarga": "epub",
                "url_descarga": "https://www.gutenberg.org/ebooks/99.epub.images",
            })
        self.assertFalse(res["ok"])
        self.assertIn("permitido", res["error"].lower())

    def test_abrir_enlace_externo_valida_esquema_y_host(self):
        self.assertFalse(gestor_biblioteca.abrir_enlace_externo_biblioteca("http://openlibrary.org/works/OL1W")["ok"])
        self.assertFalse(gestor_biblioteca.abrir_enlace_externo_biblioteca("https://evil.example/phish")["ok"])
        with patch("backend.estudio.gestor_biblioteca.webbrowser.open", return_value=True) as mock_open:
            res = gestor_biblioteca.abrir_enlace_externo_biblioteca("https://openlibrary.org/works/OL1W")
            self.assertTrue(res["ok"])
            mock_open.assert_called_once()


class TestBibliotecaLiveApis(unittest.TestCase):
    def test_live_gutendex_y_openlibrary_devuelven_libros_normalizados(self):
        gut_libros, gut_err = biblioteca_apis.obtener_famosos_gutendex(idioma="es")
        self.assertIsNone(gut_err, f"Gutendex error: {gut_err}")
        self.assertGreater(len(gut_libros), 0)
        self.assertIn("titulo", gut_libros[0])

        ol_libros, ol_err = biblioteca_apis.buscar_openlibrary("quijote")
        self.assertIsNone(ol_err, f"Open Library error: {ol_err}")
        self.assertGreater(len(ol_libros), 0)
        self.assertIn("titulo", ol_libros[0])

    def test_live_archive_comics_y_mangadex_devuelven_items_normalizados(self):
        comics, err_arc = biblioteca_apis_extra.obtener_comics_archive(pagina=1, limite=3)
        self.assertIsNone(err_arc, f"Archive.org error: {err_arc}")
        self.assertGreater(len(comics), 0)
        self.assertEqual(comics[0]["fuente"], "archive")
        self.assertEqual(comics[0]["categoria"], "comic")

        mangas, err_md = biblioteca_apis_extra.obtener_mangadex_populares(idioma_ui="es", limite=3)
        self.assertIsNone(err_md, f"MangaDex error: {err_md}")
        self.assertGreater(len(mangas), 0)
        self.assertEqual(mangas[0]["fuente"], "mangadex")
        self.assertIn(mangas[0]["categoria"], ("manga", "manhwa"))


class TestBibliotecaExtraUnit(unittest.TestCase):
    def test_normalizar_archive_y_resolver_pdf_valida_identificador(self):
        url_bad, err_bad = biblioteca_apis_extra.resolver_url_pdf_archive("../etc/passwd")
        self.assertIsNone(url_bad)
        self.assertIsNotNone(err_bad)

        mock_meta = {
            "result": [
                {"name": "comic_huge.pdf", "format": "Image Container PDF", "size": str(80 * 1024 * 1024)},
                {"name": "comic_clean.pdf", "format": "Text PDF", "size": str(5 * 1024 * 1024)},
            ]
        }
        with patch("backend.estudio.biblioteca_apis_extra._get_json", return_value=(mock_meta, None)):
            url_ok, err_ok = biblioteca_apis_extra.resolver_url_pdf_archive("batman_1940")
        self.assertIsNone(err_ok)
        self.assertEqual(url_ok, "https://archive.org/download/batman_1940/comic_clean.pdf")

    def test_normalizar_mangadex_detecta_manhwa_y_manga(self):
        raw_ko = {
            "id": "11111111-1111-1111-1111-111111111111",
            "attributes": {
                "title": {"en": "Solo Leveling Test"},
                "originalLanguage": "ko",
                "tags": [{"attributes": {"name": {"en": "Action"}}}],
            },
            "relationships": [
                {"type": "cover_art", "attributes": {"fileName": "cover.jpg"}},
                {"type": "author", "attributes": {"name": "Chugong"}},
            ],
        }
        raw_ja = {
            "id": "22222222-2222-2222-2222-222222222222",
            "attributes": {
                "title": {"en": "One Piece Test"},
                "originalLanguage": "ja",
                "tags": [],
            },
            "relationships": [],
        }
        with patch("backend.estudio.biblioteca_apis_extra._get_json", return_value=({"data": [raw_ko, raw_ja]}, None)):
            items, err = biblioteca_apis_extra.obtener_mangadex_populares(idioma_ui="es", limite=5)
        self.assertIsNone(err)
        self.assertEqual(len(items), 2)
        self.assertEqual(items[0]["categoria"], "manhwa")
        self.assertEqual(items[0]["formato_descarga"], "mangadex_capitulos")
        self.assertIn("cover.jpg.256.jpg", items[0]["portada_url"])
        self.assertEqual(items[1]["categoria"], "manga")

    def test_capitulos_y_paginas_mangadex_validan_uuid(self):
        caps, err = biblioteca_apis_extra.obtener_capitulos_mangadex("not-a-uuid")
        self.assertEqual(caps, [])
        self.assertIsNotNone(err)

        base, ch_hash, files, mode, err_p = biblioteca_apis_extra.obtener_paginas_capitulo_mangadex("bad-uuid")
        self.assertEqual(files, [])
        self.assertIsNotNone(err_p)


class TestGestorBibliotecaPhase2(unittest.TestCase):
    def setUp(self):
        self._tmpdir = tempfile.TemporaryDirectory()
        self._orig_base_dir = estado_app.base_dir
        estado_app.base_dir = self._tmpdir.name

    def tearDown(self):
        estado_app.base_dir = self._orig_base_dir
        self._tmpdir.cleanup()

    def test_catalogo_incluye_4_generos_comics_manga_y_categorias(self):
        libro_demo = {
            "id": "gutendex:1",
            "fuente": "gutendex",
            "categoria": "libro",
            "titulo": "Dracula",
            "autores": ["Stoker"],
            "idiomas": ["en"],
            "temas": ["Horror"],
            "portada_url": "",
            "sinopsis": "",
            "anio": 1897,
            "descargas": 1000,
            "leible_en_app": True,
            "formato_descarga": "epub",
            "url_descarga": "https://www.gutenberg.org/ebooks/1.epub.images",
            "url_externa": "https://www.gutenberg.org/ebooks/1",
            "ruta_local": "",
            "ultima_pagina": 0,
            "es_favorito": False,
            "en_leidos": False,
        }
        with patch.object(biblioteca_apis, "obtener_famosos_gutendex", return_value=([libro_demo], None)), \
             patch.object(biblioteca_apis, "buscar_por_tema_gutendex", return_value=([libro_demo], None)), \
             patch.object(biblioteca_apis, "obtener_trending_openlibrary", return_value=([], None)), \
             patch.object(biblioteca_apis, "buscar_por_tema_openlibrary", return_value=([], None)), \
             patch.object(biblioteca_apis_extra, "obtener_comics_archive", return_value=([], None)), \
             patch.object(biblioteca_apis_extra, "obtener_mangadex_populares", return_value=([], None)):
            cat = gestor_biblioteca.obtener_catalogo_biblioteca(idioma_ui="es", forzar_refresco=True)

        self.assertTrue(cat["ok"])
        carriles = {c["id"]: c for c in cat["carriles"]}
        for cid in (
            "genero_accion_aventura",
            "genero_misterio",
            "genero_terror",
            "genero_superacion",
            "comics_gratis",
            "manga_manhwa",
        ):
            self.assertIn(cid, carriles)
            self.assertIn("categoria", carriles[cid])
        self.assertEqual(carriles["comics_gratis"]["categoria"], "comic")
        self.assertEqual(carriles["manga_manhwa"]["categoria"], "manga")
        self.assertEqual(carriles["seguir_leyendo"]["categoria"], "todos")

    def test_descargar_capitulo_mangadex_seguridad_y_compilacion_pymupdf(self):
        cap_uuid = "33333333-3333-3333-3333-333333333333"
        libro = {"id": "mangadex:11111111-1111-1111-1111-111111111111", "titulo": "Manga Test"}

        # 1. Rechaza UUID inválido
        res_bad_id = gestor_biblioteca.descargar_capitulo_mangadex_biblioteca(libro, "invalid-id", "1")
        self.assertFalse(res_bad_id["ok"])

        # 2. Rechaza SSRF en base_url de MangaDex@Home
        with patch.object(
            biblioteca_apis_extra,
            "obtener_paginas_capitulo_mangadex",
            return_value=("https://evil.example", "hash123", ["1.png"], "data-saver", None),
        ):
            res_ssrf = gestor_biblioteca.descargar_capitulo_mangadex_biblioteca(libro, cap_uuid, "1")
        self.assertFalse(res_ssrf["ok"])
        self.assertIn("permitido", res_ssrf["error"].lower())

        # 3. Rechaza más de 120 páginas
        with patch.object(
            biblioteca_apis_extra,
            "obtener_paginas_capitulo_mangadex",
            return_value=("https://uploads.mangadex.org", "hash123", [f"{i}.png" for i in range(125)], "data-saver", None),
        ):
            res_cap = gestor_biblioteca.descargar_capitulo_mangadex_biblioteca(libro, cap_uuid, "1")
        self.assertFalse(res_cap["ok"])
        self.assertIn("120", res_cap["error"])

        # 4. Compila PDF real con PyMuPDF a partir de PNG válido
        doc_img = fitz.open()
        page = doc_img.new_page(width=100, height=120)
        pix = page.get_pixmap()
        png_bytes = pix.tobytes("png")
        doc_img.close()

        mock_resp = MagicMock()
        mock_resp.status_code = 200
        mock_resp.headers = {"Content-Length": str(len(png_bytes))}
        mock_resp.iter_content.return_value = [png_bytes]

        with patch.object(
            biblioteca_apis_extra,
            "obtener_paginas_capitulo_mangadex",
            return_value=("https://uploads.mangadex.org", "hash123", ["p1.png", "p2.png"], "data-saver", None),
        ), patch("backend.estudio.gestor_biblioteca.requests.get", return_value=mock_resp):
            res_ok = gestor_biblioteca.descargar_capitulo_mangadex_biblioteca(libro, cap_uuid, "1")

        self.assertTrue(res_ok["ok"], f"Error inesperado: {res_ok}")
        self.assertEqual(res_ok["formato"], "pdf")
        self.assertEqual(res_ok["paginas"], 2)
        self.assertTrue(os.path.isfile(res_ok["ruta_local"]))
        pdf_doc = fitz.open(res_ok["ruta_local"])
        self.assertEqual(len(pdf_doc), 2)
        pdf_doc.close()

    def test_abrir_enlace_externo_permite_mangadex(self):
        with patch("backend.estudio.gestor_biblioteca.webbrowser.open", return_value=True) as mock_open:
            res = gestor_biblioteca.abrir_enlace_externo_biblioteca("https://mangadex.org/title/11111111-1111-1111-1111-111111111111")
            self.assertTrue(res["ok"])
            mock_open.assert_called_once()


if __name__ == "__main__":
    unittest.main()
