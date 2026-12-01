#!/usr/bin/env python3
"""Clasifica temas por dominio a partir de un CSV de intentos (topic,correct,score,date). Solo biblioteca estándar."""
from __future__ import annotations

import csv
import json
import sys
from collections import defaultdict


def classify(rows: list[dict]) -> list[dict]:
    by = defaultdict(list)
    for r in rows:
        by[r["topic"]].append(r)
    out = []
    for topic, items in by.items():
        items.sort(key=lambda r: r.get("date", ""))
        n = len(items)
        acc = sum(float(r.get("score", r.get("correct", 0))) for r in items) / n
        last3 = items[-3:]
        recent_fails = sum(1 for r in last3 if str(r.get("correct", "1")) in ("0", "False", "false"))
        if n < 3 and acc >= 0.5:
            status = "en progreso (pocos datos)"
        elif acc >= 0.8 and recent_fails == 0:
            status = "dominado"
        elif acc < 0.5 or recent_fails >= 2:
            status = "necesita refuerzo"
        else:
            status = "en progreso"
        out.append({"topic": topic, "attempts": n, "accuracy": round(acc * 100), "status": status})
    order = {"necesita refuerzo": 0, "en progreso": 1, "en progreso (pocos datos)": 2, "dominado": 3}
    return sorted(out, key=lambda x: (order[x["status"]], x["accuracy"]))


if __name__ == "__main__":
    rows = list(csv.DictReader(open(sys.argv[1], encoding="utf-8")))
    print(json.dumps(classify(rows), ensure_ascii=False, indent=2))
