"""Exporta contenido Markdown (editable por el estudiante) a DOCX, PDF, TXT y XLSX,
y presentaciones PPTX a PDF."""
from __future__ import annotations

import os
import re
import shutil
import subprocess
import tempfile
from pathlib import Path
from xml.sax.saxutils import escape

# ---------------------------------------------------------------- parser Markdown mínimo
def parse_md(md: str) -> list[dict]:
    blocks, para, table = [], [], []

    def flush():
        if para:
            blocks.append({"t": "p", "text": " ".join(para)})
            para.clear()
        if table:
            rows = [[c.strip() for c in r.strip().strip("|").split("|")] for r in table
                    if not re.match(r"^\|?[\s:\-|]+\|?$", r.strip())]
            if rows:
                blocks.append({"t": "table", "rows": rows})
            table.clear()

    for raw in md.splitlines():
        line = raw.rstrip()
        st = line.strip()
        if st.startswith("|"):
            if para:
                blocks.append({"t": "p", "text": " ".join(para)}); para.clear()
            table.append(st)
            continue
        if table:
            flush()
        if not st:
            flush()
            continue
        m = re.match(r"^(#{1,6})\s+(.*)$", st)
        if m:
            flush()
            blocks.append({"t": "h", "level": len(m.group(1)), "text": m.group(2)})
            continue
        m = re.match(r"^(\s*)([-*+]|\d+[.)])\s+(.*)$", line)
        if m:
            flush()
            blocks.append({"t": "li", "level": len(m.group(1).replace("\t", "  ")) // 2, "ordered": m.group(2)[0].isdigit(),
                           "text": m.group(3)})
            continue
        if st in ("---", "***", "___"):
            flush()
            blocks.append({"t": "hr"})
            continue
        if st.startswith(">"):
            flush()
            blocks.append({"t": "quote", "text": st.lstrip("> ")})
            continue
        para.append(st)
    flush()
    return blocks


INLINE = re.compile(r"(\*\*[^*]+\*\*|\*[^*]+\*|_[^_]+_|`[^`]+`)")


def inline_runs(text: str) -> list[tuple[str, str]]:
    out = []
    for part in INLINE.split(text):
        if not part:
            continue
        if part.startswith("**"):
            out.append(("b", part[2:-2]))
        elif part.startswith("`"):
            out.append(("code", part[1:-1]))
        elif (part.startswith("*") and part.endswith("*")) or (part.startswith("_") and part.endswith("_") and len(part) > 2):
            out.append(("i", part[1:-1]))
        else:
            out.append(("", part))
    return out


def plain(md: str) -> str:
    t = re.sub(r"^#{1,6}\s+", "", md, flags=re.M)
    t = re.sub(r"\*\*([^*]+)\*\*|\*([^*]+)\*|`([^`]+)`", lambda m: next(g for g in m.groups() if g), t)
    return t


# ---------------------------------------------------------------- DOCX
def to_docx(md: str, path: Path, title: str = "") -> Path:
    import docx
    from docx.enum.text import WD_ALIGN_PARAGRAPH
    from docx.shared import Pt, RGBColor

    d = docx.Document()
    st = d.styles["Normal"]
    st.font.name = "Calibri"
    st.font.size = Pt(11)
    for lvl, size in ((1, 20), (2, 15), (3, 13)):
        hs = d.styles[f"Heading {lvl}"]
        hs.font.name = "Calibri"
        hs.font.size = Pt(size)
        hs.font.color.rgb = RGBColor(0x1E, 0x1B, 0x4B) if lvl == 1 else RGBColor(0x43, 0x38, 0xCA)
    d.core_properties.title = title[:200]
    d.core_properties.author = "STUDY AI"

    def add_runs(p, text):
        for kind, t in inline_runs(text):
            r = p.add_run(t)
            r.bold = kind == "b"
            r.italic = kind == "i"
            if kind == "code":
                r.font.name = "Consolas"

    for b in parse_md(md):
        if b["t"] == "h":
            d.add_heading(plain(b["text"]), level=min(b["level"], 4) if b["level"] > 0 else 1)
        elif b["t"] == "p":
            add_runs(d.add_paragraph(), b["text"])
        elif b["t"] == "li":
            style = "List Number" if b["ordered"] else ("List Bullet" if b["level"] == 0 else "List Bullet 2")
            add_runs(d.add_paragraph(style=style), b["text"])
        elif b["t"] == "quote":
            p = d.add_paragraph(style="Intense Quote")
            add_runs(p, b["text"])
        elif b["t"] == "hr":
            p = d.add_paragraph("")
            p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        elif b["t"] == "table":
            rows = b["rows"]
            ncol = max(len(r) for r in rows)
            t = d.add_table(rows=len(rows), cols=ncol)
            t.style = "Light Grid Accent 1"
            for i, r in enumerate(rows):
                for j in range(ncol):
                    cell = t.cell(i, j)
                    cell.text = ""
                    add_runs(cell.paragraphs[0], r[j] if j < len(r) else "")
                    if i == 0:
                        for run in cell.paragraphs[0].runs:
                            run.bold = True
    d.save(str(path))
    return path


# ---------------------------------------------------------------- PDF
def to_pdf(md: str, path: Path, title: str = "") -> Path:
    from reportlab.lib.colors import HexColor, white
    from reportlab.lib.pagesizes import A4
    from reportlab.lib.styles import ParagraphStyle
    from reportlab.lib.units import cm
    from reportlab.platypus import (HRFlowable, ListFlowable, ListItem, Paragraph, SimpleDocTemplate, Spacer, Table,
                                    TableStyle)

    from .fonts import register
    reg, bold = register()
    base = ParagraphStyle("b", fontName=reg, fontSize=10.5, leading=15, spaceAfter=6)
    hs = {1: ParagraphStyle("h1", fontName=bold, fontSize=19, leading=24, spaceBefore=6, spaceAfter=10, textColor=HexColor("#1e1b4b")),
          2: ParagraphStyle("h2", fontName=bold, fontSize=14.5, leading=19, spaceBefore=12, spaceAfter=6, textColor=HexColor("#4338ca")),
          3: ParagraphStyle("h3", fontName=bold, fontSize=12, leading=16, spaceBefore=8, spaceAfter=4, textColor=HexColor("#334155"))}
    quote = ParagraphStyle("q", parent=base, leftIndent=14, textColor=HexColor("#475569"), backColor=HexColor("#f1f5f9"),
                           borderPadding=6)
    cell = ParagraphStyle("c", fontName=reg, fontSize=9, leading=12)
    cellh = ParagraphStyle("ch", fontName=bold, fontSize=9, leading=12, textColor=white)

    def rich(text):
        out = []
        for kind, t in inline_runs(text):
            t = escape(t)
            out.append(f"<b>{t}</b>" if kind == "b" else f"<i>{t}</i>" if kind == "i" else
                       f'<font face="Courier">{t}</font>' if kind == "code" else t)
        return "".join(out)

    story, pending = [], []

    def flush_list():
        if pending:
            story.append(ListFlowable([ListItem(Paragraph(rich(x["text"]), base), leftIndent=12 + 12 * x["level"])
                                       for x in pending], bulletType="bullet", start="•", leftIndent=14))
            pending.clear()

    for b in parse_md(md):
        if b["t"] != "li":
            flush_list()
        if b["t"] == "h":
            story.append(Paragraph(rich(b["text"]), hs.get(min(b["level"], 3), hs[3])))
        elif b["t"] == "p":
            story.append(Paragraph(rich(b["text"]), base))
        elif b["t"] == "li":
            pending.append(b)
        elif b["t"] == "quote":
            story.append(Paragraph(rich(b["text"]), quote))
        elif b["t"] == "hr":
            story.append(HRFlowable(width="100%", color=HexColor("#cbd5e1")))
        elif b["t"] == "table":
            rows = b["rows"]
            ncol = max(len(r) for r in rows)
            data = [[Paragraph(rich(r[j] if j < len(r) else ""), cellh if i == 0 else cell) for j in range(ncol)]
                    for i, r in enumerate(rows)]
            t = Table(data, repeatRows=1, colWidths=[(A4[0] - 4 * cm) / ncol] * ncol)
            t.setStyle(TableStyle([("BACKGROUND", (0, 0), (-1, 0), HexColor("#4f46e5")),
                                   ("ROWBACKGROUNDS", (0, 1), (-1, -1), [white, HexColor("#f1f5f9")]),
                                   ("GRID", (0, 0), (-1, -1), 0.4, HexColor("#cbd5e1")), ("VALIGN", (0, 0), (-1, -1), "TOP")]))
            story += [t, Spacer(1, 8)]
    flush_list()

    def footer(c, doc):
        c.saveState()
        c.setFont(reg, 8)
        c.setFillColor(HexColor("#94a3b8"))
        c.drawString(2 * cm, 1.2 * cm, f"STUDY AI · {title[:80]}")
        c.drawRightString(A4[0] - 2 * cm, 1.2 * cm, str(doc.page))
        c.restoreState()

    doc = SimpleDocTemplate(str(path), pagesize=A4, leftMargin=2 * cm, rightMargin=2 * cm, topMargin=2 * cm,
                            bottomMargin=2 * cm, title=title, author="STUDY AI")
    doc.build(story or [Paragraph("(vacío)", base)], onFirstPage=footer, onLaterPages=footer)
    return path


def to_txt(md: str, path: Path) -> Path:
    path.write_text(plain(md), encoding="utf-8")
    return path


def to_md(md: str, path: Path) -> Path:
    path.write_text(md, encoding="utf-8")
    return path


def to_xlsx(sheets: dict[str, list[list]], path: Path) -> Path:
    """sheets: {"Nombre": [[cabecera...], [fila...], ...]}"""
    from openpyxl import Workbook
    from openpyxl.styles import Alignment, Font, PatternFill

    wb = Workbook()
    wb.remove(wb.active)
    for name, rows in sheets.items():
        ws = wb.create_sheet(re.sub(r"[\[\]:*?/\\]", "", name)[:31] or "Hoja")
        for r in rows:
            ws.append([("'" + str(v)) if isinstance(v, str) and v[:1] in "=+-@" else v for v in r])  # evita inyección de fórmulas
        if rows:
            for c in ws[1]:
                c.font = Font(bold=True, color="FFFFFF")
                c.fill = PatternFill("solid", fgColor="4F46E5")
            for col in ws.columns:
                width = min(60, max(10, max(len(str(c.value or "")) for c in col) + 2))
                ws.column_dimensions[col[0].column_letter].width = width
                for c in col:
                    c.alignment = Alignment(wrap_text=True, vertical="top")
            ws.freeze_panes = "A2"
    wb.save(str(path))
    return path


def tables_from_md(md: str) -> dict[str, list[list]]:
    sheets = {}
    for i, b in enumerate([b for b in parse_md(md) if b["t"] == "table"], start=1):
        sheets[f"Tabla {i}"] = [[plain(c) for c in r] for r in b["rows"]]
    return sheets


# ---------------------------------------------------------------- PPTX → PDF
def soffice_bin() -> str | None:
    return shutil.which("soffice") or shutil.which("libreoffice")


def office_to_pdf(src: Path, out_dir: Path, timeout: int = 120) -> Path | None:
    """Convierte con LibreOffice (si está instalado). Usa un perfil temporal aislado."""
    exe = soffice_bin()
    if not exe:
        return None
    with tempfile.TemporaryDirectory(prefix="studyai_lo_") as prof:
        env = dict(os.environ, SAL_USE_VCLPLUGIN="svp")
        try:
            subprocess.run([exe, f"-env:UserInstallation={Path(prof).as_uri()}", "--headless", "--norestore",
                            "--convert-to", "pdf", "--outdir", str(out_dir), str(src)],
                           check=True, timeout=timeout, capture_output=True, env=env)
        except (subprocess.SubprocessError, OSError):
            return None
    pdf = out_dir / (src.stem + ".pdf")
    return pdf if pdf.is_file() else None


def slides_to_pdf_simple(slides: list[dict], path: Path, title: str, theme: dict) -> Path:
    """Alternativa sin LibreOffice: una página por diapositiva con su contenido."""
    from reportlab.lib.colors import HexColor
    from reportlab.pdfgen.canvas import Canvas

    from .fonts import register
    reg, bold = register()
    Wp, Hp = 960, 540
    c = Canvas(str(path), pagesize=(Wp, Hp))
    c.setTitle(title)
    from .schema_render import wrap
    for i, sl in enumerate(slides, 1):
        dark = sl.get("layout") in ("cover", "conclusion", "section")
        c.setFillColor(HexColor("#" + (theme["dark"] if dark else "FFFFFF")))
        c.rect(0, 0, Wp, Hp, stroke=0, fill=1)
        c.setFillColor(HexColor("#FFFFFF" if dark else "#" + theme["text"]))
        c.setFont(bold, 30 if sl.get("layout") == "cover" else 24)
        y = Hp - 70 if sl.get("layout") != "cover" else Hp / 2 + 20
        for line in wrap(sl.get("title", ""), bold, 24, Wp - 100):
            c.drawString(50, y, line)
            y -= 32
        c.setFont(reg, 14)
        items = [str(b) for b in sl.get("bullets", [])] + [f"{it.get('title', '')}: {it.get('text', '')}" for it in sl.get("items", [])] + \
                [f"{e.get('date', '')} — {e.get('text', '')}" for e in sl.get("events", [])] + ([sl["text"]] if sl.get("text") else []) + \
                ([sl["subtitle"]] if sl.get("subtitle") else [])
        y -= 14
        for it in items[:8]:
            for k, line in enumerate(wrap(it, reg, 14, Wp - 130)):
                if k == 0:
                    c.setFillColor(HexColor("#" + theme["primary"]))
                    c.circle(58, y + 4, 3.5, stroke=0, fill=1)
                    c.setFillColor(HexColor("#FFFFFF" if dark else "#" + theme["text"]))
                c.drawString(72, y, line)
                y -= 20
            y -= 8
        c.setFont(reg, 9)
        c.drawRightString(Wp - 30, 20, str(i))
        c.showPage()
    c.save()
    return path
