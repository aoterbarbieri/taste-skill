"""Utilidades lingüísticas ligeras (español e inglés) sin dependencias externas."""
from __future__ import annotations

import math
import re
import unicodedata
from collections import Counter

STOP_ES = set("""a al algo algunas algunos ante antes aquel aquella aquellas aquellos aqui así asi aun aunque
bajo bien cada casi como con contra cual cuales cualquier cuando cuanto de del desde donde dos durante e el ella
ellas ello ellos en entre era eran es esa esas ese eso esos esta estaba estado estan están estar este esto estos
fue fueron gran ha haber habia había han hasta hay la las le les lo los mas más me mi mientras muy nada ni no nos
nosotros o otra otras otro otros para pero poco por porque que qué quien quienes se sea según segun ser si sí
sido siempre sin sino sobre su sus tal también tambien tan tanto te tiene tienen todo todos tras tu un una unas
uno unos y ya él cuyo cuya puede pueden debe deben hace hacer través través mismo misma dentro fuera parte
manera forma tipo tipos caso casos ejemplo vez veces además ademas sus suyo cual esto ésta éste estas otras""".split())
STOP_EN = set("""a about above after again against all also am an and any are as at be because been before being
below between both but by can could did do does doing down during each few for from further had has have having he
her here hers him his how i if in into is it its itself just me more most my no nor not now of off on once only or
other our out over own same she should so some such than that the their them then there these they this those
through to too under until up very was we were what when where which while who whom why will with would you your
may might must shall one two also however thus therefore""".split())
VERBS_ES = set("""dio dieron hizo hicieron tenia tenía tenian tenían habia hubo fueron sera será seran serán puso
pusieron llego llegó llegaron paso pasó pasaron dice dijo decir hacer tener estar poner llevar quedo quedó
encontraba encontraban convirtio convirtió permite permitio permitió supuso suponia existe existen
comenzo comenzó comenzaron termino terminó terminaron aprobo aprobó surgio surgió usa usan utiliza""".split())
STOP = STOP_ES | STOP_EN | VERBS_ES

SENT_SPLIT = re.compile(r"(?<=[.!?…])\s+(?=[A-ZÁÉÍÓÚÑ¿¡\"“(0-9])")
WORD = re.compile(r"[A-Za-zÁÉÍÓÚÜÑáéíóúüñ][A-Za-zÁÉÍÓÚÜÑáéíóúüñ\-']+")


def strip_accents(s: str) -> str:
    return "".join(c for c in unicodedata.normalize("NFD", s) if unicodedata.category(c) != "Mn")


def norm(s: str) -> str:
    return strip_accents(s.lower())


def sentences(text: str) -> list[str]:
    text = re.sub(r"\s+", " ", text or "").strip()
    if not text:
        return []
    out = [s.strip() for s in SENT_SPLIT.split(text) if s.strip()]
    return [s for s in out if len(s) > 2]


def tokens(text: str) -> list[str]:
    return [norm(w) for w in WORD.findall(text or "")]


def content_tokens(text: str) -> list[str]:
    return [t for t in tokens(text) if t not in STOP and len(t) > 2]


def stem(w: str) -> str:
    """Stemming muy ligero (plural/género) suficiente para agrupar variantes."""
    for suf in ("aciones", "acion", "mente", "ciones", "cion", "es", "s"):
        if len(w) > len(suf) + 3 and w.endswith(suf):
            return w[: -len(suf)]
    return w


def jaccard(a: set, b: set) -> float:
    return len(a & b) / len(a | b) if a and b else 0.0


def shingles(text: str, n: int = 3) -> set:
    t = content_tokens(text)
    return {" ".join(t[i:i + n]) for i in range(max(0, len(t) - n + 1))} or set(t)


def detect_language(text: str) -> str:
    t = tokens(text[:5000])
    es = sum(1 for w in t if w in STOP_ES)
    en = sum(1 for w in t if w in STOP_EN)
    return "en" if en > es * 1.2 else "es"


class BM25:
    """Índice BM25 simple para recuperar fragmentos relevantes (base del profesor particular)."""

    def __init__(self, docs: list[str], k1: float = 1.5, b: float = 0.75):
        self.docs_tokens = [[stem(t) for t in content_tokens(d)] for d in docs]
        self.k1, self.b = k1, b
        self.N = len(docs)
        self.avgdl = (sum(len(d) for d in self.docs_tokens) / self.N) if self.N else 0
        df: Counter = Counter()
        for d in self.docs_tokens:
            df.update(set(d))
        self.idf = {t: math.log(1 + (self.N - n + 0.5) / (n + 0.5)) for t, n in df.items()}
        self.tf = [Counter(d) for d in self.docs_tokens]

    def scores(self, query: str) -> list[float]:
        q = [stem(t) for t in content_tokens(query)]
        out = []
        for i, tf in enumerate(self.tf):
            dl = len(self.docs_tokens[i]) or 1
            s = 0.0
            for t in q:
                if t in tf:
                    f = tf[t]
                    s += self.idf.get(t, 0) * f * (self.k1 + 1) / (f + self.k1 * (1 - self.b + self.b * dl / (self.avgdl or 1)))
            out.append(s)
        return out

    def top(self, query: str, k: int = 6) -> list[tuple[int, float]]:
        sc = self.scores(query)
        ranked = sorted(range(len(sc)), key=lambda i: sc[i], reverse=True)
        return [(i, sc[i]) for i in ranked[:k] if sc[i] > 0]
