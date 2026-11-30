"""Generador de presentaciones PowerPoint profesionales (python-pptx).

Principios de diseño (basados en la skill oficial `pptx` de Anthropic):
  * paleta acorde al tema, un color dominante y un acento; estructura "sándwich"
    (portada y cierre oscuros, contenido claro);
  * un mensaje por diapositiva, poco texto, siempre un elemento visual;
  * variedad de composiciones (tarjetas, cronología, causa-efecto, mapa, tabla, gráfico, imagen);
  * fuentes seguras (Calibri/Cambria), títulos ≥32 pt, cuerpo ≥14 pt, márgenes ≥0,5";
  * sin barras decorativas ni líneas bajo los títulos; notas del orador en las notas.
"""
from __future__ import annotations

import io
import re
import time
from pathlib import Path

from pptx import Presentation
from pptx.chart.data import CategoryChartData
from pptx.dml.color import RGBColor
from pptx.enum.chart import XL_CHART_TYPE, XL_LABEL_POSITION
from pptx.enum.shapes import MSO_CONNECTOR, MSO_SHAPE
from pptx.enum.text import MSO_ANCHOR, PP_ALIGN
from pptx.util import Emu, Inches, Pt

from ..ai import engine
from ..config import get_settings
from ..quality import checks
from .common import all_sections, combined_analysis, fit_phrase, key_concepts, select_sentences, short_phrase, source_text

THEMES = {
    "moderno": {"label": "Moderno (índigo)", "dark": "1E1B4B", "primary": "4F46E5", "soft": "EEF2FF", "accent": "F59E0B",
                "text": "0F172A", "muted": "475569", "head": "Calibri", "body": "Calibri"},
    "academico": {"label": "Académico (granate)", "dark": "3B0A1E", "primary": "8C1C3A", "soft": "FBEFF2", "accent": "C9A227",
                  "text": "1F1A1C", "muted": "5B4E53", "head": "Cambria", "body": "Calibri"},
    "ciencias": {"label": "Ciencias (verde)", "dark": "0B3B2E", "primary": "2C7A5B", "soft": "ECF7F1", "accent": "97BC62",
                 "text": "0F1F19", "muted": "4B5F57", "head": "Calibri", "body": "Calibri"},
    "oceano": {"label": "Océano (azul petróleo)", "dark": "0B2A3C", "primary": "065A82", "soft": "E8F3F8", "accent": "21C2B0",
               "text": "0B1C26", "muted": "4A5E6B", "head": "Calibri", "body": "Calibri"},
    "vibrante": {"label": "Vibrante (coral)", "dark": "2F3C7E", "primary": "F96167", "soft": "FFF1F1", "accent": "F9C846",
                 "text": "1C2240", "muted": "545B7A", "head": "Calibri", "body": "Calibri"},
    "minimal": {"label": "Minimal (carbón)", "dark": "212121", "primary": "36454F", "soft": "F2F2F2", "accent": "E4572E",
                "text": "212121", "muted": "5F6B73", "head": "Calibri", "body": "Calibri"},
}
TEXT_AMOUNT = {"poco": (3, 14), "medio": (4, 18), "mucho": (5, 24)}
LAYOUTS = ["cover", "agenda", "section", "bullets", "cards", "timeline", "cause_effect", "concept_map", "table",
           "chart", "statement", "image", "conclusion", "bibliography"]

W, H = Inches(13.333), Inches(7.5)
M = Inches(0.6)


def _rgb(h):
    return RGBColor.from_string(h)


# =========================================================================== planificación
def _numeric_table(md: str):
    rows = [[c.strip() for c in r.strip().strip("|").split("|")] for r in md.splitlines() if r.strip().startswith("|")]
    if len(rows) < 3 or len(rows[0]) < 2:
        return None
    cats, vals = [], []
    for r in rows[1:]:
        if len(r) < 2:
            continue
        num = re.sub(r"[^\d.,\-]", "", r[1]).replace(",", ".")
        try:
            vals.append(float(num))
            cats.append(r[0][:30])
        except ValueError:
            return None
    if len(vals) < 2:
        return None
    return {"series": rows[0][1][:40] or "Valor", "categories": cats[:12], "values": vals[:12], "label": rows[0][0]}


def plan_offline(docs, an, n_slides: int, amount: str, audience: str, level: str) -> dict:
    max_b, max_w = TEXT_AMOUNT.get(amount, TEXT_AMOUNT["poco"])
    secs = [s for s in all_sections(docs) if s["text"].strip()]
    for sec in secs:  # el texto de las listas no debe incluir filas de tablas
        sec["prose"] = "\n".join(b["text"] for b in sec["content"] if b["type"] != "table")
    title = (an.get("main_topics") or [docs[0]["title"]])[0]
    slides = [{"layout": "cover", "title": title,
               "subtitle": f"{level} · {audience}" if audience else level,
               "notes": "Presenta el tema y el objetivo de la exposición."}]
    agenda_items = [s["title"] for s in secs if s["level"] <= 2][:6]
    if len(agenda_items) >= 3:
        slides.append({"layout": "agenda", "title": "Índice", "bullets": agenda_items})
    extras = []
    defs = an.get("definitions", [])
    if len(defs) >= 2:
        extras.append({"layout": "cards", "title": "Conceptos clave",
                       "items": [{"title": d["term"], "text": fit_phrase(d["definition"][0].upper() + d["definition"][1:], max_w + 6)} for d in defs[:4]]})
    if len(an.get("timeline", [])) >= 3:
        evs = an["timeline"]
        step = max(1, len(evs) // 6)
        extras.append({"layout": "timeline", "title": "Cronología",
                       "events": [{"date": re.sub(r"^(en|in|desde|hacia|año)\s+", "", e["date"].strip(), flags=re.I),
                                   "text": fit_phrase(e["event"], 12)} for e in evs[::step][:6]]})
    if len(an.get("causal", [])) >= 2:
        extras.append({"layout": "cause_effect", "title": "Causas y consecuencias",
                       "items": [{"title": short_phrase(c["cause"], 9), "text": short_phrase(c["effect"], 11)} for c in an["causal"][:4]]})
    concepts = key_concepts(an, 7)
    if len(concepts) >= 4:
        extras.append({"layout": "concept_map", "title": "Mapa de conceptos", "center": title,
                       "bullets": [c[0].upper() + c[1:] for c in concepts if c.lower() not in title.lower()][:6]})
    for d in docs:
        for b in d["structure"].get("blocks", []):
            if b["type"] == "table":
                num = _numeric_table(b["text"])
                if num:
                    extras.append({"layout": "chart", "title": f"{num['series']} por {num['label'].lower()}" if num["label"] else num["series"], "chart": num})
                else:
                    rows = [[c.strip() for c in r.strip().strip("|").split("|")] for r in b["text"].splitlines()][:7]
                    if len(rows) >= 2 and len(rows[0]) <= 6:
                        extras.append({"layout": "table", "title": "Tabla resumen", "rows": rows})
                break
    images = _doc_images(docs, 3)
    budget = max(4, n_slides) - len(slides) - 2 - len(extras)  # 2 = conclusión + bibliografía
    content = []
    from ..documents.textutils import norm as _norm
    for s in secs:
        pts = [fit_phrase(x, max_w) for x in select_sentences(s["prose"], an, max_b * 22)][:max_b]
        if pts:
            ntext = _norm(s["prose"])
            hl = next((c for c in key_concepts(an, 20) if _norm(c) in ntext and _norm(c) not in _norm(s["title"])), "")
            content.append({"layout": "bullets", "title": s["title"][:70], "bullets": pts, "highlight": hl,
                            "notes": " ".join(select_sentences(s["prose"], an, 90))})
    if budget < len(content):
        # fusiona apartados si hay más que diapositivas disponibles
        keep = max(1, budget)
        step = len(content) / keep
        content = [content[int(i * step)] for i in range(keep)]
    # intercala: contenido, extras visuales e imágenes para variar la composición
    body = []
    ex_iter = iter(extras)
    for i, c in enumerate(content):
        if i > 0 and i % 2 == 0 and images:
            img = images.pop(0)
            c = {**c, "layout": "image", "image": img}
        body.append(c)
        nxt = next(ex_iter, None)
        if nxt:
            body.append(nxt)
    body.extend(ex_iter)
    if len(defs) >= 5 and len(body) >= 3:  # idea destacada que no repite las tarjetas
        d5 = defs[4]
        body.insert(min(2, len(body)), {"layout": "statement", "title": d5["term"],
                                        "text": fit_phrase(d5["definition"][0].upper() + d5["definition"][1:], 24)})
    slides.extend(body)
    take = [fit_phrase(x, max_w) for s in secs[:6] for x in select_sentences(s["prose"], an, 22)[:1]][:max_b]
    slides.append({"layout": "conclusion", "title": "Conclusiones", "bullets": take or concepts[:max_b]})
    slides.append({"layout": "bibliography", "title": "Fuentes",
                   "bullets": [f"{d['title']} ({d['original_name']}) — documento aportado por el estudiante" for d in docs]})
    limit = max(n_slides, 6)
    while len(slides) > limit:
        # se eliminan primero las diapositivas de lista (las visuales aportan más)
        idx = max((i for i, x in enumerate(slides[1:-2], 1) if x["layout"] == "bullets"), default=None)
        if idx is None:
            idx = len(slides) - 3
        slides.pop(idx)
    return {"title": title, "slides": slides}


def _doc_images(docs, limit: int) -> list[bytes]:
    """Extrae imágenes relevantes de los documentos originales (PDF/PPTX/DOCX)."""
    s = get_settings()
    out: list[bytes] = []
    for d in docs:
        p = s.files_dir / d.get("stored_name", "")
        if not p.is_file():
            continue
        try:
            if d["kind"] == "pdf":
                import pymupdf
                with pymupdf.open(str(p)) as pdf:
                    for page in pdf:
                        for img in page.get_images(full=True):
                            info = pdf.extract_image(img[0])
                            if info and info.get("width", 0) >= 300 and info.get("height", 0) >= 200:
                                out.append(_to_png(info["image"]))
                            if len(out) >= limit:
                                return [x for x in out if x]
            elif d["kind"] in ("pptx", "docx"):
                import zipfile
                with zipfile.ZipFile(p) as z:
                    for n in z.namelist():
                        if re.search(r"/media/.*\.(png|jpe?g)$", n, re.I):
                            data = z.read(n)
                            if len(data) > 15000:
                                out.append(_to_png(data))
                        if len(out) >= limit:
                            return [x for x in out if x]
        except Exception:  # noqa: BLE001 — las imágenes son un extra
            continue
    return [x for x in out if x]


def _to_png(data: bytes) -> bytes:
    from PIL import Image
    try:
        im = Image.open(io.BytesIO(data))
        im = im.convert("RGB")
        im.thumbnail((1600, 1600))
        b = io.BytesIO()
        im.save(b, "PNG")
        return b.getvalue()
    except Exception:  # noqa: BLE001
        return b""


# =========================================================================== render
class Deck:
    def __init__(self, theme: str):
        self.t = THEMES.get(theme, THEMES["moderno"])
        self.prs = Presentation()
        self.prs.slide_width, self.prs.slide_height = W, H
        self.blank = self.prs.slide_layouts[6]
        self.n = 0

    # ---- primitivas
    def slide(self, dark=False):
        s = self.prs.slides.add_slide(self.blank)
        bg = s.background.fill
        bg.solid()
        bg.fore_color.rgb = _rgb(self.t["dark"] if dark else "FFFFFF")
        self.n += 1
        return s

    def text(self, s, x, y, w, h, txt, size=16, bold=False, color=None, font=None, align=PP_ALIGN.LEFT,
             anchor=MSO_ANCHOR.TOP, italic=False):
        tb = s.shapes.add_textbox(x, y, w, h)
        tf = tb.text_frame
        tf.word_wrap = True
        tf.vertical_anchor = anchor
        tf.margin_left = tf.margin_right = Emu(0)
        p = tf.paragraphs[0]
        p.alignment = align
        r = p.add_run()
        r.text = str(txt)
        f = r.font
        f.size, f.bold, f.italic = Pt(size), bold, italic
        f.name = font or self.t["body"]
        f.color.rgb = _rgb(color or self.t["text"])
        return tb

    def title(self, s, txt, dark=False, size=34):
        txt = str(txt).rstrip(".")
        self.text(s, M, Inches(0.45), W - 2 * M, Inches(1.0), txt, size=size if len(txt) < 48 else size - 6, bold=True,
                  color="FFFFFF" if dark else self.t["text"], font=self.t["head"], anchor=MSO_ANCHOR.MIDDLE)

    def bullets(self, s, x, y, w, h, items, size=18, color=None):
        tb = s.shapes.add_textbox(x, y, w, h)
        tf = tb.text_frame
        tf.word_wrap = True
        for i, it in enumerate(items):
            p = tf.paragraphs[0] if i == 0 else tf.add_paragraph()
            p.space_after = Pt(12)
            pPr = p._p.get_or_add_pPr()
            pPr.set("marL", str(Inches(0.32)))
            pPr.set("indent", str(-Inches(0.32)))
            from pptx.oxml.ns import qn
            for tagname in ("a:buClr", "a:buChar"):
                pass
            buClr = pPr.makeelement(qn("a:buClr"), {})
            srgb = buClr.makeelement(qn("a:srgbClr"), {"val": self.t["primary"]})
            buClr.append(srgb)
            pPr.append(buClr)
            pPr.append(pPr.makeelement(qn("a:buChar"), {"char": "●"}))
            r = p.add_run()
            r.text = str(it)
            r.font.size, r.font.name = Pt(size), self.t["body"]
            r.font.color.rgb = _rgb(color or self.t["text"])
        return tb

    def shape(self, s, kind, x, y, w, h, fill, line=None):
        sh = s.shapes.add_shape(kind, x, y, w, h)
        sh.fill.solid()
        sh.fill.fore_color.rgb = _rgb(fill)
        if line:
            sh.line.color.rgb = _rgb(line)
        else:
            sh.line.fill.background()
        sh.shadow.inherit = False
        return sh

    def circle_num(self, s, x, y, d, label, fill=None, color="FFFFFF", size=16):
        c = self.shape(s, MSO_SHAPE.OVAL, x, y, d, d, fill or self.t["primary"])
        tf = c.text_frame
        tf.margin_left = tf.margin_right = tf.margin_top = tf.margin_bottom = Emu(0)
        p = tf.paragraphs[0]
        p.alignment = PP_ALIGN.CENTER
        r = p.add_run()
        r.text = str(label)
        r.font.size, r.font.bold, r.font.name = Pt(size), True, self.t["head"]
        r.font.color.rgb = _rgb(color)
        tf.vertical_anchor = MSO_ANCHOR.MIDDLE
        return c

    def footer(self, s, dark=False):
        self.text(s, W - M - Inches(1.5), H - Inches(0.45), Inches(1.5), Inches(0.3), str(self.n), size=10,
                  color="CBD5E1" if dark else self.t["muted"], align=PP_ALIGN.RIGHT)

    # ---- composiciones
    def cover(self, sl):
        s = self.slide(dark=True)
        for i, (dx, dy, d) in enumerate([(9.4, 0.8, 3.6), (11.2, 4.3, 2.2), (8.6, 4.9, 1.2)]):
            c = self.shape(s, MSO_SHAPE.OVAL, Inches(dx), Inches(dy), Inches(d), Inches(d),
                           [self.t["primary"], self.t["accent"], "FFFFFF"][i])
            if i == 2:
                c.fill.transparency = 0.0
        self.text(s, M, Inches(2.2), Inches(8.2), Inches(2.2), sl.get("title", ""), size=44 if len(sl.get("title", "")) < 40 else 36,
                  bold=True, color="FFFFFF", font=self.t["head"], anchor=MSO_ANCHOR.BOTTOM)
        if sl.get("subtitle"):
            self.text(s, M, Inches(4.55), Inches(8.2), Inches(0.8), sl["subtitle"], size=18, color="CBD5E1")
        self.text(s, M, H - Inches(0.9), Inches(6), Inches(0.4), "STUDY AI · " + time.strftime("%d/%m/%Y"), size=11, color="94A3B8")
        return s

    def agenda(self, sl):
        s = self.slide()
        self.title(s, sl.get("title", "Índice"))
        items = sl.get("bullets", [])[:6]
        cols = 2 if len(items) > 3 else 1
        cw = (W - 2 * M - Inches(0.5) * (cols - 1)) / cols
        for i, it in enumerate(items):
            col, row = (i % cols, i // cols) if cols == 2 else (0, i)
            x = M + col * (cw + Inches(0.5))
            y = Inches(1.9) + row * Inches(1.45)
            self.circle_num(s, x, y, Inches(0.75), i + 1, size=18)
            self.text(s, x + Inches(1.0), y, cw - Inches(1.0), Inches(0.75), it, size=20, bold=True, anchor=MSO_ANCHOR.MIDDLE)
        self.footer(s)
        return s

    def section(self, sl):
        s = self.slide(dark=True)
        self.circle_num(s, M, Inches(2.4), Inches(1.1), sl.get("number", "•"), fill=self.t["accent"], color=self.t["dark"], size=26)
        self.text(s, M, Inches(3.7), W - 2 * M, Inches(1.4), sl.get("title", ""), size=40, bold=True, color="FFFFFF", font=self.t["head"])
        return s

    def bullets_slide(self, sl):
        s = self.slide()
        self.title(s, sl.get("title", ""))
        self.bullets(s, M, Inches(1.8), Inches(7.4), Inches(5), sl.get("bullets", []), size=19)
        # elemento visual: panel con la palabra clave del apartado
        px = Inches(8.9)
        pw = W - px - M
        self.shape(s, MSO_SHAPE.ROUNDED_RECTANGLE, px, Inches(1.8), pw, Inches(3.2), self.t["soft"])
        self.circle_num(s, px + Inches(0.4), Inches(2.15), Inches(0.75), "★", size=18)
        self.text(s, px + Inches(0.4), Inches(3.05), pw - Inches(0.8), Inches(0.35), "CONCEPTO CLAVE", size=11, bold=True,
                  color=self.t["muted"])
        self.text(s, px + Inches(0.4), Inches(3.4), pw - Inches(0.8), Inches(1.4), (sl.get("highlight") or sl.get("title", "")),
                  size=24, bold=True, color=self.t["primary"], font=self.t["head"])
        self.footer(s)
        return s

    def cards(self, sl):
        s = self.slide()
        self.title(s, sl.get("title", ""))
        items = sl.get("items", [])[:4]
        n = max(1, len(items))
        cols = 2 if n == 4 else n
        rows = 2 if n == 4 else 1
        gap = Inches(0.35)
        cw = (W - 2 * M - gap * (cols - 1)) / cols
        ch = (Inches(5.2) - gap * (rows - 1)) / rows if rows == 2 else Inches(3.0)
        for i, it in enumerate(items):
            x = M + (i % cols) * (cw + gap)
            y = Inches(1.75) + (i // cols) * (ch + gap)
            self.shape(s, MSO_SHAPE.ROUNDED_RECTANGLE, x, y, cw, ch, self.t["soft"])
            self.circle_num(s, x + Inches(0.3), y + Inches(0.3), Inches(0.6), i + 1, size=14)
            self.text(s, x + Inches(1.1), y + Inches(0.3), cw - Inches(1.4), Inches(0.6), it.get("title", ""), size=20, bold=True,
                      color=self.t["primary"], anchor=MSO_ANCHOR.MIDDLE)
            self.text(s, x + Inches(0.3), y + Inches(1.05), cw - Inches(0.6), ch - Inches(1.2), it.get("text", ""), size=15)
        self.footer(s)
        return s

    def timeline(self, sl):
        s = self.slide()
        self.title(s, sl.get("title", "Cronología"))
        evs = sl.get("events", [])[:6]
        n = max(1, len(evs))
        y = Inches(4.1)
        line = s.shapes.add_connector(MSO_CONNECTOR.STRAIGHT, M, y, W - M, y)
        line.line.color.rgb = _rgb("CBD5E1")
        line.line.width = Pt(3)
        step = (W - 2 * M) / n
        for i, e in enumerate(evs):
            cx = M + step * i + step / 2
            self.shape(s, MSO_SHAPE.OVAL, cx - Inches(0.17), y - Inches(0.17), Inches(0.34), Inches(0.34),
                       self.t["primary"] if i % 2 == 0 else self.t["accent"])
            top = i % 2 == 0
            bx, bw = cx - step / 2 + Inches(0.1), step - Inches(0.2)
            dsize = 18 if len(e.get("date", "")) <= 10 else 14
            if top:  # fecha justo encima de la línea y texto por encima de la fecha
                self.text(s, bx, y - Inches(0.85), bw, Inches(0.5), e.get("date", ""), size=dsize, bold=True,
                          color=self.t["primary"], align=PP_ALIGN.CENTER, anchor=MSO_ANCHOR.BOTTOM)
                self.text(s, bx, y - Inches(2.45), bw, Inches(1.55), e.get("text", ""), size=13, align=PP_ALIGN.CENTER,
                          anchor=MSO_ANCHOR.BOTTOM)
            else:
                self.text(s, bx, y + Inches(0.35), bw, Inches(0.5), e.get("date", ""), size=dsize, bold=True,
                          color=self.t["primary"], align=PP_ALIGN.CENTER)
                self.text(s, bx, y + Inches(1.0), bw, Inches(1.6), e.get("text", ""), size=13, align=PP_ALIGN.CENTER)
        self.footer(s)
        return s

    def cause_effect(self, sl):
        s = self.slide()
        self.title(s, sl.get("title", "Causas y consecuencias"))
        items = sl.get("items", [])[:4]
        cw = Inches(5.2)
        self.text(s, M, Inches(1.6), cw, Inches(0.4), "CAUSA", size=12, bold=True, color=self.t["muted"])
        self.text(s, W - M - cw, Inches(1.6), cw, Inches(0.4), "CONSECUENCIA", size=12, bold=True, color=self.t["muted"])
        rh = Inches(1.15)
        for i, it in enumerate(items):
            y = Inches(2.1) + i * (rh + Inches(0.15))
            a = self.shape(s, MSO_SHAPE.ROUNDED_RECTANGLE, M, y, cw, rh, self.t["soft"])
            b = self.shape(s, MSO_SHAPE.ROUNDED_RECTANGLE, W - M - cw, y, cw, rh, self.t["primary"])
            self.text(s, M + Inches(0.25), y, cw - Inches(0.5), rh, it.get("title", ""), size=15, anchor=MSO_ANCHOR.MIDDLE)
            self.text(s, W - M - cw + Inches(0.25), y, cw - Inches(0.5), rh, it.get("text", ""), size=15, color="FFFFFF",
                      anchor=MSO_ANCHOR.MIDDLE)
            arr = self.shape(s, MSO_SHAPE.RIGHT_ARROW, M + cw + Inches(0.35), y + rh / 2 - Inches(0.25),
                             W - 2 * M - 2 * cw - Inches(0.7), Inches(0.5), self.t["accent"])
            _ = (a, b, arr)
        self.footer(s)
        return s

    def concept_map(self, sl):
        import math
        s = self.slide()
        self.title(s, sl.get("title", "Mapa de conceptos"))
        items = sl.get("bullets", [])[:6]
        cx, cy = W / 2, Inches(4.35)
        cw, chh = Inches(3.0), Inches(1.0)
        n = max(1, len(items))
        rx, ry = Inches(4.6), Inches(2.05)
        bw, bh = Inches(2.7), Inches(0.85)
        pts = []
        for i in range(n):
            a = -math.pi / 2 + 2 * math.pi * i / n
            pts.append((cx + rx * math.cos(a), cy + ry * math.sin(a)))
        for x, y in pts:
            con = s.shapes.add_connector(MSO_CONNECTOR.STRAIGHT, int(cx), int(cy), int(x), int(y))
            con.line.color.rgb = _rgb("94A3B8")
            con.line.width = Pt(1.5)
        for it, (x, y) in zip(items, pts):
            self.shape(s, MSO_SHAPE.ROUNDED_RECTANGLE, int(x - bw / 2), int(y - bh / 2), bw, bh, self.t["soft"], line=self.t["primary"])
            self.text(s, int(x - bw / 2 + Inches(0.1)), int(y - bh / 2), bw - Inches(0.2), bh, it, size=15, bold=True,
                      color=self.t["primary"], align=PP_ALIGN.CENTER, anchor=MSO_ANCHOR.MIDDLE)
        self.shape(s, MSO_SHAPE.ROUNDED_RECTANGLE, int(cx - cw / 2), int(cy - chh / 2), cw, chh, self.t["dark"])
        self.text(s, int(cx - cw / 2 + Inches(0.15)), int(cy - chh / 2), cw - Inches(0.3), chh, sl.get("center", ""), size=17,
                  bold=True, color="FFFFFF", align=PP_ALIGN.CENTER, anchor=MSO_ANCHOR.MIDDLE)
        self.footer(s)
        return s

    def table(self, sl):
        s = self.slide()
        self.title(s, sl.get("title", "Tabla"))
        rows = sl.get("rows", [])
        if not rows:
            return s
        ncol = max(len(r) for r in rows)
        shp = s.shapes.add_table(len(rows), ncol, M, Inches(1.8), W - 2 * M, Inches(0.5) * len(rows))
        tbl = shp.table
        for i, r in enumerate(rows):
            for j in range(ncol):
                cell = tbl.cell(i, j)
                cell.text = str(r[j]) if j < len(r) else ""
                for p in cell.text_frame.paragraphs:
                    for run in p.runs:
                        run.font.size = Pt(14)
                        run.font.name = self.t["body"]
                        run.font.bold = i == 0
                        run.font.color.rgb = _rgb("FFFFFF" if i == 0 else self.t["text"])
                cell.fill.solid()
                cell.fill.fore_color.rgb = _rgb(self.t["primary"] if i == 0 else ("FFFFFF" if i % 2 else self.t["soft"]))
        self.footer(s)
        return s

    def chart(self, sl):
        s = self.slide()
        self.title(s, sl.get("title", "Datos"))
        c = sl["chart"]
        cd = CategoryChartData()
        cd.categories = c["categories"]
        cd.add_series(c["series"], c["values"])
        gf = s.shapes.add_chart(XL_CHART_TYPE.COLUMN_CLUSTERED, M, Inches(1.7), W - 2 * M, Inches(5.1), cd)
        ch = gf.chart
        ch.has_legend = False
        ch.has_title = False
        plot = ch.plots[0]
        plot.has_data_labels = True
        plot.data_labels.position = XL_LABEL_POSITION.OUTSIDE_END
        plot.data_labels.font.size = Pt(12)
        plot.data_labels.font.color.rgb = _rgb(self.t["muted"])
        ser = plot.series[0]
        ser.format.fill.solid()
        ser.format.fill.fore_color.rgb = _rgb(self.t["primary"])
        ch.value_axis.has_major_gridlines = True
        ch.value_axis.major_gridlines.format.line.color.rgb = _rgb("E2E8F0")
        ch.value_axis.tick_labels.font.size = Pt(12)
        ch.category_axis.tick_labels.font.size = Pt(12)
        ch.value_axis.tick_labels.font.color.rgb = _rgb(self.t["muted"])
        ch.category_axis.tick_labels.font.color.rgb = _rgb(self.t["muted"])
        self.footer(s)
        return s

    def statement(self, sl):
        s = self.slide()
        self.shape(s, MSO_SHAPE.ROUNDED_RECTANGLE, M, Inches(1.2), W - 2 * M, Inches(5.1), self.t["soft"])
        self.text(s, M + Inches(0.8), Inches(1.7), W - 2 * M - Inches(1.6), Inches(0.6), str(sl.get("title", "")).upper(),
                  size=16, bold=True, color=self.t["primary"])
        self.text(s, M + Inches(0.8), Inches(2.4), W - 2 * M - Inches(1.6), Inches(3.4), sl.get("text", ""), size=30,
                  font=self.t["head"], anchor=MSO_ANCHOR.MIDDLE)
        self.footer(s)
        return s

    def image(self, sl):
        s = self.slide()
        self.title(s, sl.get("title", ""))
        from PIL import Image
        data = sl["image"]
        im = Image.open(io.BytesIO(data))
        maxw, maxh = Inches(6.0), Inches(5.0)
        ratio = min(maxw / im.width, maxh / im.height)
        w, h = int(im.width * ratio), int(im.height * ratio)
        pic = s.shapes.add_picture(io.BytesIO(data), W - M - w, Inches(1.8), w, h)
        pic.name = "Imagen del documento"
        self.bullets(s, M, Inches(1.8), W - 2 * M - w - Inches(0.5), Inches(5), sl.get("bullets", []), size=18)
        self.text(s, W - M - w, Inches(1.85) + h, w, Inches(0.35), "Imagen extraída de tus documentos", size=10,
                  color=self.t["muted"], italic=True)
        self.footer(s)
        return s

    def conclusion(self, sl):
        s = self.slide(dark=True)
        self.title(s, sl.get("title", "Conclusiones"), dark=True)
        items = sl.get("bullets", [])[:5]
        for i, it in enumerate(items):
            y = Inches(1.8) + i * Inches(1.0)
            self.circle_num(s, M, y, Inches(0.6), "✓", fill=self.t["accent"], color=self.t["dark"], size=16)
            self.text(s, M + Inches(0.9), y, W - 2 * M - Inches(0.9), Inches(0.6), it, size=19, color="FFFFFF", anchor=MSO_ANCHOR.MIDDLE)
        return s

    def bibliography(self, sl):
        s = self.slide()
        self.title(s, sl.get("title", "Fuentes"))
        self.bullets(s, M, Inches(1.8), W - 2 * M, Inches(4.8), sl.get("bullets", []), size=15, color=self.t["muted"])
        self.footer(s)
        return s

    def render(self, sl: dict):
        fn = {"cover": self.cover, "agenda": self.agenda, "section": self.section, "bullets": self.bullets_slide,
              "cards": self.cards, "timeline": self.timeline, "cause_effect": self.cause_effect,
              "concept_map": self.concept_map, "table": self.table, "chart": self.chart, "statement": self.statement,
              "image": self.image, "conclusion": self.conclusion, "bibliography": self.bibliography}.get(sl.get("layout"), self.bullets_slide)
        s = fn(sl)
        if sl.get("notes"):
            s.notes_slide.notes_text_frame.text = str(sl["notes"])[:3000]
        return s


def build_pptx(spec: dict, theme: str, path: Path) -> Path:
    d = Deck(theme)
    d.prs.core_properties.title = spec.get("title", "Presentación")[:200]
    d.prs.core_properties.author = "STUDY AI"
    for sl in spec["slides"]:
        d.render(sl)
    d.prs.save(str(path))
    return path


SPEC_HINT = ('{"title": str, "slides": [{"layout": uno de ' + "|".join(LAYOUTS) +
             ', "title": str, "subtitle"?: str, "bullets"?: [str], "items"?: [{"title": str, "text": str}], '
             '"events"?: [{"date": str, "text": str}], "rows"?: [[str]], "center"?: str, "text"?: str, '
             '"chart"?: {"series": str, "categories": [str], "values": [number], "label": str}, "notes": str}]}')


def generate(docs: list[dict], n_slides: int = 10, theme: str = "moderno", level: str = "Bachillerato / IB",
             amount: str = "poco", language: str = "es", audience: str = "Compañeros de clase", instructions: str = "",
             out_dir: Path | None = None) -> dict:
    an = combined_analysis(docs)
    max_b, max_w = TEXT_AMOUNT.get(amount, TEXT_AMOUNT["poco"])
    ai = engine.run(
        task_instructions=(
            f"TAREA: diseña una presentación de {n_slides} diapositivas.\nDevuelve JSON: {SPEC_HINT}.\n"
            f"Nivel académico: {level}. Público: {audience}. Cantidad de texto: {amount} (máx. {max_b} puntos por diapositiva, "
            f"máx. {max_w} palabras por punto). Primera diapositiva 'cover', penúltima 'conclusion', última 'bibliography' "
            "(solo con los documentos aportados y fuentes que aparezcan en ellos; nunca inventes referencias).\n"
            "Varía las composiciones: usa 'cards' para definiciones, 'timeline' para fechas, 'cause_effect', 'concept_map', "
            "'table' o 'chart' cuando haya datos, 'statement' para una idea clave. No repitas 'bullets' más de 3 veces seguidas.\n"
            "Los títulos son mensajes breves sin punto final. Pon la explicación detallada en 'notes' (notas del orador)."
            + (f"\nIndicaciones del estudiante: {instructions}" if instructions else "")),
        user_prompt="Crea la presentación.", docs=docs, skill="presentation-designer", language=language, want_json=True)
    if ai:
        spec, res = ai
        provider = f"{res.provider}:{res.model}"
        imgs = _doc_images(docs, 2)
        for sl in spec.get("slides", []):
            if sl.get("layout") == "image":
                if imgs:
                    sl["image"] = imgs.pop(0)
                else:
                    sl["layout"] = "bullets"
    else:
        spec, provider = plan_offline(docs, an, n_slides, amount, audience, level), "offline"
    out_dir = out_dir or get_settings().outputs_dir
    fname = re.sub(r"[^\w\-]+", "_", spec.get("title", "presentacion"))[:50] + f"_{int(time.time())}.pptx"
    path = build_pptx(spec, theme, out_dir / fname)
    qa = checks.slides_checks(spec["slides"], path)
    all_txt = "\n".join(". ".join([str(sl.get("title", ""))] + [str(b) for b in sl.get("bullets", [])] +
                                  [str(i.get("text", "")) for i in sl.get("items", [])]) for sl in spec["slides"]
                        if sl.get("layout") not in ("cover", "bibliography", "agenda"))
    qa.append(checks.groundedness(all_txt, source_text(docs), 0.55))
    public = [{k: v for k, v in sl.items() if k != "image"} | ({"has_image": True} if "image" in sl else {}) for sl in spec["slides"]]
    return {"title": spec.get("title", ""), "slides": public, "theme": theme, "file_name": path.name,
            "provider": provider, "quality": checks.report(qa)}
