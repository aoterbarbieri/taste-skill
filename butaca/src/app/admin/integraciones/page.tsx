import { getSupabase } from "@/lib/supabase/server";
import { isServiceRoleConfigured, isTmdbConfigured, publicEnv } from "@/lib/env";
import { formatDateTime } from "@/lib/format";
import { runSync } from "@/app/actions/admin";
import { AdminFlash, Table } from "@/components/admin-ui";
import { Notice, buttonClass, cx } from "@/components/ui";

export default async function IntegrationsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const supabase = await getSupabase();
  const { data: runs } = await supabase.from("sync_runs").select("*").order("started_at", { ascending: false }).limit(40);
  const checks: [string, boolean, string][] = [
    ["TMDB", isTmdbConfigured(), "TMDB_READ_ACCESS_TOKEN o TMDB_API_KEY"],
    ["Clave secreta de Supabase", isServiceRoleConfigured(), "SUPABASE_SERVICE_ROLE_KEY (necesaria para escribir el catálogo)"],
    ["Tarea programada", Boolean(process.env.CRON_SECRET), "CRON_SECRET para /api/cron/sync"],
    ["Wikidata", true, "Endpoint público, sin clave"],
  ];
  return (
    <div className="space-y-10">
      <AdminFlash sp={sp} />
      {sp.sync ? <Notice tone={sp.sync === "success" ? "ok" : "warn"}>Sincronización: {sp.sync} · {sp.items} elementos.</Notice> : null}
      <ul className="grid gap-3 md:grid-cols-2">
        {checks.map(([name, ok, hint]) => (
          <li key={name} className="rounded-[var(--radius-card)] bg-surface p-4 text-sm">
            <p className="flex items-center justify-between font-semibold">
              {name} <span className={cx("text-xs", ok ? "text-good" : "text-velvet")}>{ok ? "Configurado" : "Falta configurar"}</span>
            </p>
            <p className="mt-1 text-xs text-ink-faint">{hint}</p>
          </li>
        ))}
      </ul>
      <form action={runSync} className="flex flex-wrap items-center gap-4">
        <button className={buttonClass("primary")} disabled={!isTmdbConfigured() || !isServiceRoleConfigured()}>Sincronizar cartelera ahora (región {publicEnv.region})</button>
        <p className="text-xs text-ink-faint">Cartelera, próximos estrenos y populares; completa el detalle de hasta 40 películas por ejecución.</p>
      </form>
      <section>
        <h2 className="marquee mb-4 text-3xl">Historial</h2>
        <Table>
          <thead><tr><th>Proveedor</th><th>Tarea</th><th>Estado</th><th>Elementos</th><th>Inicio</th><th>Fin</th><th>Error</th></tr></thead>
          <tbody>
            {(runs ?? []).map((r) => (
              <tr key={r.id}>
                <td>{r.provider}</td>
                <td>{r.job}</td>
                <td className={r.status === "success" ? "text-good" : r.status === "running" ? "text-ink-soft" : "text-velvet"}>{r.status}</td>
                <td className="tabular">{r.items_processed}</td>
                <td>{formatDateTime(r.started_at)}</td>
                <td>{formatDateTime(r.finished_at) ?? "–"}</td>
                <td className="max-w-xs whitespace-pre-line text-xs text-velvet">{r.error_message}</td>
              </tr>
            ))}
          </tbody>
        </Table>
      </section>
    </div>
  );
}
