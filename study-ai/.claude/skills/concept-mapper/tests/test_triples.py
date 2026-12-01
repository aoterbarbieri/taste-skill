import importlib.util
from pathlib import Path

spec = importlib.util.spec_from_file_location("m", Path(__file__).parents[1] / "scripts" / "triples_to_mermaid.py")
m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)


def test_mermaid_reuses_ids_and_validates():
    t = m.parse("Revolución\tse inspira en\tIlustración\nIlustración\tcritica\tabsolutismo\nRevolución\t\tcrisis\nA\tes\tA\n")
    out = m.to_mermaid(t)
    assert out.count('["Ilustración"]') == 2 and "c2" in out
    w = m.check(t)
    assert any("sin palabra" in x for x in w) and any("consigo mismo" in x for x in w)
