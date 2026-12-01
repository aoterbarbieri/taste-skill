import importlib.util
from pathlib import Path

spec = importlib.util.spec_from_file_location("m", Path(__file__).parents[1] / "scripts" / "merge_notes.py")
m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)


def test_merge_groups_and_dedupes():
    a = "# Causas\nLa crisis económica provocó descontento social. El pan subió de precio."
    b = "# causas\nLa crisis económica provocó un gran descontento social en Francia. La nobleza no pagaba impuestos."
    out = m.merge([("clase1", a), ("libro", b)])
    assert out.count("## ") == 1 and "clase1, libro" in out
    assert "gran descontento social en Francia" in out and "provocó descontento social." not in out
    assert "nobleza" in out and "pan subió" in out
