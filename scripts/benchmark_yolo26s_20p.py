"""
Benchmark 20 páginas across 7 mangas, manhwas y cómics a color:
  ANTES:   RF-DETR Medium (115 MB) + comic_diagonales OpenCV + RT-DETR globos
  DESPUÉS: YOLO26s-seg ONNX (41.6 MB, polígonos nativos) + RT-DETR globos
"""

import os
import sys
import time
from typing import Any, Dict, List, Tuple

import cv2
import numpy as np
import onnxruntime as ort
import pymupdf as fitz

ROOT_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
if ROOT_DIR not in sys.path:
    sys.path.insert(0, ROOT_DIR)

from backend.documento.comic_diagonales import ordenar_4_esquinas_tl_tr_br_bl
from backend.documento.comic_layout_engine import (
    _detectar_globos_crudos_rtdetr,
    ajustar_poligono_diagonal_vinieta,
    detectar_vinietas_rfdetr,
    filtrar_paneles_limpios,
    ordenar_vinietas_arbol,
)
from scripts.benchmark_yolo26s_seg_comics import asegurar_modelo, letterbox_rgb, mascara_a_poligono_4

OUT_DIR = os.path.join(ROOT_DIR, "benchmark_comics_resultados", "benchmark_yolo26s_20p")

PAGINAS_20 = [
    # 1. Shingeki no Kyojin (Manga + flashbacks canaleta negra)
    ("01_aot_p6", "libros_biblioteca/md_a2c40f5d9abe_Shingeki_no_Kyojin_cap_127.pdf", 6, "rtl"),
    ("02_aot_p10", "libros_biblioteca/md_a2c40f5d9abe_Shingeki_no_Kyojin_cap_127.pdf", 10, "rtl"),
    ("03_aot_p15", "libros_biblioteca/md_a2c40f5d9abe_Shingeki_no_Kyojin_cap_127.pdf", 15, "rtl"),
    ("04_aot_p22", "libros_biblioteca/md_a2c40f5d9abe_Shingeki_no_Kyojin_cap_127.pdf", 22, "rtl"),
    # 2. Sakamoto Days (Manga acción + diagonales)
    ("05_sakamoto_p4", "libros_biblioteca/md_f2f1023c1119_Sakamoto_Days_cap_232.pdf", 4, "rtl"),
    ("06_sakamoto_p8", "libros_biblioteca/md_f2f1023c1119_Sakamoto_Days_cap_232.pdf", 8, "rtl"),
    ("07_sakamoto_p12", "libros_biblioteca/md_f2f1023c1119_Sakamoto_Days_cap_232.pdf", 12, "rtl"),
    # 3. Spy x Family (Manga limpio)
    ("08_spyxfamily_p3", "libros_biblioteca/md_d0025cc9899f_SPY_FAMILY_cap_112.pdf", 3, "rtl"),
    ("09_spyxfamily_p7", "libros_biblioteca/md_d0025cc9899f_SPY_FAMILY_cap_112.pdf", 7, "rtl"),
    ("10_spyxfamily_p11", "libros_biblioteca/md_d0025cc9899f_SPY_FAMILY_cap_112.pdf", 11, "rtl"),
    # 4. Witch Hat Atelier (Manga fantasía + paneles orgánicos)
    ("11_witchhat_p4", "libros_biblioteca/archive_witch-hat-atelier-manga_Witch_Hat_Atelier_Manga.pdf", 4, "rtl"),
    ("12_witchhat_p7", "libros_biblioteca/archive_witch-hat-atelier-manga_Witch_Hat_Atelier_Manga.pdf", 7, "rtl"),
    ("13_witchhat_p14", "libros_biblioteca/archive_witch-hat-atelier-manga_Witch_Hat_Atelier_Manga.pdf", 14, "rtl"),
    # 5. Solo Leveling (Manhwa a color)
    ("14_sololeveling_p2", "libros_biblioteca/md_0005cebc-d48_Na_Honjaman_Level-Up_cap_18.pdf", 2, "ltr"),
    ("15_sololeveling_p5", "libros_biblioteca/md_0005cebc-d48_Na_Honjaman_Level-Up_cap_18.pdf", 5, "ltr"),
    ("16_sololeveling_p9", "libros_biblioteca/md_0005cebc-d48_Na_Honjaman_Level-Up_cap_18.pdf", 9, "ltr"),
    # 6. Invincible & Absolute Batman (Cómics americanos a color, LTR)
    ("17_invincible_p3", "libros_biblioteca/archive_20210523_20210523_0901_Invincible_Comic.pdf", 3, "ltr"),
    ("18_invincible_p5", "libros_biblioteca/archive_20210523_20210523_0901_Invincible_Comic.pdf", 5, "ltr"),
    ("19_batman_p4", "libros_biblioteca/archive_absolute-batman-001-2024-webrip-the-last-kryptonian-dcp_Absolute_Batman_.pdf", 4, "ltr"),
    ("20_batman_p8", "libros_biblioteca/archive_absolute-batman-001-2024-webrip-the-last-kryptonian-dcp_Absolute_Batman_.pdf", 8, "ltr"),
]


def renderizar_pagina_rgb(pdf_rel: str, num_pag: int, max_h: int = 1280) -> np.ndarray:
    doc = fitz.open(os.path.join(ROOT_DIR, pdf_rel))
    pag = doc[min(num_pag, len(doc) - 1)]
    scale = max(1.0, min(2.2, max_h / max(1.0, float(pag.rect.height))))
    pix = pag.get_pixmap(matrix=fitz.Matrix(scale, scale), alpha=False)
    arr = np.frombuffer(pix.samples, dtype=np.uint8).reshape(pix.height, pix.width, pix.n).copy()
    doc.close()
    return arr


def es_poligono_diagonal(pts_norm: List[List[float]], umbral: float = 0.015) -> bool:
    if not pts_norm or len(pts_norm) != 4:
        return False
    xs = [p[0] for p in pts_norm]
    ys = [p[1] for p in pts_norm]
    rect = [[min(xs), min(ys)], [max(xs), min(ys)], [max(xs), max(ys)], [min(xs), max(ys)]]
    return any(abs(pts_norm[i][0] - rect[i][0]) > umbral or abs(pts_norm[i][1] - rect[i][1]) > umbral for i in range(4))


def detectar_vinietas_yolo26s(
    session: ort.InferenceSession,
    img_rgb: np.ndarray,
    direccion: str,
    conf: float = 0.30,
) -> List[Dict[str, Any]]:
    h_orig, w_orig = img_rgb.shape[:2]
    padded, scale, pad_x, pad_y = letterbox_rgb(img_rgb, max_side=1024, stride=32)
    inp_h, inp_w = padded.shape[:2]
    blob = np.expand_dims(np.transpose(padded.astype(np.float32) / 255.0, (2, 0, 1)), 0)

    out0, out1 = session.run(None, {"images": blob})
    dets, protos = out0[0], out1[0]
    mh, mw = protos.shape[1], protos.shape[2]
    protos_flat = protos.reshape(32, -1)

    crudos: List[Dict[str, Any]] = []
    for row in dets:
        score = float(row[4])
        cls_id = int(round(float(row[5])))
        if score < conf or cls_id != 0:
            continue
        x1, y1, x2, y2 = [float(v) for v in row[:4]]
        ox1 = max(0.0, min(float(w_orig), (x1 - pad_x) / scale))
        oy1 = max(0.0, min(float(h_orig), (y1 - pad_y) / scale))
        ox2 = max(0.0, min(float(w_orig), (x2 - pad_x) / scale))
        oy2 = max(0.0, min(float(h_orig), (y2 - pad_y) / scale))
        if (ox2 - ox1) < 12 or (oy2 - oy1) < 12:
            continue

        coeffs = row[6:38]
        mask_logits = (coeffs @ protos_flat).reshape(mh, mw)
        mask_prob = 1.0 / (1.0 + np.exp(-np.clip(mask_logits, -20.0, 20.0)))
        mask_inp = cv2.resize(mask_prob, (inp_w, inp_h), interpolation=cv2.INTER_LINEAR)
        mask_crop = np.zeros((inp_h, inp_w), dtype=np.uint8)
        ix1, iy1 = max(0, int(x1)), max(0, int(y1))
        ix2, iy2 = min(inp_w, int(x2)), min(inp_h, int(y2))
        mask_crop[iy1:iy2, ix1:ix2] = (mask_inp[iy1:iy2, ix1:ix2] > 0.5).astype(np.uint8) * 255
        unpad = mask_crop[pad_y:pad_y + int(round(h_orig * scale)), pad_x:pad_x + int(round(w_orig * scale))]
        mask_orig = cv2.resize(unpad, (w_orig, h_orig), interpolation=cv2.INTER_NEAREST)
        poly_px = mascara_a_poligono_4(mask_orig)
        pts_norm = [[p[0] / w_orig, p[1] / h_orig] for p in poly_px] if len(poly_px) == 4 else None
        item: Dict[str, Any] = {"x1": ox1, "y1": oy1, "x2": ox2, "y2": oy2, "score": score}
        if pts_norm and es_poligono_diagonal(pts_norm):
            item["puntos_norm"] = pts_norm
        crudos.append(item)

    limpios = filtrar_paneles_limpios(crudos, w_orig, h_orig)
    if len(limpios) < 2:
        return [{"x1": 0.0, "y1": 0.0, "x2": float(w_orig), "y2": float(h_orig), "score": 1.0}]
    return ordenar_vinietas_arbol(limpios, direccion=direccion, page_h=float(h_orig))


def dibujar_panel(img_rgb: np.ndarray, vinietas: List[Dict[str, Any]], globos: List[Dict[str, Any]], titulo: str) -> np.ndarray:
    canvas = cv2.cvtColor(img_rgb, cv2.COLOR_RGB2BGR)
    h, w = canvas.shape[:2]
    for idx, v in enumerate(vinietas):
        pts_norm = v.get("puntos_norm")
        if pts_norm and len(pts_norm) == 4:
            pts = np.array([[int(p[0] * w), int(p[1] * h)] for p in pts_norm], dtype=np.int32)
            cv2.polylines(canvas, [pts], True, (68, 68, 239), 3, cv2.LINE_AA)
            bx, by = int(pts[0][0]) + 18, int(pts[0][1]) + 18
        else:
            x1, y1, x2, y2 = int(v["x1"]), int(v["y1"]), int(v["x2"]), int(v["y2"])
            cv2.rectangle(canvas, (x1, y1), (x2, y2), (68, 68, 239), 3)
            bx, by = x1 + 18, y1 + 18
        bx, by = max(16, min(w - 16, bx)), max(16, min(h - 16, by))
        cv2.circle(canvas, (bx, by), 14, (68, 68, 239), -1, cv2.LINE_AA)
        cv2.circle(canvas, (bx, by), 14, (255, 255, 255), 2, cv2.LINE_AA)
        cv2.putText(canvas, str(idx + 1), (bx - 6, by + 5), cv2.FONT_HERSHEY_SIMPLEX, 0.5, (255, 255, 255), 2, cv2.LINE_AA)

    for g in globos:
        cv2.rectangle(canvas, (int(g["x1"]), int(g["y1"])), (int(g["x2"]), int(g["y2"])), (212, 182, 6), 2)

    cv2.rectangle(canvas, (0, 0), (w, 34), (25, 25, 25), -1)
    cv2.putText(canvas, titulo, (10, 24), cv2.FONT_HERSHEY_SIMPLEX, 0.6, (255, 255, 255), 2, cv2.LINE_AA)
    return canvas


def main() -> None:
    os.makedirs(OUT_DIR, exist_ok=True)
    ruta_modelo = asegurar_modelo()
    opts = ort.SessionOptions()
    opts.intra_op_num_threads = min(4, os.cpu_count() or 4)
    session = ort.InferenceSession(ruta_modelo, opts, providers=["CPUExecutionProvider"])

    filas = [
        "# Comparativa 20 Páginas: RF-DETR + OpenCV vs YOLO26s-seg ONNX (viñetas)",
        "",
        "| # | Página | Dir | RF-DETR+OpenCV (t / viñ / diag) | YOLO26s-seg (t / viñ / diag) | Imagen |",
        "| --- | --- | --- | --- | --- | --- |",
    ]
    tiempos_rf, tiempos_yolo = [], []
    diags_rf, diags_yolo = 0, 0

    for i, (nombre, pdf_rel, num_pag, direccion) in enumerate(PAGINAS_20, 1):
        img_rgb = renderizar_pagina_rgb(pdf_rel, num_pag)
        h, w = img_rgb.shape[:2]
        globos = _detectar_globos_crudos_rtdetr(img_rgb, solo_globos=True)

        # ACTUAL: RF-DETR + OpenCV
        t0 = time.perf_counter()
        v_rf = detectar_vinietas_rfdetr(img_rgb, direccion=direccion)
        if not v_rf:
            v_rf = [{"x1": 0.0, "y1": 0.0, "x2": float(w), "y2": float(h), "score": 1.0}]
        else:
            for v in v_rf:
                pts = ajustar_poligono_diagonal_vinieta(img_rgb, [v["x1"], v["y1"], v["x2"], v["y2"]])
                if pts is not None:
                    v["puntos_norm"] = pts
        dt_rf = round(time.perf_counter() - t0, 2)

        # NUEVO: YOLO26s-seg
        t1 = time.perf_counter()
        v_yolo = detectar_vinietas_yolo26s(session, img_rgb, direccion=direccion, conf=0.30)
        dt_yolo = round(time.perf_counter() - t1, 2)

        d_rf = sum(1 for v in v_rf if v.get("puntos_norm"))
        d_yolo = sum(1 for v in v_yolo if v.get("puntos_norm"))
        if i > 1:  # excluir cold-start del promedio
            tiempos_rf.append(dt_rf)
            tiempos_yolo.append(dt_yolo)
        diags_rf += d_rf
        diags_yolo += d_yolo

        im_a = dibujar_panel(img_rgb, v_rf, globos, f"ACTUAL RF-DETR+OpenCV ({dt_rf}s | {len(v_rf)}v, {d_rf} diag)")
        im_b = dibujar_panel(img_rgb, v_yolo, globos, f"YOLO26s-seg ONNX ({dt_yolo}s | {len(v_yolo)}v, {d_yolo} diag)")
        comp = np.hstack([im_a, im_b])
        fname = f"{nombre}.jpg"
        cv2.imwrite(os.path.join(OUT_DIR, fname), comp, [int(cv2.IMWRITE_JPEG_QUALITY), 85])
        filas.append(f"| {i} | `{nombre}` | {direccion.upper()} | {dt_rf}s / {len(v_rf)}v / {d_rf} diag | {dt_yolo}s / {len(v_yolo)}v / {d_yolo} diag | `{fname}` |")
        print(f"  [{i:02d}/20] {nombre}: RF-DETR={dt_rf}s ({len(v_rf)}v, {d_rf}d) | YOLO26s={dt_yolo}s ({len(v_yolo)}v, {d_yolo}d)")

    avg_rf = round(sum(tiempos_rf) / max(1, len(tiempos_rf)), 2)
    avg_yolo = round(sum(tiempos_yolo) / max(1, len(tiempos_yolo)), 2)
    filas.extend([
        "",
        f"**Promedio (sin cold-start):** RF-DETR+OpenCV = **{avg_rf}s/pág** ({diags_rf} diagonales) | YOLO26s-seg = **{avg_yolo}s/pág** ({diags_yolo} diagonales).",
    ])
    rep = os.path.join(OUT_DIR, "REPORTE_YOLO26S_20P.md")
    with open(rep, "w", encoding="utf-8") as f:
        f.write("\n".join(filas) + "\n")
    print(f"\n[FIN] Promedio RF-DETR={avg_rf}s ({diags_rf} diag) vs YOLO26s={avg_yolo}s ({diags_yolo} diag) -> {rep}")


if __name__ == "__main__":
    main()
