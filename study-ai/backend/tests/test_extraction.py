import pytest

from studyai.documents.extract import extract, ocr_available


def headings(ex):
    return [b["text"] for b in ex.blocks if b["type"] == "heading"]


def test_markdown(md_bytes):
    ex = extract("markdown", md_bytes)
    assert "Causas" in headings(ex) and "Desarrollo" in headings(ex)
    assert any(b["type"] == "table" for b in ex.blocks)


def test_pdf_headings_and_pages(pdf_bytes):
    ex = extract("pdf", pdf_bytes)
    hs = headings(ex)
    assert any("Revolución Francesa" in h for h in hs)
    assert "Causas" in hs
    assert all(b["loc"].startswith("p. ") for b in ex.blocks)
    assert "Bastilla" in ex.text


def test_docx(docx_bytes):
    ex = extract("docx", docx_bytes)
    assert headings(ex)[:2] == ["Fotosíntesis", "Fase luminosa"]
    assert any(b["type"] == "table" and "Tilacoides" in b["text"] for b in ex.blocks)


def test_pptx(pptx_bytes):
    ex = extract("pptx", pptx_bytes)
    assert "Mercado y competencia" in headings(ex)
    assert "monopolio" in ex.text.lower() and "Notas:" in ex.text


def test_xlsx(xlsx_bytes):
    ex = extract("xlsx", xlsx_bytes)
    assert "Hoja: Datos" in headings(ex) and "Francia" in ex.text


@pytest.mark.skipif(not ocr_available(), reason="tesseract no instalado")
def test_ocr_image(png_bytes):
    ex = extract("image", png_bytes)
    assert ex.ocr_used
    assert "mitosis" in ex.text.lower()


@pytest.mark.skipif(not ocr_available(), reason="tesseract no instalado")
def test_ocr_scanned_pdf(scanned_pdf_bytes):
    ex = extract("pdf", scanned_pdf_bytes)
    assert ex.ocr_used and "celul" in ex.text.lower()
