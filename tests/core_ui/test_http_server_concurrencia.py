"""
Tests de concurrencia y resiliencia del servidor HTTP local de pywebview
(`backend/core/http_server.py`).

Reproduce y valida la correccion de `net::ERR_CONNECTION_RESET` al cargar en
paralelo todos los chunks ES modules (`feature-lira-ai-*.js`,
`feature-config-*.js`, `feature-estudio-audio-*.js`, `i18n-locales-*.js`, etc.)
y hojas CSS de `web/` bajo WebView2 en Windows.
"""

from __future__ import annotations

import concurrent.futures
import glob
import json
import os
import sys
import threading
import time
import unittest
import urllib.request

import requests

from backend.core.http_server import LiraHttpServer, _LiraThreadingWSGIServer

RAIZ_PROYECTO = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
WEB_DIR = os.path.join(RAIZ_PROYECTO, "web")
INDEX_HTML = os.path.join(WEB_DIR, "index.html")


def _listar_assets_web() -> list[str]:
    assets = ["index.html"]
    for ruta in sorted(glob.glob(os.path.join(WEB_DIR, "css", "**", "*.css"), recursive=True)):
        assets.append(os.path.relpath(ruta, WEB_DIR).replace(os.sep, "/"))
    for ruta in sorted(glob.glob(os.path.join(WEB_DIR, "dist", "assets", "*.js"))):
        assets.append(os.path.relpath(ruta, WEB_DIR).replace(os.sep, "/"))
    return assets


class TestLiraHttpServerConcurrencia(unittest.TestCase):
    def test_backlog_tcp_amplio_y_daemon_threads(self):
        self.assertGreaterEqual(_LiraThreadingWSGIServer.request_queue_size, 128)
        self.assertTrue(_LiraThreadingWSGIServer.daemon_threads)
        if sys.platform == "win32":
            self.assertFalse(_LiraThreadingWSGIServer.allow_reuse_address)
        else:
            self.assertTrue(_LiraThreadingWSGIServer.allow_reuse_address)

    def test_no_secuestra_puerto_ocupado_en_windows(self):
        """
        Reproduce reinicio rapido sobre el mismo puerto: la segunda instancia
        no debe secuestrar el puerto de la primera (evita ERR_CONNECTION_RESET
        cuando la primera termina), sino usar un puerto alterno sano.
        """
        addr1, _, srv1 = LiraHttpServer.start_server([INDEX_HTML], None)
        srv2 = None
        try:
            addr2, _, srv2 = LiraHttpServer.start_server(
                [INDEX_HTML], srv1.port, port_wait_timeout=0.25
            )
            self.assertNotEqual(srv2.port, srv1.port)
            srv1.stop()
            with urllib.request.urlopen(addr2 + "css/01-core/base.css", timeout=3) as resp:
                self.assertEqual(resp.status, 200)
                self.assertEqual(
                    len(resp.read()),
                    os.path.getsize(os.path.join(WEB_DIR, "css", "01-core", "base.css")),
                )
        finally:
            srv1.stop()
            if srv2 is not None:
                srv2.stop()

    def test_recupera_puerto_cuando_instancia_previa_cierra(self):
        """
        Si la instancia previa libera el puerto durante el cierre rapido, la
        nueva instancia espera y toma ese mismo puerto limpiamente.
        """
        _, _, srv1 = LiraHttpServer.start_server([INDEX_HTML], None)
        puerto_objetivo = srv1.port
        srv2 = None

        def _cerrar_previo():
            time.sleep(0.2)
            srv1.stop()

        hilo_cierre = threading.Thread(target=_cerrar_previo, daemon=True)
        hilo_cierre.start()
        try:
            addr2, _, srv2 = LiraHttpServer.start_server(
                [INDEX_HTML], puerto_objetivo, port_wait_timeout=2.0
            )
            self.assertEqual(srv2.port, puerto_objetivo)
            with urllib.request.urlopen(addr2 + "css/01-core/base.css", timeout=3) as resp:
                self.assertEqual(resp.status, 200)
        finally:
            hilo_cierre.join(timeout=2)
            srv1.stop()
            if srv2 is not None:
                srv2.stop()

    def test_arranque_listo_sin_sleep(self):
        """start_server no debe retornar antes de que el socket este en listen()."""
        addr, _, srv = LiraHttpServer.start_server([INDEX_HTML], None)
        try:
            with urllib.request.urlopen(addr + "index.html", timeout=2) as resp:
                self.assertEqual(resp.status, 200)
                body = resp.read()
                self.assertEqual(len(body), os.path.getsize(INDEX_HTML))
                self.assertIn("no-store", resp.headers.get("Cache-Control") or "")
                self.assertEqual((resp.headers.get("Connection") or "").lower(), "close")
        finally:
            srv.stop()

    def test_rafaga_concurrente_todos_css_y_chunks_js(self):
        """
        Reproduce la rafaga de WebView2 al cargar `index.html` + 24 CSS + todos los
        chunks JS en paralelo durante 3 rondas consecutivas sin ningun reset ni timeout.
        """
        addr, _, srv = LiraHttpServer.start_server([INDEX_HTML], None)
        try:
            assets = _listar_assets_web()
            self.assertGreaterEqual(len(assets), 25)

            def _fetch(rel_path: str):
                url = addr + rel_path
                expected_size = os.path.getsize(os.path.join(WEB_DIR, rel_path))
                with urllib.request.urlopen(url, timeout=5) as resp:
                    data = resp.read()
                    return (
                        rel_path,
                        resp.status,
                        len(data),
                        expected_size,
                        resp.headers.get("Connection", ""),
                        resp.headers.get("Cache-Control", ""),
                    )

            for ronda in range(3):
                with concurrent.futures.ThreadPoolExecutor(max_workers=len(assets)) as pool:
                    resultados = list(pool.map(_fetch, assets))
                for rel, status, got_len, exp_len, conn_hdr, cache_hdr in resultados:
                    self.assertEqual(status, 200, f"Ronda {ronda + 1}: {rel} devolvio {status}")
                    self.assertEqual(
                        got_len,
                        exp_len,
                        f"Ronda {ronda + 1}: {rel} truncado ({got_len} != {exp_len})",
                    )
                    self.assertEqual(conn_hdr.lower(), "close", f"{rel} sin Connection: close")
                    self.assertIn("no-store", cache_hdr, f"{rel} sin Cache-Control: no-store")
        finally:
            srv.stop()

    def test_requests_session_keepalive_sin_connection_reset(self):
        """
        Simula un cliente HTTP/1.1 con connection pooling (`requests.Session`, similar
        a Chromium/WebView2) pidiendo los chunks JS en paralelo repetidamente.
        """
        addr, _, srv = LiraHttpServer.start_server([INDEX_HTML], None)
        js_chunks = [a for a in _listar_assets_web() if a.endswith(".js")]
        self.assertTrue(js_chunks, "No se encontraron chunks JS compilados en web/dist/assets/")

        session = requests.Session()
        adapter = requests.adapters.HTTPAdapter(pool_connections=32, pool_maxsize=32)
        session.mount("http://", adapter)

        def _fetch_chunk(rel_path: str):
            r = session.get(addr + rel_path, timeout=5)
            return rel_path, r.status_code, len(r.content)

        try:
            with concurrent.futures.ThreadPoolExecutor(max_workers=16) as pool:
                tareas = [pool.submit(_fetch_chunk, chunk) for _ in range(4) for chunk in js_chunks]
                for fut in concurrent.futures.as_completed(tareas):
                    rel, status, size = fut.result()
                    self.assertEqual(status, 200, f"{rel} devolvio {status}")
                    self.assertEqual(size, os.path.getsize(os.path.join(WEB_DIR, rel)))
        finally:
            session.close()
            srv.stop()

    def test_js_api_endpoint_preservado(self):
        """Mantiene compatibilidad 100% con el endpoint `/js_api/<uid>` de pywebview."""
        _, _, srv = LiraHttpServer.start_server([INDEX_HTML], None)
        try:
            srv.js_callback["win-test"] = lambda body: {"ok": True, "echo": body.get("payload")}

            resp = requests.post(
                srv.js_api_endpoint,
                data=json.dumps({"uid": "win-test", "payload": "liraloud"}),
                headers={"Content-Type": "application/json"},
                timeout=5,
            )
            self.assertEqual(resp.status_code, 200)
            self.assertEqual(resp.json(), {"ok": True, "echo": "liraloud"})
        finally:
            srv.stop()

    def test_app_principal_usa_lira_http_server(self):
        with open(os.path.join(RAIZ_PROYECTO, "app_principal.pyw"), encoding="utf-8") as fh:
            contenido = fh.read()
        self.assertIn("from backend.core.http_server import LiraHttpServer", contenido)
        self.assertIn("server=LiraHttpServer", contenido)


if __name__ == "__main__":
    unittest.main()
