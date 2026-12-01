import importlib.util
from pathlib import Path

spec = importlib.util.spec_from_file_location("m", Path(__file__).parents[1] / "scripts" / "check_refs.py")
m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)


def test_checks():
    assert m.isbn_ok("978-0-306-40615-7") and not m.isbn_ok("978-0-306-40615-8") and m.isbn_ok("0-306-40615-2")
    p = m.check({"title": "Documento", "issued": {"date-parts": [[3020]]}, "DOI": "abc", "URL": "https://x.blogspot.com/a"})
    joined = " ".join(p)
    for s in ("genérico", "autor", "imposible", "DOI", "no es una fuente académica"):
        assert s in joined
    assert m.check({"title": "Real title", "author": [{"family": "A"}], "issued": {"date-parts": [[2001]]}}) == []
    assert m.title_match("The causes of the French Revolution", "Causes of the French revolution revisited")
