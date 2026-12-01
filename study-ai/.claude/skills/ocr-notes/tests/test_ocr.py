import importlib.util
import shutil
from pathlib import Path

import pytest

pytest.importorskip("pytesseract")
pytestmark = pytest.mark.skipif(not shutil.which("tesseract"), reason="tesseract no instalado")
spec = importlib.util.spec_from_file_location("m", Path(__file__).parents[1] / "scripts" / "ocr.py")
m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)


def test_ocr_reads_text(tmp_path):
    from PIL import Image, ImageDraw, ImageFont
    img = Image.new("RGB", (1200, 200), "white")
    font = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 48) if Path("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf").exists() else None
    ImageDraw.Draw(img).text((40, 60), "La fotosintesis produce oxigeno", fill="black", font=font)
    p = tmp_path / "x.png"; img.save(p)
    r = m.run(str(p))
    assert "fotosintesis" in r["text"].lower() and r["mean_confidence"] > 60
