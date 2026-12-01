#!/usr/bin/env python3
"""Convierte proposiciones (origen, enlace, destino) en un mapa conceptual Mermaid y lo valida."""
from __future__ import annotations

import re
import sys


def node_id(label: str, ids: dict) -> str:
    if label not in ids:
        ids[label] = f"c{len(ids) + 1}"
    return ids[label]


def clean(s: str) -> str:
    return re.sub(r'["\[\]{}()|<>#;`]', " ", s).strip()


def parse(text: str) -> list[tuple[str, str, str]]:
    out = []
    for line in text.splitlines():
        if not line.strip() or line.startswith("#"):
            continue
        parts = [p.strip() for p in line.split("\t")]
        if len(parts) == 3:
            out.append((clean(parts[0]), clean(parts[1]), clean(parts[2])))
    return out


def check(triples) -> list[str]:
    warn = []
    for a, l, b in triples:
        if not l:
            warn.append(f"Enlace sin palabra entre «{a}» y «{b}».")
        if a == b:
            warn.append(f"«{a}» se enlaza consigo mismo.")
        if len(a.split()) > 5 or len(b.split()) > 5:
            warn.append(f"Concepto demasiado largo en «{a}» / «{b}»: usa sustantivos breves.")
    if len(triples) < 4:
        warn.append("Pocas proposiciones (mínimo recomendado 4).")
    return warn


def to_mermaid(triples) -> str:
    ids: dict[str, str] = {}
    lines = ["flowchart TD"]
    for a, l, b in triples:
        ia, ib = node_id(a, ids), node_id(b, ids)
        lines.append(f'  {ia}["{a}"] -->|{l}| {ib}["{b}"]')
    return "\n".join(lines)


def main() -> None:
    text = open(sys.argv[1], encoding="utf-8").read() if len(sys.argv) > 1 else sys.stdin.read()
    t = parse(text)
    for w in check(t):
        print("AVISO:", w, file=sys.stderr)
    print(to_mermaid(t))


if __name__ == "__main__":
    main()
