import importlib.util
from pathlib import Path

spec = importlib.util.spec_from_file_location("m", Path(__file__).parents[1] / "scripts" / "check_latex.py")
m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)


def test_ok_and_errors():
    assert m.check(r"$E_k = \frac{1}{2} m v^2$") == []
    assert m.check(r"$$\begin{aligned} a &= b \\ c &= d \end{aligned}$$") == []
    assert any("llave" in e for e in m.check(r"\frac{1}{2 m v^2"))
    assert any("impar" in e for e in m.check(r"$x^2"))
    assert any("dos argumentos" in e for e in m.check(r"$\frac{1}$"))
    assert any("Entorno" in e for e in m.check(r"\begin{pmatrix} 1 \\ 2"))
    assert any("left" in e for e in m.check(r"\left( x"))
