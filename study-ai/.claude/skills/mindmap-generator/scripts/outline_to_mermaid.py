#!/usr/bin/env python3
"""Convierte un esquema indentado (2 espacios por nivel) en un mapa mental Mermaid. Solo biblioteca estándar."""
from __future__ import annotations

import re
import sys

BAD = re.compile(r'[()\[\]{}"`<>|#;]')


def clean(label: str) -> str:
    return re.sub(r"\s+", " ", BAD.sub(" ", label)).strip()


def parse(text: str) -> list[tuple[int, str]]:
    items = []
    for raw in text.splitlines():
        if not raw.strip():
            continue
        indent = len(raw) - len(raw.lstrip(" "))
        items.append((indent // 2, clean(raw.strip().lstrip("-*• "))))
    return items


def check(items: list[tuple[int, str]]) -> list[str]:
    warn = []
    if not items or items[0][0] != 0:
        warn.append("La primera línea debe ser el tema central sin sangría.")
    branches = sum(1 for d, _ in items if d == 1)
    if not 4 <= branches <= 7:
        warn.append(f"Hay {branches} ramas principales (recomendado 4-7).")
    for d, label in items:
        if d > 4:
            warn.append(f"«{label}» está a profundidad {d} (máximo 4).")
        if len(label.split()) > 6:
            warn.append(f"«{label}» tiene más de 6 palabras: usa palabras clave.")
    return warn


def to_mermaid(items: list[tuple[int, str]]) -> str:
    lines = ["mindmap"]
    for i, (d, label) in enumerate(items):
        if i == 0:
            lines.append(f"  root(({label}))")
        else:
            lines.append("  " * (d + 1) + label)
    return "\n".join(lines)


def main() -> None:
    text = open(sys.argv[1], encoding="utf-8").read() if len(sys.argv) > 1 else sys.stdin.read()
    items = parse(text)
    for w in check(items):
        print("AVISO:", w, file=sys.stderr)
    print(to_mermaid(items))


if __name__ == "__main__":
    main()
