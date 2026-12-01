#!/usr/bin/env python3
"""Heurística de fidelidad: qué afirmaciones de un texto tienen respaldo léxico en la fuente (sin dependencias)."""
from __future__ import annotations

import json
import re
import sys
import unicodedata

STOP = set("""de la el en y a los las del que se un una por con para es son su al lo como más o pero sus le ya fue
the of and to in is that for on with as by are was this be it from""".split())


def norm(s: str) -> str:
    return "".join(c for c in unicodedata.normalize("NFD", s.lower()) if unicodedata.category(c) != "Mn")


def toks(s: str) -> list[str]:
    return [w[:7] for w in re.findall(r"[a-z0-9ñ]+", norm(s)) if w not in STOP and len(w) > 2]


def claims(md: str) -> list[str]:
    out = []
    for line in md.splitlines():
        if re.match(r"^#\s", line) or line.strip().startswith(">"):
            continue
        line = re.sub(r"^\s*(#+|[-*+]|\d+[.)])\s*", "", line)
        line = re.sub(r"[*_`]", "", line).strip()
        if not line or set(line) <= set("|-: ") or line.endswith(":"):
            continue
        for cell in line.split("|"):
            out += [s.strip() for s in re.split(r"(?<=[.!?])\s+", cell) if len(toks(s)) >= 4]
    return out


def score(output: str, source: str, threshold: float = 0.6) -> dict:
    vocab = set(toks(source))
    res, ok = [], 0
    for c in claims(output):
        if "[EXPLICACIÓN]" in c.upper() or "[VERIFICAR]" in c.upper():
            continue
        t = toks(c)
        s = sum(1 for w in t if w in vocab) / len(t)
        if s >= threshold:
            ok += 1
        else:
            res.append({"claim": c, "support": round(s, 2)})
    total = ok + len(res)
    return {"supported": ok, "total": total, "ratio": round(ok / total, 2) if total else 1.0, "review": res}


if __name__ == "__main__":
    out = open(sys.argv[1], encoding="utf-8").read()
    src = open(sys.argv[2], encoding="utf-8").read()
    print(json.dumps(score(out, src), ensure_ascii=False, indent=2))
