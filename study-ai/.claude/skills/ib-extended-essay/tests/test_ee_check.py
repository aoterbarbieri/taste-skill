import importlib.util
from pathlib import Path

spec = importlib.util.spec_from_file_location("m", Path(__file__).parents[1] / "scripts" / "ee_check.py")
m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)

EE = """# Introducción
¿En qué medida influyó la crisis económica en el estallido de la Revolución Francesa?
Texto del desarrollo con argumentos.

# Conclusión
La crisis económica influyó de manera decisiva en el estallido de la Revolución Francesa.

# Bibliografía
Autor, A. (2000). Libro con muchas palabras que no cuentan para el límite del ensayo.
"""


def test_body_excludes_bibliography_and_finds_rq():
    r = m.analyse(EE)
    assert r["research_question"].startswith("En qué medida")
    assert r["body_words"] < m.words(EE)
    assert r["rq_terms_in_conclusion"] >= 0.6 and not r["advice"]


def test_over_limit():
    r = m.analyse("palabra " * 50, limit=10)
    assert r["over_limit"] and any("límite" in a for a in r["advice"])
