#!/usr/bin/env python3
"""Comprueba referencias (lista JSON estilo CSL): formato de DOI/ISBN, datos imposibles y duplicados.
Con --online consulta Crossref para cada DOI (solo se envía el DOI)."""
from __future__ import annotations

import datetime as dt
import json
import re
import sys
import urllib.parse
import urllib.request

WEAK = ("blogspot", "wordpress.com", "medium.com", "quora", "brainly", "rincondelvago", "monografias.com", "buenastareas")
GENERIC = re.compile(r"^(untitled|sin título|document|documento|article|artículo|introduction|introducción)$", re.I)


def isbn_ok(isbn: str) -> bool:
    d = re.sub(r"[^0-9Xx]", "", isbn)
    if len(d) == 10:
        s = sum((10 - i) * (10 if c in "Xx" else int(c)) for i, c in enumerate(d))
        return s % 11 == 0
    if len(d) == 13 and d.isdigit():
        s = sum((1 if i % 2 == 0 else 3) * int(c) for i, c in enumerate(d[:12]))
        return (10 - s % 10) % 10 == int(d[12])
    return False


def check(item: dict) -> list[str]:
    p = []
    if not str(item.get("title", "")).strip():
        p.append("Falta el título.")
    elif GENERIC.match(item["title"].strip()):
        p.append("Título genérico: posible referencia incompleta.")
    if not item.get("author"):
        p.append("Falta el autor (usa el organismo responsable si no hay persona).")
    try:
        y = int(item["issued"]["date-parts"][0][0])
        if y > dt.date.today().year + 1 or y < 1000:
            p.append(f"Año imposible: {y}.")
    except (KeyError, IndexError, TypeError, ValueError):
        p.append("Falta el año (o usa «s. f.»).")
    doi = str(item.get("DOI", "")).strip()
    if doi and not re.match(r"^10\.\d{4,9}/\S+$", doi):
        p.append(f"DOI con formato inválido: {doi}")
    if item.get("ISBN") and not isbn_ok(str(item["ISBN"])):
        p.append(f"ISBN no válido (dígito de control): {item['ISBN']}")
    host = urllib.parse.urlparse(str(item.get("URL", ""))).netloc.lower()
    if host and any(w in host for w in WEAK):
        p.append(f"{host} no es una fuente académica.")
    return p


def crossref(doi: str) -> dict | None:
    req = urllib.request.Request(f"https://api.crossref.org/works/{urllib.parse.quote(doi, safe='/')}",
                                 headers={"User-Agent": "STUDY-AI source-verifier"})
    try:
        with urllib.request.urlopen(req, timeout=15) as r:
            return json.load(r)["message"]
    except Exception:  # noqa: BLE001
        return None


def title_match(a: str, b: str) -> bool:
    ta = set(re.findall(r"\w{4,}", a.lower()))
    tb = set(re.findall(r"\w{4,}", b.lower()))
    return bool(ta) and len(ta & tb) / len(ta) >= 0.6


def main() -> None:
    items = json.load(open(sys.argv[1], encoding="utf-8"))
    online = "--online" in sys.argv
    seen = {}
    for n, it in enumerate(items, 1):
        probs = check(it)
        key = (str(it.get("DOI", "")).lower() or re.sub(r"\W", "", str(it.get("title", "")).lower()))
        if key and key in seen:
            probs.append(f"Duplicada de la referencia {seen[key]}.")
        seen.setdefault(key, n)
        if online and it.get("DOI") and not probs:
            m = crossref(it["DOI"])
            if m is None:
                probs.append("El DOI no se encuentra en Crossref: NO VERIFICADA.")
            elif not title_match(it.get("title", ""), (m.get("title") or [""])[0]):
                probs.append(f"El DOI corresponde a otro título: «{(m.get('title') or [''])[0]}».")
        print(f"[{n}] {it.get('title', '(sin título)')[:70]}: " + ("OK" if not probs else " | ".join(probs)))


if __name__ == "__main__":
    main()
