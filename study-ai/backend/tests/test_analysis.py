from conftest import SAMPLE_MD, make_doc

from studyai.documents.analyze import analyze, compare, merge


def test_analysis_extracts_everything():
    a = analyze(make_doc(SAMPLE_MD)["structure"]["blocks"])
    terms = [d["term"] for d in a["definitions"]]
    assert "Ilustración" in terms and "Absolutismo" in terms
    years = [e["year"] for e in a["timeline"]]
    assert years == sorted(years) and 1789 in years and 1799 in years
    assert any("crisis económica" in c["cause"].lower() for c in a["causal"])
    names = [n["name"] for n in a["names"]]
    assert "Luis XVI" in names and "Napoleón Bonaparte" in names
    assert a["tables"] == 1 and a["stats"]["words"] > 100


def test_formulas_and_repetition():
    a = analyze(make_doc("# Física\nLa velocidad es v = d / t y la fuerza F = m · a.\n\n"
                         "La energía se conserva en un sistema aislado siempre.\n\n"
                         "La energía se conserva en un sistema aislado siempre y cuando no actúen fuerzas externas.")["structure"]["blocks"])
    assert {"v = d / t", "F = m · a"} <= {f["formula"] for f in a["formulas"]}
    assert a["repeated"], "debe detectar información repetida"


def test_compare_and_merge():
    d1 = make_doc("# Tema\n## Definiciones\nEl átomo es la unidad básica de la materia.\n## Historia\nDalton propuso su modelo en 1808.", "A", 1)
    d2 = make_doc("# Tema\n## Definiciones\nEl átomo es una partícula formada por protones, neutrones y electrones.\n## Modelos\nBohr propuso su modelo en 1913.", "B", 2)
    for d in (d1, d2):
        d["analysis"] = analyze(d["structure"]["blocks"])
    c = compare([d1, d2])
    assert any(x["term"] == "átomo" for x in c["possible_conflicts"])
    m = merge([{"title": d["title"], "blocks": d["structure"]["blocks"]} for d in (d1, d2)])
    assert m["markdown"].count("## Definiciones") == 1 or m["markdown"].count("### Definiciones") == 1
    assert "1808" in m["markdown"] and "1913" in m["markdown"]
