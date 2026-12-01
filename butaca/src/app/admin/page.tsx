import Link from "next/link";
import { getSupabase } from "@/lib/supabase/server";
import { formatDateTime, formatInt } from "@/lib/format";
import { isServiceRoleConfigured, isTmdbConfigured } from "@/lib/env";
import { Notice } from "@/components/ui";

export default async function AdminHome() {
  const supabase = await getSupabase();
  const [{ data }, { data: anomalies }] = await Promise.all([supabase.rpc("admin_overview"), supabase.rpc("rating_anomalies")]);
  const o = (data ?? {}) as Record<string, number | { job: string; status: string; finished_at: string } | null>;
  const last = o.last_sync as { job: string; status: string; finished_at: string } | null;
  const cards: [string, string, string?][] = [
    ["Usuarios", formatInt(o.users as number), `${o.users_7d} nuevos en 7 días · ${o.suspended} suspendidos`],
    ["Películas", formatInt(o.movies as number), `${o.demo_movies} de demostración`],
    ["Valoraciones", formatInt(o.ratings as number), `${o.ratings_7d} en 7 días`],
    ["Críticas", formatInt(o.reviews as number), `${o.reviews_hidden} ocultas o retiradas`],
    ["Comentarios", formatInt(o.comments as number)],
    ["Cines", formatInt(o.cinemas as number), `${o.cinema_reviews} opiniones`],
    ["Premios registrados", formatInt(o.award_nominations as number)],
    ["Denuncias abiertas", formatInt(o.open_reports as number)],
  ];
  return (
    <div className="space-y-10">
      {!isTmdbConfigured() || !isServiceRoleConfigured() ? (
        <Notice tone="warn">
          Integraciones incompletas: {!isTmdbConfigured() ? "falta la clave de TMDB. " : ""}
          {!isServiceRoleConfigured() ? "falta SUPABASE_SERVICE_ROLE_KEY. " : ""}
          <Link href="/admin/integraciones" className="underline">Ver integraciones</Link>
        </Notice>
      ) : null}
      <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map(([label, value, sub]) => (
          <div key={label} className="rounded-[var(--radius-card)] bg-surface p-5">
            <dt className="text-xs text-ink-faint">{label}</dt>
            <dd className="marquee tabular text-5xl">{value}</dd>
            {sub ? <dd className="text-xs text-ink-soft">{sub}</dd> : null}
          </div>
        ))}
      </dl>
      <div className="grid gap-6 md:grid-cols-2">
        <div className="rounded-[var(--radius-card)] bg-surface p-5 text-sm">
          <h2 className="font-semibold">Última sincronización</h2>
          <p className="mt-2 text-ink-soft">
            {last ? `${last.job} · ${last.status} · ${formatDateTime(last.finished_at) ?? "en curso"}` : "Nunca se ha sincronizado."}
          </p>
        </div>
        <div className="rounded-[var(--radius-card)] bg-surface p-5 text-sm">
          <h2 className="font-semibold">Señales de manipulación</h2>
          <p className="mt-2 text-ink-soft">
            {anomalies?.length ? `${anomalies.length} señales a revisar. ` : "Sin señales en las últimas 48 horas. "}
            <Link href="/admin/manipulacion" className="text-brass underline">Revisar</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
