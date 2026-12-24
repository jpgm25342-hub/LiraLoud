"""
Benchmark Antes vs Después: Refinamiento fino de viñetas/globos con LLMs de visión
sobre la salida Set-of-Mark de RF-DETR + RT-DETR + comic_diagonales.

Guarda comparativas visuales y un reporte Markdown en:
  benchmark_comics_resultados/benchmark_refinamiento_ia/
"""

import base64
import copy
import json
import os
import sys
import time
import urllib.error
import urllib.request
from concurrent.futures import ThreadPoolExecutor, as_completed
from typing import Any, Dict, List, Optional, Tuple

import cv2
import numpy as np
import pymupdf as fitz

ROOT_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
if ROOT_DIR not in sys.path:
    sys.path.insert(0, ROOT_DIR)

from backend.documento.comic_layout_engine import construir_layout_editable_desde_deteccion
from backend.documento.comic_overrides import normalizar_override_layout

OUT_DIR = os.path.join(ROOT_DIR, "benchmark_comics_resultados", "benchmark_refinamiento_ia")

PAGINAS_PRUEBA = [
    ("aot_p10_rtl", "libros_biblioteca/md_a2c40f5d9abe_Shingeki_no_Kyojin_cap_127.pdf", 10, "rtl"),
    ("sakamoto_p4_rtl", "libros_biblioteca/md_f2f1023c1119_Sakamoto_Days_cap_232.pdf", 4, "rtl"),
    ("aot_p15_rtl", "libros_biblioteca/md_a2c40f5d9abe_Shingeki_no_Kyojin_cap_127.pdf", 15, "rtl"),
]

PROMPT_SISTEMA = """Eres un asistente geométrico de precisión para ajustar ÚNICAMENTE los bordes y dimensiones de VIÑETAS de cómic/manga.
Recibes una imagen de página con las viñetas actuales dibujadas en ROJO numeradas (1, 2, 3... = IDs v1, v2, ...).
Las coordenadas son enteros normalizados de 0 a 1000:
- `bbox_1000`: [x1, y1, x2, y2]
- `puntos_1000`: [[x_tl, y_tl], [x_tr, y_tr], [x_br, y_br], [x_bl, y_bl]] en orden exacto [arriba-izq, arriba-der, abajo-der, abajo-izq].

REGLAS ESTRICTAS:
1. PROHIBIDO tocar globos de texto (ni agregar, ni borrar, ni mover globos).
2. Modifica una viñeta SOLO si su borde rojo corta claramente un corte diagonal real, deja un hueco grande vacío o invade otra viñeta.
3. Si todas las viñetas ya encajan bien con los bordes reales del dibujo, devuelve `"ajustar_vinietas": []`.
4. No inventes IDs nuevos: usa solo los IDs existentes (`v1`, `v2`, ...).

Responde EXCLUSIVAMENTE con JSON válido:
{{
  "ajustar_vinietas": [
    {{"id": "v2", "puntos_1000": [[x1,y1],[x2,y2],[x3,y3],[x4,y4]], "motivo": "breve"}}
  ],
  "resumen": "1 frase breve"
}}"""


def cargar_api_keys() -> Dict[str, Any]:
    ruta = os.path.join(ROOT_DIR, "api_keys.json")
    if not os.path.isfile(ruta):
        return {}
    with open(ruta, "r", encoding="utf-8") as f:
        return json.load(f)


def renderizar_pagina_rgb(pdf_rel: str, num_pag: int, max_h: int = 1280) -> np.ndarray:
    doc = fitz.open(os.path.join(ROOT_DIR, pdf_rel))
    pag = doc[min(num_pag, len(doc) - 1)]
    scale = max(1.0, min(2.2, max_h / max(1.0, float(pag.rect.height))))
    pix = pag.get_pixmap(matrix=fitz.Matrix(scale, scale), alpha=False)
    arr = np.frombuffer(pix.samples, dtype=np.uint8).reshape(pix.height, pix.width, pix.n).copy()
    doc.close()
    return arr


def _dibujar_badge(img_bgr: np.ndarray, cx: int, cy: int, texto: str, color: Tuple[int, int, int]) -> None:
    r = 16 if len(texto) > 2 else 13
    cv2.circle(img_bgr, (cx, cy), r, color, -1, cv2.LINE_AA)
    cv2.circle(img_bgr, (cx, cy), r, (255, 255, 255), 2, cv2.LINE_AA)
    cv2.putText(img_bgr, texto, (cx - (11 if len(texto) > 2 else 6), cy + 5), cv2.FONT_HERSHEY_SIMPLEX, 0.45, (255, 255, 255), 2, cv2.LINE_AA)


def dibujar_layout_sobre_imagen(img_rgb: np.ndarray, layout: Dict[str, Any], titulo: str = "") -> np.ndarray:
    canvas = cv2.cvtColor(img_rgb, cv2.COLOR_RGB2BGR)
    h, w = canvas.shape[:2]
    vinietas = sorted(layout.get("vinietas", []), key=lambda v: v.get("orden", 0))
    orden_map = {v["id"]: i + 1 for i, v in enumerate(vinietas)}

    for idx, v in enumerate(vinietas):
        pts_norm = v.get("puntos_norm")
        if pts_norm and len(pts_norm) >= 3:
            pts = np.array([[int(p[0] * w), int(p[1] * h)] for p in pts_norm], dtype=np.int32)
            cv2.polylines(canvas, [pts], True, (68, 68, 239), 3, cv2.LINE_AA)
            bx, by = int(pts[0][0]) + 18, int(pts[0][1]) + 18
        else:
            x1, y1, x2, y2 = [int(v["bbox_norm"][i] * (w if i % 2 == 0 else h)) for i in range(4)]
            cv2.rectangle(canvas, (x1, y1), (x2, y2), (68, 68, 239), 3)
            bx, by = x1 + 18, y1 + 18
        _dibujar_badge(canvas, max(16, min(w - 16, bx)), max(16, min(h - 16, by)), str(idx + 1), (68, 68, 239))

    conteo_por_v: Dict[Optional[str], int] = {}
    for g in layout.get("globos", []):
        x1, y1, x2, y2 = [int(g["bbox_norm"][i] * (w if i % 2 == 0 else h)) for i in range(4)]
        cv2.rectangle(canvas, (x1, y1), (x2, y2), (212, 182, 6), 2)
        vid = g.get("vinieta_id")
        conteo_por_v[vid] = conteo_por_v.get(vid, 0) + 1
        pref = str(orden_map.get(vid, "•"))
        _dibujar_badge(canvas, max(16, min(w - 16, x1 + 16)), max(16, min(h - 16, y1 + 16)), f"{pref}.{conteo_por_v[vid]}", (212, 182, 6))

    if titulo:
        cv2.rectangle(canvas, (0, 0), (w, 34), (25, 25, 25), -1)
        cv2.putText(canvas, titulo, (12, 24), cv2.FONT_HERSHEY_SIMPLEX, 0.7, (255, 255, 255), 2, cv2.LINE_AA)
    return canvas


def layout_a_json_1000(layout: Dict[str, Any]) -> Dict[str, Any]:
    v_out = []
    for v in layout.get("vinietas", []):
        item: Dict[str, Any] = {
            "id": v["id"],
            "orden": v["orden"] + 1,
            "bbox_1000": [int(round(c * 1000)) for c in v["bbox_norm"]],
        }
        if v.get("puntos_norm"):
            item["puntos_1000"] = [[int(round(p[0] * 1000)), int(round(p[1] * 1000))] for p in v["puntos_norm"]]
        v_out.append(item)
    g_out = [
        {
            "id": g["id"],
            "vinieta_id": g.get("vinieta_id"),
            "orden": g["orden"] + 1,
            "bbox_1000": [int(round(c * 1000)) for c in g["bbox_norm"]],
        }
        for g in layout.get("globos", [])
    ]
    return {"vinietas": v_out, "globos": g_out}


def aplicar_acciones_ia(layout_base: Dict[str, Any], acciones: Dict[str, Any]) -> Tuple[Dict[str, Any], int]:
    vinietas = copy.deepcopy(layout_base.get("vinietas", []))
    globos = copy.deepcopy(layout_base.get("globos", []))
    cambios = 0

    ids_del = {str(x.get("id")) for x in (acciones.get("eliminar_globos") or []) if isinstance(x, dict) and x.get("id")}
    if ids_del:
        antes = len(globos)
        globos = [g for g in globos if g["id"] not in ids_del]
        cambios += antes - len(globos)

    for item in (acciones.get("agregar_globos") or []):
        if isinstance(item, dict) and isinstance(item.get("bbox_1000"), list) and len(item["bbox_1000"]) == 4:
            bx = [float(c) / 1000.0 for c in item["bbox_1000"]]
            globos.append({"id": f"g_ia_{len(globos) + 1}", "orden": len(globos), "bbox_norm": bx, "label": "text_bubble"})
            cambios += 1

    por_vid = {v["id"]: v for v in vinietas}
    for item in (acciones.get("ajustar_vinietas") or []):
        if not isinstance(item, dict) or str(item.get("id")) not in por_vid:
            continue
        pts = item.get("puntos_1000")
        if isinstance(pts, list) and len(pts) == 4:
            por_vid[str(item["id"])]["puntos_norm"] = [[float(p[0]) / 1000.0, float(p[1]) / 1000.0] for p in pts]
            cambios += 1

    reorden = acciones.get("reordenar_vinietas") or []
    if isinstance(reorden, list) and len(reorden) == len(vinietas) and set(reorden) == set(por_vid.keys()):
        for idx, vid in enumerate(reorden):
            por_vid[vid]["orden"] = idx
        cambios += 1

    return normalizar_override_layout(vinietas, globos), cambios


def _post_json(url: str, payload: Dict[str, Any], headers: Dict[str, str], timeout: int = 90) -> Dict[str, Any]:
    req = urllib.request.Request(url, data=json.dumps(payload).encode("utf-8"), headers=headers, method="POST")
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return json.loads(resp.read().decode("utf-8"))


def _extraer_json_texto(texto: str) -> Dict[str, Any]:
    limpio = texto.strip()
    if limpio.startswith("```"):
        limpio = limpio.split("\n", 1)[1].rsplit("```", 1)[0].strip()
    return json.loads(limpio)


def llamar_gemini(api_key: str, model: str, img_b64: str, prompt: str) -> Dict[str, Any]:
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={api_key}"
    gen_cfg: Dict[str, Any] = {"temperature": 0.1, "responseMimeType": "application/json"}
    if "2.5" in model:
        gen_cfg["thinkingConfig"] = {"thinkingBudget": 0}
    else:
        gen_cfg["thinkingConfig"] = {"thinkingLevel": "LOW"}
    payload = {
        "contents": [{
            "parts": [
                {"text": prompt},
                {"inline_data": {"mime_type": "image/jpeg", "data": img_b64}},
            ]
        }],
        "generationConfig": gen_cfg,
    }
    ultimo_err: Optional[Exception] = None
    for intento in range(3):
        try:
            data = _post_json(url, payload, {"Content-Type": "application/json"}, timeout=60)
            texto = data["candidates"][0]["content"]["parts"][0]["text"]
            return _extraer_json_texto(texto)
        except urllib.error.HTTPError as e:
            ultimo_err = e
            if e.code in (429, 503) and intento < 2:
                time.sleep(2.5 * (intento + 1))
                continue
            raise
    raise ultimo_err or RuntimeError("Error llamando a Gemini")


def llamar_openai(api_key: str, model: str, img_b64: str, prompt: str) -> Dict[str, Any]:
    url = "https://api.openai.com/v1/chat/completions"
    payload = {
        "model": model,
        "temperature": 0.1,
        "response_format": {"type": "json_object"},
        "messages": [{
            "role": "user",
            "content": [
                {"type": "text", "text": prompt},
                {"type": "image_url", "image_url": {"url": f"data:image/jpeg;base64,{img_b64}", "detail": "high"}},
            ],
        }],
    }
    data = _post_json(url, payload, {"Content-Type": "application/json", "Authorization": f"Bearer {api_key}"})
    return _extraer_json_texto(data["choices"][0]["message"]["content"])


def llamar_openrouter(api_key: str, model: str, img_b64: str, prompt: str) -> Dict[str, Any]:
    url = "https://openrouter.ai/api/v1/chat/completions"
    payload = {
        "model": model,
        "temperature": 0.1,
        "response_format": {"type": "json_object"},
        "messages": [{
            "role": "user",
            "content": [
                {"type": "text", "text": prompt},
                {"type": "image_url", "image_url": {"url": f"data:image/jpeg;base64,{img_b64}"}},
            ],
        }],
    }
    headers = {
        "Content-Type": "application/json",
        "Authorization": f"Bearer {api_key}",
        "HTTP-Referer": "https://liraloud.local",
        "X-Title": "LiraLoud Comic Benchmark",
    }
    ultimo_err: Optional[Exception] = None
    for intento in range(3):
        try:
            data = _post_json(url, payload, headers, timeout=90)
            return _extraer_json_texto(data["choices"][0]["message"]["content"])
        except urllib.error.HTTPError as e:
            ultimo_err = e
            if e.code in (429, 503) and intento < 2:
                time.sleep(4.0 * (intento + 1))
                continue
            raise
    raise ultimo_err or RuntimeError("Error llamando a OpenRouter")


def detectar_modelo_vision_ollama() -> Optional[str]:
    try:
        with urllib.request.urlopen("http://127.0.0.1:11434/api/tags", timeout=3) as resp:
            data = json.loads(resp.read().decode("utf-8"))
        modelos = [m.get("name", "") for m in data.get("models", [])]
        preferidos = ("qwen2.5vl", "qwen3-vl", "gemma3", "llama3.2-vision", "minicpm-v", "llava")
        for pref in preferidos:
            for m in modelos:
                if pref in m.lower():
                    return m
    except Exception:
        pass
    return None


def llamar_ollama(model: str, img_b64: str, prompt: str) -> Dict[str, Any]:
    payload = {
        "model": model,
        "stream": False,
        "format": "json",
        "think": False,
        "options": {"temperature": 0.1, "num_ctx": 4096},
        "messages": [{"role": "user", "content": prompt, "images": [img_b64]}],
    }
    data = _post_json("http://127.0.0.1:11434/api/chat", payload, {"Content-Type": "application/json"}, timeout=120)
    return _extraer_json_texto(data["message"]["content"])


def evaluar_modelo_en_pagina(
    nombre_pag: str,
    img_rgb: np.ndarray,
    img_som_bgr: np.ndarray,
    img_b64: str,
    layout_base: Dict[str, Any],
    direccion: str,
    proveedor: str,
    modelo: str,
    api_key: str,
) -> Dict[str, Any]:
    prompt = PROMPT_SISTEMA + "\n\nViñetas actuales JSON:\n" + json.dumps({"vinietas": layout_a_json_1000(layout_base)["vinietas"]}, ensure_ascii=False)
    t0 = time.perf_counter()
    try:
        if proveedor == "gemini":
            acciones = llamar_gemini(api_key, modelo, img_b64, prompt)
        elif proveedor == "openai":
            acciones = llamar_openai(api_key, modelo, img_b64, prompt)
        elif proveedor == "openrouter":
            acciones = llamar_openrouter(api_key, modelo, img_b64, prompt)
        else:
            acciones = llamar_ollama(modelo, img_b64, prompt)
        dur = round(time.perf_counter() - t0, 2)
        layout_post, num_cambios = aplicar_acciones_ia(layout_base, acciones)
        img_post = dibujar_layout_sobre_imagen(img_rgb, layout_post, f"DESPUES ({modelo}, {dur}s, {num_cambios} cambios)")
        comparativa = np.hstack([img_som_bgr, img_post])
        out_img = os.path.join(OUT_DIR, f"{nombre_pag}_{proveedor}_{modelo.replace(':', '_').replace('/', '_')}.jpg")
        cv2.imwrite(out_img, comparativa, [int(cv2.IMWRITE_JPEG_QUALITY), 88])
        return {
            "pagina": nombre_pag,
            "modelo": f"{proveedor}:{modelo}",
            "ok": True,
            "duracion_s": dur,
            "cambios": num_cambios,
            "resumen": str(acciones.get("resumen") or ""),
            "acciones": acciones,
            "imagen": os.path.basename(out_img),
        }
    except Exception as e:
        return {
            "pagina": nombre_pag,
            "modelo": f"{proveedor}:{modelo}",
            "ok": False,
            "duracion_s": round(time.perf_counter() - t0, 2),
            "cambios": 0,
            "resumen": f"ERROR: {e}",
            "acciones": {},
            "imagen": "",
        }


def main() -> None:
    os.makedirs(OUT_DIR, exist_ok=True)
    cfg = cargar_api_keys()
    keys = cfg.get("keys") or {}

    modelos_a_probar: List[Tuple[str, str, str]] = [
        ("ollama", "hf.co/ornith-ai/Ornith-1.5-9B-GGUF:latest", ""),
        ("ollama", "hf.co/turintech/gemma-4-E4B-it-Artemis-GGUF:latest", ""),
        ("ollama", "hf.co/google/gemma-4-E4B-it-qat-q4_0-gguf:latest", ""),
    ]

    print(f"[BENCHMARK] Modelos activos: {[f'{p}:{m}' for p, m, _ in modelos_a_probar]}")

    preparadas = []
    for nombre, pdf_rel, num_pag, direccion in PAGINAS_PRUEBA:
        t0 = time.perf_counter()
        img_rgb = renderizar_pagina_rgb(pdf_rel, num_pag)
        layout_base = construir_layout_editable_desde_deteccion(img_rgb, direccion=direccion, solo_globos=True)
        dur_base = round(time.perf_counter() - t0, 2)
        img_som = dibujar_layout_sobre_imagen(img_rgb, layout_base, f"ANTES (ONNX+OpenCV, {dur_base}s)")
        _, buf = cv2.imencode(".jpg", img_som, [int(cv2.IMWRITE_JPEG_QUALITY), 88])
        img_b64 = base64.b64encode(buf.tobytes()).decode("utf-8")
        preparadas.append((nombre, img_rgb, img_som, img_b64, layout_base, direccion, dur_base))
        print(f"  [BASE] {nombre}: {len(layout_base['vinietas'])} viñetas, {len(layout_base['globos'])} globos ({dur_base}s)")

    resultados: List[Dict[str, Any]] = []
    # Paralelismo por página para APIs (4 workers), secuencial para Ollama local
    api_modelos = [m for m in modelos_a_probar if m[0] != "ollama"]
    local_modelos = [m for m in modelos_a_probar if m[0] == "ollama"]

    if api_modelos:
        for prov, mod, key in api_modelos:
            for nombre, img_rgb, img_som, img_b64, layout_base, direccion, _ in preparadas:
                r = evaluar_modelo_en_pagina(nombre, img_rgb, img_som, img_b64, layout_base, direccion, prov, mod, key)
                resultados.append(r)
                print(f"  [{'OK' if r['ok'] else 'ERR'}] {r['pagina']} | {r['modelo']} | {r['duracion_s']}s | cambios={r['cambios']} | {r['resumen']}")
                time.sleep(2.5)

    for prov, mod, key in local_modelos:
        for nombre, img_rgb, img_som, img_b64, layout_base, direccion, _ in preparadas:
            r = evaluar_modelo_en_pagina(nombre, img_rgb, img_som, img_b64, layout_base, direccion, prov, mod, key)
            resultados.append(r)
            print(f"  [{'OK' if r['ok'] else 'ERR'}] {r['pagina']} | {r['modelo']} | {r['duracion_s']}s | cambios={r['cambios']} | {r['resumen']}")

    resultados.sort(key=lambda x: (x["pagina"], x["modelo"]))
    reporte_path = os.path.join(OUT_DIR, "REPORTE_REFINAMIENTO_IA.md")
    lineas = [
        "# Benchmark Antes vs Después — Refinamiento Fino de Viñetas/Globos con IA",
        "",
        "| Página | Modelo | Estado | Latencia | Cambios | Resumen | Imagen |",
        "| --- | --- | --- | ---: | ---: | --- | --- |",
    ]
    for r in resultados:
        est = "OK" if r["ok"] else "ERROR"
        resumen = r["resumen"].replace("|", "/").replace("\n", " ")
        lineas.append(f"| {r['pagina']} | `{r['modelo']}` | {est} | {r['duracion_s']}s | {r['cambios']} | {resumen} | `{r['imagen']}` |")
    with open(reporte_path, "w", encoding="utf-8") as f:
        f.write("\n".join(lineas) + "\n")
    with open(os.path.join(OUT_DIR, "resultados.json"), "w", encoding="utf-8") as f:
        json.dump(resultados, f, ensure_ascii=False, indent=2)
    print(f"\nReporte guardado en: {reporte_path}")


if __name__ == "__main__":
    main()
