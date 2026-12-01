import importlib.util
from pathlib import Path

spec = importlib.util.spec_from_file_location("m", Path(__file__).parents[1] / "scripts" / "table_tools.py")
m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)


def test_parse_check_safe():
    rows = m.parse_md_table("| A | B |\n|---|---|\n| 1 |  |\n| =SUM(1) | x |")
    assert rows == [["A", "B"], ["1", ""], ["=SUM(1)", "x"]]
    assert any("vacía" in w for w in m.check(rows))
    assert m.safe("=SUM(1)") == "'=SUM(1)"
