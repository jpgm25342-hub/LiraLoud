"""
Benchmark Antes vs Después: RF-DETR + RT-DETR + OpenCV vs YOLO26s-seg ONNX (koharu-yolo26s)
con máscaras poligonales nativas para viñetas diagonales y separación dialogue_text vs SFX.
"""

import os
import sys
import time
import urllib.request
from typing import Any, Dict, List, Tuple

import cv2
import numpy as np
import onnxruntime as ort
import pymupdf as fitz

ROOT_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
if ROOT_DIR not in sys.path:
    sys.path.insert(0, ROOT_DIR)

from backend.documento.comic_diagonales import ordenar_4_esquinas_tl_tr_br_bl
from backend.documento.comic_layout_engine import construir_layout_editable_desde_deteccion

MODEL_URL = "https://huggingface.co/ShiniShiho/koharu-yolo26s-onnx/resolve/main/koharu-yolo26s.onnx"
MODEL_PATH = os.path.join(ROOT_DIR, "scratch", "koharu-yolo26s.onnx")
OUT_DIR = os.path.join(ROOT_DIR, "benchmark_comics_resultados", "benchmark_yolo26s_seg")

PAGINAS_PRUEBA = [
    ("aot_p10_rtl", "libros_biblioteca/md_a2c40f5d9abe_Shingeki_no_Kyojin_cap_127.pdf", 10, "rtl"),
    ("aot_p15_rtl", "libros_biblioteca/md_a2c40f5d9abe_Shingeki_no_Kyojin_cap_127.pdf", 15, "rtl"),
    ("sakamoto_p4_rtl", "libros_biblioteca/md_f2f1023c1119_Sakamoto_Days_cap_232.pdf", 4, "rtl"),
    ("invincible_p5_ltr", "libros_biblioteca/archive_20210523_20210523_0901_Invincible_Comic.pdf", 5, "ltr"),
]


def asegurar_modelo() -> str:
    os.makedirs(os.path.dirname(MODEL_PATH), exist_ok=True)
    if os.path.isfile(MODEL_PATH) and os.path.getsize(MODEL_PATH) > 5_000_000:
        return MODEL_PATH
    print(f"[INFO] Descargando koharu-yolo26s.onnx desde HuggingFace...")
    tmp = MODEL_PATH + ".tmp"
    req = urllib.request.Request(MODEL_URL, headers={"User-Agent": "LiraLoud/1.0"})
    with urllib.request.urlopen(req, timeout=180) as r, open(tmp, "wb") as out:
        while True:
            chunk = r.read(65536)
            if not chunk:
                break
            out.write(chunk)
    os.replace(tmp, MODEL_PATH)
    print(f"[OK] Modelo descargado ({os.path.getsize(MODEL_PATH) / 1e6:.1f} MB): {MODEL_PATH}")
    return MODEL_PATH


def renderizar_pagina_rgb(pdf_rel: str, num_pag: int, max_h: int = 1280) -> np.ndarray:
    doc = fitz.open(os.path.join(ROOT_DIR, pdf_rel))
    pag = doc[min(num_pag, len(doc) - 1)]
    scale = max(1.0, min(2.2, max_h / max(1.0, float(pag.rect.height))))
    pix = pag.get_pixmap(matrix=fitz.Matrix(scale, scale), alpha=False)
    arr = np.frombuffer(pix.samples, dtype=np.uint8).reshape(pix.height, pix.width, pix.n).copy()
    doc.close()
    return arr


def letterbox_rgb(img_rgb: np.ndarray, max_side: int = 1024, stride: int = 32) -> Tuple[np.ndarray, float, int, int]:
    h, w = img_rgb.shape[:2]
    scale = min(max_side / float(h), max_side / float(w))
    nw, nh = int(round(w * scale)), int(round(h * scale))
    resized = cv2.resize(img_rgb, (nw, nh), interpolation=cv2.INTER_LINEAR)
    pad_w = (stride - (nw % stride)) % stride
    pad_h = (stride - (nh % stride)) % stride
    left = pad_w // 2
    right = pad_w - left
    top = pad_h // 2
    bottom = pad_h - top
    padded = cv2.copyMakeBorder(resized, top, bottom, left, right, cv2.BORDER_CONSTANT, value=(114, 114, 114))
    return padded, scale, left, top


def mascara_a_poligono_4(mask_bin: np.ndarray) -> List[List[float]]:
    contours, _ = cv2.findContours(mask_bin, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    if not contours:
        return []
    mejor = max(contours, key=cv2.contourArea)
    hull = cv2.convexHull(mejor)
    peri = cv2.arcLength(hull, True)
    if peri <= 0:
        return []
    for eps in (0.015, 0.02, 0.03, 0.04, 0.06, 0.08):
        cand = cv2.approxPolyDP(hull, eps * peri, True)
        if len(cand) == 4:
            return ordenar_4_esquinas_tl_tr_br_bl(cand)
    # Fallback a rectángulo mínimo rotado si tiene >4 vértices
    rect = cv2.minAreaRect(hull)
    box = cv2.boxPoints(rect)
    return ordenar_4_esquinas_tl_tr_br_bl(box)


def inferir_yolo26s_seg(session: ort.InferenceSession, img_rgb: np.ndarray, conf: float = 0.30) -> Dict[str, Any]:
    h_orig, w_orig = img_rgb.shape[:2]
    padded, scale, pad_x, pad_y = letterbox_rgb(img_rgb, max_side=1024, stride=32)
    inp_h, inp_w = padded.shape[:2]
    blob = np.expand_dims(np.transpose(padded.astype(np.float32) / 255.0, (2, 0, 1)), 0)

    out0, out1 = session.run(None, {"images": blob})
    dets = out0[0]      # [N, 38]: x1,y1,x2,y2, conf, cls, 32 mask coeffs
    protos = out1[0]    # [32, mh, mw]
    mh, mw = protos.shape[1], protos.shape[2]
    protos_flat = protos.reshape(32, -1)

    frames = []
    dialogues = []
    sfx_count = 0

    for row in dets:
        score = float(row[4])
        cls_id = int(round(float(row[5])))
        if score < conf:
            continue
        x1, y1, x2, y2 = [float(v) for v in row[:4]]
        ox1 = max(0.0, min(float(w_orig), (x1 - pad_x) / scale))
        oy1 = max(0.0, min(float(h_orig), (y1 - pad_y) / scale))
        ox2 = max(0.0, min(float(w_orig), (x2 - pad_x) / scale))
        oy2 = max(0.0, min(float(h_orig), (y2 - pad_y) / scale))
        if (ox2 - ox1) < 8 or (oy2 - oy1) < 8:
            continue

        if cls_id == 0:  # frame (viñeta)
            coeffs = row[6:38]
            mask_logits = (coeffs @ protos_flat).reshape(mh, mw)
            mask_prob = 1.0 / (1.0 + np.exp(-np.clip(mask_logits, -20.0, 20.0)))
            mask_inp = cv2.resize(mask_prob, (inp_w, inp_h), interpolation=cv2.INTER_LINEAR)
            # Recortar a la bbox de entrada y quitar padding
            mask_crop = np.zeros((inp_h, inp_w), dtype=np.uint8)
            ix1, iy1 = max(0, int(x1)), max(0, int(y1))
            ix2, iy2 = min(inp_w, int(x2)), min(inp_h, int(y2))
            mask_crop[iy1:iy2, ix1:ix2] = (mask_inp[iy1:iy2, ix1:ix2] > 0.5).astype(np.uint8) * 255
            unpad = mask_crop[pad_y:inp_h - (inp_h - pad_y - int(round(h_orig * scale))), pad_x:inp_w - (inp_w - pad_x - int(round(w_orig * scale)))]
            mask_orig = cv2.resize(unpad, (w_orig, h_orig), interpolation=cv2.INTER_NEAREST)
            poly_px = mascara_a_poligono_4(mask_orig)
            poly_norm = [[p[0] / w_orig, p[1] / h_orig] for p in poly_px] if len(poly_px) == 4 else None
            frames.append({
                "bbox_norm": [ox1 / w_orig, oy1 / h_orig, ox2 / w_orig, oy2 / h_orig],
                "puntos_norm": poly_norm,
                "score": score,
            })
        elif cls_id == 1:  # dialogue_text
            dialogues.append({
                "bbox_norm": [ox1 / w_orig, oy1 / h_orig, ox2 / w_orig, oy2 / h_orig],
                "score": score,
            })
        elif cls_id == 3:
            sfx_count += 1

    return {"vinietas": frames, "globos": dialogues, "sfx_ignorados": sfx_count}


def dibujar(img_rgb: np.ndarray, vinietas: List[Dict[str, Any]], globos: List[Dict[str, Any]], titulo: str) -> np.ndarray:
    canvas = cv2.cvtColor(img_rgb, cv2.COLOR_RGB2BGR)
    h, w = canvas.shape[:2]
    for v in vinietas:
        pts_norm = v.get("puntos_norm")
        if pts_norm and len(pts_norm) >= 3:
            pts = np.array([[int(p[0] * w), int(p[1] * h)] for p in pts_norm], dtype=np.int32)
            cv2.polylines(canvas, [pts], True, (68, 68, 239), 3, cv2.LINE_AA)
        else:
            x1, y1, x2, y2 = [int(v["bbox_norm"][i] * (w if i % 2 == 0 else h)) for i in range(4)]
            cv2.rectangle(canvas, (x1, y1), (x2, y2), (68, 68, 239), 3)
    for g in globos:
        x1, y1, x2, y2 = [int(g["bbox_norm"][i] * (w if i % 2 == 0 else h)) for i in range(4)]
        cv2.rectangle(canvas, (x1, y1), (x2, y2), (212, 182, 6), 2)
    cv2.rectangle(canvas, (0, 0), (w, 34), (25, 25, 25), -1)
    cv2.putText(canvas, titulo, (12, 24), cv2.FONT_HERSHEY_SIMPLEX, 0.65, (255, 255, 255), 2, cv2.LINE_AA)
    return canvas


def main() -> None:
    os.makedirs(OUT_DIR, exist_ok=True)
    ruta_modelo = asegurar_modelo()
    opts = ort.SessionOptions()
    opts.intra_op_num_threads = min(4, os.cpu_count() or 4)
    session = ort.InferenceSession(ruta_modelo, opts, providers=["CPUExecutionProvider"])

    for nombre, pdf_rel, num_pag, direccion in PAGINAS_PRUEBA:
        img_rgb = renderizar_pagina_rgb(pdf_rel, num_pag)

        t0 = time.perf_counter()
        base = construir_layout_editable_desde_deteccion(img_rgb, direccion=direccion, solo_globos=True)
        dur_base = round(time.perf_counter() - t0, 2)

        t1 = time.perf_counter()
        yolo = inferir_yolo26s_seg(session, img_rgb, conf=0.30)
        dur_yolo = round(time.perf_counter() - t1, 2)

        im_a = dibujar(img_rgb, base["vinietas"], base["globos"], f"ACTUAL RF-DETR+OpenCV ({dur_base}s | {len(base['vinietas'])}v {len(base['globos'])}g)")
        im_b = dibujar(img_rgb, yolo["vinietas"], yolo["globos"], f"YOLO26s-seg ONNX ({dur_yolo}s | {len(yolo['vinietas'])}v {len(yolo['globos'])}g, {yolo['sfx_ignorados']} sfx)")
        comp = np.hstack([im_a, im_b])
        out_path = os.path.join(OUT_DIR, f"{nombre}_comparativa_yolo26s.jpg")
        cv2.imwrite(out_path, comp, [int(cv2.IMWRITE_JPEG_QUALITY), 88])
        print(f"  [OK] {nombre}: ACTUAL={dur_base}s ({len(base['vinietas'])}v, {len(base['globos'])}g) | YOLO26s-seg={dur_yolo}s ({len(yolo['vinietas'])}v, {len(yolo['globos'])}g, {yolo['sfx_ignorados']} sfx)")


if __name__ == "__main__":
    main()
