---
name: latex-math
description: Escribe y revisa matemáticas y fórmulas científicas en LaTeX (inline y en bloque, KaTeX-compatible), resuelve y explica problemas paso a paso con unidades y cifras significativas, y valida la sintaxis (llaves, delimitadores, comandos). Úsala cuando haya fórmulas, ecuaciones, problemas de Matemáticas AA/AI, Física o Química, notación científica o cuando el estudiante pida escribir algo en LaTeX.
license: MIT
metadata:
  category: tecnica
  version: "1.0"
  project: STUDY AI
---

# LaTeX Math

## Notación
- Inline: `$E_k = \tfrac{1}{2} m v^2$` · Bloque: `$$\int_0^1 x^2\,dx = \tfrac{1}{3}$$`
- Unidades en texto recto: `9{,}8\ \mathrm{m\,s^{-2}}`; incertidumbre: `(2{,}31 \pm 0{,}05)\ \mathrm{s}`.
- Vectores `\vec{F}`, derivadas `\frac{dy}{dx}`, límites `\lim_{x \to 0}`, sumatorios `\sum_{i=1}^{n}`, matrices `\begin{pmatrix} … \end{pmatrix}`.
- Compatible con KaTeX: evita paquetes no soportados (`\usepackage`, `\begin{align}` fuera de `$$`; usa `\begin{aligned}`).

## Resolución paso a paso (IB: mostrar el método)
1. Datos con unidades (convierte al SI).
2. Incógnita.
3. Principio/fórmula y por qué se aplica (y de dónde sale: apuntes o fórmulas del cuadernillo).
4. Despeje simbólico antes de sustituir.
5. Sustitución con unidades.
6. Resultado con cifras significativas coherentes con los datos y unidad.
7. Comprobación: análisis dimensional y orden de magnitud.

## Validador
```bash
python scripts/check_latex.py "\frac{1}{2 m v^2"
```
Detecta llaves y `\left`/`\right` desequilibrados, `$` impares, `\frac` sin dos argumentos y entornos sin cerrar.

## Ejemplo
**Problema:** un coche de 1200 kg a 20 m/s. ¿Energía cinética?
$$E_k = \tfrac{1}{2} m v^2 = \tfrac{1}{2}(1200\ \mathrm{kg})(20\ \mathrm{m\,s^{-1}})^2 = 2{,}4 \times 10^{5}\ \mathrm{J}$$
Comprobación: kg·m²/s² = J ✔.
