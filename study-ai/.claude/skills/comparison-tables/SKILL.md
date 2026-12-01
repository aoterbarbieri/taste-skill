---
name: comparison-tables
description: Elabora cuadros comparativos rigurosos (criterios en filas, elementos en columnas, celdas breves y paralelas, fuente indicada, semejanzas y diferencias destacadas) y los exporta a Markdown, CSV o Excel. Úsala cuando el estudiante pida comparar autores, teorías, periodos, procesos, organismos, obras literarias, sistemas políticos o cualquier par de conceptos.
license: MIT
metadata:
  category: esquemas
  version: "1.0"
  project: STUDY AI
---

# Comparison Tables

## Diseño
1. **Elementos** a comparar en columnas (2–5).
2. **Criterios** en filas (4–10), del más general al más específico; los criterios deben ser relevantes para la asignatura (p. ej., Historia: causas, actores, ideología, consecuencias; Biología: estructura, función, localización, ejemplos).
3. Celdas **paralelas**: mismo tipo de información en cada columna, ≤15 palabras.
4. Celda sin información en las fuentes → «— (no consta)» en lugar de inventar.
5. Cierra con dos líneas: **Semejanzas clave** y **Diferencias clave**.
6. Indica la fuente de cada columna (documento/apartado).

## Script de utilidades
```bash
python scripts/table_tools.py tabla.md --csv > tabla.csv     # Markdown → CSV (escapa fórmulas)
python scripts/table_tools.py tabla.md --check               # celdas vacías, filas incompletas, celdas largas
```

## Ejemplo
| Criterio | Mitosis | Meiosis |
|---|---|---|
| Finalidad | Crecimiento y reparación | Formación de gametos |
| Nº de divisiones | Una | Dos |
| Células hijas | 2 idénticas (diploides) | 4 distintas (haploides) |
| Variabilidad | No | Sí (sobrecruzamiento) |

**Semejanzas:** ambas parten de una célula que ha duplicado su ADN.
**Diferencias:** número de divisiones, ploidía y variabilidad genética.
