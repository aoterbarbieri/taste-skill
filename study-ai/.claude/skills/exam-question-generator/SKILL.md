---
name: exam-question-generator
description: Genera preguntas de examen de calidad a partir de apuntes (tipo test con distractores plausibles, verdadero/falso, completar, desarrollo con rúbrica, problemas numéricos con solución paso a paso y cronología), alineadas con niveles cognitivos y command terms, cada una con respuesta, explicación y fuente. Úsala cuando el estudiante pida preguntas, ejercicios, un banco de preguntas o practicar un tema concreto.
license: MIT
metadata:
  category: examenes
  version: "1.0"
  project: STUDY AI
---

# Exam Question Generator

## Formato JSON
```json
{"questions": [{"type": "test|vf|completar|desarrollo|practico|fecha", "topic": "...", "prompt": "...",
  "options": ["..."], "answer": "...", "explanation": "solución razonada", "source": "apartado/página",
  "points": 1, "rubric": ["conceptos que debe contener una respuesta de desarrollo"]}]}
```

## Calidad por tipo
- **Test**: una sola opción correcta; distractores del mismo tipo y longitud, plausibles (errores típicos), sin «todas las anteriores»; evita pistas gramaticales.
- **V/F**: afirmación inequívoca; las falsas se construyen alterando un dato concreto (fecha, término, relación) y la explicación cita la frase original.
- **Completar**: se oculta un término clave, no una palabra trivial.
- **Desarrollo**: command term explícito (explica, analiza, evalúa); rúbrica de 3–6 conceptos; puntuación proporcional.
- **Práctico**: datos coherentes, unidades, solución paso a paso verificada (calcúlala, no la estimes).
- **Cronología**: acontecimiento sin la fecha en el enunciado.

## Niveles cognitivos (Bloom)
Recordar → comprender → aplicar → analizar → evaluar. Un examen equilibrado cubre al menos tres.

## Reglas
- Solo contenido de los documentos; la respuesta debe poder justificarse con una cita.
- Sin preguntas duplicadas ni que se respondan entre sí.
- Lenguaje claro, sin dobles negaciones.

## Ejemplo
```json
{"type": "test", "prompt": "¿Qué término corresponde a: «movimiento intelectual que defendía la razón frente a la tradición»?",
 "options": ["Ilustración", "Absolutismo", "Sociedad estamental", "Terror"], "answer": "Ilustración",
 "explanation": "Según tus apuntes (Causas): «La Ilustración es el movimiento intelectual que defendía la razón frente a la tradición».",
 "source": "Causas", "points": 1}
```
