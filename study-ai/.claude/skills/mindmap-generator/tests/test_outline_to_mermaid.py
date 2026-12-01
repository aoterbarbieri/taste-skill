import importlib.util
from pathlib import Path

spec = importlib.util.spec_from_file_location("m", Path(__file__).parents[1] / "scripts" / "outline_to_mermaid.py")
m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)

SRC = "Revolución (1789)\n  Causas\n    crisis [económica]\n  Desarrollo\n  Consecuencias\n  Legado\n"


def test_mermaid_and_escaping():
    items = m.parse(SRC)
    out = m.to_mermaid(items)
    assert out.startswith("mindmap\n  root((Revolución 1789))")
    assert "crisis económica" in out and "[" not in out.split("\n", 2)[2]
    assert m.check(items) == []


def test_warnings():
    assert any("ramas" in w for w in m.check(m.parse("Tema\n  A\n")))
