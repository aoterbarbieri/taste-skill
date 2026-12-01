import importlib.util
from pathlib import Path

spec = importlib.util.spec_from_file_location("m", Path(__file__).parents[1] / "scripts" / "sm2.py")
m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)


def test_intervals_grow_and_reset():
    c = {"id": 1, "ease": 2.5, "repetitions": 0, "interval_days": 0, "lapses": 0}
    c = m.sm2(c, 5, 0); assert c["interval_days"] == 1
    c = m.sm2(c, 5, 0); assert c["interval_days"] == 6
    c = m.sm2(c, 4, 0); assert c["interval_days"] > 6
    c = m.sm2(c, 0, 0); assert c["interval_days"] == 1 and c["lapses"] == 1 and c["ease"] >= 1.3


def test_due_prioritises_lapses():
    cards = [{"id": 1, "due_at": 0, "lapses": 0}, {"id": 2, "due_at": 5, "lapses": 3}, {"id": 3, "due_at": 10**12}]
    assert [c["id"] for c in m.due(cards, now=100)] == [2, 1]
