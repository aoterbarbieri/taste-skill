"""Generador de resúmenes (9 tipos) con control de calidad."""
from __future__ import annotations

from ..ai import engine
from ..documents.analyze import compare
from ..quality import checks
from .common import (all_sections, combined_analysis, key_concepts, select_sentences, short_phrase,
                     source_text, words_for_length)

SUMMARY_TYPES = {
    "completo": "Resumen completo",
    "intermedio": "Resumen intermedio",
    "breve": "Resumen breve",
    "memorizar": "Resumen para memorizar",
    "examen": "Resumen para examen escrito",
    "apartados": "Resumen por apartados",
    "cronologico": "Resumen cronológico",
    "comparativo": "Resumen comparativo",
    "conceptos": "Conceptos fundamentales",
}

DEPTH_TEXT = {"basico": "nivel básico: lenguaje sencillo, sin tecnicismos innecesarios",
              "intermedio": "nivel intermedio: vocabulario de la asignatura con aclaraciones",
              "avanzado": "nivel avanzado: rigor terminológico propio de IB HL"}


def _offline(kind: str, docs: list[dict], an: dict, target: int) -> str:
    secs = [s for s in all_sections(docs) if s["text"].strip()]
    title = an.get("main_topics", ["Resumen"])[0] if an.get("main_topics") else docs[0]["title"]
    md = [f"# {SUMMARY_TYPES[kind]}: {title}", ""]
    if kind in ("completo", "intermedio", "breve", "apartados", "examen"):
        per = max(30, target // max(1, len(secs)))
        for s in secs:
            chosen = select_sentences(s["text"], an, per if kind != "breve" else max(20, per))
            if not chosen:
                continue
            if kind == "breve" and len(secs) > 6:
                md.append(f"- **{s['title']}:** {chosen[0]}")
                continue
            md.append(f"## {s['title']}")
            if kind == "examen":
                md.extend(f"- {c}" for c in chosen)
                defs = [d for d in an.get("definitions", []) if d["section"] == s["title"]]
                if defs:
                    md.append("")
                    md.append("**Definiciones que debes saber:**")
                    md.extend(f"- **{d['term']}:** {d['definition']}" for d in defs)
                causes = [c for c in an.get("causal", []) if c["section"] == s["title"]]
                if causes:
                    md.append("")
                    md.append("**Causas y consecuencias:**")
                    md.extend(f"- {c['cause']} → {c['effect']}" for c in causes)
            else:
                md.append(" ".join(chosen))
            md.append("")
    elif kind == "memorizar":
        if an.get("definitions"):
            md.append("## Definiciones clave")
            md.extend(f"- **{d['term']}** → {short_phrase(d['definition'], 20)}" for d in an["definitions"])
            md.append("")
        if an.get("timeline"):
            md.append("## Fechas")
            md.extend(f"- **{e['date']}** → {short_phrase(e['event'], 16)}" for e in an["timeline"])
            md.append("")
        if an.get("formulas"):
            md.append("## Fórmulas")
            md.extend(f"- `{f['formula']}` ({f['section']})" for f in an["formulas"])
            md.append("")
        md.append("## Ideas por apartado")
        for s in secs:
            ch = select_sentences(s["text"], an, 25)
            if ch:
                md.append(f"- **{s['title']}:** {short_phrase(ch[0], 16)}")
        md.append("")
        md.append("## Palabras clave")
        md.append(", ".join(k["term"] for k in an.get("keywords", [])[:20]))
    elif kind == "cronologico":
        if not an.get("timeline"):
            md.append("No se han encontrado fechas en los documentos. Se muestra el resumen por apartados en su orden original.")
            for s in secs:
                ch = select_sentences(s["text"], an, 40)
                if ch:
                    md.append(f"## {s['title']}\n{' '.join(ch)}\n")
        for e in an.get("timeline", []):
            md.append(f"- **{e['date']}** — {e['event']}  _({e['loc'] or e['section']})_")
    elif kind == "comparativo":
        if len(docs) < 2:
            md.append("> Para un resumen comparativo selecciona al menos dos documentos. Se comparan los apartados del documento.")
            names = [s["title"] for s in secs][:6]
            md.append("")
            md.append("| Apartado | Idea principal |")
            md.append("|---|---|")
            for s in secs[:12]:
                ch = select_sentences(s["text"], an, 30)
                md.append(f"| {s['title']} | {(ch[0] if ch else '').replace('|', '/')} |")
            _ = names
        else:
            from ..documents.analyze import analyze as _an
            cmp = compare([{"title": d["title"], "text": d["text"], "analysis": d.get("analysis") or _an(d["structure"]["blocks"])} for d in docs])
            md.append("## Conceptos comunes")
            md.append(", ".join(cmp["common_concepts"]) or "Ninguno en común entre los conceptos principales.")
            md.append("")
            for p in cmp["documents"]:
                md.append(f"## Solo en «{p['title']}»")
                md.append(", ".join(p["unique_concepts"]) or "—")
                md.append("")
            if cmp["possible_conflicts"]:
                md.append("## Posibles diferencias o contradicciones")
                for c in cmp["possible_conflicts"]:
                    md.append(f"- **{c['term']}**")
                    md.extend(f"  - {v['doc']}: {v['definition']}" for v in c["versions"])
            if cmp["overlaps"]:
                md.append("## Información que aparece en ambos")
                md.extend(f"- {o['a']}" for o in cmp["overlaps"][:10])
    elif kind == "conceptos":
        for d in an.get("definitions", []):
            md.append(f"### {d['term']}\n{d['definition']}  _(fuente: {d['loc'] or d['section']})_\n")
        rest = [k["term"] for k in an.get("keywords", [])[:20]]
        md.append("## Otros conceptos importantes")
        md.append(", ".join(rest))
    md.append("")
    md.append("---")
    md.append("_Modo extractivo: todas las frases proceden literalmente de tus documentos._")
    return "\n".join(md)


def generate(docs: list[dict], kind: str = "intermedio", length: str | int | None = None,
             depth: str = "intermedio", fmt: str = "mixto", language: str = "es", focus: str = "") -> dict:
    if kind not in SUMMARY_TYPES:
        raise ValueError(f"Tipo de resumen no válido. Opciones: {', '.join(SUMMARY_TYPES)}")
    an = combined_analysis(docs)
    src = source_text(docs)
    target = words_for_length(length or ("breve" if kind == "breve" else "completo" if kind == "completo" else "intermedio"),
                              an.get("stats", {}).get("words", 0))
    concepts = key_concepts(an)
    ai = engine.run(
        task_instructions=(
            f"TAREA: crea un «{SUMMARY_TYPES[kind]}» de los documentos.\n"
            f"- Extensión aproximada: {target} palabras. {DEPTH_TEXT.get(depth, '')}.\n"
            f"- Formato: {fmt} (Markdown con títulos ##, listas y **negritas** en términos clave).\n"
            f"- Conceptos fundamentales que DEBEN aparecer: {', '.join(concepts)}.\n"
            "- Conserva toda la información necesaria para comprender el tema; no elimines definiciones, fechas ni relaciones causa-efecto.\n"
            "- Si añades una aclaración que no está en los documentos, empieza esa frase con [EXPLICACIÓN]. Si algo es dudoso, márcalo con [VERIFICAR].\n"
            + (f"- Céntrate en: {focus}\n" if focus else "")),
        user_prompt=f"Genera el {SUMMARY_TYPES[kind].lower()}.", docs=docs, skill="smart-summarizer",
        language=language)
    if ai:
        markdown, res = ai
        provider = f"{res.provider}:{res.model}"
    else:
        markdown, provider = _offline(kind, docs, an, target), "offline"
    qa = checks.report([
        checks.groundedness(markdown, src),
        checks.coverage(markdown, concepts),
        checks.coherence(markdown),
        checks.spelling(markdown),
    ])
    return {"type": kind, "title": f"{SUMMARY_TYPES[kind]} — {docs[0]['title']}", "markdown": markdown,
            "words": len(markdown.split()), "target_words": target, "provider": provider, "quality": qa}
