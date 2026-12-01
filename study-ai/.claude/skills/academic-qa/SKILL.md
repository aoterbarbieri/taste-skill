---
name: academic-qa
description: Control de calidad de materiales académicos generados (resúmenes, esquemas, presentaciones, exámenes, feedback): comprueba fidelidad a las fuentes, cobertura de conceptos esenciales, coherencia, jerarquía, equilibrio de diapositivas, ortografía básica, que los archivos se abren y que el feedback distingue errores objetivos de recomendaciones con criterios reales. Úsala antes de entregar cualquier material al estudiante o cuando pida revisar la calidad de un resultado.
license: MIT
metadata:
  category: tecnica
  version: "1.0"
  project: STUDY AI
---

# Academic QA

Ningún resultado se marca como correcto sin comprobarlo.

## Listas de comprobación
**Resumen**: ☐ ideas fundamentales presentes ☐ ninguna afirmación sin respaldo (o marcada [EXPLICACIÓN]/[VERIFICAR]) ☐ coherente, sin repeticiones ☐ extensión pedida.
**Esquema**: ☐ jerarquía correcta (≤4 niveles, sin saltos) ☐ relaciones con significado ☐ conceptos esenciales incluidos ☐ nodos breves.
**Presentación**: ☐ texto equilibrado ☐ títulos presentes y coherentes ☐ variedad visual ☐ sin errores ortográficos ☐ el archivo se abre ☐ revisión visual (desbordes, solapamientos).
**Examen**: ☐ cada pregunta tiene respuesta justificable con la fuente ☐ una sola respuesta correcta en test ☐ duración coherente.
**Feedback de ensayos**: ☐ cada observación justificada ☐ error objetivo vs recomendación ☐ solo criterios de la rúbrica cargada ☐ valoración orientativa.

## Herramienta: fidelidad a las fuentes
```bash
python scripts/groundedness.py resultado.md fuente.txt
```
Divide el resultado en afirmaciones (líneas, celdas, frases) y mide el solapamiento léxico con la fuente. Lista las afirmaciones con poco respaldo para revisarlas a mano. Es una **heurística**: un valor bajo indica «revisar», no necesariamente «falso».

## En STUDY AI
Cada resultado incluye `quality` con estas comprobaciones (módulo `studyai/quality/checks.py`) y se muestra al estudiante.
