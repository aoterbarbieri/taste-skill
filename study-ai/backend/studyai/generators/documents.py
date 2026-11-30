"""Generador de documentos académicos (contenido Markdown editable antes de exportar)."""
from __future__ import annotations

from ..ai import engine
from ..documents.analyze import merge
from ..quality import checks
from .common import (all_sections, combined_analysis, key_concepts, select_sentences, short_phrase, source_text)

DOC_TYPES = {
    "apuntes": "Apuntes organizados",
    "resumen": "Resumen",
    "trabajo": "Trabajo académico (estructura guiada)",
    "informe": "Informe",
    "ensayo": "Ensayo (plan y borrador guiado)",
    "guia_estudio": "Guía de estudio",
    "ficha_lectura": "Ficha de lectura",
    "tabla_comparativa": "Tabla comparativa",
    "investigacion": "Documento de investigación (estructura)",
    "glosario": "Glosario",
}
# Tipos que corresponden a trabajo evaluable: la IA guía y estructura, no redacta la entrega completa.
INTEGRITY_TYPES = {"trabajo", "ensayo", "investigacion", "informe"}
WRITE_HERE = "✍️ Tu redacción:"


def _offline(kind: str, docs: list[dict], an: dict, topic: str) -> str:
    title = topic or (an.get("main_topics") or [docs[0]["title"]])[0]
    secs = [s for s in all_sections(docs) if s["text"].strip()]
    md = [f"# {DOC_TYPES[kind]}: {title}", ""]
    if kind == "apuntes":
        md = [merge([{"title": d["title"], "blocks": d["structure"].get("blocks", [])} for d in docs])["markdown"]]
    elif kind == "resumen":
        for s in secs:
            ch = select_sentences(s["text"], an, 70)
            if ch:
                md += [f"## {s['title']}", " ".join(ch), ""]
    elif kind == "glosario":
        md += ["| Término | Definición | Fuente |", "|---|---|---|"]
        for d in sorted(an.get("definitions", []), key=lambda x: x["term"].lower()):
            md.append(f"| **{d['term']}** | {d['definition'].replace('|', '/')} | {d['loc'] or d['section']} |")
        if not an.get("definitions"):
            md.append("| — | No se han encontrado definiciones explícitas en los documentos | — |")
    elif kind == "guia_estudio":
        md += ["## Objetivos de aprendizaje"]
        md += [f"- Comprender **{s['title']}**" for s in secs[:8]]
        md += ["", "## Conceptos clave"]
        md += [f"- **{d['term']}:** {d['definition']}" for d in an.get("definitions", [])] or \
              [f"- {c}" for c in key_concepts(an)]
        if an.get("timeline"):
            md += ["", "## Fechas importantes"] + [f"- **{e['date']}** — {short_phrase(e['event'], 18)}" for e in an["timeline"]]
        if an.get("formulas"):
            md += ["", "## Fórmulas"] + [f"- `{f['formula']}`" for f in an["formulas"]]
        if an.get("causal"):
            md += ["", "## Relaciones causa-efecto"] + [f"- {c['cause']} → {c['effect']}" for c in an["causal"]]
        md += ["", "## Preguntas de autoevaluación"]
        for d in an.get("definitions", [])[:5]:
            md.append(f"- ¿Qué es **{d['term']}**? (comprueba en: {d['loc'] or d['section']})")
        for s in secs[:5]:
            md.append(f"- Explica con tus palabras: {s['title']}")
        md += ["", "## Plan de repaso sugerido",
               "- Día 1: lee la guía y marca lo que no entiendas.",
               "- Día 2: responde las preguntas de autoevaluación sin mirar.",
               "- Día 4 y día 7: repasa con tarjetas de memoria las definiciones y fechas."]
    elif kind == "ficha_lectura":
        d0 = docs[0]
        md += ["## Datos del documento", f"- **Título:** {d0['title']}", f"- **Archivo:** {d0.get('original_name', '')}",
               f"- **Extensión:** {an.get('stats', {}).get('words', 0)} palabras",
               "", "## Estructura"] + [f"- {s['title']}" for s in secs]
        md += ["", "## Ideas principales"] + [f"- {x}" for s in secs[:8] for x in select_sentences(s["text"], an, 25)[:1]]
        md += ["", "## Personajes / autores / nombres citados", ", ".join(n["name"] for n in an.get("names", [])[:15]) or "—",
               "", "## Valoración personal", WRITE_HERE]
    elif kind == "tabla_comparativa":
        from .outlines import _table_offline
        t = _table_offline(docs, an)
        md += ["| " + " | ".join(t["columns"]) + " |", "|" + "---|" * len(t["columns"])]
        md += ["| " + " | ".join(str(c).replace("|", "/") for c in r) + " |" for r in t["rows"]]
    else:  # trabajo, informe, ensayo, investigacion → estructura guiada con evidencias
        structure = {
            "trabajo": ["Introducción", "Marco teórico", "Desarrollo", "Conclusión", "Bibliografía"],
            "informe": ["Resumen ejecutivo", "Introducción y objetivo", "Metodología", "Resultados", "Discusión", "Conclusiones", "Referencias"],
            "ensayo": ["Tesis", "Argumento 1", "Argumento 2", "Contraargumento y refutación", "Conclusión"],
            "investigacion": ["Pregunta de investigación", "Contexto", "Metodología", "Análisis", "Evaluación y limitaciones", "Conclusión", "Bibliografía"],
        }[kind]
        md += ["> Este documento es una **estructura guiada**: contiene evidencias extraídas de tus apuntes para que "
               "redactes tú el texto. Así el trabajo es tuyo y aprendes en el proceso.", ""]
        evid = [x for s in secs for x in select_sentences(s["text"], an, 40)]
        per = max(1, len(evid) // max(1, len(structure) - 1))
        for i, part in enumerate(structure):
            md += [f"## {part}"]
            chunk = evid[i * per:(i + 1) * per] if part not in ("Bibliografía", "Referencias") else []
            if part in ("Bibliografía", "Referencias"):
                md += [f"- {d['title']} ({d.get('original_name', '')}) — documento propio. Añade los datos completos (autor, año, editorial)."
                       for d in docs]
            elif chunk:
                md += ["**Evidencias de tus apuntes:**"] + [f"- {c}" for c in chunk]
            md += ["", WRITE_HERE, ""]
    md += ["", "---", "_Generado por STUDY AI en modo extractivo a partir de tus documentos._"]
    return "\n".join(md)


def generate(docs: list[dict], kind: str = "guia_estudio", topic: str = "", language: str = "es",
             instructions: str = "", length: str = "intermedio") -> dict:
    if kind not in DOC_TYPES:
        raise ValueError(f"Tipo de documento no válido. Opciones: {', '.join(DOC_TYPES)}")
    an = combined_analysis(docs) if docs else {}
    integrity = ("IMPORTANTE (integridad académica): este tipo de documento suele ser evaluable. NO redactes la entrega final completa. "
                 "Crea una estructura detallada con, en cada apartado, objetivos, ideas y evidencias de los documentos y preguntas guía, "
                 f"y deja un espacio que empiece por «{WRITE_HERE}» para que el estudiante redacte. Puedes incluir un párrafo modelo "
                 "breve marcado como EJEMPLO para ilustrar el estilo.") if kind in INTEGRITY_TYPES else ""
    ai = engine.run(
        task_instructions=(f"TAREA: crea el documento «{DOC_TYPES[kind]}» en Markdown (títulos ##, listas, tablas cuando ayuden). "
                           f"Tema: {topic or 'el de los documentos'}. Extensión: {length}. {integrity} "
                           "Marca con [EXPLICACIÓN] lo que no esté en los documentos y con [VERIFICAR] lo dudoso. "
                           "Para bibliografía usa solo fuentes que aparezcan en los documentos." +
                           (f"\nIndicaciones del estudiante: {instructions}" if instructions else "")),
        user_prompt=f"Crea el documento: {DOC_TYPES[kind]}.", docs=docs, skill="document-creator", language=language)
    if ai:
        md, res = ai
        provider = f"{res.provider}:{res.model}"
    else:
        if not docs:
            raise ValueError("Sin un proveedor de IA configurado, selecciona al menos un documento como fuente.")
        md, provider = _offline(kind, docs, an, topic), "offline"
    qa = [checks.coherence(md.replace(WRITE_HERE, "")), checks.spelling(md)]
    if docs:
        qa.insert(0, checks.groundedness(md, source_text(docs)))
        qa.insert(1, checks.coverage(md, key_concepts(an, 10), 0.5))
    return {"type": kind, "title": f"{DOC_TYPES[kind]} — {topic or (docs[0]['title'] if docs else '')}", "markdown": md,
            "provider": provider, "quality": checks.report(qa)}
