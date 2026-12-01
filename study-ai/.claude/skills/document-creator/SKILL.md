---
name: document-creator
description: Crea documentos académicos editables (apuntes, resúmenes, trabajos, informes, ensayos, guías de estudio, fichas de lectura, tablas comparativas, documentos de investigación y glosarios) en Markdown estructurado, exportables a Word, PDF, Markdown, TXT y Excel, respetando la integridad académica en los trabajos evaluables. Úsala cuando el estudiante pida redactar, estructurar o maquetar un documento académico.
license: MIT
metadata:
  category: documentos
  version: "1.0"
  project: STUDY AI
---

# Document Creator

## Tipos y estructura
| Tipo | Estructura |
|---|---|
| Apuntes | Títulos jerárquicos del tema, definiciones en negrita, ejemplos, tablas |
| Resumen | Ver smart-summarizer |
| Trabajo académico | Introducción · marco teórico · desarrollo · conclusión · bibliografía |
| Informe | Resumen ejecutivo · objetivo · metodología · resultados · discusión · conclusiones · referencias |
| Ensayo | Tesis · argumentos · contraargumento y refutación · conclusión |
| Guía de estudio | Ver study-guides |
| Ficha de lectura | Datos · estructura · ideas principales · citas clave (con página) · valoración personal |
| Tabla comparativa | Ver comparison-tables |
| Investigación | Pregunta · contexto · metodología · análisis · evaluación y limitaciones · conclusión · bibliografía |
| Glosario | Término · definición · fuente, en orden alfabético |

## Integridad académica (trabajo, informe, ensayo, investigación)
Estos documentos suelen ser evaluables. **No redactes la entrega final.** Genera una **estructura guiada**: en cada apartado, objetivo, ideas y evidencias de los documentos, preguntas guía y un espacio «✍️ Tu redacción:». Se permite un párrafo modelo breve etiquetado EJEMPLO.

## Estilo
- Markdown limpio: `#` título, `##` apartados, listas, tablas, **negrita** para términos.
- Registro académico, frases claras, sin relleno.
- Citas en el estilo pedido (academic-citations); bibliografía solo con fuentes reales.
- Lo que no esté en las fuentes → `[EXPLICACIÓN]` o `[VERIFICAR]`.

## Edición y exportación
El estudiante edita el Markdown en STUDY AI antes de exportar. Exportación: DOCX (python-docx, estilos de título reales), PDF (reportlab, fuentes con acentos), MD, TXT y XLSX (tablas).

## Control de calidad
Fidelidad a las fuentes, cobertura de conceptos, coherencia (sin repeticiones ni títulos vacíos) y ortografía básica. Comprueba que el archivo exportado se abre.
