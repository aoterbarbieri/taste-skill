"""Profesor particular: responde con los documentos del estudiante y cita documento y apartado."""
from __future__ import annotations

import re
import time

from ..ai import engine
from ..db import get_db
from ..documents.service import load_docs, retrieve
from ..documents.textutils import norm
from .common import combined_analysis

LEVELS = {
    "basico": "NIVEL BÁSICO: explica con palabras sencillas, frases cortas, una analogía cotidiana y un ejemplo. Evita tecnicismos o defínelos.",
    "intermedio": "NIVEL INTERMEDIO: usa el vocabulario de la asignatura, explica paso a paso y añade un ejemplo de los apuntes.",
    "avanzado": "NIVEL AVANZADO: rigor propio de IB HL; matiza, relaciona con otros conceptos y asignaturas, señala debates y limitaciones.",
}
TUTOR_RULES = """Actúas como profesor particular.
- Responde a partir del MATERIAL; cita cada afirmación extraída con [n], siendo n el número del fragmento.
- Si la respuesta no está en el material, dilo claramente y, si añades conocimiento general, márcalo con [EXPLICACIÓN] y sugiere verificarlo.
- En problemas de matemáticas o ciencias, resuelve paso a paso, justificando cada paso.
- Señala qué partes pueden resultar difíciles y por qué.
- Si es útil, relaciona el concepto con otras asignaturas (TOK, Historia, Ciencias...).
- Termina con una pregunta corta para comprobar la comprensión (recuperación activa).
- No hagas los trabajos evaluables del estudiante: guía, explica y da ejemplos parciales."""


def _offline_answer(question: str, chunks, docs, level: str) -> str:
    an = combined_analysis(docs)
    q = norm(question)
    parts = []
    m = re.search(r"(?:que|qué|what)\s+(?:es|son|significa|is|are|means)\s+(?:el|la|los|las|un|una|the|a)?\s*([\wáéíóúñ\s\-]{3,60})\??", question, re.I)
    if m:
        term = norm(m.group(1).strip(" ?"))
        for d in an.get("definitions", []):
            if norm(d["term"]) in term or term in norm(d["term"]):
                parts.append(f"**{d['term']}**: {d['definition']}  _(fuente: {d['loc'] or d['section']})_")
                break
    if chunks:
        parts.append("Esto es lo que dicen tus apuntes sobre tu pregunta:")
        for i, c in enumerate(chunks[:4], 1):
            parts.append(f"> {c.text[:600]} [{i}]")
    else:
        parts.append("No he encontrado información sobre esto en los documentos seleccionados.")
    rel = [c for c in an.get("causal", []) if any(w in norm(c["sentence"]) for w in q.split() if len(w) > 4)]
    if rel:
        parts.append("Relaciones causa-efecto relacionadas:")
        parts += [f"- {r['cause']} → {r['effect']}" for r in rel[:3]]
    parts.append("")
    parts.append("_Modo sin IA: te muestro los fragmentos exactos de tus apuntes. Para explicaciones redactadas y adaptadas "
                 f"al nivel {level}, configura un proveedor de IA en Ajustes._")
    if chunks:
        parts.append("\n**Comprueba tu comprensión:** intenta explicar con tus palabras el primer fragmento sin mirarlo.")
    return "\n\n".join(parts)


def ask(chat_id: int | None, question: str, document_ids: list[int], level: str = "intermedio", language: str = "es") -> dict:
    db = get_db()
    now = time.time()
    if chat_id is None:
        chat_id = db.insert("chats", {"title": question[:80], "level": level, "document_ids": document_ids, "created_at": now})
    history_rows = db.query("SELECT role, content FROM messages WHERE chat_id = ? ORDER BY id DESC LIMIT 10", (chat_id,))[::-1]
    docs = load_docs(document_ids) if document_ids else []
    chunks = retrieve(docs, question, k=8) if docs else []
    citations = [c.cite() | {"n": i} for i, c in enumerate(chunks, 1)]
    excerpt_docs = [{"title": f"[{i}] {c.doc_title} — {c.section} ({c.loc})", "text": c.text} for i, c in enumerate(chunks, 1)]
    ai = engine.run(
        task_instructions=TUTOR_RULES + "\n" + LEVELS.get(level, LEVELS["intermedio"]),
        user_prompt=question, docs=excerpt_docs, skill="concept-explainer", language=language,
        history=[{"role": r["role"], "content": r["content"]} for r in history_rows], max_tokens=6000)
    if ai:
        answer, res = ai
        provider = f"{res.provider}:{res.model}"
    else:
        answer, provider = _offline_answer(question, chunks, docs, level), "offline"
    used = sorted({int(n) for n in re.findall(r"\[(\d+)\]", answer) if 0 < int(n) <= len(citations)})
    cits = [c for c in citations if c["n"] in used] or citations[:3]
    db.insert("messages", {"chat_id": chat_id, "role": "user", "content": question, "citations": [], "created_at": now})
    db.insert("messages", {"chat_id": chat_id, "role": "assistant", "content": answer, "citations": cits, "created_at": time.time()})
    db.log("tutor", question[:120], "chat", chat_id)
    return {"chat_id": chat_id, "answer": answer, "citations": cits, "provider": provider, "level": level}


def difficult_parts(docs: list[dict]) -> list[dict]:
    """Detecta apartados potencialmente difíciles (densidad de términos, fórmulas, frases largas)."""
    from .common import all_sections
    from ..documents.textutils import sentences
    an = combined_analysis(docs)
    defs = {norm(d["term"]) for d in an.get("definitions", [])}
    out = []
    for s in all_sections(docs):
        sents = sentences(s["prose"])
        if not sents:
            continue
        avg_len = sum(len(x.split()) for x in sents) / len(sents)
        n_form = sum(1 for f in an.get("formulas", []) if f["section"] == s["title"])
        n_terms = sum(1 for d in defs if d in norm(s["prose"]))
        score = avg_len / 18 + n_form * 0.8 + n_terms * 0.5
        reasons = []
        if avg_len > 25:
            reasons.append("frases largas y densas")
        if n_form:
            reasons.append(f"{n_form} fórmula(s)")
        if n_terms >= 2:
            reasons.append(f"{n_terms} términos técnicos")
        if reasons:
            out.append({"section": s["title"], "score": round(score, 2), "reasons": reasons})
    return sorted(out, key=lambda x: -x["score"])[:8]
