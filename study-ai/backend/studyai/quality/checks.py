"""Control de calidad automático de los resultados generados.

Cada comprobación devuelve {"name", "passed", "detail", ...}. El informe final se guarda
con el resultado y se muestra al estudiante: nada se marca como correcto sin comprobarlo.
"""
from __future__ import annotations

import re
from collections import Counter

from ..documents.textutils import content_tokens, norm, sentences, shingles, stem

PLACEHOLDERS = re.compile(r"(?i:lorem ipsum|\[insert|\[insertar|<placeholder>)|\bTODO\b|\bXXX+\b")
MARKERS = re.compile(r"\[(EXTRA[ÍI]DO|EXPLICACI[ÓO]N|VERIFICAR)\]", re.I)


def claim_units(md: str) -> list[str]:
    """Divide un texto Markdown en afirmaciones (líneas de lista, celdas y frases)."""
    units = []
    for line in md.splitlines():
        if re.match(r"^#\s", line) or line.lstrip().startswith(">"):
            continue  # título principal y avisos de la aplicación (citas >)
        line = re.sub(r"^\s*(#+|[-*+]|\d+[.)])\s*", "", line)
        line = re.sub(r"[*_`>]", "", line).strip()
        if not line or set(line) <= set("|-: ") or line.endswith(":") or line.startswith(("Modo extractivo", "Fuentes:", "Fuente:")):
            continue  # títulos de bloque y notas de la propia aplicación
        for cell in line.split("|"):
            units.extend(sentences(cell))
    return units


def _vocab(text: str) -> set[str]:
    return {stem(t) for t in content_tokens(text)}


def groundedness(output: str, source: str, threshold: float = 0.6) -> dict:
    """Mide qué parte del resultado está respaldada por las fuentes.
    Las frases marcadas como [EXPLICACIÓN] o [VERIFICAR] no cuentan como afirmaciones extraídas."""
    vocab = _vocab(source)
    src_sh = shingles(source, 2)
    unsupported, total, supported = [], 0, 0
    for s in claim_units(MARKERS.sub(lambda m: f" §{m.group(1)[:3].upper()}§ ", output)):
        if "§EXP§" in s or "§VER§" in s:
            continue
        toks = [stem(t) for t in content_tokens(s)]
        if len(toks) < 4:
            continue
        total += 1
        lex = sum(1 for t in toks if t in vocab) / len(toks)
        bi = shingles(s, 2)
        bio = len(bi & src_sh) / len(bi) if bi else 0
        score = 0.7 * lex + 0.3 * bio
        if score >= threshold:
            supported += 1
        else:
            unsupported.append({"sentence": s.replace("§EXT§", "[EXTRAÍDO]").strip(), "support": round(score, 2)})
    ratio = supported / total if total else 1.0
    return {"name": "Fidelidad a las fuentes", "passed": ratio >= 0.85,
            "score": round(ratio, 2), "detail": f"{supported}/{total} afirmaciones respaldadas por tus documentos",
            "unsupported": unsupported[:15]}


def coverage(output: str, concepts: list[str], min_ratio: float = 0.6) -> dict:
    if not concepts:
        return {"name": "Cobertura de conceptos", "passed": True, "score": 1.0, "detail": "Sin conceptos de referencia", "missing": []}
    out = norm(output)
    found, missing = [], []
    for c in concepts:
        nc = norm(c)
        parts = [stem(p) for p in nc.split() if len(p) > 2]
        if nc in out or (parts and all(p in out for p in parts)):
            found.append(c)
        else:
            missing.append(c)
    ratio = len(found) / len(concepts)
    return {"name": "Cobertura de conceptos", "passed": ratio >= min_ratio, "score": round(ratio, 2),
            "detail": f"Incluye {len(found)} de {len(concepts)} conceptos fundamentales", "missing": missing}


def coherence(output: str) -> dict:
    sents = [s for s in sentences(output) if len(s) > 30]
    dup = [s for s, n in Counter(norm(s) for s in sents).items() if n > 1]
    ph = PLACEHOLDERS.findall(output)
    problems = []
    if dup:
        problems.append(f"{len(dup)} frases repetidas")
    if ph:
        problems.append("texto de relleno sin completar")
    if re.search(r"^#+\s*$", output, re.M):
        problems.append("títulos vacíos")
    return {"name": "Coherencia", "passed": not problems, "detail": "; ".join(problems) or "Sin repeticiones ni huecos"}


COMMON_TYPOS = {"haber si": "a ver si", "a sido": "ha sido", "echo de menos": "hecho de menos/echo de menos?",
                "valla a": "vaya a", "hiba": "iba", "nesecita": "necesita", "atravez": "a través",
                "sinembargo": "sin embargo", "osea": "o sea", "enserio": "en serio", "travez": "través",
                "teh ": "the ", "recieve": "receive", "occured": "occurred", "seperate": "separate"}


def spelling(text: str) -> dict:
    """Revisión ortográfica básica (no sustituye a un corrector completo)."""
    issues = []
    for m in re.finditer(r"\b(\w{2,})\s+\1\b", text, re.I):
        if m.group(1).lower() not in ("que", "no", "si", "muy", "very"):
            issues.append(f"Palabra repetida: «{m.group(0)}»")
    low = text.lower()
    for bad, good in COMMON_TYPOS.items():
        if bad in low:
            issues.append(f"Posible error: «{bad.strip()}» → «{good.strip()}»")
    if text.count("¿") and text.count("¿") != text.count("?"):
        issues.append("Signos de interrogación desparejados (¿ ?)")
    if text.count("(") != text.count(")"):
        issues.append("Paréntesis desparejados")
    for m in re.finditer(r"[.!?]\s+([a-záéíóúñ])\w*", text):
        if not re.search(r"(etc|p\.ej|e\.g|i\.e|vs|aprox|pág|cf)\.\s+\w+$", text[max(0, m.start() - 8):m.end()]):
            issues.append(f"Minúscula tras punto: «{text[max(0, m.start() - 15):m.end()].strip()}»")
            break
    return {"name": "Ortografía básica", "passed": not issues, "detail": "Sin errores detectados" if not issues else f"{len(issues)} avisos",
            "issues": issues[:15],
            "note": "Revisión automática básica: comprueba repeticiones, signos y errores frecuentes."}


def outline_checks(nodes: list[dict], concepts: list[str]) -> list[dict]:
    """Jerarquía: sin saltos, sin nodos vacíos, profundidad razonable, conceptos esenciales presentes."""
    problems = []
    texts = []

    def walk(ns, depth):
        for n in ns:
            if not str(n.get("title", "")).strip():
                problems.append("nodo sin título")
            texts.append(str(n.get("title", "")) + " " + " ".join(n.get("points", []) or []))
            if depth > 6:
                problems.append("profundidad excesiva (>6 niveles)")
            kids = n.get("children", []) or []
            if len(kids) > 12:
                problems.append(f"«{n.get('title')}» tiene demasiadas ramas ({len(kids)})")
            walk(kids, depth + 1)
    walk(nodes, 1)
    joined = "\n".join(texts)
    return [
        {"name": "Jerarquía", "passed": not problems and bool(nodes), "detail": "; ".join(sorted(set(problems))) or f"{len(texts)} nodos bien anidados"},
        coverage(joined, concepts, 0.5),
    ]


def slides_checks(slides: list[dict], pptx_path=None) -> list[dict]:
    out = []
    heavy = [i + 1 for i, s in enumerate(slides) if sum(len(str(b).split()) for b in s.get("bullets", [])) > 60
             or len(s.get("bullets", [])) > 6]
    untitled = [i + 1 for i, s in enumerate(slides) if not str(s.get("title", "")).strip()]
    out.append({"name": "Equilibrio de diapositivas", "passed": not heavy,
                "detail": "Todas con texto moderado (≤6 puntos, ≤60 palabras)" if not heavy else f"Demasiado texto en: {heavy}"})
    out.append({"name": "Títulos", "passed": not untitled, "detail": "Todas tienen título" if not untitled else f"Sin título: {untitled}"})
    layouts = Counter(s.get("layout", "bullets") for s in slides)
    out.append({"name": "Variedad visual", "passed": len(layouts) >= min(3, len(slides)),
                "detail": ", ".join(f"{k}: {v}" for k, v in layouts.items())})
    all_text = "\n".join(str(s.get("title", "")) + ". " + ". ".join(map(str, s.get("bullets", []))) for s in slides)
    out.append(spelling(all_text))
    if pptx_path is not None:
        try:
            from pptx import Presentation
            n = len(Presentation(str(pptx_path)).slides)
            out.append({"name": "El archivo se abre", "passed": n == len(slides), "detail": f"PPTX válido con {n} diapositivas"})
        except Exception as e:  # noqa: BLE001
            out.append({"name": "El archivo se abre", "passed": False, "detail": f"Error al abrir: {e}"})
    return out


def feedback_checks(comments: list[dict], allowed_criteria: set[str]) -> list[dict]:
    no_just = [c for c in comments if len(str(c.get("justification", "")).strip()) < 15]
    bad_type = [c for c in comments if c.get("type") not in ("error_objetivo", "recomendacion")]
    bad_crit = [c for c in comments if c.get("criterion") and allowed_criteria and c["criterion"] not in allowed_criteria]
    return [
        {"name": "Observaciones justificadas", "passed": not no_just, "detail": f"{len(comments) - len(no_just)}/{len(comments)} con justificación"},
        {"name": "Errores vs. recomendaciones", "passed": not bad_type, "detail": "Cada observación está clasificada" if not bad_type else f"{len(bad_type)} sin clasificar"},
        {"name": "Criterios reales", "passed": not bad_crit,
         "detail": "Solo se usan criterios de la rúbrica cargada" if not bad_crit else f"Criterios no reconocidos: {sorted({c['criterion'] for c in bad_crit})}"},
    ]


def report(checks: list[dict]) -> dict:
    passed = sum(1 for c in checks if c.get("passed"))
    return {"passed": passed, "total": len(checks), "ok": passed == len(checks), "checks": checks}
