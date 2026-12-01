---
name: ib-rubric-analyzer
description: Analiza rúbricas y criterios de evaluación oficiales del IB (o de cualquier centro) que aporta el estudiante: extrae criterios, puntuaciones y bandas literalmente, identifica command terms y lo que exige la banda superior, y lo traduce en una lista de comprobación práctica, sin inventar descriptores. Úsala cuando el estudiante suba una rúbrica, pregunte qué piden los criterios o quiera saber cómo se evalúa un componente.
license: MIT
metadata:
  category: ib
  version: "1.0"
  project: STUDY AI
---

# IB Rubric Analyzer

## Principios
- **Fuente única: la rúbrica aportada.** Extrae criterios y bandas **literalmente**. Si un dato no está, escribe «no consta en la rúbrica».
- Si no hay rúbrica, usa la referencia interna de STUDY AI (nombres de criterios y puntuaciones máximas, con nivel de confianza) y pide verificar con la guía oficial. Nunca rellenes descriptores de bandas de memoria.

## Procedimiento
1. Ejecuta el analizador para obtener la estructura:
   ```bash
   python scripts/parse_rubric.py rubrica.txt
   ```
   Reconoce líneas «Criterion A: Nombre (6 marks)» / «Criterio A … (6 puntos)» y bandas «1–2 descriptor».
2. Para cada criterio:
   - Puntuación máxima y bandas.
   - **Command terms** y adjetivos que distinguen bandas (*limited → adequate → good → excellent*; *describes → analyses → evaluates*).
   - Qué exige la banda superior, en lenguaje sencillo.
3. Convierte la rúbrica en una **lista de comprobación** accionable («¿Mi pregunta aparece en la introducción y está delimitada?»).
4. Señala diferencias entre bandas contiguas: es donde más puntos se ganan.

## Salida
Tabla por criterio: id · nombre · máx. · lo que exige la banda superior · cómo comprobarlo en mi trabajo.

## Ejemplo
| Criterio | Máx. | Banda superior (literal) | Cómo comprobarlo |
|---|---|---|---|
| A Focus and method | 6 | «The research question is clearly stated and focused» | ¿La pregunta aparece en la introducción? ¿Delimita lugar/periodo/variable? |
