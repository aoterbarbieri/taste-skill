---
name: visual-outliner
description: Crea esquemas visuales de estudio de alta calidad (jerárquicos, de llaves, de conceptos, diagramas de flujo, de procesos, cronologías y causa-consecuencia) con jerarquía clara, ideas breves, palabras clave, conexiones con significado y colores coherentes, exportables a PDF, PNG, SVG y Mermaid. Úsala cuando el estudiante pida un esquema, organizar un tema visualmente, un diagrama o estructurar sus apuntes.
license: MIT
metadata:
  category: esquemas
  version: "1.0"
  project: STUDY AI
---

# Visual Outliner

## Qué hace un buen esquema
- **Jerarquía visible**: tema → apartados (3–7) → ideas (2–5 por apartado). Máximo 4 niveles.
- **Ideas, no frases**: ≤12 palabras por nodo; empieza por la palabra clave.
- **Paralelismo**: los hermanos de un nodo son del mismo tipo (todas causas, todas fases…).
- **Conexiones con verbo** (en flujos y causa-efecto): «provoca», «se divide en», «se opone a».
- **Color con significado**: un color por rama principal; tonos más claros en niveles inferiores; nunca color decorativo.
- **Fidelidad**: solo contenido de los documentos (STUDY AI verifica cada nodo).

## Elegir el tipo
| Contenido | Tipo |
|---|---|
| Tema con apartados | `jerarquico` o `llaves` |
| Definiciones y términos | `conceptos` |
| Pasos de un procedimiento | `proceso` / `flujo` |
| Historia, biografías | `cronologia` |
| Factores y efectos | `causa_consecuencia` |
| Comparar 2+ elementos | `comparativo` (ver skill comparison-tables) |

## Formato de datos (STUDY AI)
- Árbol: `{"title": str, "children": [{"title": str, "points": [str], "children": [...]}]}`
- Grafo: `{"title": str, "nodes": [{"id", "label", "group"}], "edges": [{"from", "to", "label"}]}` con `group` ∈ principal | secundario | ejemplo | causa | consecuencia.
- Cronología: `{"title": str, "events": [{"date", "event"}]}`

## Procedimiento
1. Lee la estructura de títulos del documento; úsala como esqueleto si es buena.
2. Extrae 2–5 ideas por apartado; condénsalas sin cambiar su sentido.
3. Comprueba paralelismo y profundidad; reordena si hace falta (lógica > orden del texto).
4. Genera el JSON; STUDY AI lo dibuja (PDF/PNG/SVG) y produce el código Mermaid.

## Control de calidad
- Sin nodos vacíos ni ramas con >12 hijos.
- Están los conceptos esenciales del tema.
- En grafos: ninguna conexión rota, pocos nodos aislados.

## Ejemplo (llaves)
```
La Revolución Francesa ─┬─ Causas ─── crisis económica (1788) · Ilustración · sociedad estamental
                        ├─ Desarrollo ─ toma de la Bastilla (1789) · República (1792) · Terror (1793-94)
                        └─ Consecuencias ─ ideas de libertad e igualdad · sociedad de clases
```
