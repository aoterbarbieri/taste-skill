import time

from conftest import SAMPLE_MD, make_doc

from studyai.generators import exams

DOC = make_doc(SAMPLE_MD + "\n## Física\nLa velocidad se calcula como v = d / t.\n", "Rev")


def test_exam_respects_duration_and_has_variety():
    e = exams.build_exam([DOC], "media", 20, seed=7)
    used = sum(exams.MINUTES[q["type"]] for q in e["questions"])
    assert used <= 21
    assert len({q["type"] for q in e["questions"]}) >= 3
    assert all(q["source"] for q in e["questions"])


def test_perfect_answers_get_full_marks():
    e = exams.build_exam([DOC], "dificil", 40, seed=11)
    g = exams.grade_exam(e, {q["id"]: str(q["answer"]) for q in e["questions"]})
    assert g["percent"] == 100.0


def test_wrong_answers_explained():
    e = exams.build_exam([DOC], "facil", 10, types=["test"], seed=2)
    q = e["questions"][0]
    wrong = next(o for o in q["options"] if o != q["answer"])
    r = exams.grade_question(q, wrong)
    assert not r["correct"] and q["answer"] in r["feedback"]


def test_practical_problem_is_computed_correctly():
    qs = exams.q_practical({"formulas": [{"formula": "v = d / t", "section": "Física", "loc": ""}]}, __import__("random").Random(1))
    q = qs[0]
    env = dict(x.split(" = ") for x in q["prompt"].split(" si ")[1].rstrip(".").split(", "))
    assert abs(float(q["answer"]) - float(env["d"]) / float(env["t"])) < 0.01


def test_sm2_schedule():
    c = {"ease": 2.5, "repetitions": 0, "interval_days": 0, "lapses": 0}
    now = time.time()
    c1 = exams.sm2(c, 5, now)
    c2 = exams.sm2(c1, 5, now)
    c3 = exams.sm2(c2, 4, now)
    assert (c1["interval_days"], c2["interval_days"]) == (1, 6) and c3["interval_days"] > 6
    fail = exams.sm2(c3, 1, now)
    assert fail["repetitions"] == 0 and fail["interval_days"] == 1 and fail["lapses"] == 1


def test_flashcards_and_progress():
    cards = exams.make_flashcards([DOC])
    assert any("Ilustración" in c["front"] for c in cards)
    p = exams.progress()
    assert "topics" in p and "flashcards" in p
    plan = exams.study_plan(["Causas"])
    assert [x["day"] for x in plan] == [1, 2, 4, 7]
