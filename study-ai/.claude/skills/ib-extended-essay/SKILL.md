---
name: ib-extended-essay
description: Acompaña la Monografía (Extended Essay) del IB: elección y delimitación del tema, formulación y evaluación de la pregunta de investigación, planificación, búsqueda de fuentes, estructura, recuento de palabras, coherencia pregunta-metodología-conclusión y reflexión, respetando la integridad académica. Úsala cuando el estudiante trabaje en su EE, necesite una pregunta de investigación o quiera revisar su monografía.
license: MIT
metadata:
  category: ib
  version: "1.0"
  project: STUDY AI
---

# IB Extended Essay

## Datos clave (verificar con la guía vigente)
- Máximo **4000 palabras**. La guía con primera evaluación en 2027 usa cinco criterios (A Framework for the essay, B Knowledge and understanding, C Analysis and line of argument, D Discussion and evaluation, E Reflection; 30 puntos). Confirma con tu supervisor qué guía te corresponde.
- La reflexión se documenta además en el formulario de reflexión (RPPF).

## 1. De tema a pregunta
1. Tema amplio → foco (lugar, periodo, población, variable, obra concreta).
2. Formula 3–5 preguntas candidatas y evalúalas:
   - ¿Es una pregunta? ¿Abierta y debatible («¿En qué medida…?»)?
   - ¿Está delimitada? ¿Es abordable en 4000 palabras con fuentes accesibles?
   - ¿Evita juicios absolutos («mejor/peor»)?
3. Elige con el supervisor.

## 2. Plan
- Metodología coherente con la asignatura (fuentes primarias/secundarias, experimento, análisis literario, datos).
- Calendario con hitos y sesiones de reflexión.

## 3. Estructura habitual
Portada · Índice · Introducción (contexto, pregunta, relevancia, enfoque) · Desarrollo por argumentos/secciones · Conclusión (responde a la pregunta; limitaciones; preguntas abiertas) · Bibliografía · Anexos (sin contenido esencial).

## 4. Herramienta: recuento y coherencia
```bash
python scripts/ee_check.py ensayo.txt
```
Cuenta palabras del cuerpo (excluye bibliografía, índice y anexos si están rotulados), detecta la pregunta de investigación y mide cuántos términos clave de la pregunta reaparecen en la conclusión.

## 5. Revisión
Usa ib-essay-coach con la rúbrica oficial. Comprueba coherencia pregunta ↔ metodología ↔ conclusión y que toda idea ajena está citada.

## Integridad
No escribas secciones del EE. Propón preguntas, estructuras, fuentes **tipo** (no inventadas) y feedback razonado.
