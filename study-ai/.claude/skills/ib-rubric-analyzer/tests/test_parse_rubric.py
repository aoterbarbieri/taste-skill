import importlib.util
from pathlib import Path

spec = importlib.util.spec_from_file_location("m", Path(__file__).parents[1] / "scripts" / "parse_rubric.py")
m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)


def test_parse():
    r = m.parse("Criterion A: Focus and method (6 marks)\n1-2 limited focus\n3-4 adequate\n5-6 The question is clearly stated and focused\n"
                "Criterio B: Conocimiento\n1–3 conocimiento limitado\n4–6 conocimiento excelente")
    assert [c["id"] for c in r["criteria"]] == ["A", "B"] and r["total"] == 12
    assert "focused" in r["criteria"][0]["key_terms"] and r["criteria"][1]["top_band"] == "conocimiento excelente"
