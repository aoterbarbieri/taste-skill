import importlib.util
from pathlib import Path

spec = importlib.util.spec_from_file_location("m", Path(__file__).parents[1] / "scripts" / "gaps.py")
m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)


def test_classify():
    rows = [{"topic": "A", "correct": "1", "score": "1", "date": d} for d in ("1", "2", "3")] + \
           [{"topic": "B", "correct": "0", "score": "0", "date": d} for d in ("1", "2", "3")] + \
           [{"topic": "C", "correct": "1", "score": "1", "date": "1"}]
    res = {r["topic"]: r["status"] for r in m.classify(rows)}
    assert res == {"A": "dominado", "B": "necesita refuerzo", "C": "en progreso (pocos datos)"}
    assert m.classify(rows)[0]["topic"] == "B"
