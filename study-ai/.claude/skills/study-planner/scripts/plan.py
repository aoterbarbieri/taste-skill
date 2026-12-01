#!/usr/bin/env python3
"""Genera un plan de estudio hacia atrás con repaso espaciado. Solo biblioteca estándar."""
from __future__ import annotations

import argparse
import csv
import datetime as dt
import json
import sys

SESSIONS = {"bajo": 3, "medio": 2, "alto": 1}
TASKS = ["Leer y crear esquema", "Preguntas de práctica sin apuntes", "Tarjetas + explicar en voz alta",
         "Repaso de errores"]
REVIEW_OFFSETS = [1, 3, 7]
SESSION_MIN = 50


def build(cfg: dict) -> dict:
    start = dt.date.fromisoformat(cfg["start"])
    cap = int(float(cfg.get("hours_per_day", 2)) * 60)
    blocked = {dt.date.fromisoformat(d) for d in cfg.get("blocked", [])}
    load: dict[dt.date, int] = {}
    plan, warnings = [], []

    def place(day: dt.date, latest: dt.date, item: dict, minutes: int) -> bool:
        d = day
        while d <= latest:
            if d not in blocked and load.get(d, 0) + minutes <= cap:
                load[d] = load.get(d, 0) + minutes
                plan.append({**item, "date": d.isoformat(), "minutes": minutes})
                return True
            d += dt.timedelta(days=1)
        return False

    for ex in sorted(cfg["exams"], key=lambda e: e["date"]):
        exam = dt.date.fromisoformat(ex["date"])
        last_study = exam - dt.timedelta(days=2)
        if last_study < start:
            warnings.append(f"{ex['subject']}: no hay tiempo suficiente antes del {ex['date']}.")
            continue
        # simulacro 2-3 días antes y repaso ligero la víspera
        place(exam - dt.timedelta(days=3), exam - dt.timedelta(days=2),
              {"subject": ex["subject"], "topic": "Todos", "task": "Simulacro cronometrado"}, 60)
        place(exam - dt.timedelta(days=1), exam - dt.timedelta(days=1),
              {"subject": ex["subject"], "topic": "Todos", "task": "Repaso ligero de tarjetas y descanso"}, 30)
        cursor = start
        for t in ex.get("topics", []):
            n = SESSIONS.get(t.get("mastery", "medio"), 2)
            first = None
            for k in range(n):
                ok = place(cursor, last_study, {"subject": ex["subject"], "topic": t["name"], "task": TASKS[min(k, len(TASKS) - 1)]},
                           SESSION_MIN if k == 0 else 40)
                if not ok:
                    warnings.append(f"{ex['subject']} · {t['name']}: no cabe la sesión {k + 1}; prioriza o añade horas.")
                    break
                if first is None:
                    first = dt.date.fromisoformat(plan[-1]["date"])
            if first:
                for off in REVIEW_OFFSETS[: max(1, 3 - SESSIONS.get(t.get("mastery", "medio"), 2) + 1)]:
                    rd = first + dt.timedelta(days=off)
                    if rd <= last_study:
                        place(rd, last_study, {"subject": ex["subject"], "topic": t["name"], "task": "Repaso espaciado"}, 25)
                cursor = first + dt.timedelta(days=1)
    plan.sort(key=lambda x: (x["date"], x["subject"]))
    totals: dict[str, int] = {}
    for p in plan:
        totals[p["subject"]] = totals.get(p["subject"], 0) + p["minutes"]
    return {"plan": plan, "warnings": warnings, "minutes_by_subject": totals, "cap_minutes_per_day": cap}


def to_markdown(res: dict) -> str:
    out = ["| Fecha | Asignatura | Tema | Tarea | Min |", "|---|---|---|---|---|"]
    out += [f"| {p['date']} | {p['subject']} | {p['topic']} | {p['task']} | {p['minutes']} |" for p in res["plan"]]
    out.append("")
    out += [f"- **{s}**: {m / 60:.1f} h" for s, m in res["minutes_by_subject"].items()]
    out += [f"- ⚠️ {w}" for w in res["warnings"]]
    return "\n".join(out)


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("config")
    ap.add_argument("--csv", action="store_true")
    a = ap.parse_args()
    with open(a.config, encoding="utf-8") as f:
        res = build(json.load(f))
    if a.csv:
        w = csv.DictWriter(sys.stdout, fieldnames=["date", "subject", "topic", "task", "minutes"])
        w.writeheader()
        w.writerows(res["plan"])
    else:
        print(to_markdown(res))


if __name__ == "__main__":
    main()
