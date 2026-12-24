import hashlib
import json
import os
import re
import subprocess
import tempfile
import threading
import urllib.error
import urllib.parse
import urllib.request

from backend.core.estado_global import estado_app
from backend.core.version import APP_VERSION, GITHUB_RELEASES_API_URL

HOSTS_GITHUB_PERMITIDOS = frozenset({
    "api.github.com",
    "github.com",
    "objects.githubusercontent.com",
    "release-assets.githubusercontent.com",
    "github-releases.githubusercontent.com",
})

_REGEX_NOMBRE_INSTALADOR = re.compile(r"^[A-Za-z0-9._-]+\.exe$")
_REGEX_SHA256_LINEA = re.compile(r"^([0-9a-fA-F]{64})\s+\*?(.+)$")
_MAX_NOTAS_CHARS = 2000
_CHUNK_SIZE = 65536
_HTTP_TIMEOUT_S = 15

_estado_descarga_lock = threading.Lock()
_estado_descarga = {
    "en_progreso": False,
    "porcentaje": 0,
    "progreso": 0,
    "bytes_descargados": 0,
    "bytes_totales": 0,
    "bytes_total": 0,
    "estado": "inactivo",
    "error": "",
}


class _GitHubSafeRedirectHandler(urllib.request.HTTPRedirectHandler):
    """Valida cada salto de redirección antes de abrir conexión hacia el destino."""

    def redirect_request(self, req, fp, code, msg, headers, newurl):
        if not es_url_github_permitida(newurl):
            raise ValueError("redirect_no_permitido")
        return super().redirect_request(req, fp, code, msg, headers, newurl)


_SAFE_OPENER = urllib.request.build_opener(_GitHubSafeRedirectHandler)


def _actualizar_estado_descarga(**kwargs):
    with _estado_descarga_lock:
        _estado_descarga.update(kwargs)


def obtener_estado_descarga():
    with _estado_descarga_lock:
        return dict(_estado_descarga)


def parsear_version_semver(version_str):
    if not isinstance(version_str, str):
        return (0, 0, 0)
    limpio = version_str.strip().lstrip("vV")
    if not limpio:
        return (0, 0, 0)
    nucleo = limpio.split("-", 1)[0].split("+", 1)[0]
    partes = nucleo.split(".")
    if not partes or len(partes) > 3:
        return (0, 0, 0)
    numeros = []
    for p in partes:
        if not p.isdigit():
            return (0, 0, 0)
        numeros.append(int(p))
    while len(numeros) < 3:
        numeros.append(0)
    return (numeros[0], numeros[1], numeros[2])


def es_version_mas_reciente(version_remota, version_actual=APP_VERSION):
    return parsear_version_semver(version_remota) > parsear_version_semver(version_actual)


def es_url_github_permitida(url):
    if not isinstance(url, str) or not url.strip():
        return False
    try:
        parsed = urllib.parse.urlparse(url.strip())
    except Exception:
        return False
    if parsed.scheme != "https":
        return False
    if parsed.username is not None or parsed.password is not None:
        return False
    host = (parsed.hostname or "").lower()
    return host in HOSTS_GITHUB_PERMITIDOS


def sanitizar_nombre_instalador(nombre):
    if not isinstance(nombre, str):
        return None
    if "/" in nombre or "\\" in nombre or ".." in nombre:
        return None
    if not _REGEX_NOMBRE_INSTALADOR.match(nombre):
        return None
    return nombre


def seleccionar_assets_release(assets):
    if not isinstance(assets, list):
        return (None, None)
    setup_exe = None
    fallback_exe = None
    sha_asset = None

    for asset in assets:
        if not isinstance(asset, dict):
            continue
        nombre = str(asset.get("name") or "")
        nombre_lower = nombre.lower()
        if nombre_lower == "sha256sums.txt":
            sha_asset = asset
        elif nombre_lower.endswith(".exe"):
            if "setup" in nombre_lower and setup_exe is None:
                setup_exe = asset
            elif fallback_exe is None:
                fallback_exe = asset

    return (setup_exe or fallback_exe, sha_asset)


def extraer_sha256_para_archivo(contenido_txt, nombre_archivo):
    if not isinstance(contenido_txt, str) or not isinstance(nombre_archivo, str):
        return None
    objetivo = os.path.basename(nombre_archivo).lower()
    for linea in contenido_txt.splitlines():
        m = _REGEX_SHA256_LINEA.match(linea.strip())
        if not m:
            continue
        digest, ruta = m.group(1).lower(), m.group(2).strip()
        if os.path.basename(ruta).lower() == objetivo:
            return digest
    return None


def _abrir_url_segura(url, accept="application/octet-stream"):
    if not es_url_github_permitida(url):
        raise ValueError("url_no_permitida")
    req = urllib.request.Request(
        url,
        headers={
            "User-Agent": f"LiraLoud/{APP_VERSION}",
            "Accept": accept,
        },
    )
    resp = _SAFE_OPENER.open(req, timeout=_HTTP_TIMEOUT_S)
    url_final = resp.geturl()
    if not es_url_github_permitida(url_final):
        resp.close()
        raise ValueError("redirect_no_permitido")
    return resp


def _truncar_notas(texto):
    if not isinstance(texto, str):
        return ""
    limpio = texto.strip()
    if len(limpio) <= _MAX_NOTAS_CHARS:
        return limpio
    return limpio[:_MAX_NOTAS_CHARS] + "..."


def verificar_actualizacion_github():
    if estado_app.modo_privacidad_estricta:
        return {
            "ok": False,
            "motivo": "privacidad",
            "hay_actualizacion": False,
            "version_actual": APP_VERSION,
        }

    try:
        with _abrir_url_segura(GITHUB_RELEASES_API_URL, accept="application/vnd.github+json") as resp:
            data = json.loads(resp.read().decode("utf-8"))
    except ValueError as e:
        return {"ok": False, "motivo": str(e), "hay_actualizacion": False, "version_actual": APP_VERSION}
    except (urllib.error.URLError, TimeoutError, json.JSONDecodeError, OSError):
        return {"ok": False, "motivo": "red", "hay_actualizacion": False, "version_actual": APP_VERSION}

    tag = str(data.get("tag_name") or "")
    version_nueva = tag.lstrip("vV")
    hay_act = es_version_mas_reciente(version_nueva, APP_VERSION)
    html_url = str(data.get("html_url") or "")
    if html_url and not es_url_github_permitida(html_url):
        html_url = ""

    exe_asset, sha_asset = seleccionar_assets_release(data.get("assets", []))
    asset_url = str((exe_asset or {}).get("browser_download_url") or "")
    asset_nombre = sanitizar_nombre_instalador(str((exe_asset or {}).get("name") or "")) or ""
    asset_size = int((exe_asset or {}).get("size") or 0)
    sha256_url = str((sha_asset or {}).get("browser_download_url") or "")

    if asset_url and not es_url_github_permitida(asset_url):
        asset_url = ""
    if sha256_url and not es_url_github_permitida(sha256_url):
        sha256_url = ""

    return {
        "ok": True,
        "hay_actualizacion": hay_act,
        "version_actual": APP_VERSION,
        "version_nueva": version_nueva,
        "html_url": html_url,
        "url_release": html_url,
        "notas": _truncar_notas(data.get("body") or ""),
        "asset_nombre": asset_nombre,
        "asset_url": asset_url,
        "asset_size": asset_size,
        "asset_tamano": asset_size,
        "sha256_url": sha256_url,
    }


def _obtener_hash_esperado(sha256_url, nombre_archivo):
    if not sha256_url:
        return None
    with _abrir_url_segura(sha256_url, accept="text/plain") as resp:
        contenido = resp.read(262144).decode("utf-8", errors="replace")
    return extraer_sha256_para_archivo(contenido, nombre_archivo)


def _eliminar_archivo_silencioso(ruta):
    try:
        if ruta and os.path.exists(ruta):
            os.remove(ruta)
    except OSError:
        pass


def descargar_e_instalar_actualizacion(asset_url, asset_nombre, sha256_url=""):
    if estado_app.modo_privacidad_estricta:
        return {"ok": False, "motivo": "privacidad"}

    if not es_url_github_permitida(asset_url):
        return {"ok": False, "motivo": "url_no_permitida"}

    if sha256_url and not es_url_github_permitida(sha256_url):
        return {"ok": False, "motivo": "url_no_permitida"}

    nombre_seguro = sanitizar_nombre_instalador(asset_nombre)
    if not nombre_seguro:
        return {"ok": False, "motivo": "nombre_invalido"}

    update_dir = os.path.join(tempfile.gettempdir(), "liraloud_update")
    os.makedirs(update_dir, exist_ok=True)
    ruta_part = os.path.join(update_dir, f"{nombre_seguro}.part")
    ruta_final = os.path.join(update_dir, nombre_seguro)

    _actualizar_estado_descarga(
        en_progreso=True,
        porcentaje=0,
        progreso=0,
        bytes_descargados=0,
        bytes_totales=0,
        bytes_total=0,
        estado="descargando",
        error="",
    )

    hasher = hashlib.sha256()
    try:
        with _abrir_url_segura(asset_url) as resp:
            total = int(resp.headers.get("Content-Length") or 0)
            descargados = 0
            with open(ruta_part, "wb") as f:
                while True:
                    chunk = resp.read(_CHUNK_SIZE)
                    if not chunk:
                        break
                    f.write(chunk)
                    hasher.update(chunk)
                    descargados += len(chunk)
                    pct = int((descargados * 100) / total) if total > 0 else 0
                    pct_clamped = min(pct, 100)
                    _actualizar_estado_descarga(
                        bytes_descargados=descargados,
                        bytes_totales=total,
                        bytes_total=total,
                        porcentaje=pct_clamped,
                        progreso=pct_clamped,
                    )
    except ValueError as e:
        _eliminar_archivo_silencioso(ruta_part)
        _actualizar_estado_descarga(en_progreso=False, estado="error", error=str(e))
        return {"ok": False, "motivo": str(e)}
    except (urllib.error.URLError, TimeoutError, OSError):
        _eliminar_archivo_silencioso(ruta_part)
        _actualizar_estado_descarga(en_progreso=False, estado="error", error="red")
        return {"ok": False, "motivo": "red"}

    sha256_verificado = False
    if sha256_url:
        _actualizar_estado_descarga(estado="verificando")
        try:
            hash_esperado = _obtener_hash_esperado(sha256_url, nombre_seguro)
        except (ValueError, urllib.error.URLError, TimeoutError, OSError):
            _eliminar_archivo_silencioso(ruta_part)
            _actualizar_estado_descarga(en_progreso=False, estado="error", error="sha256_error")
            return {"ok": False, "motivo": "sha256_error"}

        if not hash_esperado or hasher.hexdigest().lower() != hash_esperado.lower():
            _eliminar_archivo_silencioso(ruta_part)
            _actualizar_estado_descarga(en_progreso=False, estado="error", error="sha256_mismatch")
            return {"ok": False, "motivo": "sha256_mismatch"}
        sha256_verificado = True

    os.replace(ruta_part, ruta_final)
    _actualizar_estado_descarga(en_progreso=False, porcentaje=100, progreso=100, estado="listo")

    subprocess.Popen([ruta_final], close_fds=True)
    return {
        "ok": True,
        "instalador_iniciado": True,
        "sha256_verificado": sha256_verificado,
        "ruta": ruta_final,
    }
