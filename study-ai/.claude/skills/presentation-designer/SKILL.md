---
name: presentation-designer
description: Diseña presentaciones académicas visuales y profesionales (PowerPoint y PDF) a partir de apuntes o instrucciones, eligiendo número de diapositivas, estilo, nivel, cantidad de texto, idioma y público; varía composiciones (portada, índice, tarjetas, cronología, causa-efecto, mapa conceptual, tabla, gráfico, idea clave, imagen, conclusiones, fuentes) y evita diapositivas llenas de párrafos. Úsala cuando el estudiante pida una presentación, diapositivas, un PowerPoint o una exposición oral.
license: MIT
metadata:
  category: documentos
  version: "1.0"
  project: STUDY AI
---

# Presentation Designer

Basada en las buenas prácticas de la skill oficial `pptx` de Anthropic.

## Principios de diseño
- **Un mensaje por diapositiva.** El título es el mensaje (sin punto final).
- **Poco texto**: «poco» = ≤3 puntos de ≤14 palabras; «medio» = ≤4 de ≤18; «mucho» = ≤5 de ≤24. Lo demás va a las **notas del orador**.
- **Siempre un elemento visual**: tarjetas, cronología, mapa, gráfico, tabla, imagen o cifra destacada.
- **Variedad**: no más de 3 diapositivas de lista seguidas.
- **Sándwich**: portada y conclusiones oscuras, contenido claro.
- Paleta acorde al tema (un color dominante + un acento), fuentes seguras (Calibri/Cambria), títulos ≥32 pt, cuerpo ≥14 pt, márgenes ≥0,5″.
- **Prohibido**: barras o franjas decorativas, líneas bajo los títulos, texto centrado en párrafos, texto que desborda.

## Composiciones disponibles (campo `layout`)
cover · agenda · section · bullets · cards · timeline · cause_effect · concept_map · table · chart · statement · image · conclusion · bibliography

## Especificación JSON (STUDY AI la renderiza con python-pptx)
```json
{"title": "...", "slides": [
  {"layout": "cover", "title": "...", "subtitle": "Nivel · público"},
  {"layout": "cards", "title": "Conceptos clave", "items": [{"title": "Ilustración", "text": "..."}], "notes": "..."},
  {"layout": "timeline", "title": "Cronología", "events": [{"date": "1789", "text": "..."}]},
  {"layout": "chart", "title": "...", "chart": {"series": "...", "categories": ["..."], "values": [1, 2], "label": "..."}},
  {"layout": "bibliography", "title": "Fuentes", "bullets": ["solo fuentes reales de los documentos"]}]}
```

## Estructura según duración
~1,5–2 min por diapositiva. Portada → índice (si >6 diapositivas) → contenido con variedad → conclusión → fuentes.

## Control de calidad (automático en STUDY AI)
Equilibrio de texto, títulos presentes, variedad de composiciones, ortografía básica, fidelidad a las fuentes y **el archivo se abre** con el número de diapositivas esperado. Para revisión visual: convertir a PDF/imagen y revisar desbordes y solapamientos.
