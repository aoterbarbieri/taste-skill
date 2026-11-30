"""Sistema de skills de STUDY AI.

Las skills viven en `study-ai/.claude/skills/<nombre>/SKILL.md` con el formato oficial de
Agent Skills (frontmatter YAML con name y description + instrucciones en Markdown).
Así sirven a la vez para:
  * Claude Code (las descubre automáticamente al trabajar en `study-ai/`), y
  * la propia aplicación: el cuerpo de cada SKILL.md se usa como instrucciones de sistema
    de la tarea correspondiente cuando hay un modelo de IA configurado.
"""
from __future__ import annotations

import re
from functools import lru_cache
from pathlib import Path

from ..config import PROJECT_DIR

SKILLS_DIR = PROJECT_DIR / ".claude" / "skills"
NAME_RE = re.compile(r"^[a-z0-9]+(-[a-z0-9]+)*$")


def _parse_frontmatter(raw: str) -> tuple[dict, str]:
    if not raw.startswith("---"):
        raise ValueError("SKILL.md sin frontmatter")
    end = raw.find("\n---", 3)
    if end == -1:
        raise ValueError("frontmatter sin cerrar")
    fm_text, body = raw[3:end].strip("\n"), raw[end + 4:].lstrip("\n")
    meta: dict = {}
    key = None
    for line in fm_text.splitlines():
        if not line.strip():
            continue
        m = re.match(r"^([A-Za-z_-]+):\s*(.*)$", line)
        if m and not line.startswith(" "):
            key, val = m.group(1), m.group(2).strip()
            if val in (">", "|", ">-", "|-"):
                meta[key] = ""
            else:
                meta[key] = val.strip('"').strip("'")
        elif key is not None and line.startswith(" "):
            sub = re.match(r"^\s+([A-Za-z_-]+):\s*(.*)$", line)
            if sub and isinstance(meta.get(key), (dict, str)) and (meta[key] == "" or isinstance(meta[key], dict)):
                if meta[key] == "" and not isinstance(meta[key], dict):
                    meta[key] = {}
                if isinstance(meta[key], dict):
                    meta[key][sub.group(1)] = sub.group(2).strip('"')
                    continue
            meta[key] = (str(meta[key]) + " " + line.strip()).strip()
    return meta, body


@lru_cache(maxsize=1)
def load_all() -> dict[str, dict]:
    skills: dict[str, dict] = {}
    if not SKILLS_DIR.is_dir():
        return skills
    for d in sorted(SKILLS_DIR.iterdir()):
        f = d / "SKILL.md"
        if not f.is_file():
            continue
        meta, body = _parse_frontmatter(f.read_text(encoding="utf-8"))
        name = meta.get("name", d.name)
        md = meta.get("metadata") if isinstance(meta.get("metadata"), dict) else {}
        skills[name] = {
            "name": name, "description": meta.get("description", ""), "body": body,
            "category": md.get("category", "general"), "version": md.get("version", ""),
            "path": str(f.relative_to(PROJECT_DIR)),
            "files": sorted(str(p.relative_to(d)) for p in d.rglob("*") if p.is_file()),
        }
    return skills


def get_skill(name: str) -> dict | None:
    return load_all().get(name)


def skill_instructions(name: str, max_chars: int = 9000) -> str:
    s = get_skill(name)
    if not s:
        return ""
    body = s["body"]
    # Las secciones de pruebas/ejemplos largos no hacen falta en el prompt de la app.
    body = re.split(r"\n## (Pruebas|Tests|Evaluación de la skill)\b", body)[0]
    return f"### Skill activa: {name}\n{body[:max_chars]}"


def validate_skill_dir(d: Path) -> list[str]:
    """Validación del formato oficial. Devuelve la lista de problemas (vacía si es válida)."""
    problems = []
    f = d / "SKILL.md"
    if not f.is_file():
        return ["falta SKILL.md"]
    try:
        meta, body = _parse_frontmatter(f.read_text(encoding="utf-8"))
    except ValueError as e:
        return [str(e)]
    name = meta.get("name", "")
    if not name:
        problems.append("falta 'name'")
    elif not NAME_RE.match(name) or len(name) > 64:
        problems.append("'name' debe usar minúsculas, números y guiones (máx. 64)")
    elif name != d.name:
        problems.append("'name' no coincide con el nombre del directorio")
    if any(w in name for w in ("anthropic", "claude")):
        problems.append("'name' contiene una palabra reservada")
    desc = meta.get("description", "")
    if not desc:
        problems.append("falta 'description'")
    elif len(desc) > 1024:
        problems.append("'description' supera 1024 caracteres")
    allowed = {"name", "description", "license", "allowed-tools", "metadata", "compatibility"}
    extra = set(meta) - allowed
    if extra:
        problems.append(f"claves no portables en el frontmatter: {sorted(extra)}")
    if len(body.splitlines()) > 500:
        problems.append("SKILL.md supera 500 líneas")
    if len(body.strip()) < 400:
        problems.append("instrucciones demasiado breves para ser funcionales")
    return problems
