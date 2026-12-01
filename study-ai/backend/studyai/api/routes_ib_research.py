"""IB Assistant y RESEARCH AI."""
from __future__ import annotations

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from ..db import get_db
from ..generators import ib, research
from .deps import docs_or_404, save_output

router = APIRouter()


class RubricIn(BaseModel):
    text: str = ""
    document_id: int | None = None


class ReviewIn(BaseModel):
    component: str
    text: str = ""
    document_id: int | None = None
    rubric_text: str = ""
    rubric_document_id: int | None = None
    language: str = "es"


class RQIn(BaseModel):
    topic: str = Field(min_length=2)
    subject: str = ""
    component: str = "ee"
    language: str = "es"


class CoherenceIn(BaseModel):
    question: str
    methodology: str
    conclusion: str


def _text(text: str, doc_id: int | None) -> str:
    if doc_id:
        return docs_or_404([doc_id])[0]["text"]
    if not text.strip():
        raise HTTPException(400, "Pega el texto o selecciona un documento.")
    return text


@router.get("/ib/reference")
def ib_reference():
    return ib.reference()


@router.post("/ib/rubric")
def ib_rubric(b: RubricIn):
    return ib.analyze_rubric(_text(b.text, b.document_id))


@router.post("/ib/review")
def ib_review(b: ReviewIn):
    text = _text(b.text, b.document_id)
    rubric = _text(b.rubric_text, b.rubric_document_id) if (b.rubric_text or b.rubric_document_id) else ""
    try:
        r = ib.review_draft(text, b.component, rubric, b.language)
    except ValueError as e:
        raise HTTPException(400, str(e)) from e
    r["id"] = save_output("ib", f"Revisión IB — {r['component']}", r, [b.document_id] if b.document_id else [], r["provider"], r["quality"])
    return r


@router.post("/ib/research-questions")
def ib_rq(b: RQIn):
    return ib.research_questions(b.topic, b.subject, b.component, b.language)


@router.post("/ib/evaluate-rq")
def ib_eval_rq(b: dict):
    return ib.evaluate_rq(str(b.get("question", "")))


@router.get("/ib/criteria/{component}")
def ib_criteria(component: str):
    try:
        return ib.criteria_explained(component)
    except ValueError as e:
        raise HTTPException(404, str(e)) from e


@router.post("/ib/coherence")
def ib_coherence(b: CoherenceIn):
    return ib.coherence_check(b.question, b.methodology, b.conclusion)


# ------------------------------------------------------------------ research
class SearchIn(BaseModel):
    query: str = Field(min_length=2)
    limit: int = Field(10, ge=1, le=25)
    year_from: int | None = None


class RefIn(BaseModel):
    item: dict
    project: str = "General"
    notes: str = ""


class ImportIn(BaseModel):
    text: str
    format: str = "bibtex"
    project: str = "General"


@router.post("/research/search")
def r_search(b: SearchIn):
    try:
        return {"results": research.search(b.query, b.limit, b.year_from)}
    except research.ResearchDisabled as e:
        raise HTTPException(403, str(e)) from e
    except Exception as e:  # noqa: BLE001
        raise HTTPException(502, f"No se pudo consultar la base de datos académica ({type(e).__name__}).") from e


@router.post("/research/verify-doi")
def r_verify(b: dict):
    try:
        return research.verify_doi(str(b.get("doi", "")))
    except research.ResearchDisabled as e:
        raise HTTPException(403, str(e)) from e


@router.post("/research/evaluate")
def r_evaluate(b: dict):
    return research.evaluate_source(b.get("item", {}))


@router.post("/research/cite")
def r_cite(b: dict):
    item, style = b.get("item", {}), b.get("style", "apa")
    try:
        return {"reference": research.cite(item, style), "in_text": research.in_text(item, style, str(b.get("page", "")))}
    except ValueError as e:
        raise HTTPException(400, str(e)) from e


@router.get("/research/references")
def r_refs(project: str | None = None):
    return get_db().query("SELECT * FROM refs" + (" WHERE project = ?" if project else "") + " ORDER BY id DESC",  # nosec B608 - fragmentos fijos, valor parametrizado
                          (project,) if project else ())


@router.post("/research/references")
def r_add(b: RefIn):
    if not str(b.item.get("title", "")).strip():
        raise HTTPException(400, "La referencia necesita al menos un título.")
    b.item.setdefault("_verified", False)
    return research.add_reference(b.item, b.project, b.notes)


@router.delete("/research/references/{rid}")
def r_del(rid: int):
    get_db().delete("refs", rid)
    return {"ok": True}


@router.post("/research/import")
def r_import(b: ImportIn):
    items = research.parse_bibtex(b.text) if b.format == "bibtex" else research.parse_ris(b.text)
    if not items:
        raise HTTPException(400, "No se han encontrado referencias en el texto.")
    return {"imported": [research.add_reference(i, b.project) for i in items]}


@router.get("/research/bibliography")
def r_bib(project: str | None = None, style: str = "apa"):
    return research.bibliography(project, style)


@router.post("/research/contrast")
def r_contrast(b: dict):
    docs = docs_or_404([int(x) for x in b.get("document_ids", [])])
    if len(docs) < 2:
        raise HTTPException(400, "Selecciona al menos dos fuentes.")
    return research.contrast_sources(docs)
