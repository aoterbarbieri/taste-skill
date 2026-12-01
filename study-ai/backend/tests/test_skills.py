"""Valida el ecosistema de skills: formato oficial, las 30 académicas, instrucciones funcionales e integración."""
from studyai.skills_runtime.loader import SKILLS_DIR, load_all, skill_instructions, validate_skill_dir

ACADEMIC = ["study-planner", "smart-summarizer", "concept-explainer", "active-recall", "flashcards-generator",
            "visual-outliner", "mindmap-generator", "concept-mapper", "comparison-tables", "study-guides",
            "ib-tutor", "ib-essay-coach", "ib-internal-assessment", "ib-extended-essay", "ib-rubric-analyzer",
            "exam-simulator", "exam-question-generator", "markscheme-evaluator", "spaced-repetition", "knowledge-gap-detector",
            "document-creator", "presentation-designer", "pdf-analyzer", "notes-organizer", "academic-citations",
            "research-assistant", "source-verifier", "critical-thinking-coach", "academic-translator", "bibliography-manager"]
TECHNICAL = ["mermaid-diagrams", "latex-math", "ocr-notes", "academic-qa"]


def test_all_30_academic_skills_exist_and_are_valid():
    for name in ACADEMIC + TECHNICAL:
        d = SKILLS_DIR / name
        assert d.is_dir(), f"falta la skill {name}"
        assert validate_skill_dir(d) == [], (name, validate_skill_dir(d))
    assert len(ACADEMIC) == 30


def test_metadata_and_examples():
    skills = load_all()
    for name in ACADEMIC + TECHNICAL:
        s = skills[name]
        assert s["category"] != "general" and s["version"] == "1.0", name
        assert "ejemplo" in s["body"].lower() or "```" in s["body"], f"{name} sin ejemplos"
        assert len(s["description"]) >= 150, f"{name}: descripción demasiado corta para activarse bien"


def test_skills_with_scripts_have_tests():
    for name in ACADEMIC + TECHNICAL:
        d = SKILLS_DIR / name
        if (d / "scripts").is_dir():
            assert list((d / "tests").glob("test_*.py")), f"{name} tiene scripts sin pruebas"


def test_skills_feed_ai_prompts():
    txt = skill_instructions("smart-summarizer")
    assert txt.startswith("### Skill activa: smart-summarizer") and "Reglas innegociables" in txt
