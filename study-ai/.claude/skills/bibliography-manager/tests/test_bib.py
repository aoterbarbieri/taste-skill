import importlib.util
from pathlib import Path

spec = importlib.util.spec_from_file_location("m", Path(__file__).parents[1] / "scripts" / "bib.py")
m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)

# Referencias FICTICIAS para probar el flujo.
BIB = """@article{a,
  author = {Zapata, Luis},
  title = {Segundo},
  journal = {Revista},
  year = {2010},
  doi = {10.1/b}
}
@article{b,
  author = {Alonso, Marta},
  title = {Primero},
  journal = {Revista},
  year = {2011}
}
@article{c,
  author = {Zapata, Luis},
  title = {Segundo},
  year = {2010},
  doi = {10.1/B}
}
"""


def test_import_dedupe_sort():
    items = m.parse_bibtex(BIB)
    assert len(items) == 3 and len(m.dedupe(items)) == 2
    refs = m.bibliography(items, "apa")
    assert refs[0].startswith("Alonso, M.") and refs[1].startswith("Zapata, L.")


def test_ris():
    r = m.parse_ris("TY  - JOUR\nAU  - Doe, Jane\nTI  - T\nPY  - 2019\nER  - \n")
    assert r[0]["author"][0]["family"] == "Doe"
