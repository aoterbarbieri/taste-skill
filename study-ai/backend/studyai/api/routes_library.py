"""Asignaturas, carpetas, documentos, historial."""
from __future__ import annotations

import time

from fastapi import APIRouter, File, Form, HTTPException, UploadFile
from fastapi.responses import FileResponse
from pydantic import BaseModel, Field

from ..config import get_settings
from ..db import get_db
from ..documents import service
from ..documents.analyze import compare, merge
from ..security.files import UploadRejected, resolve_inside
from .deps import docs_or_404

router = APIRouter()
DEFAULT_FOLDERS = ["Apuntes", "Esquemas", "Resúmenes", "Exámenes"]


class SubjectIn(BaseModel):
    name: str = Field(min_length=1, max_length=80)
    program: str = "IB"
    ib_group: int | None = None
    level: str | None = None
    color: str = "#6366f1"
    default_folders: bool = True


class SubjectPatch(BaseModel):
    name: str | None = None
    program: str | None = None
    ib_group: int | None = None
    level: str | None = None
    color: str | None = None


class FolderIn(BaseModel):
    subject_id: int
    name: str = Field(min_length=1, max_length=80)
    parent_id: int | None = None


class FolderPatch(BaseModel):
    name: str | None = None
    parent_id: int | None = None


class DocPatch(BaseModel):
    title: str | None = None
    subject_id: int | None = None
    folder_id: int | None = None
    clear_folder: bool = False


class IdsIn(BaseModel):
    document_ids: list[int]


@router.get("/subjects")
def list_subjects():
    db = get_db()
    subs = db.query("SELECT * FROM subjects ORDER BY name")
    for s in subs:
        s["folders"] = db.query("SELECT * FROM folders WHERE subject_id = ? ORDER BY name", (s["id"],))
        s["documents"] = db.one("SELECT COUNT(*) n FROM documents WHERE subject_id = ?", (s["id"],))["n"]
        s["outputs"] = db.one("SELECT COUNT(*) n FROM outputs WHERE subject_id = ?", (s["id"],))["n"]
    return subs


@router.post("/subjects")
def create_subject(body: SubjectIn):
    db = get_db()
    sid = db.insert("subjects", {"name": body.name.strip(), "program": body.program, "ib_group": body.ib_group,
                                 "level": body.level, "color": body.color, "created_at": time.time()})
    if body.default_folders:
        for f in DEFAULT_FOLDERS:
            db.insert("folders", {"subject_id": sid, "name": f, "parent_id": None, "created_at": time.time()})
    db.log("subject", body.name, "subject", sid)
    return db.one("SELECT * FROM subjects WHERE id = ?", (sid,))


@router.patch("/subjects/{sid}")
def patch_subject(sid: int, body: SubjectPatch):
    db = get_db()
    if not db.one("SELECT id FROM subjects WHERE id = ?", (sid,)):
        raise HTTPException(404, "Asignatura no encontrada.")
    db.update("subjects", sid, {k: v for k, v in body.model_dump().items() if v is not None})
    return db.one("SELECT * FROM subjects WHERE id = ?", (sid,))


@router.delete("/subjects/{sid}")
def delete_subject(sid: int):
    """Elimina la asignatura y sus carpetas. Los documentos y resultados NO se borran: quedan sin asignatura."""
    get_db().delete("subjects", sid)
    return {"ok": True, "note": "Los documentos y resultados se conservan sin asignatura."}


@router.post("/folders")
def create_folder(body: FolderIn):
    db = get_db()
    fid = db.insert("folders", {"subject_id": body.subject_id, "parent_id": body.parent_id, "name": body.name.strip(),
                                "created_at": time.time()})
    return db.one("SELECT * FROM folders WHERE id = ?", (fid,))


@router.patch("/folders/{fid}")
def patch_folder(fid: int, body: FolderPatch):
    if body.parent_id == fid:
        raise HTTPException(400, "Una carpeta no puede estar dentro de sí misma.")
    get_db().update("folders", fid, {k: v for k, v in body.model_dump().items() if v is not None})
    return get_db().one("SELECT * FROM folders WHERE id = ?", (fid,))


@router.delete("/folders/{fid}")
def delete_folder(fid: int):
    get_db().delete("folders", fid)
    return {"ok": True, "note": "Los documentos de la carpeta se conservan (quedan sin carpeta)."}


# ------------------------------------------------------------------ documentos
@router.post("/documents")
async def upload(file: UploadFile = File(...), subject_id: int | None = Form(None), folder_id: int | None = Form(None),
                 title: str | None = Form(None)):
    s = get_settings()
    data = await file.read(s.max_upload_mb * 1024 * 1024 + 1)
    try:
        doc = service.ingest(file.filename or "archivo", data, subject_id, folder_id, title)
    except UploadRejected as e:
        raise HTTPException(415, str(e)) from e
    doc.pop("structure", None)
    doc["text_preview"] = doc.pop("text", "")[:3000]
    doc["suggested_actions"] = suggested_actions(doc)
    return doc


def suggested_actions(doc: dict) -> list[dict]:
    an = doc.get("analysis") or {}
    acts = [{"id": "explain", "label": "Explícame este documento"}, {"id": "summary", "label": "Hazme un resumen"},
            {"id": "outline", "label": "Crea un esquema"}, {"id": "concept_map", "label": "Crea un mapa conceptual"},
            {"id": "exam", "label": "Prepárame un examen"}, {"id": "flashcards", "label": "Hazme tarjetas de memoria"},
            {"id": "presentation", "label": "Crea una presentación"}, {"id": "concepts", "label": "Extrae los conceptos importantes"},
            {"id": "compare", "label": "Compara este documento con otro"}]
    if len(an.get("timeline", [])) >= 3:
        acts.insert(3, {"id": "timeline", "label": "Crea una cronología"})
    if an.get("formulas"):
        acts.insert(3, {"id": "formulas", "label": "Practica con las fórmulas"})
    return acts


@router.get("/documents")
def list_docs(subject_id: int | None = None, folder_id: int | None = None):
    return service.list_documents(subject_id, folder_id)


@router.get("/documents/{doc_id}")
def get_doc(doc_id: int, full: bool = False):
    d = service.get_document(doc_id, full=True)
    if not d:
        raise HTTPException(404, "Documento no encontrado.")
    d["suggested_actions"] = suggested_actions(d)
    if not full:
        d.pop("structure", None)
        d["text_preview"] = d.pop("text", "")[:20000]
    return d


@router.patch("/documents/{doc_id}")
def patch_doc(doc_id: int, body: DocPatch):
    vals = {k: v for k, v in body.model_dump().items() if v is not None and k != "clear_folder"}
    if body.clear_folder:
        vals["folder_id"] = None
    get_db().update("documents", doc_id, vals)
    get_db().log("edit", f"documento {doc_id}", "document", doc_id)
    return service.get_document(doc_id, full=False)


@router.delete("/documents/{doc_id}")
def delete_doc(doc_id: int, delete_file: bool = False):
    """Quita el documento de la biblioteca. El archivo original solo se borra si el usuario lo pide explícitamente."""
    d = service.get_document(doc_id, full=False)
    if not d:
        raise HTTPException(404, "Documento no encontrado.")
    get_db().delete("documents", doc_id)
    if delete_file:
        p = resolve_inside(get_settings().files_dir, d["stored_name"])
        if p.is_file():
            p.unlink()
    get_db().log("delete", d["title"], "document", doc_id)
    return {"ok": True, "file_deleted": delete_file}


@router.get("/documents/{doc_id}/original")
def original(doc_id: int):
    d = service.get_document(doc_id, full=False)
    if not d:
        raise HTTPException(404, "Documento no encontrado.")
    p = resolve_inside(get_settings().files_dir, d["stored_name"])
    from .routes_generate import _disposition
    return FileResponse(p, headers={"Content-Disposition": _disposition(d["original_name"])})


@router.post("/documents/compare")
def compare_docs(body: IdsIn):
    docs = docs_or_404(body.document_ids)
    if len(docs) < 2:
        raise HTTPException(400, "Selecciona al menos dos documentos para comparar.")
    return compare([{"title": d["title"], "text": d["text"], "analysis": d["analysis"]} for d in docs])


@router.post("/documents/merge")
def merge_docs(body: IdsIn):
    docs = docs_or_404(body.document_ids)
    return merge([{"title": d["title"], "blocks": d["structure"].get("blocks", [])} for d in docs])


@router.get("/history")
def history(limit: int = 100):
    return get_db().query("SELECT * FROM history ORDER BY id DESC LIMIT ?", (min(limit, 500),))
