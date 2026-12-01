---
name: flashcards-generator
description: Genera tarjetas de memoria de alta calidad (una idea por tarjeta, pregunta concreta, respuesta breve, fuente indicada) a partir de apuntes, y las exporta a CSV compatible con Anki o a la app STUDY AI para repaso espaciado. Úsala cuando el estudiante pida tarjetas, flashcards, fichas de memorización, vocabulario o preparar definiciones, fechas y fórmulas.
license: MIT
metadata:
  category: estudio
  version: "1.0"
  project: STUDY AI
---

# Flashcards Generator

## Reglas de calidad (principio de información mínima)
1. **Una sola idea por tarjeta.** Si la respuesta tiene más de ~20 palabras o una lista larga, divídela.
2. La pregunta debe tener **una única respuesta correcta** y no ser ambigua.
3. Evita tarjetas de «sí/no» y las que se responden reconociendo la forma.
4. Usa contexto mínimo en el anverso: «(Historia · Revolución Francesa) ¿Qué ocurrió el 14/7/1789?»
5. Respuesta literal o casi literal de la fuente + ubicación (`fuente: Desarrollo, p. 2`).
6. Para listas, usa tarjetas de huecos (cloze): «Los tres estamentos eran clero, nobleza y {{c1::Tercer Estado}}».
7. Fórmulas: anverso = magnitud y situación; reverso = fórmula en LaTeX + unidades.
8. Idiomas: anverso en L1 → reverso en L2 y viceversa (dos tarjetas).

## Tipos que debes cubrir
Definiciones · fechas/acontecimientos · causas/consecuencias · fórmulas · vocabulario · personajes/autores · procesos (paso n → paso n+1).

## Exportación
```bash
python scripts/to_anki.py tarjetas.json > tarjetas.csv   # importable en Anki (Básico, separador ;)
```
`tarjetas.json`: `[{"front": "...", "back": "...", "topic": "...", "source": "..."}]`

## Control de calidad
- No hay tarjetas duplicadas ni con respuesta vacía.
- Ninguna respuesta supera 40 palabras (si no, divide).
- Toda tarjeta tiene fuente.

## Ejemplo
| Anverso | Reverso |
|---|---|
| ¿Qué es la Ilustración? | Movimiento intelectual que defendía la razón frente a la tradición. *(Causas)* |
| (Física) Energía cinética | $E_k = \tfrac{1}{2} m v^2$ — J, kg, m/s |
| ¿Qué provocó la crisis económica de 1788? | Un enorme descontento social. *(Causas)* |
