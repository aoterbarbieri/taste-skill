"""Registro de fuentes TrueType con soporte completo de acentos y símbolos."""
from __future__ import annotations

from pathlib import Path

_CANDIDATES = [
    ("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"),
    ("/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf", "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf"),
    ("/Library/Fonts/Arial Unicode.ttf", "/Library/Fonts/Arial Unicode.ttf"),
    ("C:/Windows/Fonts/arial.ttf", "C:/Windows/Fonts/arialbd.ttf"),
]
_done: tuple[str, str] | None = None


def register() -> tuple[str, str]:
    """Devuelve (regular, negrita). Si no hay TTF disponible, usa Helvetica (acentos latinos OK)."""
    global _done
    if _done:
        return _done
    from reportlab.pdfbase import pdfmetrics
    from reportlab.pdfbase.ttfonts import TTFont
    for reg, bold in _CANDIDATES:
        if Path(reg).is_file() and Path(bold).is_file():
            pdfmetrics.registerFont(TTFont("SA-Regular", reg))
            pdfmetrics.registerFont(TTFont("SA-Bold", bold))
            from reportlab.lib.fonts import addMapping
            addMapping("SA-Regular", 0, 0, "SA-Regular")
            addMapping("SA-Regular", 1, 0, "SA-Bold")
            addMapping("SA-Regular", 0, 1, "SA-Regular")
            addMapping("SA-Regular", 1, 1, "SA-Bold")
            _done = ("SA-Regular", "SA-Bold")
            return _done
    _done = ("Helvetica", "Helvetica-Bold")
    return _done
