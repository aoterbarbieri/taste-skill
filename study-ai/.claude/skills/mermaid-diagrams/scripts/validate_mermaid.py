#!/usr/bin/env python3
"""Validador ligero de sintaxis Mermaid (sin dependencias). Devuelve código 1 si hay errores."""
from __future__ import annotations

import re
import sys

TYPES = ("flowchart", "graph", "mindmap", "timeline", "sequenceDiagram", "classDiagram", "stateDiagram", "stateDiagram-v2",
         "erDiagram", "pie", "quadrantChart", "gantt", "journey")


def validate(src: str) -> list[str]:
    errs = []
    lines = [l for l in src.splitlines() if l.strip() and not l.strip().startswith("%%")]
    if not lines:
        return ["Diagrama vacío."]
    kind = lines[0].strip().split()[0]
    if kind not in TYPES:
        errs.append(f"Primera línea: tipo desconocido «{kind}».")
    for n, l in enumerate(lines[1:], 2):
        s = l.strip()
        if s.count('"') % 2:
            errs.append(f"Línea {n}: comillas desparejadas.")
        if kind in ("flowchart", "graph"):
            stripped = re.sub(r'"[^"]*"', '""', s)
            for o, c in ("[]", "()", "{}"):
                if stripped.count(o) != stripped.count(c):
                    errs.append(f"Línea {n}: «{o}{c}» desequilibrados (entrecomilla la etiqueta).")
            if re.search(r"-->\s*$|^\s*-->", stripped):
                errs.append(f"Línea {n}: flecha sin origen o destino.")
            if re.match(r"^[A-Za-z0-9_]+\s+[A-Za-z0-9_]+\s*(-->|---)", stripped):
                errs.append(f"Línea {n}: ID con espacios; usa IDs sin espacios y el texto en la etiqueta.")
            if re.search(r"\|[^|]*\"[^|]*\|", s):
                errs.append(f"Línea {n}: no uses comillas dentro de la etiqueta de flecha |…|.")
        if kind == "mindmap" and re.search(r"[\[\]{}]", s) and not s.startswith("root"):
            errs.append(f"Línea {n}: evita corchetes/llaves en nodos de mindmap.")
        if kind == "timeline" and not s.startswith(("title", "section")) and s.count(":") < 1:
            errs.append(f"Línea {n}: en timeline usa «periodo : evento».")
    if kind == "mindmap":
        roots = [l for l in lines[1:] if len(l) - len(l.lstrip()) == min(len(x) - len(x.lstrip()) for x in lines[1:])]
        if len(roots) != 1:
            errs.append("mindmap debe tener un único nodo raíz.")
    return errs


if __name__ == "__main__":
    e = validate(open(sys.argv[1], encoding="utf-8").read())
    print("\n".join(e) if e else "OK")
    sys.exit(1 if e else 0)
