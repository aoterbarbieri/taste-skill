---
name: spaced-repetition
description: Programa repasos espaciados con el algoritmo SM-2 (intervalos crecientes según la calidad del recuerdo de 0 a 5), organiza sesiones diarias de tarjetas pendientes y planes de repaso por temas débiles en los días 1, 2, 4 y 7. Úsala cuando el estudiante quiera memorizar a largo plazo, repasar tarjetas, saber qué estudiar hoy o evitar olvidar lo aprendido.
license: MIT
metadata:
  category: examenes
  version: "1.0"
  project: STUDY AI
---

# Spaced Repetition (SM-2)

## Algoritmo
Calidad `q` (0–5) tras intentar recordar:
- `q < 3` → la tarjeta se reinicia: repeticiones = 0, intervalo = 1 día, +1 fallo.
- `q ≥ 3` → repeticiones + 1; intervalo = 1 (1.ª), 6 (2.ª), intervalo × facilidad (siguientes).
- Facilidad = max(1,3; F + 0,1 − (5 − q)·(0,08 + (5 − q)·0,02)).

Escala para el estudiante: 0 = ni idea · 1 = la reconocí al ver la respuesta · 2 = casi · 3 = con esfuerzo · 4 = bien · 5 = perfecto.

## Uso
```bash
python scripts/sm2.py review cards.json 12 4      # tarjeta id 12 respondida con calidad 4
python scripts/sm2.py due cards.json              # tarjetas pendientes hoy
```
STUDY AI aplica el mismo algoritmo en `POST /api/flashcards/{id}/review`.

## Sesión diaria recomendada
1. Primero las tarjetas vencidas (máx. 50–100/día; si hay más, prioriza las de más fallos).
2. Después, 10–20 tarjetas nuevas.
3. Responde **antes** de mirar; sé honesto con la calidad.

## Repaso por temas (sin tarjetas)
Días 1 → 2 → 4 → 7 tras la primera sesión: esquema, preguntas sin apuntes, explicar en voz alta, simulacro corto.

## Control de calidad
Intervalos siempre crecientes con respuestas ≥3; ningún intervalo <1 día; la facilidad nunca baja de 1,3.
