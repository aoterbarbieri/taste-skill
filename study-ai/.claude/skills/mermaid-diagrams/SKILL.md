---
name: mermaid-diagrams
description: Escribe y valida diagramas Mermaid para estudio (flowchart, mindmap, timeline, sequence, classDiagram, stateDiagram, erDiagram, pie, quadrantChart) con sintaxis correcta, etiquetas escapadas y estilo coherente; incluye un validador sin dependencias. Úsala cuando haya que producir un diagrama en Mermaid, corregir uno que no renderiza o convertir un esquema en código Mermaid.
license: MIT
metadata:
  category: tecnica
  version: "1.0"
  project: STUDY AI
---

# Mermaid Diagrams

## Elegir tipo
| Necesidad | Tipo Mermaid |
|---|---|
| Procesos, causa-efecto, mapas conceptuales | `flowchart TD/LR` |
| Mapa mental | `mindmap` |
| Cronología | `timeline` |
| Ciclos y estados (ciclo celular) | `stateDiagram-v2` |
| Interacciones (comunicación, mercado) | `sequenceDiagram` |
| Proporciones simples | `pie` |
| Matriz 2×2 (prioridades, análisis) | `quadrantChart` |

## Reglas de sintaxis (causas típicas de errores)
1. La primera línea declara el tipo (`flowchart LR`).
2. IDs simples sin espacios (`n1`, `causa1`); el texto va en la etiqueta: `n1["Crisis económica (1788)"]`.
3. **Escapa o entrecomilla** etiquetas con `( ) [ ] { } : ; # " |`. En `mindmap` y `timeline` no uses esos caracteres.
4. Etiquetas de flecha: `a -->|provoca| b` (sin comillas dentro de `| |`).
5. `mindmap` usa sangría (2 espacios); un solo nodo raíz.
6. `timeline`: `periodo : evento` (un `:` por evento).
7. Estilos con `classDef` + `:::clase`; colores con significado.

## Validador
```bash
python scripts/validate_mermaid.py diagrama.mmd
```
Comprueba tipo declarado, corchetes y comillas equilibrados, IDs con espacios, flechas mal formadas, raíz única en mindmap y formato de timeline.

## Ejemplo
```mermaid
flowchart LR
  c1["Crisis económica 1788"]:::causa -->|provoca| e1["Descontento social"]:::efecto
  classDef causa fill:#fef3c7,stroke:#d97706
  classDef efecto fill:#fee2e2,stroke:#dc2626
```
