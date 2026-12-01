# Informe de pruebas

Fecha: 1 de diciembre de 2026. Entorno: Linux, Python 3.13, Node 22, Chromium (Playwright), Tesseract 5.3.4, LibreOffice.

## 1. Resultados
| Batería | Resultado |
|---|---|
| Pruebas automáticas del backend y de las skills (`pytest`) | **116 / 116 superadas** |
| Prueba de extremo a extremo en navegador (`e2e/e2e.mjs`) | **16 / 16 pasos**, 0 errores de consola |
| Compilación del frontend (`tsc --noEmit && vite build`) | Correcta, sin errores de tipos |
| Validación OOXML de presentaciones (`validate.py` de la skill oficial `pptx`) | «All validations PASSED» |
| Revisión visual de presentaciones (render con LibreOffice) | Revisadas 12 diapositivas. Corregidos: texto tapado en el mapa, solapes en la cronología, frases cortadas y panel lateral redundante |
| Revisión visual de la interfaz (capturas en claro, oscuro y móvil 390 px) | Sin desbordes, sin scroll horizontal en móvil |
| Auditorías de seguridad (`pip-audit`, `npm audit`, `bandit`) | 0 vulnerabilidades, 0 hallazgos de severidad media o alta |

## 2. Cobertura de `pytest` (116)
| Archivo | Nº | Qué verifica |
|---|---|---|
| test_generators.py | 39 | 9 tipos de resumen con fidelidad a las fuentes; control de extensión; 11 tipos de esquema exportados a PDF, PNG y SVG; jerarquía; 6 estilos de presentación que **se abren** con python-pptx y están equilibrados; 10 tipos de documento (integridad académica en los evaluables); DOCX, PDF y XLSX que se abren |
| test_security.py | 12 | Archivos falsos o ejecutables, tamaño, macros, Office falsos, *path traversal*, inyección de instrucciones, ocultación de claves, inyección de fórmulas en Excel, cálculo sin `eval`, cabeceras, originales que no se borran, lista blanca SQL |
| test_ib_research.py | 9 | Rúbrica leída literalmente; revisión objetiva de borrador; avisos de confianza; preguntas de investigación; 4 estilos de cita; BibTeX y RIS; búsqueda externa desactivada por defecto; búsqueda con metadatos reales (simulada); fuentes débiles |
| test_extraction.py | 7 | Markdown, PDF (títulos por nivel y páginas), DOCX, PPTX (con notas), XLSX, **OCR de imagen** y **PDF escaneado** |
| test_api.py | 7 | Flujo completo: asignaturas y carpetas, subir, renombrar, mover, comparar, unificar, generar, editar antes de exportar, todos los formatos de exportación, examen con respuestas ocultas hasta corregir, profesor con citas, tarjetas SM‑2, IB, bibliografía, estado y skills |
| test_exams.py | 6 | Duración y variedad del simulacro; nota 100 % con respuestas perfectas; explicación de errores; problemas numéricos correctos; calendario SM‑2; tarjetas y plan de repaso |
| test_ai_layer.py | 6 | Modo sin IA; mensaje claro si falta la clave (indicando que es de pago); el prompt incluye reglas, skill y documentos delimitados; **detección de alucinaciones**; salidas JSON; aviso al recortar contexto |
| test_skills.py | 4 | Las 30 skills académicas y las 4 técnicas existen y cumplen el formato oficial; metadatos y ejemplos; los scripts tienen pruebas; las skills se inyectan en el prompt |
| test_analysis.py | 3 | Definiciones, fechas, causas, nombres, tablas; fórmulas y repetición; comparación (contradicciones) y unificación |
| Pruebas de skills | 19 | Un archivo por script (`study-ai/.claude/skills/*/tests`) |

## 3. Pasos E2E (navegador real)
Inicio con 13 secciones · subir PDF y ver acciones sugeridas · acción rápida → esquema (imagen) · vista Mermaid interactiva · descarga en PDF (contenido verificado) · resumen para examen + edición guardada · presentación y descarga PPTX (contenido verificado) · profesor con fuentes · simulacro corregido · tarjetas y repaso · **foto de apuntes con OCR** · revisión IB · bibliografía · asignaturas · historial, ajustes y modo oscuro · móvil sin scroll horizontal.

## 4. Lo que NO se ha podido probar aquí (y por qué)
| Elemento | Motivo | Cómo se ha cubierto |
|---|---|---|
| Llamadas reales a la **API de Claude** | No hay clave en este entorno (y es de pago) | Proveedor simulado que comprueba el prompt, el JSON y la detección de alucinaciones. Integración escrita con el SDK oficial y su documentación |
| Llamadas reales a **Ollama** | No instalado en el entorno | Código con la API estándar `/v1/chat/completions`. Errores de conexión con mensajes claros |
| **OpenAlex / Crossref** en vivo | El cortafuegos del entorno bloquea esos dominios | Prueba con respuestas simuladas. Debería funcionar en un ordenador con Internet |
| Instalación en **Windows y macOS** | Entorno Linux | Scripts `start.ps1` y `start.sh` y dependencias multiplataforma. Conviene probar el primer arranque |
| Nombres de descarga con tildes en la prueba E2E | El Chromium sin interfaz de Playwright no los informa | Se verifica el contenido del archivo. La app conserva el nombre en navegadores normales |

## 5. Cómo repetir las pruebas
```bash
cd study-ai/backend && .venv/bin/python -m pytest -q
cd study-ai && ./start.sh &   # en otra terminal
node e2e/e2e.mjs http://127.0.0.1:8000 capturas/
```
