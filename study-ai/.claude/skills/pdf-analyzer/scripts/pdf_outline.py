#!/usr/bin/env python3
"""Informe de estructura de un PDF (marcadores o títulos por tamaño de fuente). Requiere PyMuPDF."""
from __future__ import annotations

import json
import statistics
import sys


def analyse(path: str) -> dict:
    import pymupdf
    doc = pymupdf.open(path)
    if doc.needs_pass:
        return {"error": "PDF protegido con contraseña."}
    toc = [{"level": lvl, "text": title, "page": page} for lvl, title, page in doc.get_toc()]
    sizes, lines, scanned, words = [], [], [], 0
    for pno, page in enumerate(doc, 1):
        text = page.get_text()
        words += len(text.split())
        if len(text.strip()) < 25:
            scanned.append(pno)
        for b in page.get_text("dict")["blocks"]:
            for ln in b.get("lines", []):
                spans = [s for s in ln["spans"] if s["text"].strip()]
                if spans:
                    t = "".join(s["text"] for s in spans).strip()
                    sz = max(s["size"] for s in spans)
                    sizes.extend(s["size"] for s in spans)
                    lines.append((pno, t, sz))
    body = statistics.median(sizes) if sizes else 11
    if not toc:
        head_sizes = sorted({round(sz) for _, t, sz in lines if sz >= body * 1.25 and len(t) < 120}, reverse=True)
        rank = {s: i + 1 for i, s in enumerate(head_sizes)}
        toc = [{"level": rank[round(sz)], "text": t, "page": p} for p, t, sz in lines if round(sz) in rank and len(t) < 120]
    warnings = [f"Página {p} sin texto: probablemente escaneada (usa OCR)." for p in scanned]
    return {"pages": doc.page_count, "words": words, "headings": toc[:200], "scanned_pages": scanned,
            "body_font_size": round(body, 1), "warnings": warnings}


if __name__ == "__main__":
    print(json.dumps(analyse(sys.argv[1]), ensure_ascii=False, indent=2))
