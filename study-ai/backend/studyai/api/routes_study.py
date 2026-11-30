"""Profesor particular, exámenes, tarjetas, repaso espaciado y progreso."""
from __future__ import annotations

import time

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from ..db import get_db
from ..generators import exams, tutor
from .deps import docs_or_404, get_output, save_output

router = APIRouter()


class AskIn(BaseModel):
    question: str = Field(min_length=1, max_length=8000)
    document_ids: list[int] = Field(default_factory=list)
    chat_id: int | None = None
    level: str = "intermedio"
    language: str = "es"


class ExamIn(BaseModel):
    document_ids: list[int]
    difficulty: str = "media"
    minutes: int = Field(30, ge=5, le=240)
    types: list[str] | None = None
    topic: str = ""
    count: int | None = Field(None, ge=1, le=100)
    subject_id: int | None = None
    language: str = "es"


class GradeIn(BaseModel):
    answers: dict[str, str]


class CardsIn(BaseModel):
    document_ids: list[int]
    deck: str = ""
    subject_id: int | None = None
    max_cards: int = Field(40, ge=1, le=200)


class CardIn(BaseModel):
    deck: str
    front: str
    back: str
    topic: str = ""
    subject_id: int | None = None


class ReviewIn(BaseModel):
    quality: int = Field(ge=0, le=5)


@router.post("/tutor/ask")
def ask(b: AskIn):
    if b.document_ids:
        docs_or_404(b.document_ids)
    return tutor.ask(b.chat_id, b.question, b.document_ids, b.level, b.language)


@router.get("/tutor/chats")
def chats():
    return get_db().query("SELECT * FROM chats ORDER BY id DESC LIMIT 100")


@router.get("/tutor/chats/{cid}")
def chat(cid: int):
    c = get_db().one("SELECT * FROM chats WHERE id = ?", (cid,))
    if not c:
        raise HTTPException(404, "Conversación no encontrada.")
    c["messages"] = get_db().query("SELECT * FROM messages WHERE chat_id = ? ORDER BY id", (cid,))
    return c


@router.delete("/tutor/chats/{cid}")
def delete_chat(cid: int):
    get_db().delete("chats", cid)
    return {"ok": True}


@router.post("/tutor/difficult")
def difficult(b: dict):
    return tutor.difficult_parts(docs_or_404([int(x) for x in b.get("document_ids", [])]))


@router.post("/exams")
def create_exam(b: ExamIn):
    docs = docs_or_404(b.document_ids)
    try:
        e = exams.build_exam(docs, b.difficulty, b.minutes, b.types, b.topic, b.language, b.count)
    except ValueError as err:
        raise HTTPException(400, str(err)) from err
    e["id"] = save_output("exam", e["title"], e, b.document_ids, e["provider"], {}, b.subject_id)
    public = dict(e)
    public["questions"] = [{k: v for k, v in q.items() if k not in ("answer", "explanation", "rubric")} for q in e["questions"]]
    return public


@router.post("/exams/{oid}/grade")
def grade(oid: int, b: GradeIn):
    o = get_output(oid)
    if o["kind"] != "exam":
        raise HTTPException(400, "Este resultado no es un examen.")
    return exams.grade_exam(o["content"], b.answers, o.get("subject_id"))


@router.post("/flashcards/generate")
def gen_cards(b: CardsIn):
    docs = docs_or_404(b.document_ids)
    cards = exams.make_flashcards(docs, b.max_cards)
    deck = b.deck or docs[0]["title"]
    now = time.time()
    for c in cards:
        get_db().insert("flashcards", {"deck": deck, "subject_id": b.subject_id, "topic": c.get("topic", ""), "front": c["front"],
                                       "back": c["back"], "source": c.get("source", ""), "due_at": now, "created_at": now})
    oid = save_output("flashcards", f"Tarjetas — {deck}", {"cards": cards, "deck": deck}, b.document_ids, "local", {}, b.subject_id)
    return {"deck": deck, "count": len(cards), "cards": cards, "id": oid}


@router.post("/flashcards")
def add_card(b: CardIn):
    now = time.time()
    cid = get_db().insert("flashcards", b.model_dump() | {"due_at": now, "created_at": now})
    return get_db().one("SELECT * FROM flashcards WHERE id = ?", (cid,))


@router.get("/flashcards")
def list_cards(deck: str | None = None, due_only: bool = False, limit: int = 200):
    sql, params = "SELECT * FROM flashcards", []
    conds = []
    if deck:
        conds.append("deck = ?"); params.append(deck)
    if due_only:
        conds.append("due_at <= ?"); params.append(time.time())
    if conds:
        sql += " WHERE " + " AND ".join(conds)
    return get_db().query(sql + " ORDER BY due_at LIMIT ?", (*params, min(limit, 1000)))


@router.get("/flashcards/decks")
def decks():
    return get_db().query("SELECT deck, COUNT(*) total, SUM(CASE WHEN due_at <= ? THEN 1 ELSE 0 END) due FROM flashcards GROUP BY deck",
                          (time.time(),))


@router.post("/flashcards/{cid}/review")
def review(cid: int, b: ReviewIn):
    c = get_db().one("SELECT * FROM flashcards WHERE id = ?", (cid,))
    if not c:
        raise HTTPException(404, "Tarjeta no encontrada.")
    upd = exams.sm2(c, b.quality)
    get_db().update("flashcards", cid, upd)
    get_db().insert("attempts", {"subject_id": c["subject_id"], "topic": c["topic"] or c["deck"], "question": c["front"][:300],
                                 "correct": int(b.quality >= 3), "score": b.quality / 5, "created_at": time.time()})
    return get_db().one("SELECT * FROM flashcards WHERE id = ?", (cid,))


@router.delete("/flashcards/{cid}")
def delete_card(cid: int):
    get_db().delete("flashcards", cid)
    return {"ok": True}


@router.get("/progress")
def progress(subject_id: int | None = None):
    p = exams.progress(subject_id)
    p["plan"] = exams.study_plan([t["topic"] for t in p["weak"]][:4])
    return p
