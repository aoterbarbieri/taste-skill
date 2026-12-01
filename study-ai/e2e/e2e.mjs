// Prueba de extremo a extremo de STUDY AI en un navegador real (Playwright + Chromium).
// Uso: node e2e/e2e.mjs [URL] [carpeta_capturas]   (el servidor debe estar en marcha)
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright"); // usa la instalación local o global de Playwright
import { mkdirSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const BASE = process.argv[2] ?? "http://127.0.0.1:8000";
const OUT = resolve(process.argv[3] ?? "e2e-screens");
const SAMPLES = join(dirname(fileURLToPath(import.meta.url)), "..", "samples");
mkdirSync(OUT, { recursive: true });

const results = [];
const errors = [];
async function step(name, fn) {
  const t = Date.now();
  try { await fn(); results.push({ name, ok: true, ms: Date.now() - t }); console.log(`✔ ${name}`); }
  catch (e) { results.push({ name, ok: false, error: String(e).split("\n")[0] }); console.log(`✘ ${name}: ${String(e).split("\n")[0]}`); }
}

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1360, height: 900 }, acceptDownloads: true });
const page = await ctx.newPage();
page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
page.on("console", (m) => { if (m.type() === "error") errors.push(`console: ${m.text()}`); });
// Nota: el Chromium sin interfaz de Playwright no informa nombres de descarga con tildes (devuelve «download»),
// así que se verifica el CONTENIDO del archivo descargado por su firma.
async function checkDownload(d, magic) {
  const head = readFileSync(await d.path()).subarray(0, magic.length).toString("latin1");
  if (head !== magic) throw new Error(`descarga no válida (empieza por ${JSON.stringify(head)})`);
}
const shot = (n) => page.screenshot({ path: join(OUT, `${n}.png`), fullPage: true });

await step("Inicio carga con menú de 13 secciones", async () => {
  await page.goto(BASE);
  await page.getByRole("heading", { name: "¿Qué estudiamos hoy?" }).waitFor();
  const n = await page.getByRole("navigation", { name: "Secciones" }).getByRole("link").count();
  if (n !== 13) throw new Error(`hay ${n} secciones`);
  await shot("01-inicio");
});

await step("Subir PDF y ver acciones sugeridas", async () => {
  await page.setInputFiles('input[aria-label="Elegir archivo"]', join(SAMPLES, "fotosintesis.pdf"));
  await page.getByText("¿Qué quieres hacer con él?").waitFor({ timeout: 30000 });
  await page.getByRole("button", { name: "Crea un esquema" }).waitFor();
  await shot("02-subida");
});

await step("Acción rápida: crear esquema (imagen generada)", async () => {
  await page.getByRole("button", { name: "Crea un esquema" }).click();
  const img = page.locator('img[alt^="Esquema"]');
  await img.waitFor({ timeout: 30000 });
  await page.waitForFunction(() => { const i = document.querySelector('img[alt^="Esquema"]'); return i && i.complete && i.naturalWidth > 100; }, null, { timeout: 30000 });
  await shot("03-esquema");
});

await step("Esquema interactivo Mermaid", async () => {
  await page.getByRole("radio", { name: "Interactivo" }).click();
  await page.locator(".mermaid-box svg").waitFor({ timeout: 30000 });
});

await step("Descargar esquema en PDF", async () => {
  const [d] = await Promise.all([page.waitForEvent("download"), page.getByRole("link", { name: "PDF" }).click()]);
  await checkDownload(d, "%PDF");
});

await step("Resumen para examen con revisión de calidad y edición", async () => {
  await page.goto(`${BASE}/#/resumenes`);
  await page.getByText("fotosintesis", { exact: true }).first().click();
  await page.locator("select").first().selectOption("examen");
  await page.getByRole("button", { name: "Crear resumen" }).click();
  await page.getByRole("radio", { name: /Calidad/ }).waitFor({ timeout: 30000 });
  await shot("04-resumen");
  await page.getByRole("radio", { name: /Editar/ }).click();
  const ta = page.getByRole("textbox", { name: /Editar/ });
  await ta.fill((await ta.inputValue()) + "\n\n## Mis notas\nRepasar la ecuación global.");
  await page.getByRole("button", { name: "Guardar cambios" }).click();
  await page.getByText("Cambios guardados").waitFor();
});

await step("Presentación PowerPoint", async () => {
  await page.goto(`${BASE}/#/presentaciones`);
  await page.getByText("fotosintesis", { exact: true }).first().click();
  await page.getByRole("button", { name: "Ciencias" }).click();
  await page.getByRole("button", { name: "Crear presentación" }).click();
  await page.getByRole("link", { name: "PowerPoint" }).waitFor({ timeout: 60000 });
  await shot("05-presentacion");
  const [d] = await Promise.all([page.waitForEvent("download"), page.getByRole("link", { name: "PowerPoint" }).click()]);
  await checkDownload(d, "PK");
});

await step("Profesor particular responde con fuentes", async () => {
  await page.goto(`${BASE}/#/profesor`);
  await page.getByText("fotosintesis", { exact: true }).first().click();
  await page.getByRole("textbox", { name: "Tu pregunta" }).fill("¿Qué es la clorofila?");
  await page.getByRole("button", { name: "Enviar" }).click();
  await page.getByText("Fuentes", { exact: true }).waitFor({ timeout: 30000 });
  await shot("06-profesor");
});

await step("Simulacro: crear, responder y corregir", async () => {
  await page.goto(`${BASE}/#/examenes`);
  await page.getByText("fotosintesis", { exact: true }).first().click();
  await page.getByRole("button", { name: "Empezar simulacro" }).click();
  await page.getByRole("button", { name: "Entregar y corregir" }).waitFor({ timeout: 30000 });
  const radios = page.locator('input[type="radio"]');
  if (await radios.count()) await radios.first().check();
  await page.getByRole("button", { name: "Entregar y corregir" }).click();
  await page.getByText(/Resultado:/).waitFor({ timeout: 30000 });
  await shot("07-examen");
});

await step("Tarjetas: crear y repasar con SM-2", async () => {
  await page.goto(`${BASE}/#/examenes`);
  await page.getByRole("radio", { name: "Tarjetas" }).click();
  await page.getByText("fotosintesis", { exact: true }).first().click();
  await page.getByRole("button", { name: "Crear tarjetas" }).click();
  await page.getByRole("button", { name: "Repasar" }).first().click({ timeout: 30000 });
  await page.getByRole("button", { name: "Mostrar respuesta" }).click();
  await shot("08-tarjeta");
  await page.getByRole("button", { name: "Bien" }).click();
});

await step("Foto de apuntes con OCR", async () => {
  await page.goto(`${BASE}/#/documentos`);
  await page.setInputFiles('label:has-text("Subir documento") input[type=file]', join(SAMPLES, "apuntes_celula.jpg"));
  await page.getByText(/con OCR/).first().waitFor({ timeout: 60000 });
  await page.getByText("apuntes_celula").first().click();
  await page.getByText(/mitosis/i).first().waitFor();
  await shot("09-documentos");
});

await step("IB Assistant: revisar borrador de EE", async () => {
  await page.goto(`${BASE}/#/ib`);
  await page.getByRole("textbox", { name: /Pega tu borrador/ }).fill("¿En qué medida la luz influye en la fotosíntesis de Elodea en 2025?\nEl 80% de las plantas crece más con luz. Los estudios muestran que la temperatura importa.\nEn conclusión, el agua es importante.");
  await page.getByRole("button", { name: "Revisar borrador" }).click();
  await page.getByRole("heading", { name: "Observaciones" }).waitFor({ timeout: 30000 });
  await shot("10-ib");
});

await step("Research AI: bibliografía manual", async () => {
  await page.goto(`${BASE}/#/research`);
  await page.getByRole("radio", { name: "Añadir o importar" }).click();
  await page.getByRole("textbox", { name: "Título" }).fill("Fotosíntesis y metabolismo vegetal");
  await page.getByRole("textbox", { name: "Autores" }).fill("Pérez, Ana");
  await page.getByRole("textbox", { name: "Año" }).fill("2019");
  await page.getByRole("button", { name: "Añadir referencia" }).click();
  await page.getByRole("radio", { name: "Mi bibliografía" }).click();
  await page.getByText(/no verificada/).first().waitFor();
  await shot("11-research");
});

await step("Asignaturas y carpetas", async () => {
  await page.goto(`${BASE}/#/asignaturas`);
  await page.getByLabel("Nombre").fill("Biología");
  await page.getByRole("button", { name: "Crear asignatura" }).click();
  await page.getByRole("heading", { name: "Biología", exact: true }).first().waitFor();
  await shot("12-asignaturas");
});

await step("Historial, ajustes y modo oscuro", async () => {
  await page.goto(`${BASE}/#/historial`);
  await page.getByRole("link", { name: /Resumen para examen/ }).first().waitFor();
  await page.goto(`${BASE}/#/ajustes`);
  await page.getByText(/Skills instaladas \(3\d\)/).waitFor();
  await page.getByRole("button", { name: "Cambiar a modo oscuro" }).click();
  await shot("13-ajustes-oscuro");
  await page.goto(`${BASE}/#/inicio`);
  await shot("14-inicio-oscuro");
  await page.getByRole("button", { name: "Cambiar a modo claro" }).click();
});

await step("Móvil: menú lateral y sin scroll horizontal", async () => {
  const m = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
  const p = await m.newPage();
  await p.goto(`${BASE}/#/inicio`);
  await p.getByRole("button", { name: "Abrir menú" }).click();
  await p.getByRole("link", { name: "Crear esquemas" }).click();
  await p.getByRole("heading", { name: "Crear esquemas" }).waitFor();
  const overflow = await p.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
  await p.screenshot({ path: join(OUT, "15-movil.png"), fullPage: true });
  await m.close();
  if (overflow) throw new Error("hay scroll horizontal en móvil");
});

await browser.close();
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} pasos correctos. Errores de consola: ${errors.length}`);
errors.slice(0, 10).forEach((e) => console.log("  ", e));
process.exit(failed.length || errors.length ? 1 : 0);
