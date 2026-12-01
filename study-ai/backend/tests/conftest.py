"""Configuración de pruebas: datos aislados en un directorio temporal y archivos de ejemplo
generados al vuelo (PDF, DOCX, PPTX, XLSX, imagen y PDF escaneado)."""
from __future__ import annotations

import io
import os
import sys
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

SAMPLE_MD = (ROOT.parent / "samples" / "revolucion_francesa.md").read_text(encoding="utf-8")
FONT = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"


@pytest.fixture(scope="session", autouse=True)
def isolated_data(tmp_path_factory):
    d = tmp_path_factory.mktemp("studyai_data")
    os.environ["STUDYAI_DATA_DIR"] = str(d)
    os.environ["STUDYAI_AI_PROVIDER"] = "offline"
    os.environ.pop("ANTHROPIC_API_KEY", None)
    os.environ["STUDYAI_ALLOW_EXTERNAL_RESEARCH"] = "false"
    from studyai import config, db
    config.reset_settings()
    db.reset_db()
    yield d


@pytest.fixture
def client():
    from fastapi.testclient import TestClient
    from studyai.api.app import create_app
    return TestClient(create_app())


@pytest.fixture
def md_bytes():
    return SAMPLE_MD.encode("utf-8")


@pytest.fixture
def pdf_bytes():
    from reportlab.lib.pagesizes import A4
    from reportlab.pdfbase import pdfmetrics
    from reportlab.pdfbase.ttfonts import TTFont
    from reportlab.pdfgen.canvas import Canvas
    pdfmetrics.registerFont(TTFont("T", FONT))
    buf = io.BytesIO()
    c = Canvas(buf, pagesize=A4)
    y = 780
    for line in SAMPLE_MD.splitlines():
        if line.startswith("|"):
            continue
        if line.startswith("# "):
            c.setFont("T", 22); c.drawString(50, y, line[2:]); y -= 34
        elif line.startswith("## "):
            c.setFont("T", 16); c.drawString(50, y, line[3:]); y -= 26
        elif line.strip():
            c.setFont("T", 10)
            words, cur = line.split(), ""
            for w in words:
                if len(cur) + len(w) > 95:
                    c.drawString(50, y, cur); y -= 14; cur = w
                else:
                    cur = (cur + " " + w).strip()
            if cur:
                c.drawString(50, y, cur); y -= 14
            y -= 4
        if y < 60:
            c.showPage(); y = 780
    c.save()
    return buf.getvalue()


@pytest.fixture
def docx_bytes():
    import docx
    d = docx.Document()
    d.add_heading("Fotosíntesis", level=1)
    d.add_heading("Fase luminosa", level=2)
    d.add_paragraph("La fotosíntesis es el proceso por el que las plantas transforman la energía luminosa en energía química. "
                    "La clorofila es el pigmento que absorbe la luz.")
    d.add_heading("Fase oscura", level=2)
    d.add_paragraph("El ciclo de Calvin fija el dióxido de carbono, por lo que se producen azúcares.")
    t = d.add_table(rows=2, cols=2)
    t.cell(0, 0).text, t.cell(0, 1).text, t.cell(1, 0).text, t.cell(1, 1).text = "Fase", "Lugar", "Luminosa", "Tilacoides"
    b = io.BytesIO(); d.save(b)
    return b.getvalue()


@pytest.fixture
def pptx_bytes():
    from pptx import Presentation
    p = Presentation()
    s = p.slides.add_slide(p.slide_layouts[1])
    s.shapes.title.text = "Mercado y competencia"
    s.placeholders[1].text = "La competencia perfecta es un mercado con muchos compradores y vendedores.\nEl monopolio es un mercado con un solo vendedor."
    s.notes_slide.notes_text_frame.text = "Explicar ejemplos de monopolio natural."
    b = io.BytesIO(); p.save(b)
    return b.getvalue()


@pytest.fixture
def xlsx_bytes():
    from openpyxl import Workbook
    wb = Workbook(); ws = wb.active; ws.title = "Datos"
    ws.append(["País", "PIB"]); ws.append(["España", 1400]); ws.append(["Francia", 2800])
    b = io.BytesIO(); wb.save(b)
    return b.getvalue()


def _text_image(lines):
    from PIL import Image, ImageDraw, ImageFont
    img = Image.new("RGB", (1400, 140 + 70 * len(lines)), "white")
    d = ImageDraw.Draw(img)
    f = ImageFont.truetype(FONT, 40)
    for i, l in enumerate(lines):
        d.text((60, 60 + 70 * i), l, fill="black", font=f)
    return img


OCR_LINES = ["La mitosis es la division celular", "que produce dos celulas hijas", "identicas en el año 1882."]


@pytest.fixture
def png_bytes():
    b = io.BytesIO(); _text_image(OCR_LINES).save(b, "PNG")
    return b.getvalue()


@pytest.fixture
def scanned_pdf_bytes():
    b = io.BytesIO(); _text_image(OCR_LINES).save(b, "PDF", resolution=150)
    return b.getvalue()


def make_doc(text_md: str, title="Doc", doc_id=1):
    from studyai.documents.extract import extract_text_file
    ex = extract_text_file(text_md.encode("utf-8"))
    return {"id": doc_id, "title": title, "original_name": f"{title}.md", "kind": "markdown", "stored_name": "none",
            "text": ex.text, "structure": {"blocks": ex.blocks}}
