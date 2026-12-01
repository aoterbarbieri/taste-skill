#!/usr/bin/env python3
"""Convierte tarjetas JSON a CSV importable en Anki y valida su calidad. Solo biblioteca estándar."""
from __future__ import annotations

import csv
import json
import sys


def validate(cards: list[dict]) -> list[str]:
    problems, seen = [], set()
    for i, c in enumerate(cards, 1):
        front, back = str(c.get("front", "")).strip(), str(c.get("back", "")).strip()
        if not front or not back:
            problems.append(f"Tarjeta {i}: anverso o reverso vacío.")
        if len(back.split()) > 40:
            problems.append(f"Tarjeta {i}: respuesta de más de 40 palabras; divídela.")
        key = front.lower()
        if key in seen:
            problems.append(f"Tarjeta {i}: duplicada.")
        seen.add(key)
        if not c.get("source"):
            problems.append(f"Tarjeta {i}: sin fuente.")
    return problems


def to_rows(cards: list[dict]) -> list[list[str]]:
    rows = []
    for c in cards:
        back = str(c["back"])
        if c.get("source"):
            back += f"<br><small>Fuente: {c['source']}</small>"
        tags = str(c.get("topic", "")).replace(" ", "_")
        rows.append([str(c["front"]), back, tags])
    return rows


def main() -> None:
    cards = json.load(open(sys.argv[1], encoding="utf-8")) if len(sys.argv) > 1 else json.load(sys.stdin)
    for p in validate(cards):
        print("AVISO:", p, file=sys.stderr)
    w = csv.writer(sys.stdout, delimiter=";")
    sys.stdout.write("#separator:Semicolon\n#html:true\n#tags column:3\n")
    w.writerows(to_rows(cards))


if __name__ == "__main__":
    main()
