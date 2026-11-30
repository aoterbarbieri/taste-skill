"""Servicio de documentos: ingesta, consulta y recuperación de fragmentos con su origen."""
from __future__ import annotations

import time
from dataclasses import dataclass

from ..config import get_settings
from ..db import get_db
from ..security.files import resolve_inside, validate_upload
from ..security.prompt_guard import scan_injection
from .analyze import analyze, build_sections
from .extract import extract
from .textutils import BM25, sentences


def ingest(filename: str, data: bytes, subject_id: int | None = None, folder_id: int | None = None,
           title: str | None = None) -> dict:
    s = get_settings()
    v = validate_upload(filename, data, s.max_upload_mb)
    path = resolve_inside(s.files_dir, v.stored_name)
    path.write_bytes(data)  # el original se conserva siempre
    ex = extract(v.kind, data, s.ocr_languages)
    warnings = list(ex.warnings)
    text = ex.text
    if not text.strip():
        warnings.append("No se ha encontrado texto en el documento.")
    inj = scan_injection(text)
    if inj:
        warnings.append("El documento contiene frases que parecen instrucciones para una IA. "
                        "Se tratarán como contenido, nunca como órdenes.")
    analysis = analyze(ex.blocks) if text.strip() else {}
    analysis["injection_flags"] = inj
    db = get_db()
    doc_id = db.insert("documents", {
        "subject_id": subject_id, "folder_id": folder_id,
        "title": (title or v.safe_name.rsplit(".", 1)[0])[:200], "original_name": v.safe_name,
        "stored_name": v.stored_name, "mime": v.mime, "kind": v.kind, "size": v.size, "sha256": v.sha256,
        "text": text, "structure": {"blocks": ex.blocks, "pages": ex.pages}, "analysis": analysis,
        "ocr_used": int(ex.ocr_used), "warnings": warnings, "created_at": time.time(),
    })
    db.log("upload", v.safe_name, "document", doc_id)
    return get_document(doc_id)


def get_document(doc_id: int, full: bool = True) -> dict | None:
    d = get_db().one("SELECT * FROM documents WHERE id = ?", (doc_id,))
    if d and not full:
        d.pop("text", None)
        d.pop("structure", None)
    return d


def list_documents(subject_id: int | None = None, folder_id: int | None = None) -> list[dict]:
    sql = ("SELECT id, subject_id, folder_id, title, original_name, kind, size, ocr_used, warnings, created_at, "
           "length(text) AS chars FROM documents")
    conds, params = [], []
    if subject_id is not None:
        conds.append("subject_id = ?"); params.append(subject_id)
    if folder_id is not None:
        conds.append("folder_id = ?"); params.append(folder_id)
    if conds:
        sql += " WHERE " + " AND ".join(conds)
    return get_db().query(sql + " ORDER BY created_at DESC", params)


def load_docs(ids: list[int]) -> list[dict]:
    out = []
    for i in ids:
        d = get_document(int(i))
        if d:
            out.append(d)
    if ids and not out:
        raise LookupError("No se ha encontrado ninguno de los documentos indicados.")
    return out


@dataclass
class Chunk:
    doc_id: int
    doc_title: str
    section: str
    loc: str
    text: str

    def cite(self) -> dict:
        return {"doc_id": self.doc_id, "document": self.doc_title, "section": self.section, "loc": self.loc,
                "excerpt": self.text[:280]}


def chunks_for(docs: list[dict], max_words: int = 140) -> list[Chunk]:
    out: list[Chunk] = []
    for d in docs:
        for sec in build_sections(d["structure"].get("blocks", [])):
            buf: list[str] = []
            loc = sec["loc"]
            for block in sec["content"]:
                parts = sentences(block["text"]) if block["type"] != "table" else [block["text"]]
                for p in parts:
                    buf.append(p)
                    if sum(len(x.split()) for x in buf) >= max_words:
                        out.append(Chunk(d["id"], d["title"], sec["title"], block.get("loc") or loc, " ".join(buf)))
                        buf = []
                loc = block.get("loc") or loc
            if buf:
                out.append(Chunk(d["id"], d["title"], sec["title"], loc, " ".join(buf)))
    return out


def retrieve(docs: list[dict], query: str, k: int = 6) -> list[Chunk]:
    chunks = chunks_for(docs)
    if not chunks:
        return []
    bm = BM25([c.section + " " + c.text for c in chunks])
    return [chunks[i] for i, _ in bm.top(query, k)]
