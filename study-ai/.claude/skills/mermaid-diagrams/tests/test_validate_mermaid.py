import importlib.util
from pathlib import Path

spec = importlib.util.spec_from_file_location("m", Path(__file__).parents[1] / "scripts" / "validate_mermaid.py")
m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)


def test_valid_and_invalid():
    assert m.validate('flowchart LR\n  a["Crisis (1788)"] -->|provoca| b["Descontento"]') == []
    errs = m.validate("flowchart LR\n  a[Crisis (1788) --> b\n  mi nodo --> c")
    assert any("desequilibrados" in e for e in errs) and any("ID con espacios" in e for e in errs)
    assert m.validate("mindmap\n  root((A))\n    B\n  root2((C))")
    assert m.validate("diagrama raro")
    assert m.validate("timeline\n  title T\n  1789 : Bastilla") == []
