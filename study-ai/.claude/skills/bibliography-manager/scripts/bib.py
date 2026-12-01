#!/usr/bin/env python3
"""Importa BibTeX/RIS, elimina duplicados y genera una bibliografía ordenada. Solo biblioteca estándar.
Reutiliza el formateador de la skill academic-citations."""
from __future__ import annotations

import importlib.util
import re
import sys
from pathlib import Path

_spec = importlib.util.spec_from_file_location("cite", Path(__file__).resolve().parents[2] / "academic-citations" / "scripts" / "cite.py")
cite_mod = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(cite_mod)


def parse_bibtex(text: str) -> list[dict]:
    items = []
    for m in re.finditer(r"@(\w+)\s*\{\s*[^,]*,(.*?)\n\}", text, re.S):
        f = {k.lower(): v.strip().strip("{}\"").replace("{", "").replace("}", "")
             for k, v in re.findall(r"(\w+)\s*=\s*(\{(?:[^{}]|\{[^{}]*\})*\}|\"[^\"]*\"|\d+)", m.group(2))}
        au = [{"family": p.split(",")[0].strip(), "given": p.split(",")[1].strip()} if "," in p else {"literal": p.strip()}
              for p in re.split(r"\s+and\s+", f.get("author", "")) if p.strip()]
        items.append({"title": f.get("title", ""), "author": au,
                      "issued": {"date-parts": [[int(f["year"])]]} if f.get("year", "").isdigit() else {},
                      "container-title": f.get("journal") or f.get("booktitle", ""), "volume": f.get("volume", ""),
                      "issue": f.get("number", ""), "page": f.get("pages", "").replace("--", "–"), "DOI": f.get("doi", ""),
                      "URL": f.get("url", "")})
    return items


def parse_ris(text: str) -> list[dict]:
    items, cur = [], None
    for line in text.splitlines():
        m = re.match(r"^([A-Z][A-Z0-9])\s{2}-\s?(.*)$", line)
        if not m:
            continue
        tag, val = m.groups()
        if tag == "TY":
            cur = {"author": []}
        elif cur is None:
            continue
        elif tag in ("AU", "A1"):
            fam, _, giv = val.partition(",")
            cur["author"].append({"family": fam.strip(), "given": giv.strip()})
        elif tag in ("TI", "T1"):
            cur["title"] = val.strip()
        elif tag in ("PY", "Y1") and val[:4].isdigit():
            cur["issued"] = {"date-parts": [[int(val[:4])]]}
        elif tag in ("JO", "JF", "T2"):
            cur["container-title"] = val.strip()
        elif tag == "DO":
            cur["DOI"] = val.strip()
        elif tag == "VL":
            cur["volume"] = val.strip()
        elif tag == "ER":
            items.append(cur)
            cur = None
    return items


def dedupe(items: list[dict]) -> list[dict]:
    out: dict[str, dict] = {}
    for it in items:
        key = str(it.get("DOI", "")).lower() or re.sub(r"\W", "", str(it.get("title", "")).lower())
        prev = out.get(key)
        if prev is None or sum(bool(v) for v in it.values()) > sum(bool(v) for v in prev.values()):
            out[key] = it
    return list(out.values())


def bibliography(items: list[dict], style: str = "apa") -> list[str]:
    refs = [cite_mod.cite(it, style) for it in dedupe(items)]
    return sorted(refs, key=lambda r: re.sub(r"[^\w]", "", r.lower()))


if __name__ == "__main__":
    path, style = sys.argv[1], (sys.argv[2] if len(sys.argv) > 2 else "apa")
    text = Path(path).read_text(encoding="utf-8")
    items = parse_ris(text) if path.lower().endswith(".ris") else parse_bibtex(text)
    print("\n".join(f"- {r}" for r in bibliography(items, style)))
