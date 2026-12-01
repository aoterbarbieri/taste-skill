# Inventario de skills y dependencias

Fecha: 1 de diciembre de 2026.

## 1. Skills propias de STUDY AI (`study-ai/.claude/skills/`, 34)
Todas en formato oficial de Agent Skills: `SKILL.md` con frontmatter portable (`name`, `description`, `license`, `metadata`), menos de 500 líneas, instrucciones, ejemplos y control de calidad. Las validan las pruebas `tests/test_skills.py`. Ninguna necesita Internet salvo donde se indica, y ninguna usa claves.

| # | Skill | Categoría | Script | Pruebas | Usada por la app en |
|---|---|---|---|---|---|
| 1 | study-planner | Estudio | `plan.py` (plan hacia atrás con repaso espaciado) | ✔ | — (Claude Code) |
| 2 | smart-summarizer | Estudio | — | vía app | Resúmenes |
| 3 | concept-explainer | Estudio | — | vía app | Profesor particular |
| 4 | active-recall | Estudio | — | — | — (Claude Code) |
| 5 | flashcards-generator | Estudio | `to_anki.py` (CSV para Anki + validación) | ✔ | Tarjetas |
| 6 | visual-outliner | Esquemas | — | vía app | Esquemas |
| 7 | mindmap-generator | Esquemas | `outline_to_mermaid.py` | ✔ | Mapas mentales |
| 8 | concept-mapper | Esquemas | `triples_to_mermaid.py` | ✔ | Mapas conceptuales y redes |
| 9 | comparison-tables | Esquemas | `table_tools.py` (MD→CSV seguro, revisión) | ✔ | Cuadros comparativos |
| 10 | study-guides | Esquemas | — | — | — (Claude Code) |
| 11 | ib-tutor | IB | — | — | — (Claude Code) |
| 12 | ib-essay-coach | IB | — | vía app | Revisión de borradores |
| 13 | ib-internal-assessment | IB | — | — | — (Claude Code) |
| 14 | ib-extended-essay | IB | `ee_check.py` (palabras del cuerpo, pregunta, coherencia) | ✔ | Preguntas de investigación |
| 15 | ib-rubric-analyzer | IB | `parse_rubric.py` | ✔ | Explicación de criterios |
| 16 | exam-simulator | Exámenes | — | vía app | — |
| 17 | exam-question-generator | Exámenes | — | vía app | Simulacros |
| 18 | markscheme-evaluator | Exámenes | — | vía app | Corrección de desarrollo |
| 19 | spaced-repetition | Exámenes | `sm2.py` | ✔ | (algoritmo SM‑2 equivalente en la app) |
| 20 | knowledge-gap-detector | Exámenes | `gaps.py` | ✔ | (lógica equivalente en «Mi progreso») |
| 21 | document-creator | Documentos | — | vía app | Crear documentos |
| 22 | presentation-designer | Documentos | — | vía app | Presentaciones |
| 23 | pdf-analyzer | Documentos | `pdf_outline.py` (PyMuPDF) | ✔ | — |
| 24 | notes-organizer | Documentos | `merge_notes.py` | ✔ | (unificación equivalente en la app) |
| 25 | academic-citations | Documentos | `cite.py` (APA, MLA, Chicago, Harvard) | ✔ | — |
| 26 | research-assistant | Investigación | — | — | — (Claude Code) |
| 27 | source-verifier | Investigación | `check_refs.py` (DOI/ISBN, duplicados; `--online` opcional: solo envía el DOI a Crossref) | ✔ | — |
| 28 | critical-thinking-coach | Investigación | — | — | — (Claude Code) |
| 29 | academic-translator | Investigación | — | — | — (Claude Code) |
| 30 | bibliography-manager | Investigación | `bib.py` (BibTeX/RIS, deduplicación) | ✔ | — |
| T1 | mermaid-diagrams | Técnica | `validate_mermaid.py` | ✔ | — |
| T2 | latex-math | Técnica | `check_latex.py` | ✔ | — |
| T3 | ocr-notes | Técnica | `ocr.py` (Tesseract local) | ✔ | — |
| T4 | academic-qa | Técnica | `groundedness.py` | ✔ | (lógica equivalente en `quality/`) |

Todos los scripts usan solo la biblioteca estándar de Python, salvo `pdf_outline.py` (PyMuPDF) y `ocr.py` (pytesseract y Pillow), que usan dependencias ya incluidas en la app.

## 2. Skills de terceros instaladas en el repositorio (`/.claude/skills/`, 40)
Instaladas el 30/11/2026 con `npx skills@1.9.1 add …`, solo de los repositorios aprobados por el usuario. Origen y hash de cada una en `/skills-lock.json`.

| Origen | Skills |
|---|---|
| anthropics/skills (13) | doc-coauthoring, internal-comms, frontend-design, theme-factory, brand-guidelines, canvas-design, algorithmic-art, slack-gif-creator, web-artifacts-builder, webapp-testing, mcp-builder, academy-guide, discernment-nudge |
| addyosmani/web-quality-skills (6) | web-quality-audit, performance, core-web-vitals, best-practices, accessibility, seo |
| vercel-labs/agent-skills (4) | vercel-react-best-practices, vercel-composition-patterns, vercel-react-view-transitions, vercel-react-native-skills |
| cloudflare/skills (17) | cloudflare, wrangler, cf-cli, workers-best-practices, workers-profiling, web-perf, durable-objects, agents-sdk, k2, basin, cloudflare-email-service, gateway-workers, cloudflare-one, cloudflare-one-migrations, sandbox-stable, sandbox-next, sandbox-migrate-to-next |

**Skills de la cuenta** (no instaladas en el repositorio): `anthropic-skills:docx`, `pdf`, `xlsx` y `pptx`, además de `skill-creator` y `claude-api`, incluidas en Claude Code.

**Skills usadas para construir STUDY AI:** `pptx` (diseño y validación de presentaciones), `frontend-design` (dirección visual), `claude-api` (uso correcto del SDK) y, como referencia, `webapp-testing` (pruebas E2E con Playwright).

## 3. Dependencias de Python (backend)
| Paquete | Versión probada | Licencia | Uso |
|---|---|---|---|
| fastapi | 0.165.0 | MIT | API REST |
| uvicorn | instalada | BSD‑3 | Servidor |
| python-multipart | instalada | Apache‑2.0 | Subida de archivos |
| pydantic | 2.x | MIT | Validación |
| PyMuPDF | 2.2 | **AGPL‑3.0** o comercial | Lectura de PDF, PDF→PNG/SVG |
| pdfplumber | 0.11.11 | MIT | Tablas de PDF |
| python-docx | 1.2.0 | MIT | Word |
| python-pptx | 1.0.2 | MIT | PowerPoint |
| openpyxl | 3.1.5 | MIT | Excel |
| reportlab | 5.1.2 | BSD | PDF |
| Pillow | instalada | MIT‑CMU | Imágenes |
| pytesseract | 0.3.13 | Apache‑2.0 | OCR (requiere el programa Tesseract, Apache‑2.0) |
| httpx | 0.29.0 | BSD‑3 | Ollama/compatibles y OpenAlex/Crossref |
| anthropic | 2.15.0 | MIT | SDK oficial de Claude |
| pytest (desarrollo) | 9.2.0 | MIT | Pruebas |

> **Nota de licencia (PyMuPDF, AGPL‑3.0):** el uso personal y local no plantea problemas. Si algún día se ofreciera STUDY AI como servicio a terceros, habría que publicar el código fuente bajo AGPL o adquirir la licencia comercial, o sustituirlo por `pypdf` + `pdfplumber`.

## 4. Dependencias del frontend (versiones exactas en `package-lock.json`)
react / react-dom 19.3.1 (MIT) · mermaid 12.4.0 (MIT) · marked 18.4.0 (MIT) · dompurify 3.5.0 (Apache‑2.0/MPL‑2.0) · katex 0.19.1 (MIT) · lucide-react 1.85.0 (ISC) · @fontsource/atkinson-hyperlegible y newsreader 5.3.0 (OFL‑1.1) · desarrollo: vite 8.4.0, @vitejs/plugin-react 6.3.0, typescript 5.9.3, tailwindcss y @tailwindcss/vite 4.3.5 (MIT/Apache‑2.0).

## 5. Herramientas del sistema (opcionales)
Tesseract OCR 5 (Apache‑2.0) · LibreOffice (MPL‑2.0), para PDF fieles de las presentaciones · Playwright y Chromium, solo para la prueba E2E.

## 6. Servicios externos (todos opcionales y desactivados por defecto)
| Servicio | Coste | Datos enviados | Cómo se activa |
|---|---|---|---|
| Claude API (Anthropic) | **De pago** | Instrucciones + texto de los documentos usados en la petición | `ANTHROPIC_API_KEY` |
| Ollama / LM Studio | Gratis, local | Nada sale del ordenador | `OPENAI_COMPAT_BASE_URL` |
| OpenAlex | Gratis | Solo el texto de la búsqueda | `STUDYAI_ALLOW_EXTERNAL_RESEARCH=true` |
| Crossref | Gratis | Solo el DOI | Igual |
