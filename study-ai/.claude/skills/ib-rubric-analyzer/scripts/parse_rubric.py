#!/usr/bin/env python3
"""Extrae criterios, puntuaciones y bandas de una rúbrica en texto. Solo biblioteca estándar."""
from __future__ import annotations

import json
import re
import sys

CRIT = re.compile(r"^(?:Criterion|Criterio)\s*([A-Z]|\d)\s*[:.\-–—]?\s*(.+?)(?:\s*\(?\s*(\d{1,2})\s*(?:marks|puntos|points|pts)\s*\)?)?\s*$", re.I)
BAND = re.compile(r"^\s*(\d{1,2})\s*[–\-—]\s*(\d{1,2})\s+(.*)$")
TERMS = re.compile(r"\b(define|describe|explain|analy[sz]e|evaluate|discuss|justify|compare|identify|demonstrate|"
                   r"limited|adequate|good|excellent|clear|focused|effective|partial|superficial|"
                   r"describe|explica|analiza|evalúa|discute|justifica|compara|limitad[oa]|adecuad[oa]|excelente|clar[oa])\w*", re.I)


def parse(text: str) -> dict:
    crits, cur = [], None
    for raw in text.splitlines():
        line = raw.strip().lstrip("#").strip()
        if not line:
            continue
        m = CRIT.match(line)
        if m:
            cur = {"id": m.group(1).upper(), "name": m.group(2).strip(" :.-"), "max": int(m.group(3)) if m.group(3) else None, "bands": []}
            crits.append(cur)
            continue
        if cur is None:
            continue
        b = BAND.match(line)
        if b:
            cur["bands"].append({"from": int(b.group(1)), "to": int(b.group(2)), "descriptor": b.group(3).strip()})
            cur["max"] = max(cur["max"] or 0, int(b.group(2)))
        elif cur["bands"]:
            cur["bands"][-1]["descriptor"] += " " + line
    for c in crits:
        c["key_terms"] = sorted({t.lower() for b in c["bands"] for t in TERMS.findall(b["descriptor"])})
        c["top_band"] = c["bands"][-1]["descriptor"] if c["bands"] else "no consta en la rúbrica"
    return {"criteria": crits, "total": sum(c["max"] or 0 for c in crits)}


if __name__ == "__main__":
    print(json.dumps(parse(open(sys.argv[1], encoding="utf-8").read()), ensure_ascii=False, indent=2))
