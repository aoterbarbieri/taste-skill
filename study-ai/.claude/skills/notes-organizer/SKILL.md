---
name: notes-organizer
description: Organiza y unifica apuntes dispersos (varios documentos, fotos, clases) en un único documento coherente sin perder información: agrupa por temas, fusiona apartados equivalentes, elimina duplicados casi idénticos, conserva la fuente de cada fragmento y propone una estructura de carpetas por asignatura. Úsala cuando el estudiante tenga apuntes desordenados o repetidos, quiera unir varios archivos o reorganizar su biblioteca.
license: MIT
metadata:
  category: documentos
  version: "1.0"
  project: STUDY AI
---

# Notes Organizer

## Unificar apuntes
1. Extrae los apartados de cada documento (títulos y contenido).
2. Agrupa apartados equivalentes (títulos similares o mismo concepto central).
3. Dentro de cada grupo, elimina frases **casi idénticas** (similitud ≥ 0,7) y conserva la versión más completa.
4. **No resumas**: unificar ≠ resumir. Toda la información distinta se conserva.
5. Si dos fuentes se contradicen, conserva ambas versiones y márcalo: «⚠️ Diferencia entre fuentes».
6. Indica las fuentes de cada apartado (*Fuentes: Clase 3, Libro p. 45*).
7. Ordena lógicamente (cronológico, de lo general a lo particular o según el temario).

```bash
python scripts/merge_notes.py clase1.md clase2.md > unificado.md
```

## Organización de la biblioteca (STUDY AI)
Asignatura → carpetas: Apuntes · Esquemas · Resúmenes · Exámenes (+ las que necesite: Evaluación interna, Ensayos, Fórmulas, Vocabulario…). Nombres de archivo: `Tema-03_Revolucion-Francesa_apuntes`. Nunca borres originales al reorganizar.

## Control de calidad
- Ningún dato del original desaparece (comprobación de cobertura de conceptos y fechas).
- Sin frases duplicadas.
- Contradicciones señaladas, no resueltas en silencio.
