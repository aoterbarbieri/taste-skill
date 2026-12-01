---
name: academic-citations
description: Formatea citas y referencias académicas en APA 7, MLA 9, Chicago (autor-fecha) y Harvard, tanto en la lista de referencias como dentro del texto, a partir de metadatos reales (DOI, BibTeX, RIS o datos del estudiante), sin inventar autores, años, DOI ni enlaces. Úsala cuando el estudiante pida citar una fuente, formatear una bibliografía, cómo citar en el texto o revisar sus citas.
license: MIT
metadata:
  category: documentos
  version: "1.0"
  project: STUDY AI
---

# Academic Citations

## Regla de oro
**Nunca inventes** autores, años, títulos, revistas, páginas, DOI ni URL. Si falta un dato, usa la convención del estilo («s. f.», «Anónimo») o pide el dato. Si una referencia no está verificada, márcala *(no verificada)*.

## Script
```bash
python scripts/cite.py ref.json apa        # apa | mla | chicago | harvard
```
`ref.json` (formato CSL simplificado):
```json
{"title": "...", "author": [{"family": "García", "given": "Ana María"}], "issued": {"date-parts": [[2020]]},
 "container-title": "Revista", "volume": "12", "issue": "3", "page": "10-20", "DOI": "10.xxxx/yyyy"}
```

## Esquemas (artículo de revista)
- **APA 7**: García, A. M., & Smith, J. (2020). Título del artículo. *Revista*, *12*(3), 10–20. https://doi.org/…
- **MLA 9**: García, Ana María, and John Smith. "Título del artículo." *Revista*, vol. 12, no. 3, 2020, pp. 10–20. https://doi.org/…
- **Chicago (autor-fecha)**: García, Ana María, and John Smith. 2020. "Título del artículo." *Revista* 12 (3): 10–20. https://doi.org/…
- **Harvard**: García, A. M. and Smith, J. (2020) 'Título del artículo', *Revista*, 12(3), pp. 10–20. Available at: https://doi.org/…

## Citas en el texto
APA/Harvard/Chicago: (García & Smith, 2020, p. 4) · 3+ autores: (García et al., 2020) · MLA: (García and Smith 4).

## Cuándo citar
Citas textuales, paráfrasis, datos, cifras, imágenes, ideas de otros. No hace falta citar conocimiento general de la asignatura (en caso de duda, cita).

## Control de calidad
Orden alfabético por primer apellido · sangría francesa en el documento final · coherencia de un único estilo · cada cita del texto aparece en la lista y viceversa.
