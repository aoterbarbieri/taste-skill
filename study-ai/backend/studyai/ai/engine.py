"""Motor de IA: construye prompts seguros (reglas + skill + documentos delimitados)
y llama al proveedor activo."""
from __future__ import annotations

import os

from ..security.prompt_guard import fence, new_tag, system_rules
from ..skills_runtime.loader import skill_instructions
from .providers import AIResult, active_provider, parse_json

LANG_NAMES = {"es": "español", "en": "inglés", "fr": "francés", "de": "alemán", "it": "italiano",
              "pt": "portugués", "ca": "catalán"}
MAX_CONTEXT_CHARS = int(os.environ.get("STUDYAI_MAX_CONTEXT_CHARS", "400000"))


def docs_context(docs: list[dict], tag: str, budget: int = MAX_CONTEXT_CHARS) -> str:
    """Incluye los documentos completos si caben; si no, los recorta de forma proporcional
    avisando de ello (nunca se recorta en silencio)."""
    if not docs:
        return ""
    total = sum(len(d.get("text", "")) for d in docs)
    parts = []
    for d in docs:
        text = d.get("text", "")
        if total > budget:
            share = int(budget * len(text) / total)
            text = text[:share] + f"\n[AVISO: documento recortado a {share} de {len(d['text'])} caracteres por su extensión]"
        parts.append(fence(d["title"], text, tag))
    return "\n\n".join(parts)


def run(task_instructions: str, user_prompt: str, docs: list[dict] | None = None, skill: str | None = None,
        language: str = "es", want_json: bool = False, max_tokens: int = 12000,
        history: list[dict] | None = None) -> tuple[object, AIResult] | None:
    """Ejecuta una tarea con el proveedor activo. Devuelve None si no hay IA configurada."""
    provider = active_provider()
    if provider is None:
        return None
    tag = new_tag()
    system = "\n\n".join(filter(None, [
        "Eres STUDY AI, un asistente académico riguroso para estudiantes de Bachillerato Internacional (IB) "
        "y Bachillerato español. Tu objetivo es que el estudiante aprenda y comprenda.",
        system_rules(tag),
        skill_instructions(skill) if skill else "",
        f"Idioma de la respuesta: {LANG_NAMES.get(language, language)}.",
        task_instructions,
        "Responde SOLO con JSON válido, sin texto adicional." if want_json else "",
    ]))
    ctx = docs_context(docs or [], tag)
    content = (f"MATERIAL DEL ESTUDIANTE:\n{ctx}\n\n" if ctx else "") + f"PETICIÓN:\n{user_prompt}"
    messages = list(history or []) + [{"role": "user", "content": content}]
    res = provider.complete(system, messages, max_tokens=max_tokens)
    return (parse_json(res.text) if want_json else res.text), res
