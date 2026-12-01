// Une todas las migraciones en supabase/instalar.sql para poder instalar la base de datos
// pegando un único archivo en el SQL Editor de Supabase. Uso: npm run db:install-sql
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const dir = new URL("../supabase/migrations/", import.meta.url).pathname;
const files = readdirSync(dir).filter((f) => f.endsWith(".sql")).sort();
const header = `-- =====================================================================
-- BUTACA · INSTALACIÓN COMPLETA DE LA BASE DE DATOS
-- Pega TODO este archivo en Supabase → SQL Editor → New query y pulsa "Run".
-- Solo hay que hacerlo una vez, en un proyecto nuevo.
-- (Generado automáticamente a partir de supabase/migrations/. No lo edites a mano.)
-- =====================================================================

`;
const body = files.map((f) => `-- ---------------------------------------------------------------------\n-- ${f}\n-- ---------------------------------------------------------------------\n\n${readFileSync(join(dir, f), "utf8").trim()}\n`).join("\n");
writeFileSync(new URL("../supabase/instalar.sql", import.meta.url), header + body);
console.log(`supabase/instalar.sql generado con ${files.length} migraciones`);
