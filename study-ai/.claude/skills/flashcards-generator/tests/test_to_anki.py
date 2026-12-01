import importlib.util
from pathlib import Path

spec = importlib.util.spec_from_file_location("to_anki", Path(__file__).parents[1] / "scripts" / "to_anki.py")
m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)


def test_validate_and_rows():
    cards = [{"front": "¿Qué es X?", "back": "Una cosa.", "topic": "Tema 1", "source": "p. 1"},
             {"front": "¿Qué es X?", "back": "palabra " * 50, "topic": "Tema 1"}]
    probs = m.validate(cards)
    assert any("duplicada" in p for p in probs) and any("40 palabras" in p for p in probs) and any("sin fuente" in p for p in probs)
    rows = m.to_rows(cards[:1])
    assert rows[0][0] == "¿Qué es X?" and "Fuente: p. 1" in rows[0][1] and rows[0][2] == "Tema_1"
