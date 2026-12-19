"""
Benchmark visual de XY-Cut Recursivo (Manga109-style) para orden de lectura por viñetas
en mangas (RTL asimétrico) y cómics occidentales (LTR).

No modifica código de producción. Guarda resultados visuales en `benchmark_comics_resultados/xycut/`.
"""

import os
import sys
import time
from typing import Any, Dict, List, Tuple

import cv2
import numpy as np
import pymupdf as fitz

ROOT_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
if ROOT_DIR not in sys.path:
    sys.path.insert(0, ROOT_DIR)

from backend.documento.comic_layout_engine import (
    detectar_globos_comic,
    ordenar_globos_comic,
)

OUT_DIR = os.path.join(ROOT_DIR, "benchmark_comics_resultados", "xycut")
os.makedirs(OUT_DIR, exist_ok=True)


def _recortar_margen_externo(is_gutter: np.ndarray) -> Tuple[int, int, int, int]:
    """Recorta márgenes exteriores vacíos (calles o bordes de captura) antes de aplicar XY-Cut."""
    h, w = is_gutter.shape
    non_gutter = ~is_gutter
    row_has = non_gutter.mean(axis=1) > 0.03
    col_has = non_gutter.mean(axis=0) > 0.03
    ys = np.where(row_has)[0]
    xs = np.where(col_has)[0]
    if len(ys) == 0 or len(xs) == 0:
        return 0, 0, w, h
    return int(xs[0]), int(ys[0]), int(xs[-1]) + 1, int(ys[-1]) + 1


def _buscar_mejor_corte(
    is_gutter: np.ndarray,
    axis: int,
    min_ratio: float = 0.88,
    min_run: int = 3,
    min_side_frac: float = 0.10,
) -> int:
    """
    Busca una calle continua a lo largo del eje indicado:
      axis=0 -> corte horizontal (divide en arriba/abajo)
      axis=1 -> corte vertical (divide en izq/der)
    Devuelve la coordenada local del mejor corte o -1 si no existe.
    """
    h, w = is_gutter.shape
    length = h if axis == 0 else w
    margin = max(12, int(length * min_side_frac))
    if length < margin * 2 + min_run:
        return -1

    # Fracción de píxeles de calle en cada fila (axis=0) o columna (axis=1)
    profile = is_gutter.mean(axis=1 if axis == 0 else 0)
    valid = profile >= min_ratio

    # Buscar corridas contiguas dentro de [margin, length - margin]
    best_pos = -1
    best_score = -1.0
    i = margin
    limit = length - margin
    while i < limit:
        if not valid[i]:
            i += 1
            continue
        j = i
        while j < limit and valid[j]:
            j += 1
        run_len = j - i
        if run_len >= min_run:
            # Puntuar por pureza de la calle y espesor
            purity = float(profile[i:j].mean())
            score = purity * 100.0 + min(run_len, 25) * 0.5
            if score > best_score:
                best_score = score
                best_pos = (i + j) // 2
        i = j
    return best_pos


def _xycut_recursivo(
    is_gutter: np.ndarray,
    is_black_line: np.ndarray,
    x1: int,
    y1: int,
    x2: int,
    y2: int,
    direccion: str,
    page_w: int,
    page_h: int,
    depth: int = 0,
) -> List[Dict[str, float]]:
    """
    Parte recursivamente la región [x1:x2, y1:y2] en árbol XY-Cut usando calles blancas
    o líneas negras continuas de marco de viñeta (muy común en manga tipo Berserk).
    """
    sub = is_gutter[y1:y2, x1:x2]
    sub_blk = is_black_line[y1:y2, x1:x2]
    sh, sw = sub.shape
    if depth >= 6 or sw < int(page_w * 0.14) or sh < int(page_h * 0.10):
        return [{"x1": float(x1), "y1": float(y1), "x2": float(x2), "y2": float(y2)}]

    # 1. Calles blancas limpias (>= 92%)
    cut_h = _buscar_mejor_corte(sub, axis=0, min_ratio=0.92, min_run=3)
    cut_v = _buscar_mejor_corte(sub, axis=1, min_ratio=0.92, min_run=3)
    # 2. Calles blancas con algo de dibujo/globo cruzando (>= 80%)
    if cut_h < 0 and cut_v < 0:
        cut_h = _buscar_mejor_corte(sub, axis=0, min_ratio=0.80, min_run=3)
        cut_v = _buscar_mejor_corte(sub, axis=1, min_ratio=0.80, min_run=3)
    # 3. Línea negra continua de marco compartido (0px de calle blanca, común en manga)
    if cut_h < 0 and cut_v < 0:
        cut_h = _buscar_mejor_corte(sub_blk, axis=0, min_ratio=0.72, min_run=1)
        cut_v = _buscar_mejor_corte(sub_blk, axis=1, min_ratio=0.72, min_run=1)

    if cut_h < 0 and cut_v < 0:
        return [{"x1": float(x1), "y1": float(y1), "x2": float(x2), "y2": float(y2)}]

    if cut_h >= 0:
        gy = y1 + cut_h
        arriba = _xycut_recursivo(is_gutter, is_black_line, x1, y1, x2, gy, direccion, page_w, page_h, depth + 1)
        abajo = _xycut_recursivo(is_gutter, is_black_line, x1, gy, x2, y2, direccion, page_w, page_h, depth + 1)
        return arriba + abajo

    gx = x1 + cut_v
    izq = _xycut_recursivo(is_gutter, is_black_line, x1, y1, gx, y2, direccion, page_w, page_h, depth + 1)
    der = _xycut_recursivo(is_gutter, is_black_line, gx, y1, x2, y2, direccion, page_w, page_h, depth + 1)
    return (der + izq) if direccion == "rtl" else (izq + der)


def detectar_y_ordenar_vinietas_xycut(img_rgb: np.ndarray, direccion: str = "ltr") -> List[Dict[str, float]]:
    """Detecta y devuelve las viñetas YA ordenadas en árbol XY-Cut (0 MB, ~3-15 ms)."""
    h, w = img_rgb.shape[:2]
    gray = cv2.cvtColor(img_rgb, cv2.COLOR_RGB2GRAY)

    is_white_gutter = gray >= 235
    is_black_line = gray <= 75
    rx1, ry1, rx2, ry2 = _recortar_margen_externo(is_white_gutter)
    if (rx2 - rx1) > w * 0.95 and (ry2 - ry1) > h * 0.95:
        is_dark_frame = (gray >= 60) & (gray <= 115)
        if is_dark_frame[:, :8].mean() > 0.7 or is_dark_frame[:, -8:].mean() > 0.7:
            rx1, ry1, rx2, ry2 = _recortar_margen_externo(is_dark_frame | is_white_gutter)

    return _xycut_recursivo(is_white_gutter, is_black_line, rx1, ry1, rx2, ry2, direccion, w, h, depth=0)


def ordenar_globos_con_arbol_xycut(
    globos: List[Dict[str, Any]],
    vinietas_ord: List[Dict[str, float]],
    direccion: str,
) -> List[Dict[str, Any]]:
    """Asigna cada globo a su hoja del árbol XY-Cut (ya ordenada) y ordena dentro de cada hoja."""
    if not globos or not vinietas_ord:
        return globos
    cubetas: List[List[Dict[str, Any]]] = [[] for _ in vinietas_ord]
    for g in globos:
        gx1, gy1, gx2, gy2 = float(g["x1"]), float(g["y1"]), float(g["x2"]), float(g["y2"])
        gcx, gcy = (gx1 + gx2) * 0.5, (gy1 + gy2) * 0.5
        mejor_idx = -1
        mejor_inter = 0.0
        for idx, v in enumerate(vinietas_ord):
            inter = max(0.0, min(gx2, v["x2"]) - max(gx1, v["x1"])) * max(0.0, min(gy2, v["y2"]) - max(gy1, v["y1"]))
            if inter > mejor_inter:
                mejor_inter = inter
                mejor_idx = idx
        if mejor_idx < 0:
            mejor_dist = float("inf")
            for idx, v in enumerate(vinietas_ord):
                dx = max(v["x1"] - gcx, 0.0, gcx - v["x2"])
                dy = max(v["y1"] - gcy, 0.0, gcy - v["y2"])
                if dx * dx + dy * dy < mejor_dist:
                    mejor_dist = dx * dx + dy * dy
                    mejor_idx = idx
        cubetas[mejor_idx].append(g)

    salida: List[Dict[str, Any]] = []
    for idx, grupo in enumerate(cubetas):
        if not grupo:
            continue
        vh = max(40.0, float(vinietas_ord[idx]["y2"]) - float(vinietas_ord[idx]["y1"]))
        salida.extend(ordenar_globos_comic(grupo, direccion=direccion, page_h=vh))
    return salida


def render_pdf(pdf_path: str, page_idx: int) -> np.ndarray:
    doc = fitz.open(pdf_path)
    try:
        pix = doc[page_idx].get_pixmap(dpi=150, alpha=False)
        img = np.frombuffer(pix.samples, dtype=np.uint8).reshape((pix.height, pix.width, pix.n))
        return cv2.cvtColor(img, cv2.COLOR_GRAY2RGB) if pix.n == 1 else img.copy()
    finally:
        doc.close()


def dibujar_resultado(img_rgb: np.ndarray, vinietas: List[Dict[str, float]], globos: List[Dict[str, Any]], titulo: str) -> np.ndarray:
    left = cv2.cvtColor(img_rgb, cv2.COLOR_RGB2BGR)
    right = left.copy()

    for idx, v in enumerate(vinietas, 1):
        x1, y1, x2, y2 = int(v["x1"]), int(v["y1"]), int(v["x2"]), int(v["y2"])
        cv2.rectangle(left, (x1 + 2, y1 + 2), (x2 - 2, y2 - 2), (255, 160, 0), 3)
        cv2.putText(left, f"P{idx}", (x1 + 10, y1 + 34), cv2.FONT_HERSHEY_SIMPLEX, 1.0, (255, 100, 0), 3, cv2.LINE_AA)

    for idx, g in enumerate(globos, 1):
        x1, y1, x2, y2 = int(g["x1"]), int(g["y1"]), int(g["x2"]), int(g["y2"])
        cv2.rectangle(right, (x1, y1), (x2, y2), (30, 190, 50), 3)
        cv2.rectangle(right, (x1, max(0, y1 - 24)), (x1 + 48, max(24, y1)), (30, 190, 50), -1)
        cv2.putText(right, f"#{idx}", (x1 + 4, max(19, y1 - 5)), cv2.FONT_HERSHEY_SIMPLEX, 0.65, (255, 255, 255), 2, cv2.LINE_AA)

    combo = np.hstack([left, right])
    bar = np.full((52, combo.shape[1], 3), (24, 24, 28), dtype=np.uint8)
    cv2.putText(bar, titulo, (16, 35), cv2.FONT_HERSHEY_SIMPLEX, 0.85, (255, 255, 255), 2, cv2.LINE_AA)
    out = np.vstack([bar, combo])
    if out.shape[1] > 2200:
        sc = 2200.0 / out.shape[1]
        out = cv2.resize(out, (int(out.shape[1] * sc), int(out.shape[0] * sc)), interpolation=cv2.INTER_AREA)
    return out


def main():
    casos = [
        (
            "berserk_asimetrico_rtl",
            "rtl",
            cv2.cvtColor(
                cv2.imread("C:/Users/PC/.gemini/antigravity-cli/brain/e3691c5d-cb0d-4317-ac6f-64730f8b640c/.user_uploaded/uploaded_media_1797613733944.jpg"),
                cv2.COLOR_BGR2RGB,
            ),
        ),
        (
            "batman_5filas_ltr",
            "ltr",
            cv2.cvtColor(
                cv2.imread("C:/Users/PC/.gemini/antigravity-cli/brain/e3691c5d-cb0d-4317-ac6f-64730f8b640c/.user_uploaded/uploaded_media_1797585128045.jpg"),
                cv2.COLOR_BGR2RGB,
            ),
        ),
        (
            "witch_hat_p4_rtl",
            "rtl",
            render_pdf(os.path.join(ROOT_DIR, "libros_biblioteca", "archive_witch-hat-atelier-manga_Witch_Hat_Atelier_Manga.pdf"), 3),
        ),
        (
            "invincible_p3_ltr",
            "ltr",
            render_pdf(os.path.join(ROOT_DIR, "libros_biblioteca", "archive_20210523_20210523_0901_Invincible_Comic.pdf"), 2),
        ),
        (
            "mieruko_p4_rtl",
            "rtl",
            render_pdf(os.path.join(ROOT_DIR, "libros_biblioteca", "md_5ac9a412-c6f_Mieruko-chan_cap_1.pdf"), 3),
        ),
    ]

    for nombre, direc, img_rgb in casos:
        t0 = time.perf_counter()
        vinietas = detectar_y_ordenar_vinietas_xycut(img_rgb, direccion=direc)
        ms = (time.perf_counter() - t0) * 1000.0
        globos_raw = detectar_globos_comic(img_rgb, direccion=direc)
        globos_ord = ordenar_globos_con_arbol_xycut(globos_raw, vinietas, direccion=direc)
        vis = dibujar_resultado(
            img_rgb,
            vinietas,
            globos_ord,
            f"{nombre} ({direc.upper()}) | XY-Cut: {len(vinietas)} vinietas en {ms:.1f}ms | {len(globos_ord)} globos",
        )
        out_path = os.path.join(OUT_DIR, f"{nombre}_xycut.png")
        cv2.imwrite(out_path, vis)
        print(f"OK {nombre:24s} | {len(vinietas):2d} vinietas en {ms:4.1f}ms | {len(globos_ord):2d} globos -> {out_path}")


if __name__ == "__main__":
    main()
