import type { Metadata } from "next";
import { Container } from "@/components/ui";
import { isDatabaseInstalled } from "@/lib/setup-check";

export const metadata: Metadata = { title: "Configuración pendiente", robots: { index: false } };

// Se muestra mientras falten variables de entorno imprescindibles. Solo indica sus NOMBRES, nunca valores.
export default async function SetupPage() {
  const dbReady = await isDatabaseInstalled();
  const checks: [string, boolean, string][] = [
    ["NEXT_PUBLIC_SUPABASE_URL", Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL), "Supabase → Project Settings → API → Project URL"],
    ["NEXT_PUBLIC_SUPABASE_ANON_KEY", Boolean(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY), "Supabase → Project Settings → API → clave anon / publishable"],
    ["SUPABASE_SERVICE_ROLE_KEY", Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY), "Supabase → Project Settings → API → clave service_role / secret"],
    ["TMDB_READ_ACCESS_TOKEN", Boolean(process.env.TMDB_READ_ACCESS_TOKEN || process.env.TMDB_API_KEY), "themoviedb.org → Ajustes → API → token de lectura"],
    ["Base de datos instalada", dbReady, "Supabase → SQL Editor → pega el archivo supabase/instalar.sql y pulsa Run"],
    ["ADMIN_EMAILS", Boolean(process.env.ADMIN_EMAILS), "Tu correo: esa cuenta será administradora"],
    ["CRON_SECRET", Boolean(process.env.CRON_SECRET), "Cualquier frase larga inventada (actualización diaria)"],
  ];
  return (
    <Container className="max-w-2xl pt-16">
      <h1 className="marquee text-5xl">Falta terminar la configuración</h1>
      <p className="mt-3 text-ink-soft">
        La web está publicada, pero faltan algunas claves. Añádelas en Vercel → tu proyecto → Settings → Environment
        Variables y después pulsa <strong className="text-ink">Redeploy</strong> en Deployments.
      </p>
      <ul className="mt-8 space-y-3">
        {checks.map(([name, ok, hint]) => (
          <li key={name} className="rounded-[var(--radius-card)] bg-surface p-4">
            <p className="flex items-center justify-between gap-3 font-semibold">
              <code className="text-sm">{name}</code>
              <span className={ok ? "text-sm text-good" : "text-sm text-velvet"}>{ok ? "Configurada" : "Falta"}</span>
            </p>
            <p className="mt-1 text-sm text-ink-soft">{hint}</p>
          </li>
        ))}
      </ul>
      <p className="mt-8 text-sm text-ink-faint">Instrucciones completas: archivo GUIA-PUBLICAR.md del proyecto.</p>
    </Container>
  );
}
