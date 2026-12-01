# Arquitectura de STUDY AI

## Visión general
```
 Navegador (React + TS + Tailwind)            Servidor local 127.0.0.1:8000 (FastAPI)
 ┌──────────────────────────────┐   /api/*   ┌──────────────────────────────────────────────┐
 │ 13 secciones · editor         │ ─────────▶ │ api/          rutas REST (validación Pydantic) │
 │ visor Markdown saneado        │            │ security/     archivos, prompt injection      │
 │ Mermaid · KaTeX               │ ◀───────── │ documents/    extracción + OCR + análisis      │
 └──────────────────────────────┘  JSON/files │ ai/           proveedores intercambiables       │
                                              │ skills_runtime/ SKILL.md → instrucciones        │
                                              │ generators/   resúmenes, esquemas, PPTX, docs,  │
                                              │               exámenes, tutor, IB, research     │
                                              │ exporters/    DOCX, PDF, XLSX, PNG, SVG, MMD    │
                                              │ quality/      control de calidad automático     │
                                              │ db.py         SQLite (data/studyai.sqlite3)     │
                                              └──────────────────────────────────────────────┘
                                                     │ opcional                │ opcional
                                                     ▼                         ▼
                                         Claude API / Ollama        OpenAlex · Crossref
```

## Decisiones
| Decisión | Motivo |
|---|---|
| **FastAPI + Python** en el backend | PyMuPDF, python-docx, python-pptx, openpyxl, reportlab y Tesseract son de Python. |
| **React + Vite** (no Next.js) | App local de una sola página. Vite compila a estáticos que sirve el propio backend, con un solo proceso y un solo puerto. |
| **SQLite** con la biblioteca estándar | Un solo usuario en local: cero configuración y fácil copia de seguridad. El acceso está encapsulado en `db.py` para migrar a PostgreSQL si hace falta. |
| **Motor extractivo propio** | La app funciona sin IA de pago y lo que genera es verificable por construcción. Además sirve de referencia para comprobar la fidelidad de lo que produce la IA. |
| **Capa de proveedores** (`ai/providers.py`) | `anthropic` (SDK oficial), `openai_compat` (Ollama, LM Studio…) u `offline`, elegidos por `.env`. Los generadores no saben qué proveedor se usa. |
| **Skills como fuente de instrucciones** | El cuerpo de cada `SKILL.md` se inserta en el prompt de su tarea. Las mismas skills sirven a Claude Code y a la app. |
| **Renderizado de esquemas propio** (reportlab → PDF → PyMuPDF → PNG/SVG) | Exporta sin navegador ni servicios externos, con maquetación de llaves, árboles, grafos y cronologías. Mermaid se usa para la vista interactiva y la exportación `.mmd`. |
| **Tipografías alojadas en la app** (@fontsource) | Sin peticiones a terceros (privacidad) y CSP estricta. |

## Flujo de una petición con IA
1. `api/` valida la entrada y carga los documentos.
2. `ai/engine.py` construye el prompt: identidad, **reglas de seguridad y rigor**, instrucciones de la **skill**, idioma y tarea. Los documentos van entre delimitadores con un identificador aleatorio (`<<DOC-XXXX …>>`). Si no caben, se recortan **con aviso**, nunca en silencio.
3. El proveedor responde. Si se pidió JSON, se valida.
4. `quality/checks.py` revisa el resultado frente a las fuentes.
5. Se guarda en `outputs` con su informe de calidad y se exporta bajo demanda.

Sin proveedor configurado, el paso 2 devuelve `None` y el generador usa su ruta extractiva.

## Modelo de datos (SQLite)
`subjects` → `folders` (anidables) → `documents` (original conservado en `data/files/`, texto, bloques con ubicación y análisis) · `outputs` (resultados con calidad) · `chats`/`messages` · `flashcards` (estado SM‑2) · `attempts` (progreso) · `refs` (bibliografía) · `history`.

## Módulos clave
- `documents/extract.py`: un extractor por formato. Los títulos de PDF se detectan por rango de tamaño de fuente. Las páginas sin texto pasan por OCR y las tablas por pdfplumber.
- `documents/analyze.py`: secciones, palabras clave, definiciones, fechas (incluidos siglos y a. C.), nombres, fórmulas, causas y consecuencias, red de conceptos, repeticiones, comparación y unificación.
- `generators/exams.py`: preguntas con fuente, cálculo seguro (AST, sin `eval`) para problemas numéricos, corrección por rúbrica, SM‑2 y progreso.
- `generators/ib.py` + `data/ib_reference.json`: referencia IB con nivel de confianza, analizador de rúbricas literal y comprobaciones objetivas de borradores.
- `generators/research.py`: OpenAlex/Crossref (opcional), evaluación de fuentes, 4 estilos de cita y BibTeX/RIS.
