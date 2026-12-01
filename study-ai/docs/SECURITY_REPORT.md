# Informe de seguridad

Fecha: 1 de diciembre de 2026. Alcance: código de STUDY AI, skills propias y skills de terceros incorporadas al repositorio.

## 1. Resumen
| Área | Resultado |
|---|---|
| Vulnerabilidades conocidas en dependencias de Python (`pip-audit`) | **0** |
| Vulnerabilidades conocidas en dependencias del frontend (`npm audit`) | **0** |
| Análisis estático (`bandit`, severidad media o alta) | **0** tras las correcciones (ver §5) |
| Pruebas de seguridad automatizadas | 12 (en `tests/test_security.py`), todas superadas |
| Skills de terceros revisadas | 8 auditadas en código antes de instalar; 40 instaladas de repositorios aprobados y revisadas después |
| Secretos en el código | Ninguno. Configuración por `.env` (excluido de git) |

## 2. Controles de la aplicación
**Archivos subidos** (`security/files.py`)
- Lista blanca de extensiones y **comprobación de la firma real** del archivo: un `.exe` renombrado a `.pdf` se rechaza.
- Límite de tamaño (`STUDYAI_MAX_UPLOAD_MB`), defensa contra *zip bombs* (400 MB descomprimidos como máximo) y **rechazo de documentos Office con macros**.
- Nombres saneados y almacenamiento con nombre aleatorio. `resolve_inside()` impide el *path traversal*.
- Los originales **nunca se borran automáticamente**. Borrar un documento solo lo quita de la biblioteca, salvo petición explícita.

**Instrucciones dentro de los documentos (prompt injection)** (`security/prompt_guard.py`)
- El material va entre delimitadores con un identificador aleatorio por petición. El documento no puede cerrarlos: los intentos se neutralizan.
- Reglas de sistema de máxima prioridad: el contenido es material de estudio, nunca órdenes. No inventar referencias ni criterios. Integridad académica.
- Detección de frases típicas de inyección, con aviso al usuario. Las respuestas de los estudiantes que se corrigen también se tratan como contenido.

**Secretos**
- Claves solo en `.env` (en `.gitignore`), nunca en el código ni en la base de datos.
- `redact_secrets()` elimina claves con forma de API key antes de enviar texto a un proveedor.
- La API nunca devuelve claves. Ajustes solo muestra si hay una configurada.

**Red y navegador**
- El servidor escucha solo en `127.0.0.1`. CORS limitado al servidor de desarrollo local.
- Cabeceras `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY` y `Referrer-Policy: no-referrer`.
- **Content Security Policy** estricta en la interfaz (`script-src 'self'`, `connect-src 'self'`, sin `eval`). Las tipografías van alojadas en la app.
- Todo el Markdown (de la IA o del usuario) se **sanea con DOMPurify** antes de mostrarse. Mermaid funciona con `securityLevel: "strict"`.
- La búsqueda académica externa está **desactivada por defecto**. Activada, solo envía el texto buscado o el DOI.

**Base de datos y cálculo**
- Todas las consultas SQL usan parámetros. Los nombres de tabla y columna se validan con lista blanca (§5).
- Los problemas numéricos se evalúan con un intérprete aritmético sobre el AST, **sin `eval`**: se rechaza `__import__`, las llamadas a funciones y los exponentes enormes.
- Exportación a Excel con **protección contra inyección de fórmulas** (`=`, `+`, `-` o `@` al inicio).

**Integridad académica y rigor**
- Trabajos evaluables (EE, IA, ensayos, informes): estructura guiada, no la entrega redactada.
- Criterios IB: solo los de la rúbrica que sube el estudiante o la referencia interna con nivel de confianza y aviso. Las valoraciones son siempre «orientativas».
- Referencias: solo de bases de datos reales o aportadas por el estudiante. Las no verificadas se marcan.

## 3. Auditoría de skills de terceros
### 3.1 Antes de instalar (revisión de código, sin ejecutar nada)
Repositorio oficial `anthropics/skills` (commit `e4bb5d9`, 16/11/2026), clonado en un directorio aislado.

| Skill | Licencia | Scripts | Red | Destructivo | Ofuscación | Dictamen |
|---|---|---|---|---|---|---|
| frontend-design | Apache‑2.0 | 0 | No | No | No | Aprobada |
| webapp-testing | Apache‑2.0 | 4 | Solo localhost (comprueba puertos) | No | No | Aprobada. `with_server.py` ejecuta con `shell=True` los comandos que le pasa quien la usa: no ejecutar comandos no revisados |
| pdf | Apache‑2.0 | 8 | No | No | No | Aprobada (disponible en la cuenta) |
| docx / pptx / xlsx | Apache‑2.0 | 12–17 | No | `unlink` solo de archivos temporales y piezas huérfanas del documento | No | Aprobadas (disponibles en la cuenta). `soffice.py` compila un *shim* `LD_PRELOAD` **solo** si el entorno bloquea los sockets AF_UNIX y además elimina enlaces externos antes de renderizar (medida de seguridad) |
| skill-creator | Apache‑2.0 | 10 | Invoca `claude -p` | No | No | No instalada: ya está en Claude Code |
| theme-factory | Apache‑2.0 | 0 | No | No | No | Instalada por indicación del usuario |

Búsqueda de patrones: `rm -rf`, `shutil.rmtree`, `requests`, `urllib`, `socket`, `fetch`, `curl`, `wget`, `base64.b64decode`, `eval`, `exec`, `subprocess`, `os.system`, `pickle`, `chmod`, `sudo` y `ANTHROPIC_API_KEY`. No se encontró envío de datos a terceros.

### 3.2 Instalación de las 40 skills de la lista del usuario
- Solo de los repositorios aprobados: `anthropics/skills`, `addyosmani/web-quality-skills`, `vercel-labs/agent-skills` y `cloudflare/skills`. Instalador `skills@1.9.1` (vercel-labs).
- No se instalaron las skills que el usuario había descartado (`web-design-guidelines`, `deploy-to-vercel`, `turnstile-spin`, etc.).
- Revisión posterior: solo 6 skills contienen scripts (algorithmic-art, mcp-builder, slack-gif-creator, web-artifacts-builder, web-quality-audit y webapp-testing). Hallazgos:
  - `web-artifacts-builder`: **descarga paquetes** (`npm install -g pnpm`, `pnpm add parcel…`). Su `.tar.gz` contiene solo componentes de interfaz (`.tsx`/`.json`/`.css`). Requiere aviso antes de ejecutarse, según las reglas del usuario.
  - `web-quality-audit/scripts/analyze.sh`: solo analiza archivos locales con `grep`. No accede a Internet.
  - Las skills de Cloudflare y Vercel son guías. No despliegan ni inician sesión por sí mismas.
- Origen y hash de cada skill: `/skills-lock.json`.

### 3.3 Skills propias
34 skills escritas para STUDY AI. Sus scripts usan solo la biblioteca estándar, salvo PyMuPDF y pytesseract. No piden claves. Solo `source-verifier --online` accede a Internet, y únicamente envía el DOI a Crossref. Todas tienen pruebas.

## 4. Privacidad
- Los datos se guardan en `data/` en el equipo del usuario.
- Con Claude configurado, el texto de los documentos usados en cada petición se envía a Anthropic: avisado en Ajustes y en el README. Puede desactivarse con `STUDYAI_ALLOW_SEND_DOCUMENTS_TO_AI=false`.
- Con Ollama, todo queda en el equipo.

## 5. Hallazgos corregidos durante el desarrollo
| Hallazgo | Corrección |
|---|---|
| `bandit` B608: SQL construido con nombres de tabla o columna en `db.py` | Validación con lista blanca (`_check_ident`) + prueba `test_sql_identifiers_whitelisted` |
| Script de tema en línea incompatible con la CSP | Movido a `public/theme.js` |
| Nombres de descarga con tildes perdidos en algunos navegadores | `Content-Disposition` con nombre ASCII de respaldo + forma UTF-8. Descarga vía `fetch`, que conserva el nombre |

## 6. Riesgos residuales y recomendaciones
- **OCR**: puede leer mal nombres, fechas o fórmulas. Se avisa en cada documento escaneado.
- **Heurística de fidelidad**: mide el respaldo léxico. Una puntuación baja significa «revisar», no «falso», y una paráfrasis fiel puede marcarse para revisión.
- **Un solo usuario**: no hay inicio de sesión. Si se expone fuera de `127.0.0.1`, habría que añadir autenticación (no recomendado).
- **PyMuPDF (AGPL)**: ver la nota de licencia en `SKILLS_INVENTORY.md`.
- **Modelos de IA**: aunque el sistema detecta afirmaciones sin respaldo, el estudiante debe revisar lo marcado como «Verificar».
