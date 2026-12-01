#!/usr/bin/env python3
"""Unifica apuntes Markdown agrupando apartados similares y eliminando frases casi duplicadas."""
from __future__ import annotations

import re
import sys
import unicodedata
from pathlib import Path

STOP = set("de la el en y a los las del que se un una por con para es su al lo como más o the of and to in is".split())


def norm(s: str) -> str:
    return "".join(c for c in unicodedata.normalize("NFD", s.lower()) if unicodedata.category(c) != "Mn")


def toks(s: str) -> set[str]:
    return {w for w in re.findall(r"\w+", norm(s)) if w not in STOP and len(w) > 2}


def sim(a: set, b: set) -> float:
    return len(a & b) / len(a | b) if a and b else 0.0


def sections(text: str):
    cur = ["General", []]
    for line in text.splitlines():
        m = re.match(r"^#{1,6}\s+(.*)", line)
        if m:
            if cur[1]:
                yield cur
            cur = [m.group(1).strip(), []]
        elif line.strip():
            cur[1].extend(s.strip() for s in re.split(r"(?<=[.!?])\s+", line.strip()) if s.strip())
    if cur[1]:
        yield cur


def merge(docs: list[tuple[str, str]]) -> str:
    groups: list[dict] = []
    for name, text in docs:
        for title, sents in sections(text):
            g = next((g for g in groups if sim(toks(title), g["key"]) >= 0.5 or norm(title) == norm(g["title"])), None)
            if g is None:
                g = {"title": title, "key": toks(title), "items": [], "sources": []}
                groups.append(g)
            if name not in g["sources"]:
                g["sources"].append(name)
            for s in sents:
                ts = toks(s)
                dup = next((it for it in g["items"] if sim(ts, it["t"]) >= 0.7), None)
                if dup is None:
                    g["items"].append({"s": s, "t": ts})
                elif len(s) > len(dup["s"]):
                    dup.update(s=s, t=ts)
    out = ["# Apuntes unificados", ""]
    for g in groups:
        out += [f"## {g['title']}", f"*Fuentes: {', '.join(g['sources'])}*", "", " ".join(i["s"] for i in g["items"]), ""]
    return "\n".join(out)


if __name__ == "__main__":
    print(merge([(Path(p).stem, Path(p).read_text(encoding="utf-8")) for p in sys.argv[1:]]))
