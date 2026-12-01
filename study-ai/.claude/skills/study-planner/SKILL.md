---
name: study-planner
description: Crea planes de estudio realistas hacia atrás desde las fechas de examen o entrega, repartiendo temas con repaso espaciado y bloques de recuperación activa. Úsala cuando el estudiante pida organizar su estudio, un calendario, un horario de repaso, cómo prepararse para varios exámenes o cómo encajar el EE/IA del IB con los exámenes.
license: MIT
metadata:
  category: estudio
  version: "1.0"
  project: STUDY AI
---

# Study Planner

Planifica el estudio desde la fecha objetivo hacia atrás, con cargas sostenibles y repaso espaciado.

## Cuándo usarla
- «Tengo examen de Historia el 12 y de Física el 15, ¿cómo me organizo?»
- «Hazme un horario para preparar los exámenes del IB (mayo).»
- «¿Cómo combino la Monografía con los exámenes?»

## Datos que necesitas (pregunta solo lo que falte)
1. Exámenes/entregas: asignatura, fecha y temas.
2. Horas disponibles por día (laborables / fin de semana).
3. Dominio de cada tema: alto / medio / bajo (si hay datos de progreso en STUDY AI, úsalos).
4. Días no disponibles.

## Procedimiento
1. Ordena los objetivos por fecha. Calcula los días disponibles para cada uno.
2. Estima la carga: tema de dominio bajo = 3 sesiones, medio = 2, alto = 1, más 1 sesión de simulacro por examen.
3. Planifica **hacia atrás**: el último día antes del examen solo hay repaso ligero y descanso; el simulacro va 2–3 días antes.
4. Aplica repaso espaciado: cada tema reaparece a +1, +3 y +7 días tras su primera sesión (ajusta si no cabe).
5. Intercala asignaturas (interleaving): no más de 2 sesiones seguidas de la misma.
6. Sesiones de 25–50 min con descansos; máximo las horas declaradas. Nunca más de 6 h/día.
7. Para trabajos IB (EE, IA, TOK) reserva bloques fijos semanales y fija hitos intermedios (pregunta, esquema, borrador, revisión).
8. Usa `scripts/plan.py` para generar el calendario de forma determinista y revisa el resultado.

## Script
```bash
python scripts/plan.py plan.json            # imprime el plan en Markdown
python scripts/plan.py plan.json --csv > plan.csv
```
`plan.json`:
```json
{"start": "2026-12-01", "hours_per_day": 3,
 "exams": [{"subject": "Historia", "date": "2026-12-12", "topics": [{"name": "Revolución Francesa", "mastery": "bajo"}]}],
 "blocked": ["2026-12-06"]}
```

## Formato de salida
- Tabla por días: fecha · asignatura · tema · tarea concreta (leer y esquematizar / preguntas / tarjetas / simulacro) · duración.
- Resumen: horas totales por asignatura y avisos si la carga no cabe.

## Control de calidad
- Ningún día supera las horas disponibles.
- Cada tema aparece al menos dos veces (aprendizaje + repaso).
- Hay simulacro antes de cada examen y el día previo es ligero.
- Si no cabe todo, dilo y propone prioridades; no generes un plan imposible.

## Ejemplo
**Entrada:** Historia (12/12, 2 temas, dominio bajo y medio), 2 h/día, empieza el 1/12.
**Salida (extracto):**
| Fecha | Asignatura | Tema | Tarea | Min |
|---|---|---|---|---|
| 01/12 | Historia | Revolución Francesa | Leer y crear esquema | 50 |
| 02/12 | Historia | Revolución Francesa | Preguntas de práctica sin apuntes | 40 |
| 04/12 | Historia | Revolución Francesa | Tarjetas + explicar en voz alta | 30 |
| 09/12 | Historia | Todos | Simulacro cronometrado | 60 |
