"""Utilidades compartidas por los generadores."""
from __future__ import annotations

import re

from ..documents.analyze import analyze, build_sections
from ..documents.textutils import content_tokens, sentences, stem

DEPTHS = ("basico", "intermedio", "avanzado")


def combined_analysis(docs: list[dict]) -> dict:
    """Análisis conjunto de varios documentos (sobre sus bloques)."""
    blocks = []
    for d in docs:
        blocks.extend(d.get("structure", {}).get("blocks", []))
    return analyze(blocks) if blocks else analyze([])


def all_sections(docs: list[dict]) -> list[dict]:
    out = []
    for d in docs:
        for s in build_sections(d.get("structure", {}).get("blocks", [])):
            s["doc"] = d["title"]
            s["prose"] = "\n".join(b["text"] for b in s["content"] if b["type"] != "table")
            out.append(s)
    return out


def source_text(docs: list[dict]) -> str:
    return "\n\n".join(d.get("text", "") for d in docs)


def key_concepts(analysis: dict, n: int = 12) -> list[str]:
    """Conceptos fundamentales, por orden de fiabilidad: términos definidos, expresiones de
    varias palabras, nombres propios compuestos y, por último, palabras sueltas frecuentes."""
    kws = analysis.get("keywords", [])
    tiers = [
        [d["term"] for d in analysis.get("definitions", [])][: max(2, n // 2)],
        [k["term"] for k in kws if " " in k["term"]],
        [x["name"] for x in analysis.get("names", []) if " " in x["name"] and not x["name"].split()[0] in ("La", "El", "Los", "Las")],
        [k["term"] for k in kws if " " not in k["term"] and k["count"] >= 2],
        [k["term"] for k in kws if " " not in k["term"]],
    ]
    out: list[str] = []
    for tier in tiers:
        for t in tier:
            if len(out) >= n:
                return out
            tl = t.lower()
            if not any(tl in o.lower() or o.lower() in tl for o in out):
                out.append(t)
    return out


def fit_phrase(sentence: str, max_words: int) -> str:
    """Para diapositivas: frase completa si es razonablemente corta; si no, la primera cláusula."""
    s = sentence.strip().rstrip(".")
    if len(s.split()) <= int(max_words * 1.5):
        return s
    return short_phrase(s, max_words)


def score_sentences(sents: list[str], analysis: dict) -> list[float]:
    kw = {}
    for i, k in enumerate(analysis.get("keywords", [])[:30]):
        for t in content_tokens(k["term"]):
            kw[stem(t)] = max(kw.get(stem(t), 0), 1.0 - i / 40)
    def_sents = {d["sentence"] for d in analysis.get("definitions", [])}
    date_sents = {e["event"] for e in analysis.get("timeline", [])}
    causal_sents = {c["sentence"] for c in analysis.get("causal", [])}
    scores = []
    for i, s in enumerate(sents):
        toks = [stem(t) for t in content_tokens(s)]
        if not toks:
            scores.append(0.0)
            continue
        sc = sum(kw.get(t, 0) for t in toks) / (len(toks) ** 0.5)
        if s in def_sents:
            sc += 1.5
        if s in date_sents:
            sc += 0.6
        if s in causal_sents:
            sc += 0.8
        if i == 0:
            sc += 0.4  # primera frase de un apartado suele ser la idea principal
        if len(toks) < 5:
            sc *= 0.5
        if len(s) > 400:
            sc *= 0.7
        scores.append(sc)
    return scores


def select_sentences(text: str, analysis: dict, max_words: int) -> list[str]:
    sents = sentences(text)
    if not sents:
        return []
    sc = score_sentences(sents, analysis)
    order = sorted(range(len(sents)), key=lambda i: sc[i], reverse=True)
    chosen, words = set(), 0
    for i in order:
        w = len(sents[i].split())
        if words + w > max_words and chosen:
            continue
        chosen.add(i)
        words += w
        if words >= max_words:
            break
    return [sents[i] for i in sorted(chosen)]


def short_phrase(sentence: str, max_words: int = 14) -> str:
    """Condensa una frase a una idea breve SIN añadir palabras (recorte por cláusulas)."""
    s = sentence.strip().rstrip(".")
    clauses = re.split(r"[;:]|,\s+(?:que|which|donde|where|aunque|pero|although)\s", s)
    best = clauses[0].strip()
    if len(best.split()) < 4 and len(clauses) > 1:
        best = s  # "Absolutismo: sistema..." → conserva la definición completa
    words = best.split()
    if len(words) > max_words:
        best = " ".join(words[:max_words]) + "…"
    return best[0].upper() + best[1:] if best else best


def words_for_length(length: str | int | None, source_words: int) -> int:
    if isinstance(length, int) or (isinstance(length, str) and length.isdigit()):
        return max(40, int(length))
    table = {"breve": 0.08, "intermedio": 0.2, "completo": 0.4}
    ratio = table.get(str(length or "intermedio"), 0.2)
    return int(min(max(source_words * ratio, 80), 4000))
