---
name: source-verifier
description: Verifica y evalúa fuentes y referencias: comprueba DOI e ISBN, detecta referencias incompletas, sospechosas o posiblemente inventadas, valora fiabilidad (actualidad, autoridad, propósito, evidencia), clasifica fuentes primarias y secundarias, identifica limitaciones y señala afirmaciones que necesitan respaldo. Úsala cuando el estudiante quiera saber si una fuente es fiable, revisar su bibliografía, comprobar una cita o detectar referencias falsas.
license: MIT
metadata:
  category: investigacion
  version: "1.0"
  project: STUDY AI
---

# Source Verifier

## Comprobaciones automáticas
```bash
python scripts/check_refs.py referencias.json            # sin conexión: formato y coherencia
python scripts/check_refs.py referencias.json --online   # además, consulta Crossref por DOI (solo envía el DOI)
```
Detecta: DOI con formato inválido, ISBN con dígito de control erróneo, año futuro o imposible, falta de autor/título/año, títulos genéricos, URLs de sitios no académicos y referencias duplicadas.

## Evaluación (tipo CRAAP)
| Dimensión | Preguntas |
|---|---|
| Actualidad | ¿Cuándo se publicó? ¿Importa la fecha para este tema? |
| Relevancia | ¿Responde a mi pregunta? ¿Nivel adecuado? |
| Autoridad | ¿Quién es el autor? ¿Institución? ¿Revisión por pares? |
| Exactitud | ¿Aporta evidencias y referencias? ¿Es verificable? |
| Propósito | ¿Informar, persuadir, vender? ¿Sesgos? |

Resultado: fiabilidad alta / media / baja **con razones**, nunca un juicio sin explicar.

## Señales de referencia posiblemente inventada
- DOI que no resuelve o que corresponde a otro título.
- Revista inexistente o título excesivamente «perfecto» para el tema.
- Autor real con obra que no aparece en su producción.
→ Márcala como **no verificada** y pide al estudiante la fuente original.

## Afirmaciones que necesitan referencia
Cifras, porcentajes, generalizaciones («los estudios demuestran», «la mayoría de los expertos»), citas textuales y datos históricos concretos.
