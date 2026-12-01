#!/usr/bin/env python3
"""OCR local con preprocesado y confianza media. Requiere tesseract + pytesseract + Pillow."""
from __future__ import annotations

import argparse
import json
import sys


def preprocess(img, binarize: bool = False):
    from PIL import ImageOps
    g = ImageOps.grayscale(img)
    if max(g.size) < 1600:
        f = 1600 / max(g.size)
        g = g.resize((int(g.width * f), int(g.height * f)))
    g = ImageOps.autocontrast(g)
    if binarize:
        g = g.point(lambda p: 255 if p > 160 else 0)
    return g


def run(path: str, lang: str = "spa+eng", binarize: bool = False) -> dict:
    import pytesseract
    from PIL import Image
    img = preprocess(Image.open(path).convert("RGB"), binarize)
    data = pytesseract.image_to_data(img, lang=lang, output_type=pytesseract.Output.DICT)
    words = [(w, float(c)) for w, c in zip(data["text"], data["conf"]) if w.strip() and float(c) >= 0]
    text = pytesseract.image_to_string(img, lang=lang)
    conf = round(sum(c for _, c in words) / len(words), 1) if words else 0.0
    warnings = []
    if conf < 60:
        warnings.append("Confianza baja: repite la foto con más luz y la página plana.")
    if len(text.strip()) < 20:
        warnings.append("Apenas se ha reconocido texto.")
    warnings.append("Revisa nombres, fechas, cifras y fórmulas: el OCR puede confundir caracteres.")
    return {"text": text, "mean_confidence": conf, "words": len(words), "warnings": warnings}


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("image")
    ap.add_argument("--lang", default="spa+eng")
    ap.add_argument("--binarize", action="store_true")
    a = ap.parse_args()
    json.dump(run(a.image, a.lang, a.binarize), sys.stdout, ensure_ascii=False, indent=2)
