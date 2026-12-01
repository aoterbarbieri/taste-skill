"""Análisis documental determinista (funciona sin ningún modelo de IA).

Todo lo que produce este módulo es EXTRACTIVO: cada concepto, definición, fecha
o relación procede literalmente del documento y lleva su ubicación. Por eso
sirve también como base verificable para los generadores que usan IA.
"""
from __future__ import annotations

import re
from collections import Counter, defaultdict
from typing import Any

from .textutils import (STOP, content_tokens, detect_language, jaccard, norm, sentences, shingles, stem)


# ---------------------------------------------------------------- estructura
def build_sections(blocks: list[dict]) -> list[dict]:
    """Convierte la lista plana de bloques en secciones con jerarquía."""
    sections: list[dict] = []
    current = {"title": "Introducción", "level": 1, "loc": "", "content": []}
    for b in blocks:
        if b["type"] == "heading":
            if current["content"] or current["title"] != "Introducción":
                sections.append(current)
            current = {"title": b["text"], "level": b.get("level", 1), "loc": b.get("loc", ""), "content": []}
        else:
            current["content"].append(b)
            if not current["loc"]:
                current["loc"] = b.get("loc", "")
    if current["content"] or current["title"] != "Introducción":
        sections.append(current)
    for s in sections:
        s["text"] = "\n".join(c["text"] for c in s["content"])
    return sections


def section_tree(sections: list[dict]) -> list[dict]:
    """Árbol de títulos (para esquemas jerárquicos)."""
    root: dict[str, Any] = {"title": "root", "level": 0, "children": []}
    stack = [root]
    for s in sections:
        node = {"title": s["title"], "level": s["level"], "loc": s["loc"], "children": []}
        while stack and stack[-1]["level"] >= s["level"]:
            stack.pop()
        (stack[-1] if stack else root)["children"].append(node)
        stack.append(node)
    return root["children"]


# ---------------------------------------------------------------- conceptos clave
GENERIC_HEADINGS = {norm(w) for w in """introducción introduccion conclusión conclusion conclusiones causas consecuencias
desarrollo resumen tema unidad capítulo capitulo apartado índice indice anexo bibliografía bibliografia
ejercicios actividades notas apuntes contexto definición definiciones ejemplo ejemplos características
caracteristicas introduction summary chapter conclusion causes consequences development notes""".split()}


def keywords(text: str, k: int = 25, extra_boost: set[str] | None = None) -> list[dict]:
    raw = [w for w in re.findall(r"[A-Za-zÁÉÍÓÚÜÑáéíóúüñ][A-Za-zÁÉÍÓÚÜÑáéíóúüñ\-']+", text)
           if norm(w) not in STOP and len(w) > 2]
    toks = [norm(w) for w in raw]
    if not toks:
        return []
    uni = Counter(stem(t) for t in toks)
    surface: dict[str, Counter] = defaultdict(Counter)
    for w, t in zip(raw, toks):
        surface[stem(t)][w.lower()] += 1
    bi: Counter = Counter()
    words = [w for w in re.findall(r"[A-Za-zÁÉÍÓÚÜÑáéíóúüñ\-]+", text)]
    for a, b in zip(words, words[1:]):
        na, nb = norm(a), norm(b)
        if na not in STOP and nb not in STOP and len(na) > 2 and len(nb) > 2:
            bi[f"{a.lower()} {b.lower()}"] += 1
    n = len(toks)
    scored = []
    for st, c in uni.items():
        if c < 2 and n > 200:
            continue
        word = surface[st].most_common(1)[0][0]
        score = c * (1 + min(len(word), 12) / 12)
        if extra_boost and st in extra_boost:
            score *= 2.0
        scored.append((word, score, c))
    for phrase, c in bi.items():
        if c >= 2:
            scored.append((phrase, c * 2.6, c))
    scored.sort(key=lambda x: x[1], reverse=True)
    top_phrases = [w for w, _, _ in scored if " " in w][:15]
    out, seen = [], set()
    for word, score, c in scored:
        if word in seen or norm(word) in GENERIC_HEADINGS:
            continue
        if " " not in word and any(word in p.split() for p in top_phrases) and uni.get(stem(norm(word)), 0) <= max(
                (bi.get(p, 0) for p in top_phrases if word in p.split()), default=0) + 1:
            continue  # "francesa" ya está dentro de "revolución francesa"
        seen.add(word)
        out.append({"term": word, "score": round(score, 2), "count": c})
        if len(out) >= k:
            break
    return out


# ---------------------------------------------------------------- definiciones
DEF_PATTERNS = [
    re.compile(r"^(?P<term>[A-ZÁÉÍÓÚÑ][\wáéíóúüñ\- ]{2,60}?)\s*[:–—]\s+(?P<def>.{15,})$"),
    re.compile(r"^(?:El|La|Los|Las|Un|Una)?\s*(?P<term>[\wáéíóúüñÁÉÍÓÚÑ\- ]{3,60}?)\s+(?:es|son|era|eran)\s+(?:el|la|los|las|un|una|aquel|aquella|aquello)\s+(?P<def>.{15,})$", re.I),
    re.compile(r"^(?:Se\s+(?:denomina|llama|conoce\s+como|define\s+como))\s+(?P<term>[\wáéíóúüñÁÉÍÓÚÑ\- ]{3,60}?)\s+(?:a|al)\s+(?P<def>.{15,})$", re.I),
    re.compile(r"^(?P<term>[\wáéíóúüñÁÉÍÓÚÑ\- ]{3,60}?)\s+(?:se\s+define\s+como|consiste\s+en|se\s+refiere\s+a|significa)\s+(?P<def>.{15,})$", re.I),
    re.compile(r"^(?:The|A|An)?\s*(?P<term>[\w\- ]{3,60}?)\s+(?:is|are)\s+(?:the|a|an)\s+(?P<def>.{15,})$", re.I),
    re.compile(r"^(?P<term>[\w\- ]{3,60}?)\s+(?:is\s+defined\s+as|refers\s+to|means)\s+(?P<def>.{15,})$", re.I),
]


def definitions(sections: list[dict], limit: int = 60) -> list[dict]:
    out, seen = [], set()
    for sec in sections:
        for block in sec["content"]:
            for s in sentences(block["text"]) or [block["text"]]:
                s = s.strip()
                for pat in DEF_PATTERNS:
                    m = pat.match(s)
                    if not m:
                        continue
                    term = m.group("term").strip(" ,;")
                    if len(term.split()) > 7 or norm(term) in STOP or term.lower().startswith(("esto", "este", "it ", "this")):
                        continue
                    key = norm(term)
                    if key in seen:
                        break
                    seen.add(key)
                    out.append({"term": term[0].upper() + term[1:], "definition": m.group("def").strip(),
                                "sentence": s, "section": sec["title"], "loc": block.get("loc") or sec["loc"]})
                    break
                if len(out) >= limit:
                    return out
    return out


# ---------------------------------------------------------------- fechas y acontecimientos
MONTHS = "enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|setiembre|octubre|noviembre|diciembre|january|february|march|april|may|june|july|august|september|october|november|december"
DATE_RE = re.compile(
    rf"\b(?:(\d{{1,2}})\s+(?:de\s+)?({MONTHS})\s+(?:de\s+)?(\d{{3,4}})|({MONTHS})\s+(?:de\s+)?(\d{{3,4}})|"
    rf"(?:en|in|desde|hasta|año|year|hacia|c\.)?\s*\b(1\d{{3}}|20\d{{2}}|[1-9]\d{{2}})\b(?:\s*(a\.?\s?C\.?|BC|BCE|d\.?\s?C\.?|AD))?|"
    rf"siglo\s+([IVXLC]+)(?:\s*(a\.?\s?C\.?))?|(\d{{1,2}})(?:st|nd|rd|th)\s+century)",
    re.I)
ROMAN = {"I": 1, "V": 5, "X": 10, "L": 50, "C": 100}


def _roman(s: str) -> int:
    total, prev = 0, 0
    for ch in reversed(s.upper()):
        v = ROMAN.get(ch, 0)
        total = total - v if v < prev else total + v
        prev = max(prev, v)
    return total


def dates_and_events(sections: list[dict], limit: int = 80) -> list[dict]:
    events = []
    for sec in sections:
        for block in sec["content"]:
            for s in sentences(block["text"]):
                for m in DATE_RE.finditer(s):
                    raw = m.group(0).strip()
                    year = None
                    if m.group(3):
                        year = int(m.group(3))
                    elif m.group(5):
                        year = int(m.group(5))
                    elif m.group(6):
                        year = int(m.group(6))
                        if m.group(7) and m.group(7).lower().replace(" ", "").startswith(("a.c", "ac", "bc")):
                            year = -year
                        # evita confundir cantidades con años: exige contexto temporal para 3 cifras
                        if year < 1000 and year > 0 and not re.search(r"(en|in|año|year|hacia|c\.|siglo|desde|hasta)\s*$", s[:m.start(6)].lower()[-12:]) and not m.group(7):
                            continue
                        if re.match(r"\d+\s*(%|km|kg|m\b|€|\$|personas|habitantes|millones)", s[m.end():m.end() + 14].strip()):
                            continue
                    elif m.group(8):
                        c = _roman(m.group(8))
                        year = (c - 1) * 100 + 1
                        if m.group(9):
                            year = -c * 100
                    elif m.group(10):
                        year = (int(m.group(10)) - 1) * 100 + 1
                    if year is None:
                        continue
                    events.append({"date": raw, "year": year, "event": s.strip(), "section": sec["title"],
                                   "loc": block.get("loc") or sec["loc"]})
                    break
            if len(events) >= limit:
                break
    events.sort(key=lambda e: e["year"])
    # elimina duplicados de la misma frase
    seen, out = set(), []
    for e in events:
        if e["event"] not in seen:
            seen.add(e["event"])
            out.append(e)
    return out


# ---------------------------------------------------------------- nombres propios
NAME_RE = re.compile(r"\b([A-ZÁÉÍÓÚÑ][a-záéíóúüñ]+(?:\s+(?:(?:de|del|la|von|van|of|the)\s+)?[A-ZÁÉÍÓÚÑ][a-záéíóúüñ]+){0,3}(?:\s+[IVX]{1,5}\b)?)")


def proper_names(text: str, limit: int = 40) -> list[dict]:
    c: Counter = Counter()
    for s in sentences(text):
        for m in NAME_RE.finditer(s):
            name = m.group(1).strip()
            if m.start() == 0 and " " not in name:
                continue  # una sola palabra al inicio de frase: probablemente no es nombre propio
            if norm(name) in STOP or len(name) < 3:
                continue
            c[name] += 1
    return [{"name": n, "count": k} for n, k in c.most_common(limit)]


# ---------------------------------------------------------------- fórmulas
_MATH_TOKEN = r"(?:\d+(?:[.,]\d+)?|[A-Za-zα-ωΔΣπλμρθω](?:_\w+|\d)?(?![A-Za-záéíóúñ])|[+\-*/^()·×÷√²³]|\\\w+)"
FORMULA_RE = re.compile(r"(\$[^$]{2,200}\$|\\\(.+?\\\)|\\\[.+?\\\]|"
                        r"(?<![\w])[A-Za-zΔΣπλμρθωα-ω]\w{0,3}(?:\s*\([^)]{0,10}\))?\s*=\s*" + _MATH_TOKEN + r"(?:\s*" + _MATH_TOKEN + r")*)")


def formulas(sections: list[dict], limit: int = 60) -> list[dict]:
    out, seen = [], set()
    for sec in sections:
        for block in sec["content"]:
            for m in FORMULA_RE.finditer(block["text"]):
                f = m.group(0).strip()
                while re.search(r"\s[yoe]$", f) and not re.search(r"[+\-*/^·×÷=]\s*[yoe]$", f):
                    f = f[:-2].rstrip()  # quita conjunciones finales ("... = d / t y")
                if not re.search(r"[=^/*+\-√∑∫·×÷²³]|\\", f) or len(f) < 3:
                    continue
                if re.match(r"^[A-Za-z]+\s*=\s*[A-Za-záéíóú ]+$", f) and len(f.split()) > 6:
                    continue  # prosa con un "=" suelto
                if f in seen:
                    continue
                seen.add(f)
                out.append({"formula": f, "section": sec["title"], "loc": block.get("loc") or sec["loc"]})
                if len(out) >= limit:
                    return out
    return out


# ---------------------------------------------------------------- relaciones
CAUSAL = re.compile(
    r"(?P<a>.{8,160}?)\s*(?:,\s*)?(?:provoc[óoa]|caus[óoa]|origin[óoa]|desencaden[óoa]|dio lugar a|da lugar a|"
    r"llev[óo] a|condujo a|produce|produjo|genera|gener[óo]|resulta en|led to|caused|causes|results in|"
    r"por lo que|por lo tanto|por eso|en consecuencia|therefore|so that)\s+(?P<b>.{5,160})", re.I)
CAUSAL_REV = re.compile(r"(?P<b>.{8,160}?)\s+(?:debido a|a causa de|como consecuencia de|gracias a|because of|due to)\s+(?P<a>.{5,160})", re.I)


def causal_relations(sections: list[dict], limit: int = 40) -> list[dict]:
    out = []
    for sec in sections:
        for block in sec["content"]:
            for s in sentences(block["text"]):
                m = CAUSAL.search(s)
                if m:
                    out.append({"cause": m.group("a").strip(" ,."), "effect": m.group("b").strip(" ,."),
                                "sentence": s, "loc": block.get("loc") or sec["loc"], "section": sec["title"]})
                else:
                    m = CAUSAL_REV.search(s)
                    if m:
                        out.append({"cause": m.group("a").strip(" ,."), "effect": m.group("b").strip(" ,."),
                                    "sentence": s, "loc": block.get("loc") or sec["loc"], "section": sec["title"]})
                if len(out) >= limit:
                    return out
    return out


def concept_network(text: str, terms: list[str], limit: int = 40) -> list[dict]:
    """Relaciones entre conceptos clave que aparecen juntos en la misma frase."""
    pairs: Counter = Counter()
    example: dict = {}
    nterms = [(t, norm(t)) for t in terms]
    for s in sentences(text):
        ns = norm(s)
        present = [t for t, nt in nterms if re.search(r"\b" + re.escape(nt) + r"\w*", ns)]
        for i in range(len(present)):
            for j in range(i + 1, len(present)):
                a, b = sorted((present[i], present[j]))
                if a in b or b in a:
                    continue
                pairs[(a, b)] += 1
                example.setdefault((a, b), s)
    return [{"from": a, "to": b, "weight": w, "evidence": example[(a, b)]}
            for (a, b), w in pairs.most_common(limit)]


# ---------------------------------------------------------------- repetición
def repeated_information(sections: list[dict], threshold: float = 0.6) -> list[dict]:
    sents = []
    for sec in sections:
        for block in sec["content"]:
            for s in sentences(block["text"]):
                if len(s) > 40:
                    sents.append((s, block.get("loc") or sec["loc"], shingles(s)))
    out = []
    for i in range(len(sents)):
        for j in range(i + 1, min(len(sents), i + 400)):
            a, b = sents[i][2], sents[j][2]
            contain = len(a & b) / min(len(a), len(b)) if a and b else 0
            sim = max(jaccard(a, b), 0.9 * contain if min(len(a), len(b)) >= 2 else 0)
            if sim >= threshold:
                out.append({"a": sents[i][0], "loc_a": sents[i][1], "b": sents[j][0], "loc_b": sents[j][1],
                            "similarity": round(sim, 2)})
    return out[:30]


# ---------------------------------------------------------------- análisis completo
def analyze(blocks: list[dict]) -> dict:
    sections = build_sections(blocks)
    text = "\n".join(b["text"] for b in blocks)
    heading_stems = {stem(t) for s in sections for t in content_tokens(s["title"])}
    kws = keywords(text, k=30, extra_boost=heading_stems)
    defs = definitions(sections)
    main_topics = [s["title"] for s in sections if s["level"] <= 1 and s["title"] != "Introducción"]
    secondary = [s["title"] for s in sections if s["level"] >= 2]
    words = len(text.split())
    return {
        "language": detect_language(text),
        "stats": {"words": words, "sections": len(sections), "reading_minutes": max(1, round(words / 200))},
        "outline": section_tree(sections),
        "main_topics": main_topics[:20] or [k["term"] for k in kws[:5]],
        "secondary_topics": secondary[:40],
        "keywords": kws,
        "definitions": defs,
        "timeline": dates_and_events(sections),
        "names": proper_names("\n".join(b["text"] for b in blocks if b["type"] != "heading")),
        "formulas": formulas(sections),
        "causal": causal_relations(sections),
        "network": concept_network(text, [k["term"] for k in kws[:18]] + [d["term"] for d in defs[:10]]),
        "repeated": repeated_information(sections),
        "tables": sum(1 for b in blocks if b["type"] == "table"),
    }


# ---------------------------------------------------------------- comparación y unificación
def compare(docs: list[dict]) -> dict:
    """docs: [{"title", "text", "analysis"}]. Compara conceptos y contenido."""
    sets = []
    for d in docs:
        terms = {norm(k["term"]) for k in d["analysis"].get("keywords", [])}
        sets.append(terms)
    common = set.intersection(*sets) if sets else set()
    per_doc = []
    for d, s in zip(docs, sets):
        others = set().union(*[o for o in sets if o is not s]) if len(sets) > 1 else set()
        per_doc.append({"title": d["title"], "unique_concepts": sorted(s - others)[:25],
                        "definitions": [x["term"] for x in d["analysis"].get("definitions", [])][:20]})
    # frases equivalentes entre documentos
    overlaps = []
    if len(docs) >= 2:
        s0 = [(x, shingles(x)) for x in sentences(docs[0]["text"]) if len(x) > 40][:600]
        for d in docs[1:]:
            s1 = [(x, shingles(x)) for x in sentences(d["text"]) if len(x) > 40][:600]
            for a, sa in s0:
                for b, sb in s1:
                    if jaccard(sa, sb) >= 0.45:
                        overlaps.append({"a": a, "b": b, "doc_b": d["title"]})
                        break
                if len(overlaps) >= 25:
                    break
    # definiciones del mismo término que difieren (posible contradicción)
    conflicts = []
    defs_by_term: dict[str, list] = defaultdict(list)
    display: dict[str, str] = {}
    for d in docs:
        for x in d["analysis"].get("definitions", []):
            defs_by_term[norm(x["term"])].append((d["title"], x["definition"]))
            display.setdefault(norm(x["term"]), x["term"].lower())
    for term, lst in defs_by_term.items():
        titles = {t for t, _ in lst}
        if len(titles) > 1:
            texts = [shingles(dfn) for _, dfn in lst]
            if min(jaccard(texts[0], t) for t in texts[1:]) < 0.3:
                conflicts.append({"term": display.get(term, term), "versions": [{"doc": t, "definition": dfn} for t, dfn in lst]})
    return {"common_concepts": sorted(common)[:40], "documents": per_doc, "overlaps": overlaps,
            "possible_conflicts": conflicts[:20]}


def merge(docs: list[dict]) -> dict:
    """Unifica varios apuntes en un único documento coherente sin perder información
    y sin duplicar frases casi idénticas. Agrupa por títulos similares."""
    groups: list[dict] = []
    for d in docs:
        for sec in build_sections(d["blocks"]):
            key = {stem(t) for t in content_tokens(sec["title"])}
            target = None
            for g in groups:
                if jaccard(key, g["key"]) >= 0.5 or norm(sec["title"]) == norm(g["title"]):
                    target = g
                    break
            if target is None:
                target = {"title": sec["title"], "level": sec["level"], "key": key, "items": [], "sources": set()}
                groups.append(target)
            target["sources"].add(d["title"])
            for block in sec["content"]:
                for s in sentences(block["text"]) if block["type"] != "table" else [block["text"]]:
                    sh = shingles(s)
                    if any(jaccard(sh, x["sh"]) >= 0.7 for x in target["items"]):
                        continue
                    target["items"].append({"text": s, "sh": sh, "source": d["title"], "loc": block.get("loc", "")})
    md = ["# Apuntes unificados", ""]
    for g in groups:
        md.append("#" * min(g["level"] + 1, 6) + " " + g["title"])
        md.append(f"*Fuentes: {', '.join(sorted(g['sources']))}*")
        md.append("")
        para = []
        for it in g["items"]:
            if it["text"].startswith("|"):
                if para:
                    md.append(" ".join(para)); para = []
                md.append(it["text"])
            else:
                para.append(it["text"])
        if para:
            md.append(" ".join(para))
        md.append("")
    return {"markdown": "\n".join(md), "sections": [{"title": g["title"], "sources": sorted(g["sources"]),
                                                       "sentences": len(g["items"])} for g in groups]}
