---
name: bibliography-manager
description: Gestiona la bibliografía de un trabajo o proyecto: importa referencias de BibTeX y RIS, elimina duplicados por DOI o título, organiza por proyecto, marca referencias verificadas y no verificadas, ordena alfabéticamente y genera la lista final en APA, MLA, Chicago o Harvard. Úsala cuando el estudiante tenga que organizar sus fuentes, preparar la bibliografía de un EE o IA, importar referencias de Zotero/Mendeley o unificar estilos.
license: MIT
metadata:
  category: investigacion
  version: "1.0"
  project: STUDY AI
---

# Bibliography Manager

## Flujo
1. **Importar**: BibTeX (`.bib`) o RIS (`.ris`) exportados de Zotero, Mendeley, Google Scholar o catálogos.
2. **Deduplicar**: mismo DOI o mismo título normalizado → una sola entrada (se conserva la más completa).
3. **Verificar**: las referencias con DOI pueden comprobarse en Crossref (source-verifier). Las no verificadas se marcan.
4. **Organizar** por proyecto (EE, IA de Historia…) con notas personales (qué aporta cada fuente).
5. **Generar** la lista en el estilo elegido, ordenada alfabéticamente.

```bash
python scripts/bib.py fuentes.bib apa        # también .ris; estilos: apa | mla | chicago | harvard
```

## En STUDY AI
`POST /api/research/import` (BibTeX/RIS) · `GET /api/research/bibliography?style=apa&project=EE` · las entradas no verificadas aparecen con la marca *(no verificada)*.

## Reglas
- Nunca se completan datos que falten inventándolos: se señalan («falta el año»).
- Un único estilo por documento.
- Toda referencia de la lista debe citarse en el texto y viceversa.
