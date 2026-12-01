#!/usr/bin/env python3
"""Formatea una referencia CSL simplificada en APA 7, MLA 9, Chicago autor-fecha o Harvard. Solo biblioteca estándar."""
from __future__ import annotations

import json
import re
import sys


def authors(item):
    out = []
    for a in item.get("author", []) or []:
        if a.get("family"):
            out.append((a["family"], a.get("given", "")))
        elif a.get("literal"):
            p = a["literal"].split()
            out.append((p[-1], " ".join(p[:-1])))
    return out


def ini(g: str) -> str:
    return " ".join(x[0] + "." for x in re.split(r"[\s\-]+", g) if x)


def year(item) -> str:
    try:
        return str(item["issued"]["date-parts"][0][0])
    except (KeyError, IndexError, TypeError):
        return "s. f."


def cite(item: dict, style: str) -> str:
    a, y, t = authors(item), year(item), item.get("title", "").rstrip(".")
    c, v, i, p = item.get("container-title", ""), item.get("volume", ""), item.get("issue", ""), item.get("page", "")
    link = f"https://doi.org/{item['DOI']}" if item.get("DOI") else item.get("URL", "")
    if style == "apa":
        n = (", ".join(f"{f}, {ini(g)}" for f, g in a[:-1]) + (", & " if len(a) > 1 else "") + (f"{a[-1][0]}, {ini(a[-1][1])}" if a else ""))
        s = f"{n} ({y}). {t}." if n else f"{t}. ({y})."
        if c:
            s += f" *{c}*" + (f", *{v}*" if v else "") + (f"({i})" if i else "") + (f", {p}" if p else "") + "."
        return (s + (f" {link}" if link else "")).strip()
    if style == "mla":
        n = "" if not a else f"{a[0][0]}, {a[0][1]}." if len(a) == 1 else f"{a[0][0]}, {a[0][1]}, and {a[1][1]} {a[1][0]}." if len(a) == 2 else f"{a[0][0]}, {a[0][1]}, et al."
        s = f"{n} \"{t}.\"".strip()
        s += (f" *{c}*" + (f", vol. {v}" if v else "") + (f", no. {i}" if i else "") + f", {y}" + (f", pp. {p}" if p else "") + ".") if c else f" {y}."
        return (s + (f" {link}." if link else "")).strip()
    if style == "chicago":
        n = "" if not a else f"{a[0][0]}, {a[0][1]}." if len(a) == 1 else f"{a[0][0]}, {a[0][1]}, " + "".join(f"{g} {f}, " for f, g in a[1:-1]) + f"and {a[-1][1]} {a[-1][0]}."
        s = f"{n} {y}. \"{t}.\"".strip()
        if c:
            s += f" *{c}*" + (f" {v}" if v else "") + (f" ({i})" if i else "") + (f": {p}" if p else "") + "."
        return (s + (f" {link}." if link else "")).strip()
    if style == "harvard":
        n = ", ".join(f"{f}, {ini(g)}" for f, g in a[:-1]) + (" and " if len(a) > 1 else "") + (f"{a[-1][0]}, {ini(a[-1][1])}" if a else "")
        s = f"{n} ({y}) '{t}',".strip()
        if c:
            s += f" *{c}*" + (f", {v}" if v else "") + (f"({i})" if i else "") + (f", pp. {p}" if p else "") + "."
        return (s + (f" Available at: {link}" if link else "")).strip()
    raise ValueError("Estilo no soportado")


if __name__ == "__main__":
    print(cite(json.load(open(sys.argv[1], encoding="utf-8")), sys.argv[2] if len(sys.argv) > 2 else "apa"))
