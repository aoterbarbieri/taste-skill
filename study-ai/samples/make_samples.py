"""Genera archivos de ejemplo para probar STUDY AI: un PDF de Biología y una foto de apuntes (para OCR)."""
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont
from reportlab.lib.pagesizes import A4
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen.canvas import Canvas

HERE = Path(__file__).parent
FONT = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"

BIO = [
    ("h1", "Tema 4. La fotosíntesis"),
    ("h2", "Concepto"),
    ("p", "La fotosíntesis es el proceso por el que los organismos autótrofos transforman la energía luminosa en energía química."),
    ("p", "La clorofila es el pigmento verde que absorbe la luz en los cloroplastos."),
    ("h2", "Fase luminosa"),
    ("p", "La fase luminosa ocurre en los tilacoides. La luz excita la clorofila, por lo que se libera oxígeno al romperse el agua."),
    ("p", "Se producen ATP y NADPH, que se utilizan después en la fase oscura."),
    ("h2", "Fase oscura o ciclo de Calvin"),
    ("p", "El ciclo de Calvin es la ruta metabólica que fija el dióxido de carbono en el estroma."),
    ("p", "Melvin Calvin describió este ciclo en 1950 y recibió el Premio Nobel en 1961."),
    ("h2", "Ecuación global"),
    ("p", "La ecuación global es 6 CO2 + 6 H2O + luz = C6H12O6 + 6 O2."),
    ("h2", "Factores que influyen"),
    ("p", "La intensidad luminosa aumenta el rendimiento hasta un punto de saturación. La temperatura elevada desnaturaliza las enzimas, por lo que disminuye la actividad fotosintética."),
]


def make_pdf(path: Path):
    pdfmetrics.registerFont(TTFont("D", FONT))
    c = Canvas(str(path), pagesize=A4)
    c.setTitle("Fotosíntesis")
    y = 790
    for kind, text in BIO:
        size = {"h1": 22, "h2": 15, "p": 10.5}[kind]
        c.setFont("D", size)
        words, line = text.split(), ""
        for w in words:
            if len(line) + len(w) > 92:
                c.drawString(56, y, line); y -= size * 1.4; line = w
            else:
                line = (line + " " + w).strip()
        c.drawString(56, y, line)
        y -= size * (2.0 if kind != "p" else 1.7)
    c.save()


def make_photo(path: Path):
    lines = ["Tema 2: La celula", "La mitosis es la division del nucleo", "que produce dos celulas hijas identicas.",
             "La meiosis forma gametos haploides."]
    img = Image.new("RGB", (1500, 160 + 80 * len(lines)), (250, 248, 240))
    d = ImageDraw.Draw(img)
    f = ImageFont.truetype(FONT, 44)
    for i, l in enumerate(lines):
        d.text((70, 70 + 80 * i), l, fill=(30, 30, 60), font=f)
    img.save(path, quality=92)


if __name__ == "__main__":
    make_pdf(HERE / "fotosintesis.pdf")
    make_photo(HERE / "apuntes_celula.jpg")
    print("Ejemplos creados en", HERE)
