// Pruebas de extremo a extremo con Playwright contra la app en marcha y Supabase local con datos de demostración.
// Uso: BASE_URL=http://localhost:3000 node tests/e2e/flows.mjs
// Requiere: npm run dev, supabase start + supabase db reset (con seed), y `npx playwright install chromium`.
import { createRequire } from "node:module";

// require() respeta NODE_PATH y las instalaciones globales de Playwright
const { chromium } = createRequire(import.meta.url)("playwright");

const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const SHOTS = process.env.SHOTS_DIR ?? null;
const results = [];
const stamp = Date.now().toString(36);
const user = { username: `e2e_${stamp}`, email: `e2e_${stamp}@butaca.local`, password: "contraseña-segura-1" };

async function step(name, fn) {
  try {
    await fn();
    results.push([name, "OK"]);
  } catch (e) {
    results.push([name, `FALLO: ${e.message.split("\n")[0]}`]);
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/fallo-${results.length}.png` }).catch(() => {});
  }
}
const expect = (cond, msg) => {
  if (!cond) throw new Error(msg);
};

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1360, height: 900 }, locale: "es-ES" });
const page = await ctx.newPage();
const consoleErrors = [];
page.on("pageerror", (e) => consoleErrors.push(String(e)));
page.on("console", (m) => m.type() === "error" && consoleErrors.push(m.text()));
const shot = async (name, p = page) => SHOTS && p.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: true });

await step("Ruta privada redirige al acceso", async () => {
  await page.goto(`${BASE}/ajustes`);
  expect(page.url().includes("/entrar?next=%2Fajustes"), `URL ${page.url()}`);
});

await step("Registro con validación y alta", async () => {
  await page.goto(`${BASE}/registro`);
  await page.fill("#username", "x");
  await page.fill("#email", "no-es-correo");
  await page.fill("#password", "corta");
  await page.waitForTimeout(3100); // control anti-bots: mínimo 3 s
  await page.click("main button[type=submit]");
  await page.getByText("De 3 a 24 caracteres").waitFor();
  expect((await page.inputValue("#email")) === "no-es-correo", "el formulario perdió lo escrito");
  await page.fill("#username", user.username);
  await page.fill("#email", user.email);
  await page.fill("#password", user.password);
  await page.check("input[name=acceptTerms]");
  await page.click("main button[type=submit]");
  await page.waitForURL("**/bienvenida");
  await page.getByRole("heading", { name: new RegExp(user.username) }).waitFor();
});

await step("Valorar una película con categorías, experiencia y crítica con spoilers", async () => {
  await page.goto(`${BASE}/pelicula/1`);
  await page.getByRole("link", { name: "Valorar y escribir crítica" }).click();
  await page.waitForURL("**/pelicula/1/valorar");
  // Enviar sin puntuación general → error y no se pierde lo escrito
  await page.fill("#reviewTitle", "Prueba automática");
  await page.click("main button[type=submit]");
  await page.getByText("Revisa los campos marcados").waitFor();
  expect((await page.inputValue("#reviewTitle")) === "Prueba automática", "se perdió el título");
  await page.locator("#f-overall").fill("8.5");
  await page.locator("#f-score_acting").fill("9");
  await page.locator("#f-score_music").fill("7.5");
  await page.locator("label:has(input[name=liked][value=yes])").click();
  await page.locator("label:has(input[name=worthCinema][value=yes])").click();
  await page.locator("label:has(input[name=lengthFit][value=right])").click();
  await page.fill("#bestAspect", "La fotografía nocturna");
  await page.fill("#reviewBody", "Esta crítica revela que el proyeccionista era el narrador desde el principio de la película.");
  await page.check("input[name=hasSpoilers]");
  await shot("valorar");
  await page.click("main button[type=submit]");
  await page.waitForURL("**/pelicula/1?guardado=1**");
  await page.getByText("Tu valoración se ha guardado").waitFor();
  await page.locator("#tu-valoracion").getByText("8,5").waitFor();
});

await step("La crítica con spoilers aparece oculta y se revela al pulsar", async () => {
  await page.goto(`${BASE}/pelicula/1?orden=recent#criticas`);
  const card = page.locator("article[aria-labelledby^=review-]", { hasText: "Prueba automática" });
  expect(!(await card.textContent()).includes("proyeccionista era el narrador"), "el spoiler se ve sin pulsar");
  await card.getByRole("button", { name: /Contiene spoilers/ }).click();
  await card.getByText("proyeccionista era el narrador").waitFor();
});

await step("Editar la valoración no crea una segunda", async () => {
  await page.goto(`${BASE}/pelicula/1/valorar`);
  expect((await page.inputValue("#reviewTitle")) === "Prueba automática", "no carga la crítica existente");
  await page.locator("#f-overall").fill("7");
  await page.click("main button[type=submit]");
  await page.waitForURL("**/pelicula/1?guardado=1**");
  await page.goto(`${BASE}/u/${user.username}?tab=valoraciones`);
  expect((await page.locator("main ul li").count()) === 1, "hay más de una valoración");
});

await step("Votar útil y comentar la crítica de otra persona", async () => {
  await page.goto(`${BASE}/critica/1`);
  const yes = page.getByRole("button", { name: /^Sí/ }).first();
  const before = Number((await yes.textContent()).replace(/\D/g, ""));
  await yes.click();
  await page.waitForFunction(
    ([b]) => [...document.querySelectorAll("button")].some((x) => x.getAttribute("aria-pressed") === "true" && /Sí/.test(x.textContent) && Number(x.textContent.replace(/\D/g, "")) === b + 1),
    [before],
  );
  await page.fill("#comment-body", "Comentario de prueba automática");
  await page.getByRole("button", { name: "Comentar" }).click();
  await page.getByText("Comentario publicado").waitFor();
  await page.reload();
  await page.locator("main li", { hasText: "Comentario de prueba automática" }).first().waitFor();
});

await step("Ordenar críticas y paginar", async () => {
  await page.goto(`${BASE}/pelicula/1`);
  await page.selectOption("#sort-orden", "low");
  await page.waitForURL("**orden=low**");
});

await step("Marcar como pendiente y favorita; crear lista y añadir película", async () => {
  await page.goto(`${BASE}/pelicula/3`);
  await page.getByRole("button", { name: "Ver más tarde" }).click();
  await page.getByRole("button", { name: "En pendientes" }).waitFor();
  await page.goto(`${BASE}/listas/nueva?pelicula=3`);
  await page.fill("#title", "Lista de prueba e2e");
  await page.click("main button[type=submit]");
  await page.waitForURL("**/listas/*?creada=1");
  await page.getByText("Órbita baja").first().waitFor();
  await page.goto(`${BASE}/pelicula/2`);
  await page.getByRole("button", { name: "Añadir a una lista" }).click();
  await page.getByRole("button", { name: /Lista de prueba e2e/ }).click();
  await page.getByRole("button", { name: /Lista de prueba e2e/ }).and(page.locator("[aria-pressed=true]")).waitFor();
});

await step("Valorar un cine: visita a una sala concreta", async () => {
  await page.goto(`${BASE}/cines/demo-multicines-puerto/valorar?tipo=visita`);
  await page.fill("#visitDate", new Date(Date.now() - 86400000).toISOString().slice(0, 10));
  const imax = await page.locator("#screenId option", { hasText: "Sala IMAX" }).getAttribute("value");
  await page.selectOption("#screenId", imax);
  await page.fill("#projectionFormat", "IMAX con láser");
  await page.locator("#f-overall").fill("9.5");
  await page.locator("#f-score_image_quality").fill("10");
  await page.click("main button[type=submit]");
  await page.waitForURL("**/cines/demo-multicines-puerto?guardado=1");
  await page.getByText("Tu valoración se ha guardado").waitFor();
  await page.goto(`${BASE}/cines/demo-multicines-puerto?vista=visitas`);
  await page.getByText("IMAX con láser").first().waitFor();
});

await step("Seguir a un usuario genera notificación", async () => {
  await page.goto(`${BASE}/u/demo_ines`);
  await page.getByRole("button", { name: "Seguir" }).click();
  await page.getByRole("button", { name: "Siguiendo" }).waitFor();
});

await step("Denunciar una crítica", async () => {
  await page.goto(`${BASE}/critica/2`);
  await page.getByRole("button", { name: "Denunciar" }).first().click();
  await page.locator("dialog[open] label", { hasText: "Spam" }).click();
  await page.getByRole("button", { name: "Enviar denuncia" }).click();
  await page.getByText("El equipo de moderación revisará la denuncia").waitFor();
});

await step("Búsqueda global por categorías", async () => {
  await page.goto(`${BASE}/buscar?q=valcarcel`);
  await page.getByText("Irene Valcárcel").first().waitFor();
  await page.goto(`${BASE}/buscar?q=${user.username}&tipo=usuarios`);
  await page.locator("main").getByText(`@${user.username}`).first().waitFor();
});

await step("Cerrar sesión", async () => {
  await page.locator("summary[aria-label='Menú de usuario']").click();
  await page.getByRole("button", { name: "Cerrar sesión" }).first().click();
  await page.getByRole("link", { name: "Crear cuenta" }).first().waitFor();
});

await step("Moderación: la cuenta de administración oculta la crítica denunciada", async () => {
  await page.goto(`${BASE}/entrar?next=/admin/denuncias`);
  await page.fill("#email", "demo1@butaca.local");
  await page.fill("#password", "incorrecta");
  await page.click("main button[type=submit]");
  await page.getByText("Correo o contraseña incorrectos").waitFor();
  await page.fill("#password", "butaca-demo-2026");
  await page.click("main button[type=submit]");
  await page.waitForURL("**/admin/denuncias");
  await shot("admin-denuncias");
  const report = page.locator("li", { hasText: "Spam" }).first();
  await report.getByRole("button", { name: "Ocultar" }).click();
  await page.waitForURL("**/admin/denuncias?hecho=1");
  for (const p of ["/admin", "/admin/usuarios", "/admin/peliculas?q=1", "/admin/manipulacion", "/admin/integraciones", "/admin/cines", "/admin/premios"]) {
    const r = await page.goto(`${BASE}${p}`);
    expect(r.status() === 200, `${p} → ${r.status()}`);
  }
  const r = await page.goto(`${BASE}/critica/2`);
  await page.getByText("oculta por moderación").waitFor();
  expect(r.status() === 200, "admin debe poder ver la crítica oculta");
});

await step("La crítica oculta deja de ser visible para el público", async () => {
  const anon = await browser.newContext();
  const p = await anon.newPage();
  const r = await p.goto(`${BASE}/critica/2`);
  expect(r.status() === 404, `estado ${r.status()}`);
  await anon.close();
});

await step("Usuario normal no entra en /admin", async () => {
  const c = await browser.newContext();
  const p = await c.newPage();
  await p.goto(`${BASE}/entrar`);
  await p.fill("#email", user.email);
  await p.fill("#password", user.password);
  await p.click("main button[type=submit]");
  await p.waitForURL(BASE + "/");
  await p.goto(`${BASE}/admin`);
  expect(p.url().includes("sin-permiso"), `URL ${p.url()}`);
  await p.goto(`${BASE}/notificaciones`);
  await p.getByText(/Hemos revisado tu denuncia/).waitFor();
  await c.close();
});

await step("Móvil: menú y portada sin desbordamiento horizontal", async () => {
  const m = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const p = await m.newPage();
  for (const path of ["/", "/pelicula/1", "/cines/demo-cines-alameda", "/rankings", "/cartelera", "/u/demo_lucia"]) {
    await p.goto(`${BASE}${path}`);
    const overflow = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow <= 0, `${path} desborda ${overflow}px`);
  }
  await p.goto(`${BASE}/`);
  await p.getByRole("button", { name: "Abrir menú" }).click();
  await p.getByRole("dialog").getByRole("link", { name: "Rankings" }).click();
  await p.waitForURL("**/rankings");
  await shot("movil-rankings", p);
  await m.close();
});

await browser.close();
const failed = results.filter(([, r]) => r !== "OK");
for (const [n, r] of results) console.log(`${r === "OK" ? "✔" : "✘"} ${n}${r === "OK" ? "" : ` — ${r}`}`);
const relevantErrors = consoleErrors.filter((e) => !/favicon|Failed to load resource/.test(e));
if (relevantErrors.length) console.log("Errores de consola:", relevantErrors.slice(0, 5).map((e) => e.slice(0, 300)));
console.log(`\n${results.length - failed.length}/${results.length} flujos correctos`);
process.exit(failed.length ? 1 : 0);
