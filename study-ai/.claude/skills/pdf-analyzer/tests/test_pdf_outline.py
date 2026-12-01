import importlib.util
from pathlib import Path

import pytest

pymupdf = pytest.importorskip("pymupdf")
spec = importlib.util.spec_from_file_location("m", Path(__file__).parents[1] / "scripts" / "pdf_outline.py")
m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)


def test_headings_by_size(tmp_path):
    doc = pymupdf.open()
    p = doc.new_page()
    p.insert_text((50, 80), "Tema principal", fontsize=24)
    p.insert_text((50, 130), "Apartado uno", fontsize=16)
    for i in range(10):
        p.insert_text((50, 170 + 15 * i), "Texto normal del cuerpo del documento con varias palabras.", fontsize=10)
    doc.new_page()  # página vacía → escaneada
    f = tmp_path / "t.pdf"; doc.save(str(f))
    r = m.analyse(str(f))
    assert r["headings"][0] == {"level": 1, "text": "Tema principal", "page": 1}
    assert r["headings"][1]["level"] == 2 and r["scanned_pages"] == [2]
