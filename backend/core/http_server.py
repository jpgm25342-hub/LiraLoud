"""
Servidor HTTP local de alto rendimiento para pywebview (backend/core/http_server.py).

Resuelve `net::ERR_CONNECTION_RESET` y timeouts al cargar en paralelo los
multiples chunks JS (ES modules) y hojas CSS en Windows WebView2:
- Incrementa `request_queue_size` (backlog TCP) de 5 a 128.
- Evita reverse DNS lookup por peticion (`address_string`).
- Evita contencion de hilos en `sys.stderr` silenciando el access log de wsgiref.
- Aplica `Connection: close` y `Cache-Control: no-cache, no-store, must-revalidate`
  directamente sobre el `HTTPResponse` devuelto por `bottle.static_file`.
- Sincroniza el arranque con un `threading.Event` para no devolver el control
  antes de que el socket este en estado `listen()`.
"""

from __future__ import annotations

import json
import logging
import os
import socket
import sys
import threading
import time
import uuid
from socketserver import ThreadingMixIn
from typing import TYPE_CHECKING
from wsgiref.simple_server import ServerHandler, WSGIRequestHandler, WSGIServer, make_server

import bottle
from webview.http import BottleServer, SSLWSGIRefServer, _get_random_port
from webview.util import abspath, is_app, is_local_url

if TYPE_CHECKING:
    from wsgiref.types import WSGIApplication

logger = logging.getLogger("pywebview")


class _LiraServerHandler(ServerHandler):
    """ServerHandler que declara explicitamente Connection: close a nivel transporte."""

    def cleanup_headers(self) -> None:
        super().cleanup_headers()
        if "Connection" not in self.headers:
            self.headers["Connection"] = "close"


class _QuietFastRequestHandler(WSGIRequestHandler):
    """Handler WSGI sin reverse DNS lookup ni spam en stderr por cada asset."""

    def address_string(self) -> str:
        return self.client_address[0]

    def log_request(self, code: int | str = "-", size: int | str = "-") -> None:
        return

    def handle(self) -> None:
        self.raw_requestline = self.rfile.readline(65537)
        if len(self.raw_requestline) > 65536:
            self.requestline = ""
            self.request_version = ""
            self.command = ""
            self.send_error(414)
            return

        if not self.parse_request():
            return

        handler = _LiraServerHandler(
            self.rfile, self.wfile, self.get_stderr(), self.get_environ(),
            multithread=True,
        )
        handler.request_handler = self
        handler.run(self.server.get_app())


class _LiraThreadingWSGIServer(ThreadingMixIn, WSGIServer):
    """WSGIServer multihilo con backlog TCP amplio y bind exclusivo en Windows."""

    daemon_threads = True
    # En Windows, SO_REUSEADDR permite que dos procesos escuchen el mismo puerto
    # a la vez y provoca ERR_CONNECTION_RESET cuando el proceso previo termina.
    allow_reuse_address = sys.platform != "win32"
    request_queue_size = 128

    def server_bind(self) -> None:
        if sys.platform == "win32" and hasattr(socket, "SO_EXCLUSIVEADDRUSE"):
            try:
                self.socket.setsockopt(socket.SOL_SOCKET, socket.SO_EXCLUSIVEADDRUSE, 1)
            except OSError:
                pass
        super().server_bind()


def _puerto_libre_exclusivo(port: int) -> bool:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as probe:
        if sys.platform == "win32" and hasattr(socket, "SO_EXCLUSIVEADDRUSE"):
            try:
                probe.setsockopt(socket.SOL_SOCKET, socket.SO_EXCLUSIVEADDRUSE, 1)
            except OSError:
                pass
        try:
            probe.bind(("127.0.0.1", port))
            return True
        except OSError:
            return False


def _resolver_puerto_seguro(http_port: int | None, espera_max_s: float = 2.5) -> int:
    """
    Si se pide un puerto fijo (ej. 42001) ocupado por una instancia previa que
    esta cerrando, espera brevemente a que se libere; si sigue ocupado, cae a
    un puerto libre aleatorio para nunca secuestrar el socket en Windows.
    """
    if not http_port:
        return _get_random_port()

    deadline = time.monotonic() + max(0.0, espera_max_s)
    while True:
        if _puerto_libre_exclusivo(http_port):
            return http_port
        if time.monotonic() >= deadline:
            puerto_alt = _get_random_port()
            logger.warning(
                f"Puerto HTTP {http_port} ocupado tras {espera_max_s:.1f}s; usando puerto alterno {puerto_alt}."
            )
            return puerto_alt
        time.sleep(0.08)


class _LiraThreadedAdapter(bottle.ServerAdapter):
    """Adapter Bottle que notifica cuando el socket ya esta listo y acepta stop()."""

    def __init__(self, *args, ready_event: threading.Event | None = None, on_server=None, **kwargs):
        super().__init__(*args, **kwargs)
        self._ready_event = ready_event
        self._on_server = on_server

    def run(self, handler: WSGIApplication) -> None:
        options = dict(self.options)
        options.setdefault("handler_class", _QuietFastRequestHandler)
        httpd = make_server(
            self.host,
            self.port,
            handler,
            server_class=_LiraThreadingWSGIServer,
            **options,
        )
        if self._on_server is not None:
            self._on_server(httpd)
        if self._ready_event is not None:
            self._ready_event.set()
        try:
            httpd.serve_forever()
        finally:
            httpd.server_close()


class LiraHttpServer(BottleServer):
    """Reemplazo drop-in de `webview.http.BottleServer` resistente a rafagas HTTP."""

    def __init__(self) -> None:
        super().__init__()
        self._httpd: WSGIServer | None = None

    def stop(self) -> None:
        """Detiene limpiamente el servidor HTTP subyacente (util en cierre y tests)."""
        httpd = self._httpd
        self._httpd = None
        self.running = False
        if httpd is not None:
            try:
                httpd.shutdown()
            except Exception:
                pass
            try:
                httpd.server_close()
            except Exception:
                pass

    @classmethod
    def start_server(
        cls,
        urls: list[str],
        http_port: int | None,
        keyfile: None = None,
        certfile: None = None,
        port_wait_timeout: float = 2.5,
    ) -> tuple[str, str | None, LiraHttpServer]:
        apps = [u for u in urls if is_app(u)]
        server = cls()
        server.uid = str(uuid.uuid1())

        if len(apps) > 0:
            app = apps[0]
            common_path = "."
        else:
            local_urls = [u.split("#")[0] for u in urls if is_local_url(u)]
            common_path = os.path.commonpath(local_urls) if len(local_urls) > 0 else None
            if common_path is not None and not os.path.isdir(abspath(common_path)):
                common_path = os.path.dirname(common_path)
            server.root_path = abspath(common_path) if common_path is not None else None
            app = bottle.Bottle()

            @app.post(f"/js_api/{server.uid}")
            def js_api():
                bottle.response.headers["Access-Control-Allow-Origin"] = "*"
                bottle.response.headers["Access-Control-Allow-Methods"] = (
                    "PUT, GET, POST, DELETE, OPTIONS"
                )
                bottle.response.headers["Access-Control-Allow-Headers"] = (
                    "Origin, Accept, Content-Type, X-Requested-With, X-CSRF-Token"
                )

                body = json.loads(bottle.request.body.read().decode("utf-8"))
                if body["uid"] in server.js_callback:
                    return json.dumps(server.js_callback[body["uid"]](body))
                logger.error(f"JS callback function is not set for window {body['uid']}")
                return ""

            @app.route("/")
            @app.route("/<file:path>")
            def asset(file: str = "index.html"):
                if not server.root_path:
                    return ""
                resp = bottle.static_file(file, root=server.root_path)
                resp.set_header("Cache-Control", "no-cache, no-store, must-revalidate")
                resp.set_header("Pragma", "no-cache")
                resp.set_header("Expires", "0")
                return resp

        server.root_path = abspath(common_path) if common_path is not None else None
        server.port = _resolver_puerto_seguro(http_port, espera_max_s=port_wait_timeout)

        ready_event = threading.Event()
        startup_error: list[BaseException] = []

        def _capture_httpd(httpd: WSGIServer) -> None:
            server._httpd = httpd

        if keyfile and certfile:
            server_adapter = SSLWSGIRefServer()
            server_adapter.port = server.port
            setattr(server_adapter, "pywebview_keyfile", keyfile)
            setattr(server_adapter, "pywebview_certfile", certfile)
            ready_event.set()
        else:
            server_adapter = _LiraThreadedAdapter(
                host="127.0.0.1",
                port=server.port,
                ready_event=ready_event,
                on_server=_capture_httpd,
            )

        def _serve() -> None:
            try:
                bottle.run(
                    app=app,
                    server=server_adapter,
                    host="127.0.0.1",
                    port=server.port,
                    quiet=True,
                )
            except BaseException as exc:
                startup_error.append(exc)
                ready_event.set()

        server.thread = threading.Thread(target=_serve, daemon=True, name="LiraHttpServer")
        server.thread.start()
        ready_event.wait(timeout=5.0)
        if startup_error:
            raise startup_error[0]

        server.running = True
        protocol = "https" if keyfile and certfile else "http"
        server.address = f"{protocol}://127.0.0.1:{server.port}/"
        cls.common_path = common_path
        server.js_api_endpoint = f"{server.address}js_api/{server.uid}"

        return server.address, common_path, server
