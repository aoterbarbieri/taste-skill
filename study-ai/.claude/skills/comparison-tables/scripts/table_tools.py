#!/usr/bin/env python3
"""Utilidades para tablas Markdown: convertir a CSV (seguro para Excel) y comprobar su calidad."""
from __future__ import annotations

import argparse
import csv
import re
import sys


def parse_md_table(text: str) -> list[list[str]]:
    rows = []
    for line in text.splitlines():
        s = line.strip()
        if not s.startswith("|"):
            continue
        if re.match(r"^\|[\s:\-|]+\|$", s):
            continue
        rows.append([c.strip() for c in s.strip("|").split("|")])
    return rows


def check(rows: list[list[str]]) -> list[str]:
    warn = []
    if not rows:
        return ["No se ha encontrado ninguna tabla."]
    n = len(rows[0])
    for i, r in enumerate(rows[1:], 2):
        if len(r) != n:
            warn.append(f"Fila {i}: {len(r)} celdas (se esperaban {n}).")
        for j, c in enumerate(r):
            if not c:
                warn.append(f"Fila {i}, columna {j + 1}: vacía (escribe «— (no consta)» si no hay datos).")
            elif len(c.split()) > 15:
                warn.append(f"Fila {i}, columna {j + 1}: más de 15 palabras.")
    return warn


def safe(cell: str) -> str:
    return "'" + cell if cell[:1] in "=+-@" else cell


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("file")
    ap.add_argument("--csv", action="store_true")
    ap.add_argument("--check", action="store_true")
    a = ap.parse_args()
    rows = parse_md_table(open(a.file, encoding="utf-8").read())
    if a.check or not a.csv:
        for w in check(rows):
            print("AVISO:", w)
    if a.csv:
        csv.writer(sys.stdout).writerows([[safe(c) for c in r] for r in rows])


if __name__ == "__main__":
    main()
