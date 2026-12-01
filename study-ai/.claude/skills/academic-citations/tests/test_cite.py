import importlib.util
from pathlib import Path

spec = importlib.util.spec_from_file_location("m", Path(__file__).parents[1] / "scripts" / "cite.py")
m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)

# Referencia FICTICIA usada únicamente para comprobar el formato.
ITEM = {"title": "Example title", "author": [{"family": "García", "given": "Ana María"}, {"family": "Smith", "given": "John"}],
        "issued": {"date-parts": [[2020]]}, "container-title": "Example Journal", "volume": "12", "issue": "3", "page": "10-20",
        "DOI": "10.1234/example"}


def test_styles():
    assert m.cite(ITEM, "apa") == "García, A. M., & Smith, J. (2020). Example title. *Example Journal*, *12*(3), 10-20. https://doi.org/10.1234/example"
    assert m.cite(ITEM, "mla").startswith('García, Ana María, and John Smith. "Example title."')
    assert "2020. \"Example title.\" *Example Journal* 12 (3): 10-20." in m.cite(ITEM, "chicago")
    assert m.cite(ITEM, "harvard").startswith("García, A. M. and Smith, J. (2020) 'Example title',")


def test_missing_year():
    assert "(s. f.)" in m.cite({"title": "Sin fecha"}, "apa")
