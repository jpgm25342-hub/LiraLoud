import webbrowser

from backend.core.webview_bridge import eel
from backend.core import actualizador


@eel.expose
def buscar_actualizacion_app(forzar=False):
    return actualizador.verificar_actualizacion_github()


@eel.expose
def obtener_estado_descarga_actualizacion():
    return actualizador.obtener_estado_descarga()


@eel.expose
def descargar_e_instalar_actualizacion_rpc(asset_url, asset_nombre, sha256_url=""):
    return actualizador.descargar_e_instalar_actualizacion(asset_url, asset_nombre, sha256_url)


@eel.expose
def abrir_url_actualizacion_externa(url):
    if not actualizador.es_url_github_permitida(url):
        return {"ok": False, "motivo": "url_no_permitida"}
    webbrowser.open(url)
    return {"ok": True}
