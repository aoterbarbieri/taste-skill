"""Configuración central de STUDY AI.

Todo se lee de variables de entorno (o de un archivo `.env` en la raíz de
`study-ai/`). Nunca se escriben claves en el código.
"""
from __future__ import annotations

import os
from dataclasses import dataclass, field
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parent.parent
PROJECT_DIR = BACKEND_DIR.parent


def _load_dotenv(path: Path) -> None:
    """Carga un .env sencillo (CLAVE=valor). No sobrescribe variables ya definidas."""
    if not path.is_file():
        return
    for raw in path.read_text(encoding="utf-8").splitlines():
        line = raw.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        key, value = key.strip(), value.strip().strip('"').strip("'")
        if key and key not in os.environ:
            os.environ[key] = value


def _bool(name: str, default: bool) -> bool:
    v = os.environ.get(name)
    if v is None or v == "":
        return default
    return v.strip().lower() in {"1", "true", "yes", "si", "sí", "on"}


@dataclass
class Settings:
    data_dir: Path
    ai_provider: str  # "auto" | "anthropic" | "openai_compat" | "offline"
    anthropic_model: str
    anthropic_effort: str
    anthropic_fallbacks: bool
    openai_base_url: str
    openai_model: str
    openai_api_key_set: bool
    max_upload_mb: int
    ocr_languages: str
    allow_external_research: bool
    allow_send_documents_to_ai: bool
    default_language: str
    cors_origins: list[str] = field(default_factory=list)

    @property
    def db_path(self) -> Path:
        return self.data_dir / "studyai.sqlite3"

    @property
    def files_dir(self) -> Path:
        return self.data_dir / "files"

    @property
    def outputs_dir(self) -> Path:
        return self.data_dir / "outputs"


def load_settings() -> Settings:
    _load_dotenv(PROJECT_DIR / ".env")
    data_dir = Path(os.environ.get("STUDYAI_DATA_DIR") or (PROJECT_DIR / "data")).expanduser().resolve()
    s = Settings(
        data_dir=data_dir,
        ai_provider=os.environ.get("STUDYAI_AI_PROVIDER", "auto").strip().lower(),
        anthropic_model=os.environ.get("ANTHROPIC_MODEL", "claude-opus-5-5"),
        anthropic_effort=os.environ.get("ANTHROPIC_EFFORT", "medium"),
        anthropic_fallbacks=_bool("ANTHROPIC_SERVER_FALLBACKS", True),
        openai_base_url=os.environ.get("OPENAI_COMPAT_BASE_URL", "").rstrip("/"),
        openai_model=os.environ.get("OPENAI_COMPAT_MODEL", ""),
        openai_api_key_set=bool(os.environ.get("OPENAI_COMPAT_API_KEY")),
        max_upload_mb=int(os.environ.get("STUDYAI_MAX_UPLOAD_MB", "40")),
        ocr_languages=os.environ.get("STUDYAI_OCR_LANGS", "spa+eng"),
        allow_external_research=_bool("STUDYAI_ALLOW_EXTERNAL_RESEARCH", False),
        allow_send_documents_to_ai=_bool("STUDYAI_ALLOW_SEND_DOCUMENTS_TO_AI", True),
        default_language=os.environ.get("STUDYAI_LANGUAGE", "es"),
        cors_origins=[o.strip() for o in os.environ.get(
            "STUDYAI_CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173").split(",") if o.strip()],
    )
    for d in (s.data_dir, s.files_dir, s.outputs_dir):
        d.mkdir(parents=True, exist_ok=True)
    return s


_settings: Settings | None = None


def get_settings() -> Settings:
    global _settings
    if _settings is None:
        _settings = load_settings()
    return _settings


def reset_settings() -> None:
    """Usado por los tests para recargar la configuración."""
    global _settings
    _settings = None
