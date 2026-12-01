"""RESEARCH AI: búsqueda académica verificable, evaluación de fuentes, citas y bibliografías.

Reglas: nunca se inventan referencias, autores, DOI ni enlaces. Toda referencia procede de
(a) metadatos devueltos por OpenAlex/Crossref (bases de datos académicas abiertas y gratuitas),
(b) datos introducidos o importados por el estudiante (BibTeX/RIS/formulario), o
(c) los documentos subidos. Las que no se pueden verificar se marcan como «no verificada».
La búsqueda externa está desactivada por defecto (STUDYAI_ALLOW_EXTERNAL_RESEARCH) y solo envía
el texto de la búsqueda, nunca tus documentos.
"""
from __future__ import annotations

import re
import time
from urllib.parse import quote, urlparse

from ..config import get_settings
from ..db import get_db

USER_AGENT = "STUDY-AI/1.0 (educational app; local)"


class ResearchDisabled(RuntimeError):
    pass


# ---------------------------------------------------------------- búsqueda en bases abiertas
def _http_get(url: str) -> dict:
    import httpx
    r = httpx.get(url, headers={"User-Agent": USER_AGENT}, timeout=20, follow_redirects=True)
    r.raise_for_status()
    return r.json()


def _require_enabled():
    if not get_settings().allow_external_research:
        raise ResearchDisabled("La búsqueda académica en Internet está desactivada. Actívala en .env con "
                               "STUDYAI_ALLOW_EXTERNAL_RESEARCH=true (solo se envía el texto de tu búsqueda).")


def _openalex_item(w: dict) -> dict:
    auth = [{"literal": a.get("author", {}).get("display_name", "")} for a in w.get("authorships", [])][:20]
    loc = (w.get("primary_location") or {}).get("source") or {}
    doi = (w.get("doi") or "").replace("https://doi.org/", "")
    return {"title": w.get("title") or w.get("display_name") or "", "author": auth,
            "issued": {"date-parts": [[w.get("publication_year")]]} if w.get("publication_year") else {},
            "container-title": loc.get("display_name", ""), "DOI": doi, "URL": w.get("doi") or w.get("id", ""),
            "type": w.get("type", ""), "cited_by_count": w.get("cited_by_count", 0),
            "is_oa": (w.get("open_access") or {}).get("is_oa", False), "_origin": "OpenAlex", "_verified": True}


def search(query: str, limit: int = 10, year_from: int | None = None) -> list[dict]:
    _require_enabled()
    flt = f"&filter=from_publication_date:{year_from}-01-01" if year_from else ""
    data = _http_get(f"https://api.openalex.org/works?search={quote(query)}&per-page={min(limit, 25)}{flt}")
    items = [_openalex_item(w) for w in data.get("results", [])]
    for it in items:
        it["evaluation"] = evaluate_source(it)
    return items


def verify_doi(doi: str) -> dict:
    """Comprueba un DOI contra Crossref y devuelve los metadatos oficiales."""
    doi = doi.strip().replace("https://doi.org/", "").replace("doi:", "")
    if not re.match(r"^10\.\d{4,9}/\S+$", doi):
        return {"verified": False, "reason": "El DOI no tiene un formato válido (debe empezar por 10.xxxx/)."}
    _require_enabled()
    try:
        m = _http_get(f"https://api.crossref.org/works/{quote(doi, safe='/')}")["message"]
    except Exception as e:  # noqa: BLE001
        return {"verified": False, "reason": f"No se ha podido verificar en Crossref ({type(e).__name__}). Trátalo como no verificado."}
    item = {"title": (m.get("title") or [""])[0], "author": [{"family": a.get("family", ""), "given": a.get("given", "")} for a in m.get("author", [])],
            "issued": m.get("issued", {}), "container-title": (m.get("container-title") or [""])[0], "DOI": m.get("DOI", doi),
            "URL": m.get("URL", f"https://doi.org/{doi}"), "publisher": m.get("publisher", ""), "type": m.get("type", ""),
            "volume": m.get("volume", ""), "issue": m.get("issue", ""), "page": m.get("page", ""), "_origin": "Crossref", "_verified": True}
    return {"verified": True, "item": item}


# ---------------------------------------------------------------- evaluación de fuentes
TRUSTED_DOMAINS = (".edu", ".gov", ".gob.es", ".ac.uk", ".int", "europa.eu", "un.org", "who.int", "ibo.org", "csic.es",
                   "nature.com", "science.org", "jstor.org", "doi.org", "scielo", "dialnet.unirioja.es", "bne.es")
WEAK_DOMAINS = ("blogspot", "wordpress.com", "medium.com", "quora", "yahoo.answers", "rincondelvago", "monografias.com",
                "buenastareas", "brainly", "wikipedia.org")
PRIMARY_HINTS = re.compile(r"\b(diario|carta|letter|memorias|memoir|discurso|speech|tratado|treaty|constituci[oó]n|ley|act\b|"
                           r"decreto|entrevista|interview|fotograf|census|censo|dataset|datos originales|original research|"
                           r"experiment|ensayo cl[ií]nico|manuscrito|acta|testimonio|autobiograf)", re.I)
SECONDARY_HINTS = re.compile(r"\b(review|revisi[oó]n|manual|textbook|libro de texto|enciclopedia|encyclopedia|an[aá]lisis de|"
                             r"historia de|introducci[oó]n a|survey|overview|meta-?an[aá]lisis)", re.I)


def classify_primary(item: dict) -> str:
    txt = " ".join(str(item.get(k, "")) for k in ("title", "type", "container-title", "notes"))
    if item.get("type") in ("dataset",) or PRIMARY_HINTS.search(txt):
        return "primaria"
    if item.get("type") in ("review", "book-chapter", "reference-entry") or SECONDARY_HINTS.search(txt):
        return "secundaria"
    if item.get("type") in ("article", "journal-article"):
        return "secundaria (o primaria si presenta una investigación original: compruébalo)"
    return "desconocido"


def evaluate_source(item: dict) -> dict:
    """Evaluación tipo CRAAP (actualidad, relevancia, autoridad, exactitud, propósito) con heurísticas explicadas."""
    score, notes, limitations = 0, [], []
    year = None
    try:
        year = int(item.get("issued", {}).get("date-parts", [[None]])[0][0])
    except (TypeError, ValueError, IndexError):
        pass
    if year:
        age = time.localtime().tm_year - year
        if age <= 10:
            score += 1
            notes.append(f"Actual ({year}).")
        else:
            limitations.append(f"Publicada en {year}: comprueba si hay investigaciones más recientes (puede ser válida si es un clásico o fuente primaria).")
    else:
        limitations.append("Sin fecha de publicación identificada.")
    if item.get("author"):
        score += 1
        notes.append("Autoría identificada.")
    else:
        limitations.append("Sin autor identificado: autoridad difícil de valorar.")
    if item.get("DOI"):
        score += 1
        notes.append("Tiene DOI (publicación académica registrada).")
    url = item.get("URL", "") or ""
    host = urlparse(url).netloc.lower()
    if host and any(host.endswith(d) or d in host for d in TRUSTED_DOMAINS):
        score += 1
        notes.append(f"Dominio institucional o académico ({host}).")
    if host and any(d in host for d in WEAK_DOMAINS):
        score -= 1
        limitations.append(f"{host} no es una fuente académica: úsala solo como punto de partida y busca la fuente original.")
    if item.get("container-title"):
        score += 1
        notes.append(f"Publicada en: {item['container-title']}.")
    if item.get("cited_by_count", 0) >= 20:
        notes.append(f"Citada {item['cited_by_count']} veces (impacto en la comunidad académica).")
    if item.get("_verified"):
        notes.append(f"Metadatos verificados en {item.get('_origin')}.")
    else:
        limitations.append("Referencia NO verificada en una base de datos: comprueba autor, título y año en la fuente original.")
    level = "alta" if score >= 4 else "media" if score >= 2 else "baja"
    return {"reliability": level, "score": score, "strengths": notes, "limitations": limitations,
            "kind": classify_primary(item)}


# ---------------------------------------------------------------- formatos de cita
def _authors(item) -> list[tuple[str, str]]:
    out = []
    for a in item.get("author", []) or []:
        if a.get("family"):
            out.append((a["family"], a.get("given", "")))
        elif a.get("literal"):
            parts = a["literal"].split()
            out.append((parts[-1], " ".join(parts[:-1])) if len(parts) > 1 else (a["literal"], ""))
    return out


def _initials(given: str) -> str:
    return " ".join(p[0] + "." for p in re.split(r"[\s\-]+", given) if p)


def _year(item) -> str:
    try:
        return str(item["issued"]["date-parts"][0][0])
    except (KeyError, IndexError, TypeError):
        return "s. f."


def cite(item: dict, style: str = "apa") -> str:
    a = _authors(item)
    y = _year(item)
    t = item.get("title", "").strip().rstrip(".")
    c = item.get("container-title", "")
    vol, iss, pg = item.get("volume", ""), item.get("issue", ""), item.get("page", "")
    doi = item.get("DOI", "")
    link = f"https://doi.org/{doi}" if doi else item.get("URL", "")
    pub = item.get("publisher", "")
    if style == "apa":
        if not a:
            names = ""
        elif len(a) == 1:
            names = f"{a[0][0]}, {_initials(a[0][1])}"
        elif len(a) <= 20:
            names = ", ".join(f"{f}, {_initials(g)}" for f, g in a[:-1]) + f", & {a[-1][0]}, {_initials(a[-1][1])}"
        else:
            names = ", ".join(f"{f}, {_initials(g)}" for f, g in a[:19]) + f", … {a[-1][0]}, {_initials(a[-1][1])}"
        head = f"{names} ({y}). {t}." if names else f"{t}. ({y})."
        src = f" *{c}*" + (f", *{vol}*" if vol else "") + (f"({iss})" if iss else "") + (f", {pg}" if pg else "") + "." if c else (f" {pub}." if pub else "")
        return (head + src + (f" {link}" if link else "")).strip()
    if style == "mla":
        if not a:
            names = ""
        elif len(a) == 1:
            names = f"{a[0][0]}, {a[0][1]}."
        elif len(a) == 2:
            names = f"{a[0][0]}, {a[0][1]}, and {a[1][1]} {a[1][0]}."
        else:
            names = f"{a[0][0]}, {a[0][1]}, et al."
        out = f"{names} \"{t}.\" " if names else f"\"{t}.\" "
        if c:
            out += f"*{c}*" + (f", vol. {vol}" if vol else "") + (f", no. {iss}" if iss else "") + f", {y}" + (f", pp. {pg}" if pg else "") + "."
        else:
            out += (f"{pub}, " if pub else "") + f"{y}."
        return (out + (f" {link}." if link else "")).strip()
    if style == "chicago":
        if not a:
            names = ""
        elif len(a) == 1:
            names = f"{a[0][0]}, {a[0][1]}."
        else:
            names = f"{a[0][0]}, {a[0][1]}, " + ", ".join(f"{g} {f}" for f, g in a[1:-1]) + (", " if len(a) > 2 else "") + f"and {a[-1][1]} {a[-1][0]}."
        out = f"{names} {y}. \"{t}.\"" if names else f"\"{t}.\" {y}."
        if c:
            out += f" *{c}*" + (f" {vol}" if vol else "") + (f" ({iss})" if iss else "") + (f": {pg}" if pg else "") + "."
        elif pub:
            out += f" {pub}."
        return (out + (f" {link}." if link else "")).strip()
    if style == "harvard":
        names = ", ".join(f"{f}, {_initials(g)}" for f, g in a[:-1]) + (" and " if len(a) > 1 else "") + (f"{a[-1][0]}, {_initials(a[-1][1])}" if a else "")
        out = f"{names} ({y}) '{t}'," if names else f"'{t}' ({y}),"
        out += f" *{c}*" + (f", {vol}" if vol else "") + (f"({iss})" if iss else "") + (f", pp. {pg}" if pg else "") + "." if c else (f" {pub}." if pub else "")
        return (out + (f" Available at: {link}" if link else "")).strip()
    raise ValueError("Estilo no soportado (apa, mla, chicago, harvard).")


def in_text(item: dict, style: str = "apa", page: str = "") -> str:
    a = _authors(item)
    y = _year(item)
    if not a:
        short = (item.get("title", "")[:30] + "…")
        name = f"«{short}»"
    elif len(a) == 1:
        name = a[0][0]
    elif len(a) == 2:
        name = f"{a[0][0]} {'&' if style == 'apa' else 'and'} {a[1][0]}"
    else:
        name = f"{a[0][0]} et al."
    if style == "mla":
        return f"({name}{' ' + page if page else ''})"
    return f"({name}, {y}{', p. ' + page if page else ''})"


# ---------------------------------------------------------------- importación BibTeX / RIS
def parse_bibtex(text: str) -> list[dict]:
    items = []
    for m in re.finditer(r"@(\w+)\s*\{\s*[^,]*,(.*?)\n\}", text, re.S):
        kind, body = m.group(1).lower(), m.group(2)
        fields = {k.lower(): v.strip().strip("{}\"").replace("{", "").replace("}", "") for k, v in
                  re.findall(r"(\w+)\s*=\s*(\{(?:[^{}]|\{[^{}]*\})*\}|\"[^\"]*\"|\d+)", body)}
        authors = [{"family": p.split(",")[0].strip(), "given": p.split(",")[1].strip()} if "," in p else
                   {"literal": p.strip()} for p in re.split(r"\s+and\s+", fields.get("author", "")) if p.strip()]
        items.append({"title": fields.get("title", ""), "author": authors,
                      "issued": {"date-parts": [[int(fields["year"])]]} if fields.get("year", "").isdigit() else {},
                      "container-title": fields.get("journal") or fields.get("booktitle", ""), "publisher": fields.get("publisher", ""),
                      "volume": fields.get("volume", ""), "issue": fields.get("number", ""), "page": fields.get("pages", "").replace("--", "–"),
                      "DOI": fields.get("doi", ""), "URL": fields.get("url", ""),
                      "type": {"article": "journal-article", "book": "book", "incollection": "book-chapter"}.get(kind, kind),
                      "_origin": "BibTeX importado", "_verified": False})
    return items


def parse_ris(text: str) -> list[dict]:
    items, cur = [], None
    for line in text.splitlines():
        m = re.match(r"^([A-Z][A-Z0-9])\s{2}-\s?(.*)$", line)
        if not m:
            continue
        tag, val = m.group(1), m.group(2).strip()
        if tag == "TY":
            cur = {"author": [], "type": {"JOUR": "journal-article", "BOOK": "book", "CHAP": "book-chapter"}.get(val, val.lower()),
                   "_origin": "RIS importado", "_verified": False}
        elif cur is None:
            continue
        elif tag in ("AU", "A1"):
            f, _, g = val.partition(",")
            cur["author"].append({"family": f.strip(), "given": g.strip()})
        elif tag in ("TI", "T1"):
            cur["title"] = val
        elif tag in ("PY", "Y1") and val[:4].isdigit():
            cur["issued"] = {"date-parts": [[int(val[:4])]]}
        elif tag in ("JO", "JF", "T2"):
            cur["container-title"] = val
        elif tag == "VL":
            cur["volume"] = val
        elif tag == "IS":
            cur["issue"] = val
        elif tag == "SP":
            cur["page"] = val
        elif tag == "EP" and cur.get("page"):
            cur["page"] += "–" + val
        elif tag == "DO":
            cur["DOI"] = val
        elif tag == "UR":
            cur["URL"] = val
        elif tag == "PB":
            cur["publisher"] = val
        elif tag == "ER":
            items.append(cur)
            cur = None
    return items


# ---------------------------------------------------------------- gestor de bibliografía
def add_reference(item: dict, project: str = "General", notes: str = "") -> dict:
    db = get_db()
    ev = evaluate_source(item)
    rid = db.insert("refs", {"project": project[:80], "data": item, "verified": int(bool(item.get("_verified"))),
                             "verification": item.get("_origin", "manual"), "source_kind": ev["kind"], "notes": notes,
                             "created_at": time.time()})
    db.log("reference", item.get("title", "")[:120], "ref", rid)
    return get_db().one("SELECT * FROM refs WHERE id = ?", (rid,))


def bibliography(project: str | None = None, style: str = "apa") -> dict:
    db = get_db()
    rows = db.query("SELECT * FROM refs" + (" WHERE project = ?" if project else "") + " ORDER BY id", (project,) if project else ())  # nosec B608 - fragmentos fijos, valor parametrizado
    entries = []
    for r in rows:
        it = r["data"]
        entries.append({"id": r["id"], "citation": cite(it, style), "in_text": in_text(it, style), "verified": bool(r["verified"]),
                        "kind": r["source_kind"], "evaluation": evaluate_source(it)})
    key = (lambda e: re.sub(r"[^\w]", "", e["citation"].lower()))
    entries.sort(key=key)
    md = [f"# Bibliografía ({style.upper()})", ""] + [
        f"- {e['citation']}" + ("" if e["verified"] else " _(no verificada)_") for e in entries]
    return {"style": style, "entries": entries, "markdown": "\n".join(md),
            "unverified": sum(1 for e in entries if not e["verified"])}


def contrast_sources(docs: list[dict]) -> dict:
    """Contrasta varias fuentes subidas: coincidencias y posibles contradicciones."""
    from ..documents.analyze import analyze, compare
    cmp = compare([{"title": d["title"], "text": d["text"], "analysis": d.get("analysis") or analyze(d["structure"]["blocks"])} for d in docs])
    numbers = {}
    for d in docs:
        for y in set(re.findall(r"\b(1\d{3}|20\d{2})\b", d["text"])):
            numbers.setdefault(y, set()).add(d["title"])
    return cmp | {"note": "Las «posibles contradicciones» son definiciones del mismo término que difieren entre documentos: revísalas tú."}
