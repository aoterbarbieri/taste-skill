import pytest

from studyai.generators import ib, research

RUBRIC = """Criterion A: Focus and method (6 marks)
1-2 The topic is stated
3-4 The topic is communicated
5-6 The research question is clearly stated and focused
Criterion B: Knowledge and understanding (6 marks)
1-2 Limited knowledge
5-6 Excellent knowledge and understanding"""

DRAFT = """¿En qué medida la crisis económica provocó la Revolución Francesa en 1789?
El 80% de la población pasaba hambre. Los estudios muestran que el precio del pan subió.
En conclusión, el clima fue importante."""


def test_rubric_is_read_literally():
    r = ib.analyze_rubric(RUBRIC)
    assert [c["id"] for c in r["criteria"]] == ["A", "B"] and r["total"] == 12
    assert "clearly stated" in r["criteria"][0]["what_top_band_requires"]


def test_draft_review_offline_is_objective_and_justified():
    r = ib.review_draft(DRAFT, "ee")
    titles = [o["title"] for o in r["automatic_checks"]["observations"]]
    assert "Afirmación que necesita referencia" in titles
    assert "Conclusión poco conectada con la pregunta" in titles
    assert all(o["type"] in ("error_objetivo", "recomendacion") and o["justification"] for o in r["automatic_checks"]["observations"])
    assert "No es una calificación oficial" in r["disclaimer"]


def test_reference_data_is_flagged():
    ref = ib.reference()
    assert "verifica" in ref["_aviso"].lower()
    assert all("confidence" in c for c in ref["components"].values())


def test_rq_checks_and_templates():
    assert all(c["ok"] for c in ib.evaluate_rq("¿En qué medida la crisis económica provocó la Revolución Francesa en 1789?"))
    r = ib.research_questions("la deforestación en el Amazonas", "Geografía")
    assert len(r["questions"]) == 5 and r["provider"] == "offline"


ITEM = {"title": "Example article title", "author": [{"family": "García", "given": "Ana María"}, {"family": "Smith", "given": "John"}],
        "issued": {"date-parts": [[2020]]}, "container-title": "Example Journal", "volume": "12", "issue": "3", "page": "10-20",
        "DOI": "10.1234/example"}  # referencia FICTICIA solo para probar el formato


def test_citation_styles():
    assert research.cite(ITEM, "apa").startswith("García, A. M., & Smith, J. (2020). Example article title. *Example Journal*, *12*(3), 10-20.")
    assert "vol. 12, no. 3, 2020, pp. 10-20" in research.cite(ITEM, "mla")
    assert research.cite(ITEM, "chicago").startswith("García, Ana María, and John Smith. 2020.")
    assert "Available at: https://doi.org/10.1234/example" in research.cite(ITEM, "harvard")
    assert research.in_text(ITEM, "apa", "4") == "(García & Smith, 2020, p. 4)"


def test_import_bibtex_and_ris():
    b = research.parse_bibtex("@book{k,\n author = {Pérez, Luis},\n title = {Un libro},\n publisher = {Ed},\n year = {2001}\n}")
    assert b[0]["author"][0]["family"] == "Pérez" and b[0]["_verified"] is False
    r = research.parse_ris("TY  - JOUR\nAU  - Doe, Jane\nTI  - Título\nPY  - 2019\nDO  - 10.1/x\nER  - \n")
    assert r[0]["DOI"] == "10.1/x"


def test_external_search_disabled_by_default():
    with pytest.raises(research.ResearchDisabled):
        research.search("photosynthesis")


def test_search_uses_real_metadata_only(monkeypatch):
    from studyai import config
    monkeypatch.setenv("STUDYAI_ALLOW_EXTERNAL_RESEARCH", "true")
    config.reset_settings()
    fake = {"results": [{"title": "Real paper", "authorships": [{"author": {"display_name": "Marie Curie"}}],
                         "publication_year": 2015, "doi": "https://doi.org/10.5555/abc", "type": "article",
                         "primary_location": {"source": {"display_name": "Nature"}}, "cited_by_count": 50}]}
    calls = []
    monkeypatch.setattr(research, "_http_get", lambda url: calls.append(url) or fake)
    res = research.search("radioactivity")
    assert res[0]["DOI"] == "10.5555/abc" and res[0]["_verified"] and res[0]["evaluation"]["reliability"] in ("alta", "media")
    assert "radioactivity" in calls[0] and "api.openalex.org" in calls[0]
    monkeypatch.setenv("STUDYAI_ALLOW_EXTERNAL_RESEARCH", "false")
    config.reset_settings()


def test_weak_sources_flagged():
    ev = research.evaluate_source({"title": "x", "URL": "https://www.rincondelvago.com/x"})
    assert ev["reliability"] == "baja" and any("no es una fuente académica" in l for l in ev["limitations"])
    assert research.classify_primary({"title": "Carta de Colón a los Reyes"}) == "primaria"
