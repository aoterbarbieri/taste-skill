---
name: mindmap-generator
description: Genera mapas mentales radiales (tema central, ramas principales y subramas con palabras clave) a partir de apuntes o de un tema, en JSON y en sintaxis Mermaid mindmap, listos para visualizar y exportar. Úsala cuando el estudiante pida un mapa mental, una lluvia de ideas organizada o una visión global rápida de un tema.
license: MIT
metadata:
  category: esquemas
  version: "1.0"
  project: STUDY AI
---

# Mindmap Generator

## Reglas
- Centro: el tema en 1–4 palabras.
- 4–7 ramas principales (las grandes ideas); 2–4 subramas cada una.
- **Palabras clave**, no frases (1–4 palabras por nodo). Las frases completas van en el resumen, no en el mapa.
- Cada rama mantiene su color; las subramas heredan el tono.
- Añade una rama «Ejemplos» o «Datos» solo si el contenido lo justifica.
- Todo debe proceder de los documentos (o marcarse como [EXPLICACIÓN]).

## Script: de esquema indentado a Mermaid
```bash
python scripts/outline_to_mermaid.py esquema.txt > mapa.mmd
```
`esquema.txt` (2 espacios por nivel):
```
Revolución Francesa
  Causas
    crisis económica
    Ilustración
  Consecuencias
    sociedad de clases
```
El script escapa caracteres que rompen Mermaid (paréntesis, corchetes, comillas) y valida la profundidad.

## Ejemplo de salida Mermaid
```mermaid
mindmap
  root((Revolución Francesa))
    Causas
      crisis económica
      Ilustración
    Consecuencias
      sociedad de clases
```

## Control de calidad
- Ningún nodo supera 6 palabras.
- 4–7 ramas principales (avisa si hay menos o más).
- Profundidad máxima 4.
