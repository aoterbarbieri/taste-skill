---
name: research-assistant
description: Asistente de investigación académica: define la pregunta y las palabras clave, busca fuentes reales en bases abiertas (OpenAlex, Crossref) o en los documentos del estudiante, prioriza universidades, revistas revisadas por pares, organismos oficiales y fuentes primarias, resume investigaciones e identifica limitaciones y contradicciones, sin inventar referencias. Úsala cuando el estudiante necesite buscar información académica, encontrar fuentes fiables o investigar para un trabajo, EE o IA.
license: MIT
metadata:
  category: investigacion
  version: "1.0"
  project: STUDY AI
---

# Research Assistant

## Reglas no negociables
1. **Nunca inventes** referencias, autores, títulos, DOI ni enlaces. Toda fuente procede de una búsqueda real (OpenAlex/Crossref vía STUDY AI, la web si el entorno lo permite) o de los documentos del estudiante.
2. Si no puedes verificar una fuente, escríbelo: «No verificada: comprueba en la fuente original».
3. La búsqueda externa solo envía **el texto de la búsqueda**, nunca los documentos del estudiante, y requiere activarla (STUDYAI_ALLOW_EXTERNAL_RESEARCH=true).

## Procedimiento
1. **Pregunta y conceptos**: convierte la pregunta en 2–4 conceptos y sus sinónimos (español e inglés: la mayoría de la literatura está en inglés).
2. **Búsqueda**: combina conceptos (`"French Revolution" AND bread prices`); filtra por año si hace falta actualidad.
3. **Prioridad de fuentes**: revistas revisadas por pares, libros académicos y universidades → organismos oficiales (.gov, .int, ONU, OMS, INE, Eurostat) → fuentes primarias (documentos de época, datos originales) → prensa de calidad → divulgación. Wikipedia solo como punto de partida.
4. **Evaluación** de cada fuente (skill source-verifier): actualidad, autoridad, propósito, evidencia, sesgo.
5. **Síntesis**: qué dice cada fuente, dónde coinciden, dónde discrepan y por qué (metodología, periodo, perspectiva).
6. **Limitaciones**: muestra, alcance geográfico/temporal, conflicto de intereses, antigüedad.
7. **Referencias** en el estilo pedido (academic-citations) y guardadas en el gestor (bibliography-manager).

## Formato de resumen de una investigación
**Referencia** · Pregunta/objetivo · Método · Resultados principales · Limitaciones · Relevancia para mi trabajo.

## Primarias vs secundarias
- Primaria: producida en el momento o por quien vivió/realizó el hecho (cartas, leyes, datos originales, experimentos, entrevistas).
- Secundaria: interpreta o analiza fuentes primarias (manuales, artículos de revisión, ensayos historiográficos).
Un artículo de investigación original es primario respecto a sus datos.

## Ejemplo
**Petición:** «Necesito fuentes sobre el precio del pan y la Revolución Francesa para mi EE.»
1. Conceptos: *bread prices*, *subsistence crisis*, *French Revolution*, *1789*; en español: *precio del pan*, *crisis de subsistencia*.
2. Búsqueda en STUDY AI (RESEARCH AI → OpenAlex): `"French Revolution" bread prices`, desde 1990.
3. Para cada resultado se muestran título, autores, año, revista y DOI **tal como los devuelve la base de datos**, con su evaluación (fiabilidad, primaria/secundaria, limitaciones).
4. El estudiante guarda las útiles en su bibliografía del proyecto «EE» y las cita en APA.
5. Si una fuente que el estudiante trae no tiene DOI ni aparece en las bases, se marca «no verificada» y se le pide la referencia original.
