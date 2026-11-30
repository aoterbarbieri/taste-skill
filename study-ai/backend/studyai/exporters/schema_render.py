"""Dibuja esquemas en PDF vectorial (reportlab) y los convierte a PNG/SVG con PyMuPDF.

No necesita navegador ni servicios externos: todo se genera en local.
"""
from __future__ import annotations

import math
from collections import defaultdict, deque
from pathlib import Path

from reportlab.lib.colors import HexColor, white
from reportlab.pdfbase.pdfmetrics import stringWidth
from reportlab.pdfgen.canvas import Canvas

from .fonts import register

PALETTE = ["#4f46e5", "#0891b2", "#059669", "#d97706", "#dc2626", "#7c3aed", "#db2777", "#0d9488"]
INK, MUTED, LINE = HexColor("#0f172a"), HexColor("#475569"), HexColor("#cbd5e1")


def _tint(hexcolor: str, amount: float) -> HexColor:
    c = HexColor(hexcolor)
    return HexColor("#%02x%02x%02x" % tuple(int((1 - amount) * 255 + amount * v * 255) for v in (c.red, c.green, c.blue)))


def wrap(text: str, font: str, size: float, width: float) -> list[str]:
    words, lines, cur = str(text).split(), [], ""
    for w in words:
        t = (cur + " " + w).strip()
        if stringWidth(t, font, size) <= width or not cur:
            cur = t
        else:
            lines.append(cur)
            cur = w
    if cur:
        lines.append(cur)
    return lines or [""]


# ====================================================================== árbol
class _N:
    def __init__(self, d, depth, branch):
        self.title = d.get("title", "")
        self.points = d.get("points", []) or []
        self.depth, self.branch = depth, branch
        self.children = [_N(c, depth + 1, branch if depth else i) for i, c in enumerate(d.get("children", []) or [])]
        self.h = self.y = self.x = self.sub_h = 0


def _render_tree(c_factory, data: dict, kind: str, title: str):
    reg, bold = register()
    root = _N(data, 0, 0)
    colw = {0: 170, 1: 210, 2: 200, 3: 185}
    gap_x, gap_y, pad = 46, 10, 7

    def measure(n: _N):
        w = colw.get(n.depth, 175) - 2 * pad
        fs = 13 if n.depth == 0 else 10.5 if n.depth == 1 else 9.5
        n.tl = wrap(n.title, bold, fs, w)
        n.pl = [wrap("• " + p, reg, 8.5, w) for p in n.points[:5]]
        n.fs = fs
        n.h = len(n.tl) * fs * 1.25 + sum(len(x) for x in n.pl) * 10.5 + 2 * pad + (4 if n.pl else 0)
        for ch in n.children:
            measure(ch)
        kids = sum(ch.sub_h for ch in n.children) + gap_y * max(0, len(n.children) - 1)
        n.sub_h = max(n.h, kids)

    measure(root)
    depth = 0

    def maxdepth(n):
        return max([n.depth] + [maxdepth(c) for c in n.children])
    depth = maxdepth(root)
    xs = {0: 40}
    for d in range(1, depth + 1):
        xs[d] = xs[d - 1] + colw.get(d - 1, 175) + gap_x
    W = xs[depth] + colw.get(depth, 175) + 40
    H = root.sub_h + 120
    W, H = max(W, 842), max(H, 595)
    c = c_factory((W, H))
    c.setFillColor(INK)
    c.setFont(bold, 18)
    c.drawString(40, H - 45, title[:110])
    c.setFont(reg, 9)
    c.setFillColor(MUTED)
    c.drawString(40, H - 60, "STUDY AI · esquema generado a partir de tus documentos")

    def place(n: _N, top: float):
        kids_h = sum(ch.sub_h for ch in n.children) + gap_y * max(0, len(n.children) - 1)
        n.y = top - (n.sub_h - n.h) / 2 if n.children and kids_h >= n.h else top
        if n.children and kids_h < n.h:
            n.y = top
        cy = top - max(0, (n.sub_h - kids_h) / 2)
        for ch in n.children:
            place(ch, cy)
            cy -= ch.sub_h + gap_y
        n.x = xs[n.depth]

    place(root, H - 85)

    def draw(n: _N):
        color = "#0f172a" if n.depth == 0 else PALETTE[n.branch % len(PALETTE)]
        w = colw.get(n.depth, 175)
        x, ytop = n.x, n.y
        # conectores
        if n.children:
            px = x + w
            pmid = ytop - n.h / 2
            first = n.children[0].y - n.children[0].h / 2
            last = n.children[-1].y - n.children[-1].h / 2
            cc = HexColor(PALETTE[n.children[0].branch % len(PALETTE)]) if n.depth == 0 else HexColor(color)
            c.setStrokeColor(cc)
            c.setLineWidth(1.6 if n.depth == 0 else 1.2)
            if kind == "llaves":
                bx = px + gap_x * 0.45
                p = c.beginPath()
                p.moveTo(bx + 8, first)
                p.curveTo(bx, first, bx + 2, (first + pmid) / 2, bx, (first + pmid) / 2)
                p.curveTo(bx - 2, pmid, bx - 4, pmid, bx - 8, pmid)
                p.moveTo(bx - 8, pmid)
                p.curveTo(bx - 4, pmid, bx - 2, pmid, bx, (pmid + last) / 2)
                p.curveTo(bx + 2, (pmid + last) / 2, bx, last, bx + 8, last)
                c.drawPath(p, stroke=1, fill=0)
                c.line(px, pmid, bx - 8, pmid)
                for ch in n.children:
                    cy = ch.y - ch.h / 2
                    c.line(bx + 1, cy, ch.x, cy) if len(n.children) > 1 and cy not in (first, last) else c.line(bx + 8, cy, ch.x, cy)
            else:
                mx = px + gap_x / 2
                c.line(px, pmid, mx, pmid)
                c.line(mx, first, mx, last)
                for ch in n.children:
                    cy = ch.y - ch.h / 2
                    c.line(mx, cy, ch.x, cy)
        # caja
        if n.depth == 0:
            c.setFillColor(HexColor("#0f172a"))
            c.roundRect(x, ytop - n.h, w, n.h, 10, stroke=0, fill=1)
            c.setFillColor(white)
        elif n.depth == 1:
            c.setFillColor(HexColor(color))
            c.roundRect(x, ytop - n.h, w, n.h, 8, stroke=0, fill=1)
            c.setFillColor(white)
        else:
            c.setFillColor(_tint(color, 0.12 if n.depth == 2 else 0.06))
            c.setStrokeColor(_tint(color, 0.45))
            c.setLineWidth(0.8)
            c.roundRect(x, ytop - n.h, w, n.h, 6, stroke=1, fill=1)
            c.setFillColor(HexColor(color) if n.depth == 2 else INK)
        ty = ytop - pad - n.fs
        c.setFont(bold, n.fs)
        for line in n.tl:
            c.drawString(x + pad, ty, line)
            ty -= n.fs * 1.25
        ty -= 2
        c.setFont(reg, 8.5)
        if n.depth <= 1:
            c.setFillColor(white)
        else:
            c.setFillColor(HexColor("#334155"))
        for pl in n.pl:
            for line in pl:
                c.drawString(x + pad, ty, line)
                ty -= 10.5
        for ch in n.children:
            draw(ch)

    draw(root)
    return c


# ====================================================================== grafo
def _render_graph(c_factory, data: dict, kind: str, title: str):
    reg, bold = register()
    nodes = data.get("nodes", [])
    edges = [e for e in data.get("edges", []) if e.get("from") and e.get("to")]
    ids = [n["id"] for n in nodes]
    label = {n["id"]: n["label"] for n in nodes}
    group = {n["id"]: n.get("group", "secundario") for n in nodes}
    deg = defaultdict(int)
    for e in edges:
        deg[e["from"]] += 1
        deg[e["to"]] += 1
    bw = 150
    sizes = {}
    for i in ids:
        lines = wrap(label[i], bold if group[i] == "principal" else reg, 9.5, bw - 16)
        sizes[i] = (bw, len(lines) * 12 + 14, lines)
    pos = {}
    center = next((n["id"] for n in nodes if n.get("group") == "principal"), None)
    radial = kind == "red" and center is not None
    if radial:
        others = [i for i in ids if i != center]
        n = max(1, len(others))
        R = max(230, n * 30)
        W = H = 2 * R + 380
        cx, cy = W / 2, H / 2 - 20
        pos[center] = (cx, cy)
        for k, i in enumerate(others):
            a = 2 * math.pi * k / n - math.pi / 2
            pos[i] = (cx + R * math.cos(a) * 1.25, cy + R * math.sin(a))
        W = W * 1.25
        pos = {k: (x + (W - W / 1.25) / 2, y) for k, (x, y) in pos.items()}
    else:
        incoming = defaultdict(int)
        out = defaultdict(list)
        for e in edges:
            incoming[e["to"]] += 1
            out[e["from"]].append(e["to"])
        layer = {}
        q = deque([i for i in ids if incoming[i] == 0] or ids[:1])
        for i in q:
            layer[i] = 0
        bfs_only = kind == "mapa_conceptual"
        while q:
            u = q.popleft()
            for v in out[u]:
                if bfs_only:
                    if v not in layer:
                        layer[v] = layer[u] + 1
                        q.append(v)
                elif layer.get(v, -1) < layer[u] + 1 and layer[u] + 1 < len(ids):
                    layer[v] = layer[u] + 1
                    q.append(v)
        for i in ids:
            layer.setdefault(i, 0)
        layers = defaultdict(list)
        for i in ids:
            layers[layer[i]].append(i)
        horizontal = kind in ("causa_consecuencia",)
        gap_main, gap_cross = 90, 26
        nl = len(layers)
        widest = max(len(v) for v in layers.values()) if layers else 1
        if horizontal:
            W = 80 + nl * (bw + gap_main)
            H = 140 + widest * (60 + gap_cross)
        else:
            W = 80 + widest * (bw + gap_cross)
            H = 140 + nl * (70 + gap_main)
        W, H = max(W, 842), max(H, 595)
        for L, members in layers.items():
            for k, i in enumerate(members):
                if horizontal:
                    x = 60 + L * (bw + gap_main) + bw / 2
                    span = len(members) * (60 + gap_cross)
                    y = (H - 80) / 2 + span / 2 - k * (60 + gap_cross) - 30
                else:
                    span = len(members) * (bw + gap_cross)
                    x = W / 2 - span / 2 + k * (bw + gap_cross) + bw / 2
                    y = H - 120 - L * (70 + gap_main)
                pos[i] = (x, y)
    c = c_factory((W, H))
    c.setFillColor(INK)
    c.setFont(bold, 18)
    c.drawString(40, H - 45, title[:110])
    gcol = {"principal": "#0f172a", "secundario": "#4f46e5", "ejemplo": "#0891b2", "causa": "#d97706", "consecuencia": "#dc2626"}

    def edge_point(i, tx, ty):
        x, y = pos[i]
        w, h, _ = sizes[i]
        dx, dy = tx - x, ty - y
        if dx == 0 and dy == 0:
            return x, y
        s = min((w / 2) / abs(dx) if dx else 1e9, (h / 2) / abs(dy) if dy else 1e9)
        return x + dx * s, y + dy * s

    for e in edges:
        if e["from"] not in pos or e["to"] not in pos:
            continue
        x1, y1 = edge_point(e["from"], *pos[e["to"]])
        x2, y2 = edge_point(e["to"], *pos[e["from"]])
        c.setStrokeColor(HexColor("#94a3b8"))
        c.setLineWidth(1.1)
        c.line(x1, y1, x2, y2)
        ang = math.atan2(y2 - y1, x2 - x1)
        p = c.beginPath()
        p.moveTo(x2, y2)
        p.lineTo(x2 - 8 * math.cos(ang - 0.4), y2 - 8 * math.sin(ang - 0.4))
        p.lineTo(x2 - 8 * math.cos(ang + 0.4), y2 - 8 * math.sin(ang + 0.4))
        p.close()
        c.setFillColor(HexColor("#94a3b8"))
        c.drawPath(p, stroke=0, fill=1)
        if e.get("label"):
            mx, my = (x1 + x2) / 2, (y1 + y2) / 2
            tw = stringWidth(e["label"], reg, 7.5) + 6
            c.setFillColor(white)
            c.rect(mx - tw / 2, my - 5, tw, 11, stroke=0, fill=1)
            c.setFillColor(MUTED)
            c.setFont(reg, 7.5)
            c.drawCentredString(mx, my - 2, e["label"])
    for i in ids:
        x, y = pos[i]
        w, h, lines = sizes[i]
        col = gcol.get(group[i], "#4f46e5")
        if group[i] == "principal":
            c.setFillColor(HexColor(col))
            c.roundRect(x - w / 2, y - h / 2, w, h, h / 2 if h < 40 else 10, stroke=0, fill=1)
            c.setFillColor(white)
            c.setFont(bold, 9.5)
        else:
            c.setFillColor(_tint(col, 0.1))
            c.setStrokeColor(HexColor(col))
            c.setLineWidth(1)
            c.roundRect(x - w / 2, y - h / 2, w, h, 7, stroke=1, fill=1)
            c.setFillColor(INK)
            c.setFont(reg, 9.5)
        ty = y + h / 2 - 16
        for line in lines:
            c.drawCentredString(x, ty, line)
            ty -= 12
    return c


# ====================================================================== cronología
def _render_timeline(c_factory, data: dict, title: str):
    reg, bold = register()
    events = data.get("events", [])
    rows = [(e, wrap(e.get("event", ""), reg, 10, 470)) for e in events]
    H = max(595, 130 + sum(len(l) * 13 + 26 for _, l in rows))
    W = 842
    c = c_factory((W, H))
    c.setFillColor(INK)
    c.setFont(bold, 18)
    c.drawString(40, H - 45, title[:110])
    x0 = 230
    y = H - 95
    c.setStrokeColor(LINE)
    c.setLineWidth(2)
    c.line(x0, y + 10, x0, 40)
    for k, (e, lines) in enumerate(rows):
        col = HexColor(PALETTE[k % len(PALETTE)])
        c.setFillColor(col)
        c.circle(x0, y - 4, 6, stroke=0, fill=1)
        c.setFont(bold, 11)
        c.drawRightString(x0 - 18, y - 8, str(e.get("date", ""))[:32])
        c.setFillColor(INK)
        c.setFont(reg, 10)
        ty = y - 8
        for line in lines:
            c.drawString(x0 + 20, ty, line)
            ty -= 13
        y = ty - 13
    return c


# ====================================================================== tabla
def _render_table(path: Path, data: dict, title: str):
    from reportlab.lib.pagesizes import A4, landscape
    from reportlab.lib.styles import ParagraphStyle
    from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle
    from xml.sax.saxutils import escape

    reg, bold = register()
    cols = data.get("columns", [])
    rows = data.get("rows", [])
    doc = SimpleDocTemplate(str(path), pagesize=landscape(A4), leftMargin=36, rightMargin=36, topMargin=36, bottomMargin=36)
    hs = ParagraphStyle("h", fontName=bold, fontSize=9, textColor=white, leading=11)
    cs = ParagraphStyle("c", fontName=reg, fontSize=8.5, leading=11)
    fs = ParagraphStyle("f", fontName=bold, fontSize=8.5, leading=11)
    t = Table([[Paragraph(escape(str(x)), hs) for x in cols]] +
              [[Paragraph(escape(str(x)), fs if j == 0 else cs) for j, x in enumerate(r)] for r in rows],
              repeatRows=1, colWidths=[(landscape(A4)[0] - 72) / max(1, len(cols))] * len(cols))
    t.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), HexColor("#4f46e5")),
        ("ROWBACKGROUNDS", (0, 1), (-1, -1), [white, HexColor("#f1f5f9")]),
        ("GRID", (0, 0), (-1, -1), 0.4, LINE), ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("TOPPADDING", (0, 0), (-1, -1), 6), ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
    ]))
    doc.build([Paragraph(escape(title), ParagraphStyle("t", fontName=bold, fontSize=16, leading=20)), Spacer(1, 12), t])


def render_pdf(kind: str, model: str, data: dict, title: str, path: Path) -> Path:
    if model == "table":
        _render_table(path, data, title)
        return path
    holder = {}

    def factory(size):
        c = Canvas(str(path), pagesize=size)
        c.setTitle(title)
        c.setAuthor("STUDY AI")
        holder["c"] = c
        return c
    if model == "tree":
        _render_tree(factory, data, kind, title)
    elif model == "graph":
        _render_graph(factory, data, kind, title)
    else:
        _render_timeline(factory, data, title)
    holder["c"].showPage()
    holder["c"].save()
    return path


def pdf_to_png(pdf: Path, png: Path, zoom: float = 2.0) -> Path:
    import pymupdf as fitz
    with fitz.open(str(pdf)) as d:
        d[0].get_pixmap(matrix=fitz.Matrix(zoom, zoom), alpha=False).save(str(png))
    return png


def pdf_to_svg(pdf: Path, svg: Path) -> Path:
    import pymupdf as fitz
    with fitz.open(str(pdf)) as d:
        svg.write_text(d[0].get_svg_image(text_as_path=False), encoding="utf-8")
    return svg
