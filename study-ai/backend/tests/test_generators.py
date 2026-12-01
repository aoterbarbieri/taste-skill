import pytest
from conftest import SAMPLE_MD, make_doc

from studyai.generators import documents, outlines, presentations, summaries

DOC = make_doc(SAMPLE_MD, "Revolución")


@pytest.mark.parametrize("kind", list(summaries.SUMMARY_TYPES))
def test_summaries_are_grounded(kind):
    r = summaries.generate([DOC], kind)
    assert r["markdown"].strip()
    g = next(c for c in r["quality"]["checks"] if c["name"] == "Fidelidad a las fuentes")
    assert g["passed"], g["unsupported"]


def test_summary_length_control():
    short = summaries.generate([DOC], "breve")
    full = summaries.generate([DOC], "completo")
    assert len(short["markdown"]) < len(full["markdown"])


@pytest.mark.parametrize("kind", list(outlines.OUTLINE_TYPES))
def test_outlines_render_everywhere(kind, tmp_path):
    from studyai.exporters.schema_render import pdf_to_png, pdf_to_svg, render_pdf
    r = outlines.generate([DOC], kind)
    assert r["markdown"].startswith("#")
    if r["model"] != "table":
        assert r["mermaid"].split("\n")[0] in ("mindmap", "flowchart LR", "flowchart TD", "timeline")
    pdf = render_pdf(kind, r["model"], r["data"], r["title"], tmp_path / "o.pdf")
    png = pdf_to_png(pdf, tmp_path / "o.png", 1)
    svg = pdf_to_svg(pdf, tmp_path / "o.svg")
    assert png.read_bytes()[:4] == b"\x89PNG" and "<svg" in svg.read_text()[:500]


def test_outline_hierarchy_quality():
    r = outlines.generate([DOC], "jerarquico")
    assert r["quality"]["ok"], r["quality"]


@pytest.mark.parametrize("theme", list(presentations.THEMES))
def test_presentation_opens_and_is_balanced(theme, tmp_path):
    from pptx import Presentation
    r = presentations.generate([DOC], n_slides=10, theme=theme, out_dir=tmp_path)
    prs = Presentation(str(tmp_path / r["file_name"]))
    assert len(prs.slides) == len(r["slides"]) <= 10
    layouts = [s["layout"] for s in r["slides"]]
    assert layouts[0] == "cover" and layouts[-1] == "bibliography" and len(set(layouts)) >= 5
    names = {c["name"]: c["passed"] for c in r["quality"]["checks"]}
    assert names["El archivo se abre"] and names["Equilibrio de diapositivas"] and names["Títulos"]


@pytest.mark.parametrize("kind", list(documents.DOC_TYPES))
def test_documents(kind):
    r = documents.generate([DOC], kind)
    assert r["markdown"].startswith("#") or r["markdown"].startswith("# ")
    if kind in documents.INTEGRITY_TYPES:
        assert documents.WRITE_HERE in r["markdown"], "los trabajos evaluables deben dejar la redacción al estudiante"


def test_exports_open(tmp_path):
    import docx
    import pymupdf
    from studyai.exporters.documents import to_docx, to_pdf, to_xlsx, tables_from_md
    md = documents.generate([DOC], "guia_estudio")["markdown"] + "\n\n| A | B |\n|---|---|\n| 1 | 2 |\n"
    d = docx.Document(str(to_docx(md, tmp_path / "x.docx", "Guía")))
    assert any(p.style.name.startswith("Heading") for p in d.paragraphs) and d.tables
    with pymupdf.open(str(to_pdf(md, tmp_path / "x.pdf", "Guía"))) as pdf:
        assert "Conceptos clave" in pdf[0].get_text()
    from openpyxl import load_workbook
    assert load_workbook(to_xlsx(tables_from_md(md), tmp_path / "x.xlsx")).active["A1"].value == "A"
