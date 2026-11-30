"""Generador de esquemas y mapas (11 tipos).

Modelos de datos:
  tree     {"title", "children": [{"title", "points": [...], "children": [...], "loc"}]}
           → jerarquico, llaves, conceptos, mapa_mental
  graph    {"nodes": [{"id","label","group"}], "edges": [{"from","to","label"}]}
           → mapa_conceptual, red, causa_consecuencia, flujo, proceso
  timeline {"events": [{"date","event","loc"}]}  → cronologia
  table    {"columns": [...], "rows": [[...]]}     → comparativo
"""
from __future__ import annotations

import re

from ..ai import engine
from ..documents.analyze import compare
from ..documents.textutils import norm, sentences
from ..quality import checks
from .common import (all_sections, combined_analysis, key_concepts, select_sentences, short_phrase,
                     source_text)

OUTLINE_TYPES = {
    "jerarquico": ("Esquema jerárquico", "tree"),
    "llaves": ("Esquema de llaves", "tree"),
    "conceptos": ("Esquema de conceptos", "tree"),
    "mapa_mental": ("Mapa mental", "tree"),
    "mapa_conceptual": ("Mapa conceptual", "graph"),
    "flujo": ("Diagrama de flujo", "graph"),
    "cronologia": ("Cronología", "timeline"),
    "comparativo": ("Cuadro comparativo", "table"),
    "causa_consecuencia": ("Causas y consecuencias", "graph"),
    "proceso": ("Esquema de proceso", "graph"),
    "red": ("Red de conceptos", "graph"),
}

SCHEMA_HINT = {
    "tree": '{"title": str, "children": [{"title": str, "points": [str], "children": [...]}]} (máx. 4 niveles, 3-7 ramas por nodo, ideas de ≤12 palabras)',
    "graph": '{"title": str, "nodes": [{"id": str, "label": str, "group": "principal|secundario|ejemplo"}], "edges": [{"from": id, "to": id, "label": "verbo de enlace breve"}]}',
    "timeline": '{"title": str, "events": [{"date": str, "event": str}]} ordenados cronológicamente',
    "table": '{"title": str, "columns": [str], "rows": [[str]]} (la primera columna es el criterio de comparación)',
}


# ---------------------------------------------------------------- modo offline
def _tree_offline(docs, an, kind) -> dict:
    secs = [s for s in all_sections(docs)]
    title = (an.get("main_topics") or [docs[0]["title"]])[0]
    root = {"title": title, "children": []}
    stack = [(0, root)]
    defs_by_sec = {}
    for d in an.get("definitions", []):
        defs_by_sec.setdefault(d["section"], []).append(d)
    for s in secs:
        if s["title"] == title and not s["text"].strip():
            continue
        level = max(1, s["level"])
        points = []
        if kind == "conceptos":
            points = [f"{d['term']}: {short_phrase(d['definition'], 10)}" for d in defs_by_sec.get(s["title"], [])][:5]
        if len(points) < 3:
            for sent in select_sentences(s["text"], an, 45):
                p = short_phrase(sent, 12)
                if p and p not in points:
                    points.append(p)
                if len(points) >= 4:
                    break
        node = {"title": s["title"], "points": points, "children": [], "loc": s.get("loc", "")}
        while stack and stack[-1][0] >= level:
            stack.pop()
        parent = stack[-1][1] if stack else root
        parent["children"].append(node)
        stack.append((level, node))
    if len(root["children"]) == 1 and root["children"][0]["children"]:
        only = root["children"][0]
        root = {"title": only["title"], "children": only["children"], "points": only.get("points", [])}
    if not root["children"]:
        root["children"] = [{"title": k["term"], "points": [], "children": []} for k in an.get("keywords", [])[:8]]
    return root


def _slug(s: str) -> str:
    return "n" + re.sub(r"[^a-z0-9]", "", norm(s))[:24] + str(abs(hash(s)) % 997)


def _graph_offline(docs, an, kind) -> dict:
    nodes, edges = {}, []

    def add(label, group="secundario"):
        label = label.strip()
        key = re.sub(r"^(el|la|los|las|un|una|the|a|an)\s+", "", norm(label))
        if key not in nodes:
            nodes[key] = {"id": _slug(label), "label": label, "group": group}
        return nodes[key]["id"]

    title = (an.get("main_topics") or [docs[0]["title"]])[0]
    if kind == "causa_consecuencia":
        for c in an.get("causal", [])[:14]:
            a = add(short_phrase(c["cause"], 10), "causa")
            b = add(short_phrase(c["effect"], 10), "consecuencia")
            edges.append({"from": a, "to": b, "label": "provoca"})
        if not edges:
            add("No se han detectado relaciones causa-efecto explícitas en el texto", "principal")
    elif kind in ("flujo", "proceso"):
        steps = []
        for d in docs:
            for b in d["structure"].get("blocks", []):
                if b["type"] == "list" and len(b["text"]) < 160:
                    steps.append(b["text"])
        seq_words = re.compile(r"^(primero|en primer lugar|después|luego|a continuación|finalmente|por último|first|then|next|finally)\b", re.I)
        if len(steps) < 3:
            steps = [s for s in sentences(source_text(docs)) if seq_words.match(s)]
        if len(steps) < 3:
            steps = [s["title"] for s in all_sections(docs) if s["title"] != "Introducción"]
        prev = add("Inicio", "principal") if kind == "flujo" else None
        for st in steps[:12]:
            cur = add(short_phrase(st, 10), "secundario")
            if prev:
                edges.append({"from": prev, "to": cur, "label": ""})
            prev = cur
        if kind == "flujo" and prev:
            edges.append({"from": prev, "to": add("Fin", "principal"), "label": ""})
    elif kind == "mapa_conceptual":
        center = add(title, "principal")
        defs_by_sec: dict = {}
        for d in an.get("definitions", []):
            defs_by_sec.setdefault(d["section"], []).append(d["term"])
        kw = [k["term"] for k in an.get("keywords", []) if k["count"] >= 2 or " " in k["term"]]
        names = [n["name"] for n in an.get("names", []) if n["count"] >= 1 and " " in n["name"]]
        art = lambda x: re.sub(r"^(el|la|los|las|un|una|the|a|an)\s+", "", norm(x))  # noqa: E731
        placed = {art(title)}
        secs = [x for x in all_sections(docs) if x["text"].strip() and x["title"] != title][:6]
        for sec in secs:
            sid = add(sec["title"], "secundario")
            edges.append({"from": center, "to": sid, "label": "comprende"})
            ntext = norm(sec["text"])
            cands = defs_by_sec.get(sec["title"], []) + [n for n in names if norm(n) in ntext] + [k for k in kw if norm(k) in ntext]
            count = 0
            for cnd in cands:
                if art(cnd) in placed or count >= 3:
                    continue
                placed.add(art(cnd))
                cid = add(cnd, "ejemplo")
                lbl = "se define como" if cnd in defs_by_sec.get(sec["title"], []) else "incluye"
                edges.append({"from": sid, "to": cid, "label": "incluye" if lbl == "incluye" else "define"})
                count += 1
        present = {nodes[k]["id"]: k for k in nodes}
        extra = 0
        for rel in an.get("network", []):
            a, b = norm(rel["from"]), norm(rel["to"])
            ka = re.sub(r"^(el|la|los|las|un|una|the|a|an)\s+", "", a)
            kb = re.sub(r"^(el|la|los|las|un|una|the|a|an)\s+", "", b)
            if ka in nodes and kb in nodes and extra < 4:
                edges.append({"from": nodes[ka]["id"], "to": nodes[kb]["id"], "label": "se relaciona con"})
                extra += 1
        _ = present
    else:  # red de conceptos: anillo de conceptos con sus relaciones reales
        center = add(title, "principal")
        concepts = [c for c in key_concepts(an, 12)
                    if re.sub(r"^(el|la|los|las)\s+", "", norm(c)) != re.sub(r"^(el|la|los|las)\s+", "", norm(title))][:11]
        for c in concepts:
            add(c, "secundario")
        keyset = {re.sub(r"^(el|la|los|las|un|una|the|a|an)\s+", "", norm(c)) for c in concepts} | {re.sub(r"^(el|la|los|las)\s+", "", norm(title))}
        for rel in an.get("network", [])[:30]:
            ka = re.sub(r"^(el|la|los|las|un|una|the|a|an)\s+", "", norm(rel["from"]))
            kb = re.sub(r"^(el|la|los|las|un|una|the|a|an)\s+", "", norm(rel["to"]))
            if ka in keyset and kb in keyset and ka in nodes and kb in nodes:
                edges.append({"from": nodes[ka]["id"], "to": nodes[kb]["id"], "label": ""})
        linked = {e["from"] for e in edges} | {e["to"] for e in edges}
        for k, v in nodes.items():
            if v["id"] not in linked and v["id"] != center:
                edges.append({"from": center, "to": v["id"], "label": ""})
    return {"title": title, "nodes": list(nodes.values()), "edges": edges}


def _timeline_offline(docs, an) -> dict:
    title = (an.get("main_topics") or [docs[0]["title"]])[0]
    return {"title": f"Cronología: {title}",
            "events": [{"date": e["date"].strip().capitalize(), "event": short_phrase(e["event"], 18), "loc": e["loc"]}
                       for e in an.get("timeline", [])]}


def _table_offline(docs, an) -> dict:
    title = (an.get("main_topics") or [docs[0]["title"]])[0]
    if len(docs) >= 2:
        from ..documents.analyze import analyze as _an
        cmp = compare([{"title": d["title"], "text": d["text"], "analysis": d.get("analysis") or _an(d["structure"]["blocks"])} for d in docs])
        cols = ["Criterio"] + [d["title"] for d in docs]
        rows = [["Conceptos exclusivos"] + [", ".join(p["unique_concepts"][:8]) for p in cmp["documents"]],
                ["Términos definidos"] + [", ".join(p["definitions"][:8]) for p in cmp["documents"]],
                ["Conceptos comunes"] + [", ".join(cmp["common_concepts"][:8])] * len(docs)]
        return {"title": f"Comparación de documentos", "columns": cols, "rows": rows}
    secs = [s for s in all_sections(docs) if s["text"].strip()][:5]
    concepts = key_concepts(an, 6)
    cols = ["Concepto"] + [s["title"] for s in secs]
    rows = []
    for c in concepts:
        row = [c]
        for s in secs:
            hit = next((x for x in sentences(s["text"]) if norm(c) in norm(x)), "")
            row.append(short_phrase(hit, 14) if hit else "—")
        rows.append(row)
    return {"title": f"Cuadro comparativo: {title}", "columns": cols, "rows": rows}


# ---------------------------------------------------------------- Mermaid
def _mm(s: str) -> str:
    return re.sub(r'["\[\]{}()<>|#;`]', " ", str(s)).strip()


def to_mermaid(kind: str, data: dict) -> str:
    model = OUTLINE_TYPES[kind][1]
    if model == "tree":
        if kind == "mapa_mental":
            lines = ["mindmap", f"  root(({_mm(data.get('title', 'Tema'))}))"]

            def walk(ns, depth):
                for n in ns:
                    lines.append("  " * depth + _mm(n["title"]))
                    for p in (n.get("points") or [])[:3]:
                        lines.append("  " * (depth + 1) + _mm(p))
                    walk(n.get("children", []), depth + 1)
            walk(data.get("children", []), 2)
            return "\n".join(lines)
        lines = ["flowchart LR", f'  R["{_mm(data.get("title", "Tema"))}"]:::root']
        counter = [0]

        def walk2(ns, parent, depth):
            for n in ns:
                counter[0] += 1
                nid = f"N{counter[0]}"
                label = _mm(n["title"])
                if n.get("points"):
                    label += "<br/>" + "<br/>".join("• " + _mm(p) for p in n["points"][:4])
                lines.append(f'  {parent} --- {nid}["{label}"]:::l{min(depth, 3)}')
                walk2(n.get("children", []), nid, depth + 1)
        walk2(data.get("children", []), "R", 1)
        lines += ["  classDef root fill:#4f46e5,color:#fff,stroke:#312e81",
                  "  classDef l1 fill:#e0e7ff,stroke:#6366f1", "  classDef l2 fill:#f1f5f9,stroke:#94a3b8",
                  "  classDef l3 fill:#fff,stroke:#cbd5e1"]
        return "\n".join(lines)
    if model == "graph":
        direction = "TD" if kind in ("flujo", "proceso") else "LR"
        lines = [f"flowchart {direction}"]
        for n in data.get("nodes", []):
            shape = ('(["', '"])') if n.get("group") == "principal" else ('["', '"]')
            lines.append(f'  {n["id"]}{shape[0]}{_mm(n["label"])}{shape[1]}:::{n.get("group", "secundario")}')
        for e in data.get("edges", []):
            lbl = _mm(e.get("label", ""))
            lines.append(f'  {e["from"]} -->|{lbl}| {e["to"]}' if lbl else f'  {e["from"]} --> {e["to"]}')
        lines += ["  classDef principal fill:#4f46e5,color:#fff,stroke:#312e81",
                  "  classDef secundario fill:#eef2ff,stroke:#6366f1", "  classDef ejemplo fill:#ecfeff,stroke:#06b6d4",
                  "  classDef causa fill:#fef3c7,stroke:#d97706", "  classDef consecuencia fill:#fee2e2,stroke:#dc2626"]
        return "\n".join(lines)
    if model == "timeline":
        lines = ["timeline", f"  title {_mm(data.get('title', 'Cronología'))}"]
        for e in data.get("events", []):
            lines.append(f"  {_mm(e['date'])} : {_mm(e['event'])}")
        return "\n".join(lines)
    return ""


def to_markdown(kind: str, data: dict) -> str:
    model = OUTLINE_TYPES[kind][1]
    if model == "tree":
        out = [f"# {data.get('title', '')}"]

        def walk(ns, depth):
            for n in ns:
                out.append("  " * depth + f"- **{n['title']}**")
                for p in n.get("points", []) or []:
                    out.append("  " * (depth + 1) + f"- {p}")
                walk(n.get("children", []), depth + 1)
        walk(data.get("children", []), 0)
        return "\n".join(out)
    if model == "graph":
        labels = {n["id"]: n["label"] for n in data.get("nodes", [])}
        out = [f"# {data.get('title', '')}"]
        out += [f"- {labels.get(e['from'], e['from'])} —{(' ' + e['label'] + ' ') if e.get('label') else ''}→ {labels.get(e['to'], e['to'])}"
                for e in data.get("edges", [])]
        return "\n".join(out)
    if model == "timeline":
        return "\n".join([f"# {data.get('title', '')}"] + [f"- **{e['date']}** — {e['event']}" for e in data.get("events", [])])
    cols = data.get("columns", [])
    out = [f"# {data.get('title', '')}", "", "| " + " | ".join(cols) + " |", "|" + "---|" * len(cols)]
    out += ["| " + " | ".join(str(c).replace("|", "/") for c in r) + " |" for r in data.get("rows", [])]
    return "\n".join(out)


def _flatten_text(kind, data) -> str:
    return to_markdown(kind, data)


def generate(docs: list[dict], kind: str = "jerarquico", language: str = "es", focus: str = "",
             detail: str = "intermedio") -> dict:
    if kind not in OUTLINE_TYPES:
        raise ValueError(f"Tipo de esquema no válido. Opciones: {', '.join(OUTLINE_TYPES)}")
    label, model = OUTLINE_TYPES[kind]
    an = combined_analysis(docs)
    concepts = key_concepts(an, 10)
    ai = engine.run(
        task_instructions=(
            f"TAREA: crea un «{label}» a partir de los documentos.\n"
            f"Devuelve JSON con esta forma: {SCHEMA_HINT[model]}.\n"
            f"Conceptos esenciales que no pueden faltar: {', '.join(concepts)}.\n"
            "Usa solo información de los documentos; ideas breves y memorables; jerarquía clara; "
            "las conexiones deben aportar significado (verbos de enlace concretos).\n"
            f"Nivel de detalle: {detail}." + (f" Céntrate en: {focus}." if focus else "")),
        user_prompt=f"Genera el {label.lower()}.", docs=docs, skill=_skill_for(kind), language=language,
        want_json=True)
    if ai:
        data, res = ai
        provider = f"{res.provider}:{res.model}"
    else:
        provider = "offline"
        data = (_tree_offline(docs, an, kind) if model == "tree" else _graph_offline(docs, an, kind) if model == "graph"
                else _timeline_offline(docs, an) if model == "timeline" else _table_offline(docs, an))
    data.setdefault("title", label)
    md = to_markdown(kind, data)
    qa_checks = []
    if model == "tree":
        qa_checks += checks.outline_checks(data.get("children", []), concepts)
    elif model == "graph":
        ids = {n["id"] for n in data.get("nodes", [])}
        broken = [e for e in data.get("edges", []) if e["from"] not in ids or e["to"] not in ids]
        isolated = [n["label"] for n in data.get("nodes", []) if not any(n["id"] in (e["from"], e["to"]) for e in data.get("edges", []))]
        qa_checks.append({"name": "Relaciones", "passed": not broken and len(isolated) <= max(1, len(ids) // 4),
                          "detail": f"{len(data.get('edges', []))} conexiones; {len(broken)} rotas; {len(isolated)} conceptos aislados"})
        qa_checks.append(checks.coverage(md, concepts, 0.4))
    elif model == "timeline":
        years = [e.get("date") for e in data.get("events", [])]
        qa_checks.append({"name": "Cronología", "passed": len(years) > 0, "detail": f"{len(years)} acontecimientos"})
    else:
        qa_checks.append({"name": "Tabla", "passed": bool(data.get("rows")), "detail": f"{len(data.get('rows', []))} filas"})
    qa_checks.append(checks.groundedness(md, source_text(docs), 0.5))
    return {"type": kind, "model": model, "title": f"{label} — {data.get('title', '')}", "data": data,
            "mermaid": to_mermaid(kind, data), "markdown": md, "provider": provider,
            "quality": checks.report(qa_checks)}


def _skill_for(kind: str) -> str:
    return {"mapa_mental": "mindmap-generator", "mapa_conceptual": "concept-mapper", "red": "concept-mapper",
            "comparativo": "comparison-tables"}.get(kind, "visual-outliner")
