"""Extracción de texto y estructura de documentos.

Cada extractor devuelve una lista de *bloques*:
    {"type": "heading"|"paragraph"|"list"|"table"|"note", "text": str,
     "level": int (solo headings), "loc": "p. 3" | "diapositiva 2" | "hoja Notas"}
El texto completo se reconstruye a partir de los bloques (Markdown ligero),
de modo que la ubicación de cada fragmento se conserva para las citas.
"""
from __future__ import annotations

import io
import re
import shutil
import statistics
from dataclasses import dataclass, field
from pathlib import Path

Block = dict


@dataclass
class Extraction:
    blocks: list[Block]
    ocr_used: bool = False
    warnings: list[str] = field(default_factory=list)
    pages: int = 0

    @property
    def text(self) -> str:
        out = []
        for b in self.blocks:
            if b["type"] == "heading":
                out.append("#" * min(b.get("level", 1), 6) + " " + b["text"])
            elif b["type"] == "list":
                out.append("- " + b["text"])
            else:
                out.append(b["text"])
        return "\n\n".join(t for t in out if t.strip())


# ---------------------------------------------------------------- OCR
def ocr_available() -> bool:
    return shutil.which("tesseract") is not None


def ocr_image(img, langs: str) -> str:
    """OCR de una imagen PIL con preprocesado ligero (escala de grises, contraste, ampliación)."""
    import pytesseract
    from PIL import ImageOps

    g = ImageOps.grayscale(img)
    if max(g.size) < 1600:
        factor = 1600 / max(g.size)
        g = g.resize((int(g.width * factor), int(g.height * factor)))
    g = ImageOps.autocontrast(g)
    try:
        return pytesseract.image_to_string(g, lang=langs)
    except pytesseract.TesseractError:
        return pytesseract.image_to_string(g)  # idioma no instalado → por defecto


# ---------------------------------------------------------------- texto plano / markdown
_NUM_HEAD = re.compile(r"^((tema|unidad|cap[ií]tulo|chapter|unit|topic|bloque|parte)\s+\w+|(\d+\.)+\d*|[IVXLC]+\.)\s*[:.\-–]?\s+\S", re.I)


def _text_blocks(text: str, loc: str = "") -> list[Block]:
    blocks: list[Block] = []
    para: list[str] = []

    def flush():
        if para:
            blocks.append({"type": "paragraph", "text": " ".join(s.strip() for s in para).strip(), "loc": loc})
            para.clear()

    for raw in text.splitlines():
        line = raw.rstrip()
        s = line.strip()
        if not s:
            flush()
            continue
        m = re.match(r"^(#{1,6})\s+(.*)$", s)
        if m:
            flush()
            blocks.append({"type": "heading", "level": len(m.group(1)), "text": m.group(2).strip(), "loc": loc})
            continue
        if re.match(r"^([-*•▪◦·]|\d+[.)])\s+", s) and not _NUM_HEAD.match(s):
            flush()
            blocks.append({"type": "list", "text": re.sub(r"^([-*•▪◦·]|\d+[.)])\s+", "", s), "loc": loc})
            continue
        if s.startswith("|") and s.endswith("|"):
            flush()
            if not re.match(r"^\|[\s:\-|]+\|$", s):
                if blocks and blocks[-1]["type"] == "table":
                    blocks[-1]["text"] += "\n" + s
                else:
                    blocks.append({"type": "table", "text": s, "loc": loc})
            continue
        short = len(s) <= 80 and not s.endswith((".", ",", ";"))
        if short and (_NUM_HEAD.match(s) or (s.isupper() and len(s) > 3 and any(c.isalpha() for c in s))):
            flush()
            level = 1 if (s.isupper() or re.match(r"^(tema|unidad|cap|chapter|unit|bloque|parte)", s, re.I)) else min(2 + s.split()[0].count(".") - 1, 4)
            blocks.append({"type": "heading", "level": max(1, level), "text": s.rstrip(":"), "loc": loc})
            continue
        para.append(s)
    flush()
    return blocks


def extract_text_file(data: bytes) -> Extraction:
    for enc in ("utf-8-sig", "utf-8", "latin-1"):
        try:
            text = data.decode(enc)
            break
        except UnicodeDecodeError:
            continue
    return Extraction(blocks=_text_blocks(text))


# ---------------------------------------------------------------- PDF
def extract_pdf(data: bytes, ocr_langs: str) -> Extraction:
    import pymupdf as fitz  # PyMuPDF

    ex = Extraction(blocks=[])
    doc = fitz.open(stream=data, filetype="pdf")
    if doc.needs_pass:
        ex.warnings.append("El PDF está protegido con contraseña y no se puede leer.")
        return ex
    ex.pages = doc.page_count
    sizes: list[float] = []
    pages_spans = []
    for page in doc:
        d = page.get_text("dict")
        lines = []
        for b in d.get("blocks", []):
            if b.get("type") != 0:
                continue
            for ln in b.get("lines", []):
                spans = [s for s in ln.get("spans", []) if s.get("text", "").strip()]
                if not spans:
                    continue
                txt = "".join(s["text"] for s in ln["spans"]).strip()
                size = max(s["size"] for s in spans)
                bold = all(("Bold" in s.get("font", "")) or (s.get("flags", 0) & 16) for s in spans)
                lines.append((txt, size, bold, ln["bbox"][1]))
                sizes.extend(s["size"] for s in spans)
        pages_spans.append(lines)
    body = statistics.median(sizes) if sizes else 11.0

    def _is_head(txt, size, bold):
        ratio = size / body if body else 1
        return len(txt) <= 120 and (ratio >= 1.25 or (bold and ratio >= 1.05 and len(txt) <= 80)) and not txt.endswith(".")

    head_sizes = sorted({round(sz) for lines in pages_spans for (t, sz, b, _y) in lines if _is_head(t, sz, b)}, reverse=True)
    level_of = {sz: min(i + 1, 4) for i, sz in enumerate(head_sizes)}

    for pno, (page, lines) in enumerate(zip(doc, pages_spans), start=1):
        loc = f"p. {pno}"
        chars = sum(len(t) for t, *_ in lines)
        if chars < 25:
            if ocr_available():
                from PIL import Image
                pix = page.get_pixmap(dpi=220)
                img = Image.open(io.BytesIO(pix.tobytes("png")))
                txt = ocr_image(img, ocr_langs)
                if txt.strip():
                    ex.ocr_used = True
                    ex.blocks.extend(_text_blocks(txt, loc))
                    continue
            elif page.get_images():
                ex.warnings.append(f"La página {pno} parece escaneada y el OCR (tesseract) no está instalado.")
            continue
        para: list[str] = []

        def flush():
            if para:
                text = " ".join(para)
                text = re.sub(r"(\w)- (\w)", r"\1\2", text)  # une palabras cortadas con guion
                for sub in _text_blocks(text, loc):
                    ex.blocks.append(sub)
                para.clear()

        prev_head = None  # (tamaño, y) del último título, para unir títulos partidos en dos líneas
        for txt, size, bold, y in lines:
            if _is_head(txt, size, bold):
                flush()
                level = level_of.get(round(size), 3)
                if (prev_head and ex.blocks and ex.blocks[-1]["type"] == "heading" and ex.blocks[-1]["loc"] == loc
                        and round(prev_head[0]) == round(size) and 0 < y - prev_head[1] < size * 1.6):
                    ex.blocks[-1]["text"] += " " + txt  # título partido en dos líneas
                else:
                    ex.blocks.append({"type": "heading", "level": level, "text": txt, "loc": loc})
                prev_head = (size, y)
                continue
            prev_head = None
            if re.match(r"^([-•▪◦·]|\d+[.)])\s+", txt):
                flush()
                para.append(txt)
                flush()
            else:
                para.append(txt)
                if txt.endswith((".", ":", "?", "!")) and len(" ".join(para)) > 300:
                    flush()
        flush()

    # Tablas (pdfplumber) — opcional, mejor esfuerzo
    try:
        import pdfplumber
        with pdfplumber.open(io.BytesIO(data)) as pdf:
            for pno, page in enumerate(pdf.pages[:60], start=1):
                for table in page.extract_tables()[:5]:
                    rows = [[(c or "").replace("\n", " ").strip() for c in row] for row in table if row]
                    if len(rows) >= 2 and len(rows[0]) >= 2:
                        md = "\n".join("| " + " | ".join(r) + " |" for r in rows)
                        ex.blocks.append({"type": "table", "text": md, "loc": f"p. {pno}"})
    except Exception as e:  # noqa: BLE001 — las tablas son un extra
        ex.warnings.append(f"No se pudieron extraer tablas del PDF ({type(e).__name__}).")
    return ex


# ---------------------------------------------------------------- DOCX
def extract_docx(data: bytes) -> Extraction:
    import docx

    d = docx.Document(io.BytesIO(data))
    ex = Extraction(blocks=[])
    body = d.element.body
    for child in body.iterchildren():
        tag = child.tag.rsplit("}", 1)[-1]
        if tag == "p":
            p = docx.text.paragraph.Paragraph(child, d)
            txt = p.text.strip()
            if not txt:
                continue
            style = (p.style.name if p.style is not None else "") or ""
            m = re.search(r"(heading|título|titulo|encabezado)\s*(\d)", style, re.I)
            if style.lower() in ("title", "título", "titulo"):
                ex.blocks.append({"type": "heading", "level": 1, "text": txt, "loc": ""})
            elif m:
                ex.blocks.append({"type": "heading", "level": int(m.group(2)), "text": txt, "loc": ""})
            elif "list" in style.lower() or "lista" in style.lower():
                ex.blocks.append({"type": "list", "text": txt, "loc": ""})
            else:
                ex.blocks.extend(_text_blocks(txt))
        elif tag == "tbl":
            t = docx.table.Table(child, d)
            rows = []
            for r in t.rows:
                rows.append("| " + " | ".join(c.text.strip().replace("\n", " ") for c in r.cells) + " |")
            if rows:
                ex.blocks.append({"type": "table", "text": "\n".join(rows), "loc": ""})
    return ex


# ---------------------------------------------------------------- PPTX
def extract_pptx(data: bytes) -> Extraction:
    from pptx import Presentation

    prs = Presentation(io.BytesIO(data))
    ex = Extraction(blocks=[])
    for i, slide in enumerate(prs.slides, start=1):
        loc = f"diapositiva {i}"
        title_shape = slide.shapes.title
        title = title_shape.text_frame.text.strip() if title_shape is not None and title_shape.has_text_frame else ""
        ex.blocks.append({"type": "heading", "level": 2, "text": title or f"Diapositiva {i}", "loc": loc})
        for shape in slide.shapes:
            if shape is title_shape:
                continue
            if shape.has_text_frame:
                for para in shape.text_frame.paragraphs:
                    txt = "".join(r.text for r in para.runs).strip()
                    if txt:
                        ex.blocks.append({"type": "list" if para.level >= 0 and len(txt) < 200 else "paragraph",
                                          "text": txt, "loc": loc})
            if getattr(shape, "has_table", False) and shape.has_table:
                rows = ["| " + " | ".join(c.text.strip() for c in r.cells) + " |" for r in shape.table.rows]
                ex.blocks.append({"type": "table", "text": "\n".join(rows), "loc": loc})
        if slide.has_notes_slide:
            notes = slide.notes_slide.notes_text_frame.text.strip()
            if notes:
                ex.blocks.append({"type": "note", "text": f"Notas: {notes}", "loc": loc})
    ex.pages = len(prs.slides)
    return ex


# ---------------------------------------------------------------- XLSX
def extract_xlsx(data: bytes, max_rows: int = 300) -> Extraction:
    import openpyxl

    wb = openpyxl.load_workbook(io.BytesIO(data), read_only=True, data_only=True)
    ex = Extraction(blocks=[])
    for ws in wb.worksheets:
        loc = f"hoja {ws.title}"
        ex.blocks.append({"type": "heading", "level": 2, "text": f"Hoja: {ws.title}", "loc": loc})
        rows = []
        for n, row in enumerate(ws.iter_rows(values_only=True)):
            if n >= max_rows:
                ex.warnings.append(f"La hoja '{ws.title}' se ha truncado a {max_rows} filas.")
                break
            cells = ["" if v is None else str(v) for v in row]
            if any(c.strip() for c in cells):
                rows.append("| " + " | ".join(cells) + " |")
        if rows:
            ex.blocks.append({"type": "table", "text": "\n".join(rows), "loc": loc})
    wb.close()
    return ex


# ---------------------------------------------------------------- imagen
def extract_image(data: bytes, ocr_langs: str) -> Extraction:
    from PIL import Image

    ex = Extraction(blocks=[])
    if not ocr_available():
        ex.warnings.append("OCR no disponible: instala 'tesseract' para leer fotografías de apuntes.")
        return ex
    img = Image.open(io.BytesIO(data))
    img.load()
    txt = ocr_image(img.convert("RGB"), ocr_langs)
    ex.ocr_used = True
    ex.blocks = _text_blocks(txt, "imagen")
    if len(txt.strip()) < 20:
        ex.warnings.append("El OCR apenas ha encontrado texto. Prueba con una foto más nítida y bien iluminada.")
    ex.warnings.append("Texto obtenido por OCR: revisa nombres, fechas y fórmulas, pueden contener errores de lectura.")
    return ex


def extract(kind: str, data: bytes, ocr_langs: str = "spa+eng") -> Extraction:
    if kind == "pdf":
        return extract_pdf(data, ocr_langs)
    if kind == "docx":
        return extract_docx(data)
    if kind == "pptx":
        return extract_pptx(data)
    if kind == "xlsx":
        return extract_xlsx(data)
    if kind in ("text", "markdown"):
        return extract_text_file(data)
    if kind == "image":
        return extract_image(data, ocr_langs)
    raise ValueError(f"Tipo no soportado: {kind}")


def extract_path(path: Path, kind: str, ocr_langs: str = "spa+eng") -> Extraction:
    return extract(kind, path.read_bytes(), ocr_langs)
