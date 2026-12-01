"""Generación de resúmenes, esquemas, presentaciones y documentos + exportación."""
from __future__ import annotations

import re
import time
from typing import Literal

from fastapi import APIRouter, HTTPException
from fastapi.responses import FileResponse, Response
from pydantic import BaseModel, Field

from ..config import get_settings
from ..db import get_db
from ..exporters import documents as exp
from ..exporters.schema_render import pdf_to_png, pdf_to_svg, render_pdf
from ..generators import documents as gdocs
from ..generators import outlines, presentations, summaries
from ..security.files import resolve_inside
from .deps import docs_or_404, get_output, save_output

router = APIRouter()


class Base(BaseModel):
    document_ids: list[int] = Field(default_factory=list)
    language: str = "es"
    subject_id: int | None = None
    folder_id: int | None = None


class SummaryIn(Base):
    kind: str = "intermedio"
    length: str | int | None = None
    depth: str = "intermedio"
    format: str = "mixto"
    focus: str = ""


class OutlineIn(Base):
    kind: str = "jerarquico"
    focus: str = ""
    detail: str = "intermedio"


class PresentationIn(Base):
    n_slides: int = Field(10, ge=4, le=40)
    theme: str = "moderno"
    level: str = "Bachillerato / IB"
    amount: Literal["poco", "medio", "mucho"] = "poco"
    audience: str = "Compañeros de clase"
    instructions: str = ""


class DocumentIn(Base):
    kind: str = "guia_estudio"
    topic: str = ""
    instructions: str = ""
    length: str = "intermedio"


class OutputPatch(BaseModel):
    title: str | None = None
    markdown: str | None = None
    subject_id: int | None = None
    folder_id: int | None = None


@router.get("/options")
def options():
    return {"summary_types": summaries.SUMMARY_TYPES, "outline_types": {k: v[0] for k, v in outlines.OUTLINE_TYPES.items()},
            "themes": {k: v["label"] for k, v in presentations.THEMES.items()}, "document_types": gdocs.DOC_TYPES,
            "integrity_types": sorted(gdocs.INTEGRITY_TYPES)}


def _wrap(fn):
    try:
        return fn()
    except ValueError as e:
        raise HTTPException(400, str(e)) from e


@router.post("/generate/summary")
def gen_summary(b: SummaryIn):
    docs = docs_or_404(b.document_ids)
    r = _wrap(lambda: summaries.generate(docs, b.kind, b.length, b.depth, b.format, b.language, b.focus))
    r["id"] = save_output("summary", r["title"], r, b.document_ids, r["provider"], r["quality"], b.subject_id, b.folder_id)
    return r


@router.post("/generate/outline")
def gen_outline(b: OutlineIn):
    docs = docs_or_404(b.document_ids)
    r = _wrap(lambda: outlines.generate(docs, b.kind, b.language, b.focus, b.detail))
    r["id"] = save_output("outline", r["title"], r, b.document_ids, r["provider"], r["quality"], b.subject_id, b.folder_id)
    return r


@router.post("/generate/presentation")
def gen_presentation(b: PresentationIn):
    docs = docs_or_404(b.document_ids)
    r = _wrap(lambda: presentations.generate(docs, b.n_slides, b.theme, b.level, b.amount, b.language, b.audience, b.instructions))
    r["id"] = save_output("presentation", r["title"], r, b.document_ids, r["provider"], r["quality"], b.subject_id, b.folder_id,
                          r["file_name"])
    return r


@router.post("/generate/document")
def gen_document(b: DocumentIn):
    docs = docs_or_404(b.document_ids) if b.document_ids else []
    r = _wrap(lambda: gdocs.generate(docs, b.kind, b.topic, b.language, b.instructions, b.length))
    r["id"] = save_output("document", r["title"], r, b.document_ids, r["provider"], r["quality"], b.subject_id, b.folder_id)
    return r


# ------------------------------------------------------------------ resultados
@router.get("/outputs")
def list_outputs(kind: str | None = None, subject_id: int | None = None, limit: int = 200):
    sql = "SELECT id, kind, title, provider, subject_id, folder_id, file_name, created_at, updated_at, quality FROM outputs"
    conds, params = [], []
    if kind:
        conds.append("kind = ?"); params.append(kind)
    if subject_id is not None:
        conds.append("subject_id = ?"); params.append(subject_id)
    if conds:
        sql += " WHERE " + " AND ".join(conds)
    rows = get_db().query(sql + " ORDER BY updated_at DESC LIMIT ?", (*params, min(limit, 1000)))
    for r in rows:
        q = r.pop("quality") or {}
        r["quality_ok"] = q.get("ok")
        r["quality_summary"] = f"{q.get('passed', 0)}/{q.get('total', 0)}" if q else ""
    return rows


@router.get("/outputs/{oid}")
def output(oid: int):
    return get_output(oid)


@router.patch("/outputs/{oid}")
def patch_output(oid: int, b: OutputPatch):
    o = get_output(oid)
    vals: dict = {"updated_at": time.time()}
    if b.title is not None:
        vals["title"] = b.title[:200]
    if b.subject_id is not None:
        vals["subject_id"] = b.subject_id
    if b.folder_id is not None:
        vals["folder_id"] = b.folder_id
    if b.markdown is not None:
        content = o["content"] if isinstance(o["content"], dict) else {}
        content["markdown"] = b.markdown
        content["edited"] = True
        vals["content"] = content
    get_db().update("outputs", oid, vals)
    get_db().log("edit", o["title"], "output", oid)
    return get_output(oid)


@router.delete("/outputs/{oid}")
def delete_output(oid: int):
    o = get_output(oid)
    get_db().delete("outputs", oid)
    get_db().log("delete", o["title"], "output", oid)
    return {"ok": True}


MEDIA = {"pdf": "application/pdf", "docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
         "pptx": "application/vnd.openxmlformats-officedocument.presentationml.presentation", "md": "text/markdown",
         "txt": "text/plain", "xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "png": "image/png",
         "svg": "image/svg+xml", "mmd": "text/plain", "json": "application/json"}


def _disposition(filename: str) -> str:
    """Content-Disposition con nombre ASCII de respaldo y nombre UTF-8 (RFC 6266 / 5987)."""
    import unicodedata
    from urllib.parse import quote
    ascii_name = unicodedata.normalize("NFKD", filename).encode("ascii", "ignore").decode() or "studyai"
    ascii_name = re.sub(r'[^\w.\-]', "_", ascii_name)
    return f"attachment; filename=\"{ascii_name}\"; filename*=utf-8''{quote(filename)}"


def _safe_stem(title: str) -> str:
    return re.sub(r"[^\w\-]+", "_", title, flags=re.UNICODE)[:60].strip("_") or "studyai"


@router.get("/outputs/{oid}/export")
def export(oid: int, format: str = "pdf"):
    o = get_output(oid)
    c = o["content"] if isinstance(o["content"], dict) else {}
    out_dir = get_settings().outputs_dir
    stem = f"{_safe_stem(o['title'])}_{oid}"
    fmt = format.lower()
    if fmt not in MEDIA:
        raise HTTPException(400, f"Formato no soportado: {fmt}")
    path = out_dir / f"{stem}.{fmt}"
    kind = o["kind"]
    if kind == "presentation":
        pptx = resolve_inside(out_dir, o["file_name"])
        if fmt == "pptx":
            path = pptx
        elif fmt == "pdf":
            pdf = exp.office_to_pdf(pptx, out_dir)
            if pdf is None:
                exp.slides_to_pdf_simple(c.get("slides", []), path, o["title"], presentations.THEMES.get(c.get("theme"), presentations.THEMES["moderno"]))
            else:
                path = pdf
        elif fmt in ("md", "txt"):
            md = "\n\n".join(f"## {s.get('title', '')}\n" + "\n".join(f"- {x}" for x in s.get("bullets", [])) for s in c.get("slides", []))
            (exp.to_md if fmt == "md" else exp.to_txt)(md, path)
        else:
            raise HTTPException(400, "Las presentaciones se exportan a PPTX, PDF, MD o TXT.")
    elif kind == "outline":
        if fmt in ("pdf", "png", "svg"):
            pdf = out_dir / f"{stem}.pdf"
            render_pdf(c["type"], c["model"], c["data"], o["title"], pdf)
            if fmt == "png":
                pdf_to_png(pdf, path)
            elif fmt == "svg":
                pdf_to_svg(pdf, path)
            else:
                path = pdf
        elif fmt == "mmd":
            path.write_text(c.get("mermaid", ""), encoding="utf-8")
        elif fmt == "json":
            import json
            path.write_text(json.dumps(c.get("data", {}), ensure_ascii=False, indent=2), encoding="utf-8")
        elif fmt == "xlsx" and c.get("model") == "table":
            exp.to_xlsx({"Comparativa": [c["data"]["columns"]] + c["data"]["rows"]}, path)
        elif fmt in ("md", "txt", "docx"):
            md = c.get("markdown", "")
            {"md": exp.to_md, "txt": exp.to_txt}.get(fmt, lambda m, p: exp.to_docx(m, p, o["title"]))(md, path)
        else:
            raise HTTPException(400, "Formato no disponible para este esquema.")
    elif kind == "exam":
        md = exam_markdown(c, with_answers=True)
        if fmt == "xlsx":
            exp.to_xlsx({"Preguntas": [["Tipo", "Tema", "Pregunta", "Opciones", "Respuesta", "Explicación", "Fuente"]] +
                         [[q["type"], q.get("topic", ""), q["prompt"], " | ".join(q.get("options") or []), str(q["answer"]),
                           q.get("explanation", ""), q.get("source", "")] for q in c.get("questions", [])]}, path)
        else:
            _md_export(fmt, md, path, o["title"])
    elif kind == "flashcards":
        if fmt == "xlsx":
            exp.to_xlsx({"Tarjetas": [["Anverso", "Reverso", "Tema", "Fuente"]] +
                         [[x["front"], x["back"], x.get("topic", ""), x.get("source", "")] for x in c.get("cards", [])]}, path)
        else:
            md = "# " + o["title"] + "\n\n" + "\n".join(f"- **{x['front']}** — {x['back']}" for x in c.get("cards", []))
            _md_export(fmt, md, path, o["title"])
    else:
        md = c.get("markdown") or c.get("answer") or ""
        if fmt == "xlsx":
            sheets = exp.tables_from_md(md)
            if not sheets:
                raise HTTPException(400, "Este resultado no contiene tablas para exportar a Excel.")
            exp.to_xlsx(sheets, path)
        else:
            _md_export(fmt, md, path, o["title"])
    get_db().log("export", f"{o['title']} → {fmt}", "output", oid)
    name = f"{stem}.{fmt}" if path.name.startswith(stem) else path.name
    return FileResponse(path, media_type=MEDIA[fmt], headers={"Content-Disposition": _disposition(name)})


def _md_export(fmt: str, md: str, path, title: str):
    if fmt == "docx":
        exp.to_docx(md, path, title)
    elif fmt == "pdf":
        exp.to_pdf(md, path, title)
    elif fmt == "md":
        exp.to_md(md, path)
    elif fmt == "txt":
        exp.to_txt(md, path)
    else:
        raise HTTPException(400, "Formato no disponible para este resultado.")


def exam_markdown(exam: dict, with_answers: bool = True) -> str:
    md = [f"# {exam.get('title', 'Examen')}", f"Duración: {exam.get('minutes', '')} min · Dificultad: {exam.get('difficulty', '')} · "
          f"Puntuación total: {exam.get('total_points', '')}", ""]
    for i, q in enumerate(exam.get("questions", []), 1):
        md.append(f"**{i}. ({q.get('points', 1)} pt) {q['prompt']}**")
        for j, op in enumerate(q.get("options") or []):
            md.append(f"- {chr(97 + j)}) {op}")
        md.append("")
    if with_answers:
        md += ["---", "## Solucionario", ""]
        for i, q in enumerate(exam.get("questions", []), 1):
            md.append(f"**{i}.** {q['answer']}  ")
            md.append(f"_{q.get('explanation', '')}_ (fuente: {q.get('source', '')})")
            md.append("")
    return "\n".join(md)


@router.post("/export/markdown")
def export_markdown(body: dict):
    """Exporta Markdown libre (por ejemplo, un documento editado antes de guardarlo)."""
    md, fmt, title = str(body.get("markdown", "")), str(body.get("format", "pdf")), str(body.get("title", "Documento"))
    if fmt not in ("pdf", "docx", "md", "txt"):
        raise HTTPException(400, "Formato no soportado.")
    path = get_settings().outputs_dir / f"{_safe_stem(title)}_{int(time.time())}.{fmt}"
    _md_export(fmt, md, path, title)
    return Response(path.read_bytes(), media_type=MEDIA[fmt], headers={"Content-Disposition": _disposition(path.name)})
