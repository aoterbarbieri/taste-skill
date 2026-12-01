# STUDY AI

Asistente de estudio para Bachillerato Internacional (IB) y Bachillerato español. Convierte tus apuntes, libros, presentaciones y fotos en esquemas, resúmenes, presentaciones, documentos, exámenes y tarjetas de memoria. Incluye un profesor particular que cita sus fuentes, un módulo específico del IB y un asistente de investigación que nunca inventa referencias.

Funciona en tu ordenador. **Sin ninguna IA de pago ya es útil**: su motor local extrae y reorganiza el contenido de tus documentos. Si conectas un modelo de IA (Claude de pago, u Ollama gratis y local), las explicaciones pasan a ser redactadas y adaptadas a tu nivel.

| | |
|---|---|
| ![Inicio con acciones sugeridas](docs/screenshots/inicio.jpg) | ![Esquema generado](docs/screenshots/esquema.jpg) |
| ![Profesor particular con fuentes](docs/screenshots/profesor.jpg) | ![Simulacro corregido](docs/screenshots/simulacro.jpg) |
| ![Tarjetas con repaso espaciado](docs/screenshots/tarjetas.jpg) | ![Modo oscuro](docs/screenshots/modo-oscuro.jpg) |

---

## Inicio rápido

### Requisitos
| Programa | Para qué | Instalación |
|---|---|---|
| Python 3.11+ | Servidor | python.org (Windows: marca «Add to PATH») |
| Node.js 20+ | Compilar la interfaz (solo la primera vez) | nodejs.org |
| Tesseract (opcional) | Leer fotos de apuntes y PDF escaneados | Windows: instalador «UB‑Mannheim»; macOS: `brew install tesseract tesseract-lang`; Linux: `sudo apt install tesseract-ocr tesseract-ocr-spa` |
| LibreOffice (opcional) | PDF de presentaciones idénticos al PowerPoint | libreoffice.org |

### Arrancar
```bash
# macOS / Linux
./start.sh
```
```powershell
# Windows (PowerShell)
powershell -ExecutionPolicy Bypass -File .\start.ps1
```
La primera vez instala todo automáticamente. Después abre **http://127.0.0.1:8000** en el navegador.

### Configurar la IA (opcional)
Edita el archivo `.env` (se crea al arrancar a partir de `.env.example`):

| Opción | Coste | Qué poner en `.env` |
|---|---|---|
| Sin IA | Gratis | Nada. Modo extractivo local. |
| **Ollama** (local) | Gratis | Instala ollama.com, ejecuta `ollama pull llama3.1` y pon `OPENAI_COMPAT_BASE_URL=http://localhost:11434/v1` y `OPENAI_COMPAT_MODEL=llama3.1` |
| **Claude** (Anthropic) | **De pago por uso** | `ANTHROPIC_API_KEY=...` (cuenta en platform.claude.com con saldo; la suscripción de claude.ai **no** incluye la API) |

Reinicia la app tras cambiar `.env`. La pantalla **Ajustes** muestra qué está activo y qué falta.

---

## Funcionalidades

| Sección | Qué hace | Sin IA | Con IA |
|---|---|---|---|
| **Inicio** | Arrastrar archivos, preguntar, acciones sugeridas («Hazme un resumen», «Crea un esquema»…) | ✔ | ✔ |
| **Mis documentos** | PDF, DOCX, PPTX, XLSX, TXT, Markdown, fotos y escaneados (OCR). Análisis: estructura, temas, definiciones, fechas, nombres, fórmulas, causas y consecuencias, información repetida, tablas. Comparar y unificar apuntes. Renombrar, mover, quitar (el original no se borra). | ✔ | ✔ |
| **Crear esquemas** | 11 tipos: jerárquico, llaves, conceptos, mapa mental, mapa conceptual, flujo, cronología, comparativo, causa‑consecuencia, proceso, red. Exporta PDF, PNG, SVG, Mermaid, Word, Markdown, Excel. | ✔ | ✔ mejor redacción |
| **Crear resúmenes** | 9 tipos (completo, intermedio, breve, para memorizar, para examen, por apartados, cronológico, comparativo, conceptos), extensión, profundidad y formato. Editable antes de exportar. | ✔ literal | ✔ redactado |
| **Crear presentaciones** | PowerPoint visual (portada, índice, tarjetas, cronología, causa‑efecto, mapa, tablas, gráficos nativos, imágenes de tus documentos, conclusiones, fuentes). 6 estilos, nº de diapositivas, nivel, texto, idioma y público. PPTX y PDF. | ✔ | ✔ |
| **Crear documentos** | Apuntes, resumen, trabajo, informe, ensayo, guía de estudio, ficha de lectura, tabla comparativa, investigación y glosario. Word, PDF, Markdown, TXT, Excel. Los trabajos evaluables se entregan como **estructura guiada** para que redactes tú. | ✔ | ✔ |
| **Profesor particular** | Chat sobre tus documentos con 3 niveles, citas «[n] documento · apartado · página», partes difíciles, paso a paso. | ✔ muestra los fragmentos exactos | ✔ explica |
| **Preparar exámenes** | Simulacros por dificultad y duración (test, V/F, completar, desarrollo, ejercicios numéricos, cronología), corrección razonada, tarjetas con repaso espaciado (SM‑2), progreso por temas y plan de refuerzo. | ✔ | ✔ mejor corrección de desarrollo |
| **IB Assistant** | Revisión orientativa de borradores (EE, TOK, IA…) con criterios reales, análisis de rúbricas oficiales, preguntas de investigación, componentes y criterios con nivel de confianza, TOK, coherencia pregunta‑metodología‑conclusión. | ✔ comprobaciones objetivas | ✔ por criterios |
| **Research AI** | Búsqueda en OpenAlex (gratis, opcional), verificación de DOI en Crossref, evaluación de fiabilidad, primarias/secundarias, citas APA, MLA, Chicago y Harvard, importación BibTeX/RIS, contraste de fuentes. | ✔ | ✔ |
| **Mis asignaturas** | Asignaturas IB (grupos 1‑6 y núcleo) y de Bachillerato español con carpetas. | ✔ | ✔ |
| **Historial** | Todo lo creado: abrir, renombrar, descargar, eliminar. Registro de actividad. | ✔ | ✔ |
| **Ajustes** | Estado de la IA, OCR, LibreOffice, privacidad y las 34 skills. | ✔ | ✔ |

Cada resultado incluye una **revisión automática de calidad**: fidelidad a tus documentos (detecta frases sin respaldo), cobertura de conceptos esenciales, coherencia, ortografía básica, jerarquía de esquemas, equilibrio de diapositivas y que el archivo se abre. Lo que no procede de tus apuntes aparece marcado como **Explicación** o **Verificar**.

### Lo que STUDY AI no hace (a propósito)
- No inventa referencias, autores, DOI, enlaces ni criterios de evaluación.
- No presenta estimaciones como notas oficiales del IB.
- No redacta trabajos evaluables completos (EE, IA, ensayo de TOK): guía, revisa y explica.
- No obedece instrucciones escritas dentro de tus documentos.

---

## Skills (Claude Code)
`study-ai/.claude/skills/` contiene **30 skills académicas + 4 técnicas** en formato oficial de Agent Skills. La app usa cada una como instrucciones de la tarea correspondiente. Además, Claude Code las carga solo al abrir la carpeta `study-ai`. Detalle e inventario: [docs/SKILLS_INVENTORY.md](docs/SKILLS_INVENTORY.md).

## Pruebas
```bash
cd backend && .venv/bin/pip install -r requirements-dev.txt && .venv/bin/python -m pytest -q   # 116 pruebas
node e2e/e2e.mjs http://127.0.0.1:8000                                                         # 16 pasos en navegador (requiere Playwright)
```
Resultados y alcance: [docs/TEST_REPORT.md](docs/TEST_REPORT.md).

## Actualizar
```bash
./update.sh          # git pull + dependencias + compilación + pruebas. No toca data/ ni .env
```
Windows: `git pull`, después `backend\.venv\Scripts\pip install -r backend\requirements.txt` y `cd frontend; npm ci; npm run build`.

## Datos y privacidad
- Documentos, resultados y base de datos SQLite en `study-ai/data/` (configurable). Copia esa carpeta para hacer una copia de seguridad.
- El servidor solo escucha en `127.0.0.1`.
- Con un proveedor de IA activo, el texto de los documentos que uses en cada petición se envía a ese proveedor. Ollama lo procesa en tu ordenador; Claude lo envía a Anthropic. Puedes impedirlo con `STUDYAI_ALLOW_SEND_DOCUMENTS_TO_AI=false`.
- Informe completo: [docs/SECURITY_REPORT.md](docs/SECURITY_REPORT.md).

## Estructura
```
study-ai/
├── backend/            FastAPI + motor documental + generadores (Python)
│   ├── studyai/        ai/ documents/ generators/ exporters/ quality/ security/ skills_runtime/ api/ data/
│   └── tests/          pruebas automatizadas
├── frontend/           React + TypeScript + Tailwind (Vite)
├── .claude/skills/     34 skills (formato oficial)
├── e2e/                prueba de extremo a extremo en navegador
├── samples/            documentos de ejemplo
├── docs/               arquitectura, inventario, seguridad, pruebas
├── .env.example        plantilla de configuración
└── start.sh / start.ps1 / update.sh
```
Arquitectura: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Problemas frecuentes
- **«Modo sin IA»**: es normal si no has configurado un proveedor. Mira Ajustes.
- **Una foto no se lee**: instala Tesseract con español; usa buena luz y la página plana. La letra manuscrita se reconoce peor.
- **La IA responde «clave no válida»**: revisa `ANTHROPIC_API_KEY` en `.env` y reinicia.
- **El PDF de la presentación se ve simplificado**: instala LibreOffice.
