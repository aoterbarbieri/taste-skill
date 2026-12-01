import importlib.util
from pathlib import Path

spec = importlib.util.spec_from_file_location("m", Path(__file__).parents[1] / "scripts" / "groundedness.py")
m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)

SRC = "La Ilustración es el movimiento intelectual que defendía la razón frente a la tradición."


def test_supported_and_hallucinated():
    good = m.score("- La Ilustración defendía la razón frente a la tradición.", SRC)
    assert good["ratio"] == 1.0
    bad = m.score("- La Ilustración fue inventada por astronautas marcianos en 1650.", SRC)
    assert bad["ratio"] == 0.0 and bad["review"]
    marked = m.score("- [EXPLICACIÓN] Surgió en el siglo XVIII en varios países europeos.", SRC)
    assert marked["total"] == 0
