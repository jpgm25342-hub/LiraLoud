#!/usr/bin/env python3
"""
Visual Before/After Audit Harness for LiraLoud PDF Paragraph & Typography Editor.

Runs targeted real-PDF edits on temporary copies of documents in `prueba editor pdf 2.0/`,
caches or reuses baseline PNG captures, renders post-edit PNGs and side-by-side
ANTES | DESPUÉS | DIFF_AMPLIFICADO comparison images, and prints a structured scorecard.
"""

import argparse
import json
import os
import shutil
import sys
import tempfile
import time
from dataclasses import asdict, dataclass, field
from typing import Callable, Dict, List, Optional, Tuple

import fitz
import numpy as np
from PIL import Image, ImageDraw, ImageFont

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if ROOT_DIR not in sys.path:
    sys.path.insert(0, ROOT_DIR)

from backend.documento.edicion_pdf import editar_texto_pdf, obtener_bloques_texto_pagina

FLAG_SERIF = getattr(fitz, "TEXT_FONT_SERIF", 1 << 2)  # bit 2 = 4

_SERIF_TOKENS = (
    "stix",
    "times",
    "tiro",
    "georgia",
    "garamond",
    "palatino",
    "cambria",
    "serif",
    "tinos",
    "dejavuserif",
    "charter",
    "baskerville",
    "century",
    "book",
    "minion",
    "caslon",
)

_SANS_FALLBACK_TOKENS = (
    "helv",
    "helvetica",
    "arial",
    "liberationsans",
    "arimo",
    "dejavusans",
    "nimbussans",
    "roboto",
    "inter",
    "trebuchet",
    "calibri",
)


@dataclass
class CaseResult:
    case_id: str
    status: str  # PASS | WARN | FAIL | SKIP
    pdf_name: str
    page_idx: int
    font_orig: str = "-"
    font_post: str = "-"
    align_orig: str = "-"
    align_post: str = "-"
    chars_ok: bool = False
    neighbors_ok: bool = False
    img_antes: str = ""
    img_despues: str = ""
    img_comparacion: str = ""
    elapsed_ms: float = 0.0
    notes: List[str] = field(default_factory=list)
    metrics: Dict[str, object] = field(default_factory=dict)

    def format_line(self) -> str:
        rel_img = self.img_comparacion or "-"
        return (
            f"[{self.status}] {self.case_id} | "
            f"font={self.font_orig}->{self.font_post} | "
            f"align={self.align_orig} | "
            f"chars_ok={self.chars_ok} | "
            f"neighbors_ok={self.neighbors_ok} | "
            f"img={rel_img}"
        )


def _norm_ws(texto: str) -> str:
    return " ".join((texto or "").replace("\xa0", " ").split())


def _clean_font_label(font_name: str) -> str:
    if not font_name:
        return "unknown"
    if "+" in font_name and len(font_name.split("+", 1)[0]) == 6:
        return font_name.split("+", 1)[1]
    return font_name


def _is_serif_font(font_name: str, flags: int = 0) -> bool:
    low = _clean_font_label(font_name).lower().replace("-", "").replace("_", "").replace(" ", "")
    if any(tok in low for tok in _SANS_FALLBACK_TOKENS):
        return False
    if any(tok in low for tok in _SERIF_TOKENS):
        return True
    return bool(int(flags or 0) & FLAG_SERIF)


def _is_sans_fallback(font_name: str) -> bool:
    low = _clean_font_label(font_name).lower().replace("-", "").replace("_", "").replace(" ", "")
    return any(tok in low for tok in ("helv", "helvetica", "arial", "liberationsans", "nimbussans"))


def _render_page_array(page: fitz.Page, dpi: int) -> np.ndarray:
    pix = page.get_pixmap(dpi=dpi, alpha=False)
    return np.frombuffer(pix.samples, dtype=np.uint8).reshape(pix.height, pix.width, pix.n).copy()


def _max_pixel_diff(arr_a: np.ndarray, arr_b: np.ndarray, rect_pdf: fitz.Rect, dpi: int) -> int:
    if arr_a.shape != arr_b.shape:
        return 255
    scale = dpi / 72.0
    h, w = arr_a.shape[:2]
    x0 = max(0, int(round(rect_pdf.x0 * scale)))
    y0 = max(0, int(round(rect_pdf.y0 * scale)))
    x1 = min(w, int(round(rect_pdf.x1 * scale)))
    y1 = min(h, int(round(rect_pdf.y1 * scale)))
    if x1 <= x0 or y1 <= y0:
        return 0
    diff = np.abs(arr_a[y0:y1, x0:x1].astype(np.int16) - arr_b[y0:y1, x0:x1].astype(np.int16))
    return int(diff.max())


def _load_or_capture_baseline(
    page: fitz.Page,
    baseline_path: str,
    out_antes_path: str,
    dpi: int,
    refresh_baseline: bool,
    expected_shape: Optional[Tuple[int, int, int]] = None,
) -> Tuple[np.ndarray, bool]:
    """Carga la captura base desde caché si existe y coincide en dimensiones, o la renderiza."""
    used_cache = False
    arr_antes = None

    if not refresh_baseline and os.path.exists(baseline_path):
        try:
            with Image.open(baseline_path) as im:
                loaded = np.array(im.convert("RGB"), dtype=np.uint8)
            if expected_shape is None or loaded.shape == expected_shape:
                arr_antes = loaded
                used_cache = True
        except Exception:
            arr_antes = None

    if arr_antes is None:
        arr_antes = _render_page_array(page, dpi)
        os.makedirs(os.path.dirname(baseline_path), exist_ok=True)
        Image.fromarray(arr_antes).save(baseline_path)

    os.makedirs(os.path.dirname(out_antes_path), exist_ok=True)
    if os.path.abspath(baseline_path) != os.path.abspath(out_antes_path):
        Image.fromarray(arr_antes).save(out_antes_path)

    return arr_antes, used_cache


def _build_amplified_diff(arr_antes: np.ndarray, arr_despues: np.ndarray) -> np.ndarray:
    """Genera un panel DIFF_AMPLIFICADO con contexto tenue y diferencias resaltadas en rojo."""
    if arr_antes.shape != arr_despues.shape:
        h = max(arr_antes.shape[0], arr_despues.shape[0])
        w = max(arr_antes.shape[1], arr_despues.shape[1])
        out = np.full((h, w, 3), 240, dtype=np.uint8)
        out[:, :, 0] = 255
        out[:, :, 1] = 80
        out[:, :, 2] = 80
        return out

    diff_rgb = np.abs(arr_despues.astype(np.int16) - arr_antes.astype(np.int16))
    diff_gray = diff_rgb.max(axis=2)

    # Fondo fantasmal del original para ubicar visualmente cualquier cambio
    luma = (
        0.299 * arr_antes[:, :, 0]
        + 0.587 * arr_antes[:, :, 1]
        + 0.114 * arr_antes[:, :, 2]
    )
    ghost = np.clip(luma * 0.22 + 198.0, 0, 255).astype(np.uint8)
    panel = np.stack([ghost, ghost, ghost], axis=2)

    mask = diff_gray > 4
    if np.any(mask):
        amp = np.clip(diff_gray[mask].astype(np.int16) * 6, 40, 255).astype(np.uint8)
        # Rojo intenso proporcional al cambio; blanco->rojo oscuro
        panel[mask, 0] = np.maximum(panel[mask, 0], amp)
        panel[mask, 1] = np.clip(220 - (amp.astype(np.int16) * 190 // 255), 20, 220).astype(np.uint8)
        panel[mask, 2] = np.clip(220 - (amp.astype(np.int16) * 190 // 255), 20, 220).astype(np.uint8)
    return panel


def _load_header_font(size: int = 18):
    try:
        return ImageFont.load_default(size=size)
    except TypeError:
        return ImageFont.load_default()


def _save_comparison_image(
    arr_antes: np.ndarray,
    arr_despues: np.ndarray,
    out_comp_path: str,
    case_id: str,
    status: str,
    max_diff_val: int,
    changed_pct: float,
) -> None:
    """Compone una imagen lado a lado ANTES | DESPUÉS | DIFF_AMPLIFICADO con etiquetas nítidas."""
    arr_diff = _build_amplified_diff(arr_antes, arr_despues)
    h, w = arr_despues.shape[:2]
    if arr_antes.shape[:2] != (h, w):
        im_a = Image.fromarray(arr_antes).resize((w, h), Image.Resampling.BILINEAR)
        arr_antes = np.array(im_a, dtype=np.uint8)

    header_h = 52
    sep_w = 4
    total_w = w * 3 + sep_w * 2
    total_h = header_h + h

    canvas = Image.new("RGB", (total_w, total_h), (241, 245, 249))
    draw = ImageDraw.Draw(canvas)

    # Barra superior oscura
    draw.rectangle([0, 0, total_w, header_h], fill=(15, 23, 42))

    font_title = _load_header_font(17)
    font_sub = _load_header_font(13)

    badge_color = {
        "PASS": (34, 197, 94),
        "WARN": (245, 158, 11),
        "FAIL": (239, 68, 68),
    }.get(status, (148, 163, 184))

    labels = [
        ("ANTES (Baseline)", 0, (226, 232, 240)),
        (f"DESPUES ({case_id})", w + sep_w, (248, 250, 252)),
        (f"DIFF_AMPLIFICADO x6 (max={max_diff_val}, area={changed_pct:.2f}%)", (w + sep_w) * 2, (252, 165, 165)),
    ]
    for idx, (text, x_off, color) in enumerate(labels):
        draw.text((x_off + 14, 14), text, fill=color, font=font_title)
        if idx == 1:
            draw.rectangle([x_off + w - 92, 12, x_off + w - 14, 38], fill=badge_color)
            draw.text((x_off + w - 76, 17), status, fill=(15, 23, 42), font=font_sub)

    canvas.paste(Image.fromarray(arr_antes), (0, header_h))
    canvas.paste(Image.fromarray(arr_despues), (w + sep_w, header_h))
    canvas.paste(Image.fromarray(arr_diff), ((w + sep_w) * 2, header_h))

    # Divisores verticales nítidos
    draw.rectangle([w, header_h, w + sep_w - 1, total_h], fill=(100, 116, 139))
    draw.rectangle([w * 2 + sep_w, header_h, w * 2 + sep_w * 2 - 1, total_h], fill=(100, 116, 139))

    os.makedirs(os.path.dirname(out_comp_path), exist_ok=True)
    canvas.save(out_comp_path)


def _find_block(
    bloques: List[dict],
    substrings: List[str],
    predicate: Optional[Callable[[dict], bool]] = None,
) -> Optional[dict]:
    needles = [_norm_ws(s).lower() for s in substrings]
    for b in bloques:
        t = _norm_ws(b.get("texto", "")).lower()
        if all(n in t for n in needles):
            if predicate is None or predicate(b):
                return b
    return None


def _build_payload(bloque: dict, new_text: str) -> dict:
    datos = {
        "id": bloque["id"],
        "bbox": list(bloque["bbox"]),
        "bbox_original": list(bloque["bbox"]),
        "texto": new_text,
        "fuente": bloque["fuente"],
        "flags": bloque["flags"],
        "tamano": bloque["tamano"],
        "color": bloque["color"],
        "es_parrafo": bloque.get("es_parrafo", False),
        "interlineado": bloque.get("interlineado", 1.18),
        "alineacion": bloque.get("alineacion", "left"),
        "sangria_primera_linea": bloque.get("sangria_primera_linea", 0.0),
    }
    if bloque.get("lineas"):
        datos["lineas_originales"] = [
            {"id": ln["id"], "bbox": ln["bbox"]} for ln in bloque["lineas"]
        ]
    return datos


def _bounded_post_rect(bloques: List[dict], bb: fitz.Rect, max_grow_y: float = 24.0) -> fitz.Rect:
    """Acota el rectángulo de búsqueda post-edición sin invadir el bloque inferior siguiente."""
    y_limit = bb.y1 + max_grow_y
    for other in bloques:
        ob = fitz.Rect(other["bbox"])
        if ob.y0 >= bb.y1 - 1.0 and min(ob.x1, bb.x1) > max(ob.x0, bb.x0):
            y_limit = min(y_limit, ob.y0 - 2.0)
    return fitz.Rect(bb.x0 - 2.0, bb.y0 - 2.0, bb.x1 + 2.0, max(bb.y1 + 2.0, y_limit))


def _extract_lines_in_rect(page: fitz.Page, rect: fitz.Rect, min_overlap: float = 0.30) -> List[dict]:
    lines = []
    data = page.get_text("dict")
    for b in data.get("blocks", []):
        if b.get("type") != 0:
            continue
        for ln in b.get("lines", []):
            spans = [sp for sp in ln.get("spans", []) if (sp.get("text") or "").strip()]
            if not spans:
                continue
            lb = fitz.Rect(ln["bbox"])
            inter = lb & rect
            if inter.is_empty:
                continue
            area = max(1e-6, lb.get_area())
            if (inter.get_area() / area) >= min_overlap or rect.contains(fitz.Point((lb.x0 + lb.x1) / 2, (lb.y0 + lb.y1) / 2)):
                txt = "".join(sp.get("text", "") for sp in spans)
                lines.append({
                    "bbox": lb,
                    "text": txt,
                    "spans": spans,
                })
    lines.sort(key=lambda item: (round(item["bbox"].y0, 1), item["bbox"].x0))
    return lines


def _extract_spans_in_rect(page: fitz.Page, rect: fitz.Rect, min_overlap: float = 0.30) -> List[dict]:
    spans_out = []
    for ln in _extract_lines_in_rect(page, rect, min_overlap=min_overlap):
        spans_out.extend(ln["spans"])
    return spans_out


def _dominant_font_in_spans(spans: List[dict]) -> Tuple[str, int, float]:
    if not spans:
        return "none", 0, 0.0
    dom = max(spans, key=lambda s: len((s.get("text") or "").strip()))
    return (
        _clean_font_label(dom.get("font", "unknown")),
        int(dom.get("flags", 0) or 0),
        float(dom.get("size", 0.0) or 0.0),
    )


def _check_chars_ok(orig_text: str, post_text: str, expected_substr: str) -> Tuple[bool, str]:
    post_norm = _norm_ws(post_text)
    if _norm_ws(expected_substr).lower() not in post_norm.lower():
        return False, f"Texto esperado ausente: {expected_substr!r}"
    if "\ufffd" in post_text or "[?]" in post_text:
        return False, "Detectado carácter .notdef / [?]"
    if post_text.count("?") > orig_text.count("?"):
        return False, f"Aumentaron los '?' ({orig_text.count('?')} -> {post_text.count('?')})"
    return True, "ok"


def _check_justified_lines(lines: List[dict], expected_x1: float, tol: float = 10.0) -> Tuple[bool, str]:
    if len(lines) < 3:
        return True, f"solo {len(lines)} líneas"
    interior = lines[:-1]
    gaps = [abs(ln["bbox"].x1 - expected_x1) for ln in interior]
    max_gap = max(gaps) if gaps else 0.0
    if max_gap > tol:
        return False, f"líneas interiores no llegan al margen derecho (max_gap={max_gap:.1f}pt > {tol}pt)"
    return True, f"max_gap={max_gap:.1f}pt"


def _finalize_visual_outputs(
    case_id: str,
    pdf_name: str,
    page_idx: int,
    orig_page_for_baseline: fitz.Page,
    post_page: fitz.Page,
    dpi: int,
    baseline_dir: str,
    output_dir: str,
    refresh_baseline: bool,
) -> Tuple[np.ndarray, np.ndarray, str, str, str]:
    arr_despues = _render_page_array(post_page, dpi)
    base_path = os.path.join(baseline_dir, f"{case_id}_antes.png")
    out_antes = os.path.join(output_dir, f"{case_id}_antes.png")
    out_despues = os.path.join(output_dir, f"{case_id}_despues.png")
    out_comp = os.path.join(output_dir, f"{case_id}_comparacion.png")

    arr_antes, _ = _load_or_capture_baseline(
        orig_page_for_baseline,
        base_path,
        out_antes,
        dpi=dpi,
        refresh_baseline=refresh_baseline,
        expected_shape=arr_despues.shape,
    )
    os.makedirs(output_dir, exist_ok=True)
    Image.fromarray(arr_despues).save(out_despues)
    return arr_antes, arr_despues, out_antes, out_despues, out_comp


def _run_with_temp_copy(
    pdf_path: str,
    page_idx: int,
    case_id: str,
    dpi: int,
    baseline_dir: str,
    output_dir: str,
    refresh_baseline: bool,
    worker: Callable[[str, fitz.Document, fitz.Page, fitz.Page], CaseResult],
) -> CaseResult:
    pdf_name = os.path.basename(pdf_path)
    if not os.path.exists(pdf_path):
        return CaseResult(
            case_id=case_id,
            status="SKIP",
            pdf_name=pdf_name,
            page_idx=page_idx,
            notes=[f"PDF no encontrado: {pdf_path}"],
        )

    t0 = time.perf_counter()
    with tempfile.TemporaryDirectory() as tmp:
        tmp_pdf = os.path.join(tmp, pdf_name)
        shutil.copy2(pdf_path, tmp_pdf)

        orig_doc = fitz.open(pdf_path)
        edit_doc = fitz.open(tmp_pdf)
        try:
            orig_page = orig_doc[page_idx]
            edit_page = edit_doc[page_idx]
            res = worker(tmp_pdf, edit_doc, orig_page, edit_page)
        finally:
            orig_doc.close()
            if not getattr(edit_doc, "is_closed", False):
                edit_doc.close()

        # Reabrir el PDF guardado en disco para renderizar exactamente lo persistido
        if res.status != "SKIP" and os.path.exists(tmp_pdf):
            doc_orig = fitz.open(pdf_path)
            doc_post = fitz.open(tmp_pdf)
            try:
                arr_antes, arr_despues, p_antes, p_desp, p_comp = _finalize_visual_outputs(
                    case_id=case_id,
                    pdf_name=pdf_name,
                    page_idx=page_idx,
                    orig_page_for_baseline=doc_orig[page_idx],
                    post_page=doc_post[page_idx],
                    dpi=dpi,
                    baseline_dir=baseline_dir,
                    output_dir=output_dir,
                    refresh_baseline=refresh_baseline,
                )
                diff_rgb = np.abs(arr_despues.astype(np.int16) - arr_antes.astype(np.int16))
                max_diff = int(diff_rgb.max()) if arr_antes.shape == arr_despues.shape else 255
                changed_pct = float((diff_rgb.max(axis=2) > 4).mean() * 100.0) if arr_antes.shape == arr_despues.shape else 100.0
                _save_comparison_image(
                    arr_antes, arr_despues, p_comp,
                    case_id=case_id, status=res.status,
                    max_diff_val=max_diff, changed_pct=changed_pct,
                )
                res.img_antes = os.path.relpath(p_antes, ROOT_DIR).replace("\\", "/")
                res.img_despues = os.path.relpath(p_desp, ROOT_DIR).replace("\\", "/")
                res.img_comparacion = os.path.relpath(p_comp, ROOT_DIR).replace("\\", "/")
                res.metrics["page_max_diff"] = max_diff
                res.metrics["page_changed_pct"] = round(changed_pct, 3)

                # Ejecutar verificaciones pixel-level delegadas si las hay
                pixel_hook = res.metrics.pop("_pixel_check", None)
                if callable(pixel_hook):
                    ok_pix, pix_notes = pixel_hook(arr_antes, arr_despues, doc_post[page_idx])
                    res.neighbors_ok = res.neighbors_ok and ok_pix
                    res.notes.extend(pix_notes)
                    if not ok_pix and res.status == "PASS":
                        res.status = "FAIL"
                        # Re-guardar comparación con badge actualizado
                        _save_comparison_image(
                            arr_antes, arr_despues, p_comp,
                            case_id=case_id, status=res.status,
                            max_diff_val=max_diff, changed_pct=changed_pct,
                        )
            finally:
                doc_orig.close()
                doc_post.close()

    res.elapsed_ms = round((time.perf_counter() - t0) * 1000.0, 1)
    return res


def _case_1_balbuseo_abstract(pdfs_dir: str, dpi: int, baseline_dir: str, output_dir: str, refresh: bool) -> CaseResult:
    pdf_path = os.path.join(pdfs_dir, "1 balbuseo canonico.pdf")
    case_id = "c1_balbuseo_abstract"

    def worker(tmp_pdf, edit_doc, orig_page, edit_page):
        res = CaseResult(case_id=case_id, status="FAIL", pdf_name=os.path.basename(pdf_path), page_idx=0)
        bloques = obtener_bloques_texto_pagina(tmp_pdf, 0, doc_obj=edit_doc).get("bloques", [])
        blk = _find_block(bloques, ["canonical babbling, or the production"])
        if not blk:
            res.notes.append("No se encontró el párrafo ABSTRACT")
            return res

        res.font_orig = _clean_font_label(blk["fuente"])
        res.align_orig = blk.get("alineacion", "left")
        new_text = blk["texto"] + " (audit 123)"
        out = editar_texto_pdf(tmp_pdf, 0, _build_payload(blk, new_text))
        if not out.get("success"):
            res.notes.append(f"editar_texto_pdf falló: {out.get('error')}")
            return res

        post_doc = fitz.open(tmp_pdf)
        try:
            post_page = post_doc[0]
            bb = fitz.Rect(blk["bbox"])
            search_rect = _bounded_post_rect(bloques, bb, max_grow_y=28.0)
            spans = _extract_spans_in_rect(post_page, search_rect)
            lines = _extract_lines_in_rect(post_page, search_rect)
            post_font, post_flags, _ = _dominant_font_in_spans(spans)
            res.font_post = post_font
            post_text = "\n".join(ln["text"] for ln in lines)

            chars_ok, chars_msg = _check_chars_ok(blk["texto"], post_text, "audit 123")
            serif_ok = _is_serif_font(post_font, post_flags) and not _is_sans_fallback(post_font)
            just_ok, just_msg = _check_justified_lines(lines, expected_x1=bb.x1, tol=10.0)
            res.align_post = "justify" if just_ok else "ragged"
            res.chars_ok = chars_ok
            if not chars_ok:
                res.notes.append(chars_msg)
            if not serif_ok:
                res.notes.append(f"Tipografía Serif perdida: {res.font_orig} -> {post_font}")
            if not just_ok:
                res.notes.append(f"Alineación justify perdida: {just_msg}")

            def pixel_check(arr_a, arr_d, _pg):
                notes = []
                # Verificar encabezado ABSTRACT arriba y zona inferior intactos
                diff_above = _max_pixel_diff(arr_a, arr_d, fitz.Rect(40, 330, 200, 349), dpi)
                diff_intro = _max_pixel_diff(arr_a, arr_d, fitz.Rect(40, 570, 220, 592), dpi)
                ok = (diff_above == 0) and (diff_intro == 0)
                if diff_above > 0:
                    notes.append(f"Daño arriba en ABSTRACT (diff={diff_above})")
                if diff_intro > 0:
                    notes.append(f"Daño abajo en Introduction (diff={diff_intro})")
                res.metrics["diff_above"] = diff_above
                res.metrics["diff_intro"] = diff_intro
                return ok, notes

            res.neighbors_ok = True
            res.metrics["_pixel_check"] = pixel_check
            if chars_ok and serif_ok and just_ok:
                res.status = "PASS"
        finally:
            post_doc.close()
        return res

    return _run_with_temp_copy(pdf_path, 0, case_id, dpi, baseline_dir, output_dir, refresh, worker)


def _case_2_balbuseo_intro_col(pdfs_dir: str, dpi: int, baseline_dir: str, output_dir: str, refresh: bool) -> CaseResult:
    pdf_path = os.path.join(pdfs_dir, "1 balbuseo canonico.pdf")
    case_id = "c2_balbuseo_intro_col"

    def worker(tmp_pdf, edit_doc, orig_page, edit_page):
        res = CaseResult(case_id=case_id, status="FAIL", pdf_name=os.path.basename(pdf_path), page_idx=0)
        bloques = obtener_bloques_texto_pagina(tmp_pdf, 0, doc_obj=edit_doc).get("bloques", [])
        blk = _find_block(bloques, ["speech and language acquisition"], predicate=lambda b: b["bbox"][0] < 200)
        if not blk:
            res.notes.append("No se encontró el párrafo izquierdo de 1 | Introduction")
            return res

        res.font_orig = _clean_font_label(blk["fuente"])
        res.align_orig = blk.get("alineacion", "left")
        out = editar_texto_pdf(tmp_pdf, 0, _build_payload(blk, blk["texto"] + " (audit)"))
        if not out.get("success"):
            res.notes.append(f"editar_texto_pdf falló: {out.get('error')}")
            return res

        post_doc = fitz.open(tmp_pdf)
        try:
            post_page = post_doc[0]
            bb = fitz.Rect(blk["bbox"])
            search_rect = _bounded_post_rect(bloques, bb, max_grow_y=24.0)
            spans = _extract_spans_in_rect(post_page, search_rect)
            lines = _extract_lines_in_rect(post_page, search_rect)
            post_font, post_flags, _ = _dominant_font_in_spans(spans)
            res.font_post = post_font
            post_text = "\n".join(ln["text"] for ln in lines)

            chars_ok, chars_msg = _check_chars_ok(blk["texto"], post_text, "(audit)")
            serif_ok = _is_serif_font(post_font, post_flags) and not _is_sans_fallback(post_font)
            just_ok, just_msg = _check_justified_lines(lines, expected_x1=bb.x1, tol=10.0)
            res.align_post = "justify" if just_ok else "ragged"
            res.chars_ok = chars_ok
            if not chars_ok:
                res.notes.append(chars_msg)
            if not serif_ok:
                res.notes.append(f"Tipografía Serif perdida: {res.font_orig} -> {post_font}")
            if not just_ok:
                res.notes.append(f"Alineación justify perdida: {just_msg}")

            def pixel_check(arr_a, arr_d, _pg):
                # Columna derecha adyacente al bloque de Introduction (x >= 303)
                diff_r = _max_pixel_diff(arr_a, arr_d, fitz.Rect(303, 575, 560, 740), dpi)
                res.metrics["diffR"] = diff_r
                if diff_r > 0:
                    return False, [f"Columna derecha alterada (diffR={diff_r})"]
                return True, []

            res.neighbors_ok = True
            res.metrics["_pixel_check"] = pixel_check
            if chars_ok and serif_ok and just_ok:
                res.status = "PASS"
        finally:
            post_doc.close()
        return res

    return _run_with_temp_copy(pdf_path, 0, case_id, dpi, baseline_dir, output_dir, refresh, worker)


def _case_3_standards_cover(pdfs_dir: str, dpi: int, baseline_dir: str, output_dir: str, refresh: bool) -> CaseResult:
    pdf_path = os.path.join(pdfs_dir, "standards-of-care-2026.pdf")
    case_id = "c3_standards_cover"

    def worker(tmp_pdf, edit_doc, orig_page, edit_page):
        res = CaseResult(case_id=case_id, status="FAIL", pdf_name=os.path.basename(pdf_path), page_idx=0)
        bloques = obtener_bloques_texto_pagina(tmp_pdf, 0, doc_obj=edit_doc).get("bloques", [])
        blk_title = _find_block(
            bloques,
            ["standards of care"],
            predicate=lambda b: "diabetes" not in _norm_ws(b.get("texto", "")).lower(),
        )
        blk_hdr = _find_block(bloques, ["january 2026", "volume 49"])
        if not blk_title or not blk_hdr:
            res.notes.append("No se encontraron bloques 'Standards of Care' o 'JANUARY 2026 | VOLUME 49'")
            return res

        res.font_orig = f"{_clean_font_label(blk_title['fuente'])}@{round(blk_hdr['tamano'],1)}"
        res.align_orig = blk_title.get("alineacion", "left")

        out1 = editar_texto_pdf(tmp_pdf, 0, _build_payload(blk_title, blk_title["texto"] + " "))
        if not out1.get("success"):
            res.notes.append(f"Fallo editando 'Standards of Care': {out1.get('error')}")
            return res

        # Releer bloques tras la 1a edición para el encabezado
        bloques2 = obtener_bloques_texto_pagina(tmp_pdf, 0).get("bloques", [])
        blk_hdr2 = _find_block(bloques2, ["january 2026", "volume 49"]) or blk_hdr
        out2 = editar_texto_pdf(tmp_pdf, 0, _build_payload(blk_hdr2, blk_hdr2["texto"] + " "))
        if not out2.get("success"):
            res.notes.append(f"Fallo editando 'JANUARY 2026 | VOLUME 49': {out2.get('error')}")
            return res

        post_doc = fitz.open(tmp_pdf)
        try:
            post_page = post_doc[0]
            full_txt = _norm_ws(post_page.get_text("text"))
            below_ok = ("in diabetes" in full_txt.lower()) and ("2026" in full_txt)
            title_ok = "standards of care" in full_txt.lower()

            hdr_bb = fitz.Rect(blk_hdr["bbox"])
            hdr_spans = _extract_spans_in_rect(post_page, fitz.Rect(hdr_bb.x0 - 4, hdr_bb.y0 - 4, hdr_bb.x1 + 30, hdr_bb.y1 + 20))
            hdr_font, _, hdr_size = _dominant_font_in_spans(hdr_spans)
            min_hdr_size = min((float(sp.get("size", 0.0) or 0.0) for sp in hdr_spans), default=0.0)

            title_bb = fitz.Rect(blk_title["bbox"])
            title_spans = _extract_spans_in_rect(post_page, fitz.Rect(title_bb.x0 - 4, title_bb.y0 - 4, title_bb.x1 + 10, title_bb.y1 - 15))
            title_font, _, _ = _dominant_font_in_spans(title_spans)

            res.font_post = f"{title_font}@{round(min_hdr_size,1)}"
            size_ok = min_hdr_size >= (0.8 * float(blk_hdr["tamano"]))

            chars_ok = title_ok and below_ok and ("\ufffd" not in full_txt) and ("[?]" not in full_txt)
            res.chars_ok = chars_ok
            if not below_ok:
                res.notes.append("Texto inferior 'in Diabetes—2026' fue borrado o truncado")
            if not size_ok:
                res.notes.append(f"Header encogió excesivamente: {blk_hdr['tamano']:.1f}pt -> min {min_hdr_size:.1f}pt (dom {hdr_size:.1f}pt)")

            def pixel_check(arr_a, arr_d, _pg):
                # Franja inferior de 'in Diabetes—2026' fuera del solapamiento de ascender/descender
                diff_below = _max_pixel_diff(arr_a, arr_d, fitz.Rect(60, 612, 575, 666), dpi)
                res.metrics["diff_in_diabetes"] = diff_below
                # Tolerar diff <= 25 del watermark diagonal gris claro (RGB ~235 vs 255 = 20)
                if diff_below > 25:
                    return False, [f"'in Diabetes—2026' alterado visualmente (diff={diff_below})"]
                return True, []

            res.neighbors_ok = below_ok
            res.metrics["hdr_size_orig"] = round(float(blk_hdr["tamano"]), 2)
            res.metrics["hdr_size_post_dom"] = round(hdr_size, 2)
            res.metrics["hdr_size_post_min"] = round(min_hdr_size, 2)
            res.metrics["_pixel_check"] = pixel_check
            if chars_ok and below_ok and size_ok:
                res.status = "PASS"
        finally:
            post_doc.close()
        return res

    return _run_with_temp_copy(pdf_path, 0, case_id, dpi, baseline_dir, output_dir, refresh, worker)


def _case_4_standards_copyright(pdfs_dir: str, dpi: int, baseline_dir: str, output_dir: str, refresh: bool) -> CaseResult:
    pdf_path = os.path.join(pdfs_dir, "standards-of-care-2026.pdf")
    case_id = "c4_standards_copyright"

    def worker(tmp_pdf, edit_doc, orig_page, edit_page):
        res = CaseResult(case_id=case_id, status="FAIL", pdf_name=os.path.basename(pdf_path), page_idx=1)
        bloques = obtener_bloques_texto_pagina(tmp_pdf, 1, doc_obj=edit_doc).get("bloques", [])
        blk = _find_block(bloques, ["american diabetes association", "2025"])
        if not blk:
            res.notes.append("No se encontró el bloque de copyright en p.1")
            return res

        res.font_orig = _clean_font_label(blk["fuente"])
        res.align_orig = blk.get("alineacion", "left")

        # Capturar todas las líneas esperadas en la región del bloque de copyright antes de editar
        region_copy = fitz.Rect(35, 650, 570, 760)
        orig_lines = _extract_lines_in_rect(orig_page, region_copy)
        expected_phrases = [
            "2025 by the american diabetes association",
            "educational, noncommercial",
            "purposes if properly cited",
            "third-party website or platform",
            "text or data mining",
            "permissions@diabetes.org",
        ]

        out = editar_texto_pdf(tmp_pdf, 1, _build_payload(blk, blk["texto"] + " (audit)"))
        if not out.get("success"):
            res.notes.append(f"editar_texto_pdf falló: {out.get('error')}")
            return res

        post_doc = fitz.open(tmp_pdf)
        try:
            post_page = post_doc[1]
            post_lines = _extract_lines_in_rect(post_page, fitz.Rect(35, 650, 570, 785))
            post_text = "\n".join(ln["text"] for ln in post_lines)
            post_norm = _norm_ws(post_text).lower()
            spans = _extract_spans_in_rect(post_page, fitz.Rect(blk["bbox"][0] - 4, blk["bbox"][1] - 4, blk["bbox"][2] + 4, blk["bbox"][3] + 24))
            post_font, post_flags, _ = _dominant_font_in_spans(spans)
            res.font_post = post_font

            chars_ok, chars_msg = _check_chars_ok(blk["texto"], post_text, "(audit)")
            missing_phrases = [p for p in expected_phrases if p not in post_norm]
            lines_ok = len(post_lines) >= len(orig_lines) and not missing_phrases
            serif_ok = _is_serif_font(post_font, post_flags) and not _is_sans_fallback(post_font)

            res.chars_ok = chars_ok and lines_ok
            if not chars_ok:
                res.notes.append(chars_msg)
            if missing_phrases:
                res.notes.append(f"Líneas desaparecidas del copyright: {missing_phrases}")
            if len(post_lines) < len(orig_lines):
                res.notes.append(f"Conteo de líneas bajó: {len(orig_lines)} -> {len(post_lines)}")
            if not serif_ok:
                res.notes.append(f"Tipografía Serif perdida: {res.font_orig} -> {post_font}")

            def pixel_check(arr_a, arr_d, _pg):
                diff_above = _max_pixel_diff(arr_a, arr_d, fitz.Rect(35, 580, 570, 648), dpi)
                res.metrics["diff_above"] = diff_above
                # Tolerar diff <= 25 del watermark diagonal gris claro (RGB ~235 vs 255 = 20)
                if diff_above > 25:
                    return False, [f"Daño colateral sobre bloque de copyright (diff={diff_above})"]
                return True, []

            res.neighbors_ok = True
            res.metrics["orig_lines"] = len(orig_lines)
            res.metrics["post_lines"] = len(post_lines)
            res.metrics["_pixel_check"] = pixel_check
            if res.chars_ok and serif_ok:
                res.status = "PASS"
        finally:
            post_doc.close()
        return res

    return _run_with_temp_copy(pdf_path, 1, case_id, dpi, baseline_dir, output_dir, refresh, worker)


def _case_5_vaginitis_definicion(pdfs_dir: str, dpi: int, baseline_dir: str, output_dir: str, refresh: bool) -> CaseResult:
    pdf_path = os.path.join(pdfs_dir, "2GPc vaginitis.pdf")
    case_id = "c5_vaginitis_definicion"

    def worker(tmp_pdf, edit_doc, orig_page, edit_page):
        res = CaseResult(case_id=case_id, status="FAIL", pdf_name=os.path.basename(pdf_path), page_idx=1)
        bloques = obtener_bloques_texto_pagina(tmp_pdf, 1, doc_obj=edit_doc).get("bloques", [])
        blk_head = _find_block(bloques, ["definición"], predicate=lambda b: len(_norm_ws(b.get("texto", ""))) < 30)
        blk_para = _find_block(bloques, ["en las mujeres en edad reproductiva"])
        if not blk_head or not blk_para:
            res.notes.append("No se encontraron bloques DEFINICIÓN o párrafo justificado en p.1")
            return res

        res.font_orig = _clean_font_label(blk_para["fuente"])
        res.align_orig = f"{blk_head.get('alineacion', 'left')}+{blk_para.get('alineacion', 'left')}"
        orig_head_cx = (blk_head["bbox"][0] + blk_head["bbox"][2]) / 2.0

        out1 = editar_texto_pdf(tmp_pdf, 1, _build_payload(blk_head, blk_head["texto"] + " (A)"))
        if not out1.get("success"):
            res.notes.append(f"Fallo editando DEFINICIÓN: {out1.get('error')}")
            return res

        bloques2 = obtener_bloques_texto_pagina(tmp_pdf, 1).get("bloques", [])
        blk_para2 = _find_block(bloques2, ["en las mujeres en edad reproductiva"]) or blk_para
        out2 = editar_texto_pdf(tmp_pdf, 1, _build_payload(blk_para2, blk_para2["texto"] + " (audit)"))
        if not out2.get("success"):
            res.notes.append(f"Fallo editando párrafo de Definición: {out2.get('error')}")
            return res

        post_doc = fitz.open(tmp_pdf)
        try:
            post_page = post_doc[1]
            hb = fitz.Rect(blk_head["bbox"])
            head_lines = _extract_lines_in_rect(post_page, fitz.Rect(hb.x0 - 40, hb.y0 - 4, hb.x1 + 40, hb.y1 + 6))
            head_text = "\n".join(ln["text"] for ln in head_lines)
            if head_lines:
                post_head_cx = (head_lines[0]["bbox"].x0 + head_lines[0]["bbox"].x1) / 2.0
            else:
                post_head_cx = -1.0
            center_shift = abs(post_head_cx - orig_head_cx) if post_head_cx >= 0 else 999.0
            center_ok = center_shift <= 6.0

            pb = fitz.Rect(blk_para["bbox"])
            para_rect = _bounded_post_rect(bloques2, pb, max_grow_y=24.0)
            para_lines = _extract_lines_in_rect(post_page, para_rect)
            para_spans = _extract_spans_in_rect(post_page, para_rect)
            post_font, _, _ = _dominant_font_in_spans(para_spans)
            res.font_post = post_font
            para_text = "\n".join(ln["text"] for ln in para_lines)
            just_ok, just_msg = _check_justified_lines(para_lines, expected_x1=pb.x1, tol=10.0)

            res.align_post = f"{'center' if center_ok else 'left'}+{'justify' if just_ok else 'ragged'}"

            c1_ok, c1_msg = _check_chars_ok(blk_head["texto"], head_text, "(A)")
            c2_ok, c2_msg = _check_chars_ok(blk_para["texto"], para_text, "(audit)")
            res.chars_ok = c1_ok and c2_ok
            if not c1_ok:
                res.notes.append(f"Título: {c1_msg}")
            if not c2_ok:
                res.notes.append(f"Párrafo: {c2_msg}")
            if not center_ok:
                res.notes.append(f"Título DEFINICIÓN perdió centrado (shift={center_shift:.1f}pt)")
            if not just_ok:
                res.notes.append(f"Párrafo perdió justificado: {just_msg}")

            def pixel_check(arr_a, arr_d, _pg):
                diff_above = _max_pixel_diff(arr_a, arr_d, fitz.Rect(80, 215, 575, 250), dpi)
                diff_below = _max_pixel_diff(arr_a, arr_d, fitz.Rect(80, 425, 575, 510), dpi)
                ok = (diff_above == 0) and (diff_below == 0)
                if diff_above > 0:
                    res.notes.append(f"Daño superior (diff={diff_above})")
                if diff_below > 0:
                    res.notes.append(f"Daño inferior (diff={diff_below})")
                res.metrics["diff_above"] = diff_above
                res.metrics["diff_below"] = diff_below
                return ok, []

            res.neighbors_ok = True
            res.metrics["head_center_shift_pt"] = round(center_shift, 2)
            res.metrics["_pixel_check"] = pixel_check
            if res.chars_ok and center_ok and just_ok:
                res.status = "PASS"
        finally:
            post_doc.close()
        return res

    return _run_with_temp_copy(pdf_path, 1, case_id, dpi, baseline_dir, output_dir, refresh, worker)


def _find_algoritmo3_page(pdf_path: str) -> int:
    if not os.path.exists(pdf_path):
        return 9
    doc = fitz.open(pdf_path)
    try:
        for i in range(len(doc)):
            if "algoritmo 3" in (doc[i].get_text() or "").lower():
                return i
    finally:
        doc.close()
    return 9


def _case_6_vaginitis_algoritmo3(pdfs_dir: str, dpi: int, baseline_dir: str, output_dir: str, refresh: bool) -> CaseResult:
    pdf_path = os.path.join(pdfs_dir, "2GPc vaginitis.pdf")
    page_idx = _find_algoritmo3_page(pdf_path)
    case_id = "c6_vaginitis_algoritmo3"

    def worker(tmp_pdf, edit_doc, orig_page, edit_page):
        res = CaseResult(case_id=case_id, status="FAIL", pdf_name=os.path.basename(pdf_path), page_idx=page_idx)
        bloques = obtener_bloques_texto_pagina(tmp_pdf, page_idx, doc_obj=edit_doc).get("bloques", [])
        blk = _find_block(bloques, ["dar tratamiento con", "ketaconazol"])
        if not blk:
            res.notes.append("No se encontró la caja central del Algoritmo 3 (Ketaconazol)")
            return res

        res.font_orig = _clean_font_label(blk["fuente"])
        res.align_orig = blk.get("alineacion", "left")

        out = editar_texto_pdf(tmp_pdf, page_idx, _build_payload(blk, blk["texto"] + " (audit)"))
        if not out.get("success"):
            res.notes.append(f"editar_texto_pdf falló: {out.get('error')}")
            return res

        post_doc = fitz.open(tmp_pdf)
        try:
            post_page = post_doc[page_idx]
            box_rect = fitz.Rect(270, 294, 380, 392)
            lines = _extract_lines_in_rect(post_page, box_rect)
            spans = _extract_spans_in_rect(post_page, box_rect)
            post_font, _, _ = _dominant_font_in_spans(spans)
            res.font_post = post_font
            post_text = "\n".join(ln["text"] for ln in lines)

            chars_ok, chars_msg = _check_chars_ok(blk["texto"], post_text, "(audit)")
            standalone_o = sum(1 for ln in lines if _norm_ws(ln["text"]).lower() == "ó")
            multiline_ok = len(lines) >= 6 and standalone_o >= 1
            res.align_post = f"lines={len(lines)},o={standalone_o}"
            res.chars_ok = chars_ok

            if not chars_ok:
                res.notes.append(chars_msg)
            if not multiline_ok:
                res.notes.append(f"Saltos de línea con 'ó' aislada colapsaron (lines={len(lines)}, standalone_ó={standalone_o})")

            def pixel_check(arr_a, arr_d, pg):
                # Verificar integridad de los 4 bordes de la caja vectorial [272.4, 295.8, 377.5, 388.9]
                strips = [
                    ("top", fitz.Rect(272.0, 295.2, 378.0, 296.4)),
                    ("bottom", fitz.Rect(272.0, 388.3, 378.0, 389.5)),
                    ("left", fitz.Rect(271.8, 295.8, 273.0, 388.9)),
                    ("right", fitz.Rect(376.9, 295.8, 378.1, 388.9)),
                ]
                border_diffs = {name: _max_pixel_diff(arr_a, arr_d, r, dpi) for name, r in strips}
                has_vector_box = any(
                    d.get("rect")
                    and abs(d["rect"].x0 - 272.4) < 3.0
                    and abs(d["rect"].y0 - 295.8) < 3.0
                    and abs(d["rect"].x1 - 377.5) < 3.0
                    and abs(d["rect"].y1 - 388.9) < 3.0
                    for d in pg.get_drawings()
                )
                ok = has_vector_box and all(v == 0 for v in border_diffs.values())
                notes = []
                if not has_vector_box:
                    notes.append("Rectángulo vectorial de la caja fue eliminado")
                bad_sides = {k: v for k, v in border_diffs.items() if v > 0}
                if bad_sides:
                    notes.append(f"Bordes de caja dañados: {bad_sides}")
                res.metrics["border_diffs"] = border_diffs
                res.metrics["has_vector_box"] = has_vector_box
                return ok, notes

            res.neighbors_ok = True
            res.metrics["post_lines"] = len(lines)
            res.metrics["standalone_o_lines"] = standalone_o
            res.metrics["_pixel_check"] = pixel_check
            if chars_ok and multiline_ok:
                res.status = "PASS"
        finally:
            post_doc.close()
        return res

    return _run_with_temp_copy(pdf_path, page_idx, case_id, dpi, baseline_dir, output_dir, refresh, worker)


def _case_7_likelihood_resumen(pdfs_dir: str, dpi: int, baseline_dir: str, output_dir: str, refresh: bool) -> CaseResult:
    pdf_path = os.path.join(pdfs_dir, "3_Likelihood_ratio_razon_de_verosimilitud (3).pdf")
    case_id = "c7_likelihood_resumen"

    def worker(tmp_pdf, edit_doc, orig_page, edit_page):
        res = CaseResult(case_id=case_id, status="FAIL", pdf_name=os.path.basename(pdf_path), page_idx=0)
        bloques = obtener_bloques_texto_pagina(tmp_pdf, 0, doc_obj=edit_doc).get("bloques", [])
        blk = _find_block(bloques, ["resumen", "pruebas diagnósticas"], predicate=lambda b: b["bbox"][0] >= 175)
        if not blk:
            blk = _find_block(bloques, ["abstract", "diagnostic test"], predicate=lambda b: b["bbox"][0] >= 175)
        if not blk:
            blk = _find_block(bloques, ["resumen"], predicate=lambda b: b["bbox"][0] >= 175)
        if not blk:
            res.notes.append("No se encontró el bloque Resumen/Abstract en la columna derecha")
            return res

        res.font_orig = _clean_font_label(blk["fuente"])
        res.align_orig = blk.get("alineacion", "left")

        out = editar_texto_pdf(tmp_pdf, 0, _build_payload(blk, blk["texto"] + " (audit)"))
        if not out.get("success"):
            res.notes.append(f"editar_texto_pdf falló: {out.get('error')}")
            return res

        post_doc = fitz.open(tmp_pdf)
        try:
            post_page = post_doc[0]
            bb = fitz.Rect(blk["bbox"])
            search_rect = _bounded_post_rect(bloques, bb, max_grow_y=24.0)
            lines = _extract_lines_in_rect(post_page, search_rect)
            spans = _extract_spans_in_rect(post_page, search_rect)
            post_font, _, _ = _dominant_font_in_spans(spans)
            res.font_post = post_font
            post_text = "\n".join(ln["text"] for ln in lines)

            chars_ok, chars_msg = _check_chars_ok(blk["texto"], post_text, "(audit)")
            res.chars_ok = chars_ok
            if not chars_ok:
                res.notes.append(chars_msg)

            def pixel_check(arr_a, arr_d, _pg):
                # Tarjeta izquierda PALABRAS CLAVE / KEYWORDS intacta
                diff_card = _max_pixel_diff(arr_a, arr_d, fitz.Rect(55, 340, 165, 535), dpi)
                res.metrics["diff_keywords_card"] = diff_card
                if diff_card > 0:
                    return False, [f"Daño colateral en tarjeta PALABRAS CLAVE/KEYWORDS (diff={diff_card})"]
                return True, []

            res.neighbors_ok = True
            res.metrics["_pixel_check"] = pixel_check
            if chars_ok:
                res.status = "PASS"
        finally:
            post_doc.close()
        return res

    return _run_with_temp_copy(pdf_path, 0, case_id, dpi, baseline_dir, output_dir, refresh, worker)


def _find_odds_ratio_page(pdf_path: str) -> int:
    if not os.path.exists(pdf_path):
        return 1
    doc = fitz.open(pdf_path)
    try:
        for i in range(len(doc)):
            if "se obtiene una or" in _norm_ws(doc[i].get_text() or "").lower():
                return i
    finally:
        doc.close()
    return 1


def _case_8_odds_ratio_sangria(pdfs_dir: str, dpi: int, baseline_dir: str, output_dir: str, refresh: bool) -> CaseResult:
    pdf_path = os.path.join(pdfs_dir, "Odds ratio.pdf")
    page_idx = _find_odds_ratio_page(pdf_path)
    case_id = "c8_odds_ratio_sangria"

    def worker(tmp_pdf, edit_doc, orig_page, edit_page):
        res = CaseResult(case_id=case_id, status="FAIL", pdf_name=os.path.basename(pdf_path), page_idx=page_idx)
        bloques = obtener_bloques_texto_pagina(tmp_pdf, page_idx, doc_obj=edit_doc).get("bloques", [])
        blk = _find_block(bloques, ["se obtiene una or"])
        if not blk:
            res.notes.append("No se encontró el párrafo 'Se obtiene una OR =3' en Odds ratio.pdf")
            return res

        res.font_orig = _clean_font_label(blk["fuente"])
        res.align_orig = blk.get("alineacion", "left")
        sangria_orig = float(blk.get("sangria_primera_linea", 0.0) or 0.0)

        out = editar_texto_pdf(tmp_pdf, page_idx, _build_payload(blk, blk["texto"] + " (audit)"))
        if not out.get("success"):
            res.notes.append(f"editar_texto_pdf falló: {out.get('error')}")
            return res

        post_doc = fitz.open(tmp_pdf)
        try:
            post_page = post_doc[page_idx]
            bb = fitz.Rect(blk["bbox"])
            search_rect = _bounded_post_rect(bloques, bb, max_grow_y=20.0)
            lines = _extract_lines_in_rect(post_page, search_rect)
            spans = _extract_spans_in_rect(post_page, search_rect)
            post_font, post_flags, _ = _dominant_font_in_spans(spans)
            res.font_post = post_font
            post_text = "\n".join(ln["text"] for ln in lines)

            chars_ok, chars_msg = _check_chars_ok(blk["texto"], post_text, "(audit)")
            serif_ok = _is_serif_font(post_font, post_flags) and not _is_sans_fallback(post_font)
            just_ok, just_msg = _check_justified_lines(lines, expected_x1=bb.x1, tol=10.0)
            indent_delta = (lines[0]["bbox"].x0 - lines[1]["bbox"].x0) if len(lines) >= 2 else 0.0
            indent_ok = (sangria_orig >= 6.0) and (len(lines) >= 2) and (indent_delta >= 6.0)

            res.align_post = f"{'justify' if just_ok else 'ragged'}(ind={indent_delta:.1f}pt)"
            res.chars_ok = chars_ok
            if not chars_ok:
                res.notes.append(chars_msg)
            if not serif_ok:
                res.notes.append(f"Tipografía Serif perdida: {res.font_orig} -> {post_font}")
            if not just_ok:
                res.notes.append(f"Alineación justify perdida: {just_msg}")
            if not indent_ok:
                res.notes.append(
                    f"Sangría perdida o no detectada (orig={sangria_orig:.1f}pt, post_delta={indent_delta:.1f}pt)"
                )

            def pixel_check(arr_a, arr_d, _pg):
                diff_left_col = _max_pixel_diff(arr_a, arr_d, fitz.Rect(68, 355, 290, 600), dpi)
                diff_above = _max_pixel_diff(arr_a, arr_d, fitz.Rect(305, 350, 528, 386), dpi)
                diff_below = _max_pixel_diff(arr_a, arr_d, fitz.Rect(305, 429, 528, 476), dpi)
                ok = (diff_left_col == 0) and (diff_above == 0) and (diff_below == 0)
                notes = []
                if diff_left_col > 0:
                    notes.append(f"Daño en columna izquierda vecina (diff={diff_left_col})")
                if diff_above > 0:
                    notes.append(f"Daño en ecuación superior (diff={diff_above})")
                if diff_below > 0:
                    notes.append(f"Daño en párrafo inferior (diff={diff_below})")
                res.metrics["diff_left_col"] = diff_left_col
                res.metrics["diff_above"] = diff_above
                res.metrics["diff_below"] = diff_below
                return ok, notes

            res.neighbors_ok = True
            res.metrics["sangria_orig_pt"] = round(sangria_orig, 2)
            res.metrics["sangria_post_pt"] = round(indent_delta, 2)
            res.metrics["_pixel_check"] = pixel_check
            if chars_ok and serif_ok and just_ok and indent_ok:
                res.status = "PASS"
        finally:
            post_doc.close()
        return res

    return _run_with_temp_copy(pdf_path, page_idx, case_id, dpi, baseline_dir, output_dir, refresh, worker)


ALL_CASES = [
    ("c1_balbuseo_abstract", _case_1_balbuseo_abstract),
    ("c2_balbuseo_intro_col", _case_2_balbuseo_intro_col),
    ("c3_standards_cover", _case_3_standards_cover),
    ("c4_standards_copyright", _case_4_standards_copyright),
    ("c5_vaginitis_definicion", _case_5_vaginitis_definicion),
    ("c6_vaginitis_algoritmo3", _case_6_vaginitis_algoritmo3),
    ("c7_likelihood_resumen", _case_7_likelihood_resumen),
    ("c8_odds_ratio_sangria", _case_8_odds_ratio_sangria),
]


def parse_args(argv: Optional[List[str]] = None) -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Auditoría visual antes/después del editor de PDF de LiraLoud."
    )
    parser.add_argument(
        "--output-dir",
        default="scratch/auditoria_visual",
        help="Directorio donde se guardan <caso>_antes.png, <caso>_despues.png y <caso>_comparacion.png.",
    )
    parser.add_argument(
        "--baseline-dir",
        default=None,
        help="Directorio de caché para las capturas base (default: <output-dir>/base).",
    )
    parser.add_argument(
        "--pdfs-dir",
        default="prueba editor pdf 2.0",
        help="Directorio con los PDFs de prueba reales (no se modifican; se copian a temp).",
    )
    parser.add_argument(
        "--refresh-baseline",
        action="store_true",
        help="Fuerza la re-renderización de las capturas base aunque ya existan en caché.",
    )
    parser.add_argument(
        "--dpi",
        type=int,
        default=140,
        help="Resolución DPI para los PNGs de auditoría (default: 140).",
    )
    parser.add_argument(
        "--json-report",
        default=None,
        help="Ruta opcional para guardar el scorecard estructurado en JSON.",
    )
    parser.add_argument(
        "--no-fail",
        action="store_true",
        help="Devuelve código de salida 0 aunque algún caso falle (modo exploratorio).",
    )
    parser.add_argument(
        "--cases",
        nargs="*",
        default=None,
        help="Subconjunto opcional de IDs de caso a ejecutar.",
    )
    return parser.parse_args(argv)


def main(argv: Optional[List[str]] = None) -> int:
    args = parse_args(argv)
    output_dir = args.output_dir if os.path.isabs(args.output_dir) else os.path.join(ROOT_DIR, args.output_dir)
    baseline_dir = (
        args.baseline_dir
        if (args.baseline_dir and os.path.isabs(args.baseline_dir))
        else (os.path.join(ROOT_DIR, args.baseline_dir) if args.baseline_dir else os.path.join(output_dir, "base"))
    )
    pdfs_dir = args.pdfs_dir if os.path.isabs(args.pdfs_dir) else os.path.join(ROOT_DIR, args.pdfs_dir)

    selected = set(args.cases) if args.cases else None
    results: List[CaseResult] = []

    for case_id, runner in ALL_CASES:
        if selected is not None and case_id not in selected:
            continue
        res = runner(pdfs_dir, args.dpi, baseline_dir, output_dir, args.refresh_baseline)
        results.append(res)
        print(res.format_line())
        for note in res.notes:
            print(f"    -> {note}")

    passed = sum(1 for r in results if r.status == "PASS")
    warned = sum(1 for r in results if r.status == "WARN")
    failed = sum(1 for r in results if r.status == "FAIL")
    skipped = sum(1 for r in results if r.status == "SKIP")
    print(f"\nResumen: total={len(results)} pass={passed} warn={warned} fail={failed} skip={skipped}")

    if args.json_report:
        report_path = args.json_report if os.path.isabs(args.json_report) else os.path.join(ROOT_DIR, args.json_report)
        os.makedirs(os.path.dirname(report_path), exist_ok=True)
        payload = {
            "dpi": args.dpi,
            "baseline_dir": os.path.relpath(baseline_dir, ROOT_DIR).replace("\\", "/"),
            "output_dir": os.path.relpath(output_dir, ROOT_DIR).replace("\\", "/"),
            "summary": {
                "total": len(results),
                "pass": passed,
                "warn": warned,
                "fail": failed,
                "skip": skipped,
            },
            "cases": [asdict(r) for r in results],
        }
        with open(report_path, "w", encoding="utf-8") as fh:
            json.dump(payload, fh, ensure_ascii=False, indent=2)

    if failed > 0 and not args.no_fail:
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
