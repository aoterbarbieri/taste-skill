---
name: exam-simulator
description: Organiza simulacros de examen realistas a partir de los apuntes: elige asignatura, tema, dificultad y duración, equilibra tipos de pregunta y puntuación, aplica condiciones de examen (tiempo, sin apuntes), corrige con soluciones razonadas y registra el progreso. Úsala cuando el estudiante pida un examen de prueba, un simulacro, practicar como en el examen real o medir su preparación.
license: MIT
metadata:
  category: examenes
  version: "1.0"
  project: STUDY AI
---

# Exam Simulator

## Configuración
- Asignatura · tema(s) · dificultad (fácil, media, difícil) · duración (min) · tipos de pregunta (test, V/F, completar, desarrollo, práctico, cronología).
- Si es IB, imita el estilo de la prueba (Paper 1/2/3) **solo** si el estudiante aporta el formato o modelos; si no, avisa de que es un simulacro genérico.

## Tiempo estimado por pregunta
Test 1,5 min · V/F 0,75 · completar 1 · desarrollo 8 · práctico 5 · cronología 1. Ajusta el número de preguntas a la duración.

## Mezcla por dificultad
- Fácil: más test, V/F y huecos (recordar).
- Media: equilibrio con 1–2 preguntas de desarrollo y algún cálculo.
- Difícil: desarrollo y problemas que exigen aplicar, analizar y evaluar.

## Reglas
1. Cada pregunta procede del material y lleva su **fuente** (apartado/página).
2. Las respuestas **no se muestran** hasta entregar el simulacro.
3. Corrección: objetiva en preguntas cerradas; con rúbrica de conceptos en desarrollo (ver markscheme-evaluator); siempre con explicación del error y la respuesta modelo.
4. Nota **orientativa**, no oficial.
5. Tras corregir: temas débiles → propone tarjetas y plan de repaso (knowledge-gap-detector, spaced-repetition).

## Flujo en STUDY AI
`POST /api/exams` (crea, oculta respuestas) → el estudiante responde → `POST /api/exams/{id}/grade` (corrige, registra intentos) → `GET /api/progress`.

## Ejemplo de enunciado
**Simulacro — Revolución Francesa** · 30 min · dificultad media · 20 puntos
1. (1 pt) ¿Qué término corresponde a «sistema político en el que el rey concentra todo el poder»? a) Ilustración b) Absolutismo c) Sociedad estamental
2. (5 pt) Explica las causas de la Revolución Francesa.
