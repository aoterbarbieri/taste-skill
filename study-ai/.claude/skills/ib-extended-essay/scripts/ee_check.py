#!/usr/bin/env python3
"""Recuento de palabras del cuerpo de un EE y coherencia pregunta-conclusión. Solo biblioteca estándar."""
from __future__ import annotations

import json
import re
import sys

EXCLUDE_HEADINGS = re.compile(r"^\s*#*\s*(bibliograf[ií]a|references|works cited|obras citadas|anexos?|appendix|appendices|índice|contents|table of contents)\b", re.I | re.M)
STOP = set("de la el en y a los las del que se un una por con para es su al lo como más o pero sus le ya the of and to in is that for on with as by".split())


def body_text(text: str) -> str:
    m = EXCLUDE_HEADINGS.search(text)
    head = text
    # si "Índice" está al principio, salta hasta el siguiente título
    if m and m.start() < len(text) * 0.15 and re.match(r"\s*#*\s*(índice|contents|table of contents)", m.group(0), re.I):
        rest = text[m.end():]
        nxt = re.search(r"^\s*#+\s*\w", rest, re.M)
        head = rest[nxt.start():] if nxt else rest
        m = EXCLUDE_HEADINGS.search(head)
    return head[: m.start()] if m else head


def words(text: str) -> int:
    return len(re.findall(r"\b[\wÀ-ÿ'-]+\b", text))


def research_question(text: str) -> str | None:
    for m in re.finditer(r"¿?([^?\n]{15,300})\?", text[:8000]):
        q = m.group(1).strip()
        if re.search(r"(en qué medida|hasta qué punto|to what extent|how|cómo|why|por qué|which|cuál)", q, re.I):
            return q
    return None


def key_terms(s: str) -> set[str]:
    return {w.lower()[:6] for w in re.findall(r"[\wÀ-ÿ]+", s) if len(w) > 3 and w.lower() not in STOP}


def analyse(text: str, limit: int = 4000) -> dict:
    body = body_text(text)
    n = words(body)
    rq = research_question(body)
    paras = [p for p in body.split("\n\n") if p.strip()]
    conclusion = " ".join(paras[-2:]) if paras else ""
    m = re.search(r"^\s*#*\s*(conclusi[oó]n|conclusion)\b.*$", body, re.I | re.M)
    if m:
        conclusion = body[m.end():]
    overlap = None
    if rq:
        q = key_terms(rq)
        overlap = round(len(q & key_terms(conclusion)) / max(1, len(q)), 2)
    return {"body_words": n, "limit": limit, "over_limit": n > limit, "research_question": rq,
            "rq_terms_in_conclusion": overlap,
            "advice": ([f"Supera el límite en {n - limit} palabras."] if n > limit else []) +
                      (["No se detecta una pregunta de investigación explícita."] if not rq else []) +
                      (["La conclusión retoma pocos términos de la pregunta: respóndela explícitamente."] if overlap is not None and overlap < 0.4 else [])}


if __name__ == "__main__":
    print(json.dumps(analyse(open(sys.argv[1], encoding="utf-8").read()), ensure_ascii=False, indent=2))
