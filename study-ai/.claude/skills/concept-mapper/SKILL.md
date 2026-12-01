---
name: concept-mapper
description: Construye mapas conceptuales (estilo Novak) y redes de conceptos con proposiciones válidas «concepto → palabra de enlace → concepto», jerarquía de lo general a lo específico y enlaces cruzados entre ramas, en JSON y Mermaid. Úsala cuando el estudiante pida un mapa conceptual, relacionar conceptos, ver cómo se conectan las ideas de un tema o integrar varias asignaturas.
license: MIT
metadata:
  category: esquemas
  version: "1.0"
  project: STUDY AI
---

# Concept Mapper

## Diferencia con un mapa mental
Un mapa conceptual se lee como **proposiciones**: cada flecha lleva una palabra de enlace que forma una frase verdadera. «Ilustración —critica→ absolutismo».

## Reglas
1. Conceptos = sustantivos o sintagmas breves (1–4 palabras). Nunca frases.
2. Enlaces = verbos o preposiciones (1–3 palabras): «provoca», «se compone de», «es un tipo de», «se opone a», «se mide en».
3. Cada proposición debe ser **verdadera según los documentos** (indica la frase de evidencia).
4. Jerarquía: concepto más general arriba; 2–3 niveles.
5. Incluye 2–4 **enlaces cruzados** entre ramas: son los que muestran comprensión profunda.
6. 8–20 conceptos. Si hay más, divide en submapas.

## Formato
`triples.tsv` (una proposición por línea, separada por tabuladores): `origen<TAB>enlace<TAB>destino`
```bash
python scripts/triples_to_mermaid.py triples.tsv > mapa.mmd
```
El script detecta conceptos aislados, enlaces sin etiqueta y ciclos triviales.

## Ejemplo
| Origen | Enlace | Destino |
|---|---|---|
| Revolución Francesa | tiene como causa | crisis económica |
| Revolución Francesa | se inspira en | Ilustración |
| Ilustración | critica | absolutismo |
| absolutismo | concentra el poder en | el rey |
| crisis económica | provoca | descontento social |

## Control de calidad
- Toda flecha tiene palabra de enlace.
- Ningún concepto aislado.
- Al menos un enlace cruzado.
- Leer cada proposición en voz alta: ¿es una frase correcta y verdadera?
