"""Utilidades comunes de la API."""
from __future__ import annotations

import time
from typing import Any

from fastapi import HTTPException

from ..db import get_db
from ..documents.service import load_docs


def docs_or_404(ids: list[int]) -> list[dict]:
    if not ids:
        raise HTTPException(400, "Selecciona al menos un documento.")
    try:
        return load_docs(ids)
    except LookupError as e:
        raise HTTPException(404, str(e)) from e


def save_output(kind: str, title: str, content: Any, source_ids: list[int], provider: str, quality: dict | None = None,
                subject_id: int | None = None, folder_id: int | None = None, file_name: str | None = None) -> int:
    now = time.time()
    oid = get_db().insert("outputs", {"kind": kind, "title": title[:200], "content": content, "source_ids": source_ids,
                                      "provider": provider, "quality": quality or {}, "subject_id": subject_id,
                                      "folder_id": folder_id, "file_name": file_name, "created_at": now, "updated_at": now})
    get_db().log("generate", f"{kind}: {title[:120]}", "output", oid)
    return oid


def get_output(oid: int) -> dict:
    o = get_db().one("SELECT * FROM outputs WHERE id = ?", (oid,))
    if not o:
        raise HTTPException(404, "Resultado no encontrado.")
    return o
