#!/usr/bin/env python3
"""Comprobaciones sintácticas básicas de LaTeX matemático (sin dependencias)."""
from __future__ import annotations

import re
import sys


def check(src: str) -> list[str]:
    errs = []
    s = re.sub(r"\\[{}$%&_#]", "", src)  # caracteres escapados
    depth = 0
    for ch in s:
        if ch == "{":
            depth += 1
        elif ch == "}":
            depth -= 1
            if depth < 0:
                errs.append("Llave de cierre «}» sin apertura.")
                depth = 0
    if depth > 0:
        errs.append(f"Faltan {depth} llave(s) de cierre «}}».")
    singles = len(re.findall(r"(?<!\$)\$(?!\$)", s))
    if singles % 2:
        errs.append("Número impar de «$»: delimitador de fórmula sin cerrar.")
    if s.count("$$") % 2:
        errs.append("Número impar de «$$».")
    if len(re.findall(r"\\left\b", s)) != len(re.findall(r"\\right\b", s)):
        errs.append("\\left y \\right desequilibrados.")
    for m in re.finditer(r"\\[dt]?frac\s*", s):
        rest = s[m.end():]
        args = 0
        i = 0
        while args < 2 and i < len(rest):
            if rest[i] == "{":
                d, j = 1, i + 1
                while j < len(rest) and d:
                    d += {"{": 1, "}": -1}.get(rest[j], 0)
                    j += 1
                args += 1
                i = j
            elif rest[i].isspace():
                i += 1
            elif rest[i].isalnum():
                args += 1
                i += 1
            else:
                break
        if args < 2:
            errs.append("\\frac necesita dos argumentos: \\frac{num}{den}.")
    begins = re.findall(r"\\begin\{(\w+\*?)\}", s)
    ends = re.findall(r"\\end\{(\w+\*?)\}", s)
    for env in set(begins) | set(ends):
        if begins.count(env) != ends.count(env):
            errs.append(f"Entorno «{env}» sin cerrar o sin abrir.")
    return errs


if __name__ == "__main__":
    e = check(sys.argv[1] if len(sys.argv) > 1 else sys.stdin.read())
    print("\n".join(e) if e else "OK")
    sys.exit(1 if e else 0)
