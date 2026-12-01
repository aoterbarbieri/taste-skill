---
name: smart-summarizer
description: Resume apuntes, libros y documentos académicos sin inventar información, en 9 modalidades (completo, intermedio, breve, para memorizar, para examen escrito, por apartados, cronológico, comparativo, conceptos fundamentales) con extensión, profundidad y formato controlados. Úsala siempre que el estudiante pida un resumen, una síntesis, «lo más importante» o repasar un tema.
license: MIT
metadata:
  category: estudio
  version: "1.0"
  project: STUDY AI
---

# Smart Summarizer

Produce resúmenes fieles a las fuentes, útiles para estudiar y verificables.

## Reglas innegociables
1. **Solo información de los documentos.** Si añades una aclaración para entender algo, empieza la frase con `[EXPLICACIÓN]`. Si algo es dudoso o no consta, márcalo con `[VERIFICAR]`.
2. **No elimines lo necesario**: definiciones, fechas clave, relaciones causa-efecto, fórmulas y condiciones de aplicación.
3. Respeta la extensión pedida (±15 %). Si es imposible sin perder lo esencial, dilo.
4. Conserva la terminología de la asignatura (y del IB si aplica: command terms, conceptos clave).

## Modalidades
| Tipo | Qué produce |
|---|---|
| completo | Todos los apartados, ~40 % del original, prosa organizada con ## |
| intermedio | Ideas principales y secundarias, ~20 % |
| breve | Una idea por apartado, ~8 % |
| memorizar | Listas: definiciones → fechas → fórmulas → ideas clave, sin prosa |
| examen | Por apartado: ideas, definiciones que «hay que saber», causas/consecuencias |
| apartados | Un bloque por apartado con su título original |
| cronologico | Acontecimientos ordenados por fecha con su contexto |
| comparativo | Coincidencias, diferencias y posibles contradicciones entre documentos |
| conceptos | Glosario de conceptos con su definición literal y fuente |

## Procedimiento
1. Identifica estructura (títulos), conceptos clave, definiciones, fechas, fórmulas y relaciones.
2. Decide qué conservar según la modalidad y la extensión.
3. Redacta con **negritas** en los términos clave, listas cuando ayuden a memorizar.
4. Revisa con la lista de control y corrige antes de entregar.

## Profundidad
- básico: frases cortas, sin tecnicismos innecesarios (o definidos).
- intermedio: vocabulario de la asignatura con aclaraciones.
- avanzado: rigor de nivel HL, matices y debates presentes en el texto.

## Control de calidad (STUDY AI lo comprueba automáticamente)
- Fidelidad: cada afirmación tiene respaldo en el texto fuente.
- Cobertura: aparecen los conceptos fundamentales.
- Coherencia: sin repeticiones ni huecos; títulos con contenido.
- Ortografía básica.

## Ejemplo
**Fuente:** «La Ilustración es el movimiento intelectual que defendía la razón frente a la tradición. Sus pensadores, como Montesquieu y Rousseau, criticaron el poder absoluto.»
**Resumen para memorizar:**
- **Ilustración** → movimiento intelectual: razón frente a tradición.
- Pensadores: Montesquieu, Rousseau → critican el poder absoluto.

**Incorrecto:** «La Ilustración nació en 1715 en Inglaterra» (la fecha y el lugar no están en la fuente → habría que marcarlos con `[VERIFICAR]` o no incluirlos).
