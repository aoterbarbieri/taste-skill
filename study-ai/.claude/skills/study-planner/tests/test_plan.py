import importlib.util
from pathlib import Path

spec = importlib.util.spec_from_file_location("plan", Path(__file__).parents[1] / "scripts" / "plan.py")
plan = importlib.util.module_from_spec(spec); spec.loader.exec_module(plan)

CFG = {"start": "2026-12-01", "hours_per_day": 2, "blocked": ["2026-12-06"],
       "exams": [{"subject": "Historia", "date": "2026-12-12", "topics": [{"name": "Revolución", "mastery": "bajo"}, {"name": "Imperio", "mastery": "alto"}]},
                 {"subject": "Física", "date": "2026-12-15", "topics": [{"name": "Cinemática", "mastery": "medio"}]}]}


def test_capacity_blocked_and_mock_exam():
    r = plan.build(CFG)
    per_day = {}
    for p in r["plan"]:
        per_day[p["date"]] = per_day.get(p["date"], 0) + p["minutes"]
    assert max(per_day.values()) <= 120
    assert "2026-12-06" not in per_day
    assert any(p["task"] == "Simulacro cronometrado" and p["subject"] == "Historia" and p["date"] <= "2026-12-10" for p in r["plan"])
    rev = [p for p in r["plan"] if p["topic"] == "Revolución"]
    assert len(rev) >= 3, "los temas de dominio bajo deben repetirse"


def test_impossible_plan_warns():
    r = plan.build({"start": "2026-12-10", "hours_per_day": 1, "exams": [{"subject": "X", "date": "2026-12-11", "topics": []}]})
    assert r["warnings"]
