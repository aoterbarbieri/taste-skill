"""Capa de proveedores de IA intercambiables.

Proveedores soportados:
  anthropic      Claude mediante el SDK oficial `anthropic` (de pago: requiere ANTHROPIC_API_KEY).
  openai_compat  Cualquier servidor con la API /v1/chat/completions. Incluye Ollama o LM Studio
                 en tu ordenador (gratis y sin enviar datos fuera) u otros servicios.
  offline        Sin modelo de lenguaje: STUDY AI usa su motor extractivo propio, que solo
                 reorganiza lo que está en tus documentos (nunca inventa).

STUDYAI_AI_PROVIDER=auto elige Claude si hay clave, si no el servidor compatible si está
configurado y, si no, el modo offline.
"""
from __future__ import annotations

import json
import os
import re
from dataclasses import dataclass

from ..config import get_settings
from ..security.prompt_guard import redact_secrets


class AIError(RuntimeError):
    """Error de IA con mensaje claro para el estudiante."""


@dataclass
class AIResult:
    text: str
    provider: str
    model: str


class Provider:
    name = "base"
    model = ""

    def complete(self, system: str, messages: list[dict], max_tokens: int = 8000) -> AIResult:  # pragma: no cover
        raise NotImplementedError


class AnthropicProvider(Provider):
    name = "anthropic"

    def __init__(self):
        s = get_settings()
        self.model = s.anthropic_model
        self.effort = s.anthropic_effort
        self.fallbacks = s.anthropic_fallbacks
        import anthropic  # import diferido: solo si se usa
        self._anthropic = anthropic
        self.client = anthropic.Anthropic()  # lee ANTHROPIC_API_KEY del entorno

    def complete(self, system: str, messages: list[dict], max_tokens: int = 8000) -> AIResult:
        a = self._anthropic
        kwargs = dict(model=self.model, max_tokens=max_tokens, system=system,
                      messages=[{"role": m["role"], "content": redact_secrets(m["content"])} for m in messages],
                      output_config={"effort": self.effort})
        try:
            if self.fallbacks:
                try:
                    resp = self.client.beta.messages.create(
                        betas=["server-side-fallback-2026-07-01"], fallbacks="default", **kwargs)
                except a.BadRequestError:
                    resp = self.client.messages.create(**kwargs)  # modelo sin soporte de fallbacks
            else:
                resp = self.client.messages.create(**kwargs)
        except a.AuthenticationError as e:
            raise AIError("La clave de Anthropic no es válida. Revisa ANTHROPIC_API_KEY en el archivo .env.") from e
        except a.PermissionDeniedError as e:
            raise AIError("Tu clave de Anthropic no tiene permiso para usar este modelo.") from e
        except a.NotFoundError as e:
            raise AIError(f"El modelo '{self.model}' no existe o no está disponible. Revisa ANTHROPIC_MODEL.") from e
        except a.RateLimitError as e:
            raise AIError("Has superado el límite de uso de la API de Anthropic. Espera un momento y reinténtalo.") from e
        except a.APIStatusError as e:
            raise AIError(f"La API de Anthropic devolvió un error ({e.status_code}). Inténtalo más tarde.") from e
        except a.APIConnectionError as e:
            raise AIError("No hay conexión con la API de Anthropic. Comprueba tu conexión a Internet.") from e
        if resp.stop_reason == "refusal":
            raise AIError("El modelo ha declinado esta petición por motivos de seguridad. Reformúlala.")
        text = "".join(b.text for b in resp.content if getattr(b, "type", "") == "text")
        if resp.stop_reason == "max_tokens":
            text += "\n\n[Respuesta cortada por longitud: pide un resultado más breve o por partes.]"
        return AIResult(text=text, provider=self.name, model=getattr(resp, "model", self.model))


class OpenAICompatProvider(Provider):
    name = "openai_compat"

    def __init__(self):
        s = get_settings()
        self.base = s.openai_base_url
        self.model = s.openai_model
        self.key = os.environ.get("OPENAI_COMPAT_API_KEY", "")

    def complete(self, system: str, messages: list[dict], max_tokens: int = 8000) -> AIResult:
        import httpx

        headers = {"Content-Type": "application/json"}
        if self.key:
            headers["Authorization"] = f"Bearer {self.key}"
        body = {"model": self.model, "max_tokens": max_tokens,
                "messages": [{"role": "system", "content": system}]
                + [{"role": m["role"], "content": redact_secrets(m["content"])} for m in messages]}
        try:
            r = httpx.post(f"{self.base}/chat/completions", json=body, headers=headers, timeout=300)
        except httpx.HTTPError as e:
            raise AIError(f"No se puede conectar con el servidor de IA en {self.base}. ¿Está en marcha?") from e
        if r.status_code == 401:
            raise AIError("El servidor de IA rechazó la clave (OPENAI_COMPAT_API_KEY).")
        if r.status_code >= 400:
            raise AIError(f"El servidor de IA devolvió un error {r.status_code}.")
        try:
            text = r.json()["choices"][0]["message"]["content"]
        except (KeyError, IndexError, ValueError) as e:
            raise AIError("Respuesta inesperada del servidor de IA.") from e
        return AIResult(text=text or "", provider=self.name, model=self.model)


def provider_status() -> dict:
    s = get_settings()
    has_key = bool(os.environ.get("ANTHROPIC_API_KEY") or os.environ.get("ANTHROPIC_AUTH_TOKEN"))
    compat = bool(s.openai_base_url and s.openai_model)
    choice = s.ai_provider
    if choice == "auto":
        active = "anthropic" if has_key else "openai_compat" if compat else "offline"
    else:
        active = choice
    problems = []
    if active == "anthropic" and not has_key:
        problems.append("Has elegido Claude (anthropic) pero falta ANTHROPIC_API_KEY en el archivo .env. "
                        "La API de Anthropic es de pago por uso: https://platform.claude.com")
    if active == "openai_compat" and not compat:
        problems.append("Falta OPENAI_COMPAT_BASE_URL u OPENAI_COMPAT_MODEL en el archivo .env.")
    return {
        "configured": choice, "active": active if not problems else "offline",
        "model": s.anthropic_model if active == "anthropic" else s.openai_model if active == "openai_compat" else "motor extractivo local",
        "problems": problems,
        "offline_note": "Modo sin IA: los resultados se construyen solo con frases y datos extraídos de tus "
                        "documentos. Para explicaciones redactadas, configura un proveedor en .env.",
        "send_documents_allowed": s.allow_send_documents_to_ai,
    }


def get_provider() -> Provider | None:
    """Devuelve el proveedor activo o None si se trabaja en modo offline."""
    st = provider_status()
    if st["active"] == "anthropic":
        return AnthropicProvider()
    if st["active"] == "openai_compat":
        return OpenAICompatProvider()
    return None


_override: Provider | None = None


def set_provider_override(p: Provider | None) -> None:
    """Permite a los tests inyectar un proveedor simulado."""
    global _override
    _override = p


def active_provider() -> Provider | None:
    if _override is not None:
        return _override
    if not get_settings().allow_send_documents_to_ai:
        return None
    return get_provider()


def parse_json(text: str):
    """Extrae el primer objeto/array JSON de una respuesta (tolera ```json ... ```)."""
    t = text.strip()
    m = re.search(r"```(?:json)?\s*(.*?)```", t, re.S)
    if m:
        t = m.group(1).strip()
    for opener, closer in (("{", "}"), ("[", "]")):
        start = t.find(opener)
        end = t.rfind(closer)
        if start != -1 and end > start:
            try:
                return json.loads(t[start:end + 1])
            except json.JSONDecodeError:
                continue
    raise AIError("La IA no devolvió datos con el formato esperado. Inténtalo de nuevo.")
