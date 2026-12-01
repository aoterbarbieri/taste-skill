---
name: knowledge-gap-detector
description: Detecta lagunas de conocimiento a partir de resultados de exámenes, tarjetas y preguntas (aciertos por tema, errores repetidos, tipos de error) y de la cobertura de los apuntes, clasifica cada tema como dominado, en progreso o necesita refuerzo y propone acciones concretas. Úsala cuando el estudiante pregunte qué debe repasar, en qué falla, cómo va su preparación o pida un informe de progreso.
license: MIT
metadata:
  category: examenes
  version: "1.0"
  project: STUDY AI
---

# Knowledge Gap Detector

## Datos
Intentos por tema (pregunta, acierto, puntuación 0–1, fecha) y estado de las tarjetas. En STUDY AI: `GET /api/progress`. Fuera de la app: un CSV `topic,correct,score,date`.

```bash
python scripts/gaps.py intentos.csv
```

## Clasificación
- **Dominado**: precisión ≥ 80 % con ≥ 3 intentos y sin fallos en los últimos 3.
- **En progreso**: 50–79 %, o pocos intentos.
- **Necesita refuerzo**: < 50 %, o ≥ 2 fallos en los últimos 3 intentos.
- **Sin evaluar**: temas de los apuntes sin intentos (también son una laguna).

## Diagnóstico del tipo de error
- Fallos en definiciones/fechas → memoria → tarjetas + repaso espaciado.
- Fallos en desarrollo con buena memoria → comprensión/estructura → concept-explainer + práctica de respuestas.
- Fallos en problemas → procedimiento → ejercicios resueltos paso a paso y variantes.

## Salida
1. Tabla de temas con estado, precisión e intentos.
2. Top 3 prioridades con la acción concreta y el tiempo estimado.
3. Plan de 7 días (días 1, 2, 4, 7) para los temas débiles.

## Reglas
- No extrapoles con 1 solo intento: indícalo como «pocos datos».
- Mensaje constructivo: lo que se domina primero, luego lo que falta.
