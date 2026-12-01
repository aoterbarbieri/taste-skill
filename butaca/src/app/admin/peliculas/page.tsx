import Link from "next/link";
import { getSupabase } from "@/lib/supabase/server";
import { formatDateTime } from "@/lib/format";
import { correctMovie, reimportMovie } from "@/app/actions/admin";
import { AdminFlash } from "@/components/admin-ui";
import { DemoBadge, EmptyState, buttonClass, inputClass } from "@/components/ui";

export default async function AdminMoviesPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const supabase = await getSupabase();
  const q = (sp.q ?? "").trim();
  let movies: { id: number; title: string; tmdb_id: number | null; source: string; is_demo: boolean; release_date_es: string | null; certification_es: string | null; details_synced_at: string | null; awards_synced_at: string | null }[] = [];
  const cols = "id, title, tmdb_id, source, is_demo, release_date_es, certification_es, details_synced_at, awards_synced_at";
  if (/^\d+$/.test(q)) {
    movies = (await supabase.from("movies").select(cols).eq("id", Number(q))).data ?? [];
  } else if (q) {
    const { data: ids } = await supabase.rpc("search_movies", { p_query: q, p_limit: 20 });
    if (ids?.length) movies = (await supabase.from("movies").select(cols).in("id", ids as unknown as number[])).data ?? [];
  }
  const { data: reports } = await supabase.from("reports").select("id, target_id, details, created_at").eq("target_type", "movie").eq("status", "open").limit(30);
  return (
    <div className="space-y-10">
      <AdminFlash sp={sp} />
      <form className="flex gap-2">
        <input name="q" defaultValue={q} placeholder="Título o id interno" className={`${inputClass} max-w-sm`} aria-label="Buscar película" />
        <button className={buttonClass("secondary")}>Buscar</button>
      </form>
      {reports?.length ? (
        <section>
          <h2 className="marquee mb-3 text-2xl">Avisos de datos incorrectos</h2>
          <ul className="space-y-2 text-sm">
            {reports.map((r) => (
              <li key={r.id} className="rounded bg-surface p-3">
                <Link href={`/admin/peliculas?q=${r.target_id}`} className="text-brass underline">Película #{r.target_id}</Link>: {r.details ?? "sin detalles"}
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      {q && !movies.length ? <EmptyState title="Sin resultados" /> : null}
      <ul className="space-y-4">
        {movies.map((m) => (
          <li key={m.id} className="rounded-[var(--radius-card)] bg-surface p-5 text-sm">
            <div className="flex flex-wrap items-baseline justify-between gap-3">
              <Link href={`/pelicula/${m.id}`} className="text-lg font-semibold hover:text-brass">{m.title}</Link>
              <span className="text-xs text-ink-faint">#{m.id} · {m.source}{m.tmdb_id ? ` · TMDB ${m.tmdb_id}` : ""} {m.is_demo ? <DemoBadge /> : null}</span>
            </div>
            <p className="mt-1 text-xs text-ink-faint">
              Detalle: {formatDateTime(m.details_synced_at) ?? "nunca"} · Premios: {formatDateTime(m.awards_synced_at) ?? "nunca"}
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <form action={reimportMovie}>
                <input type="hidden" name="movieId" value={m.id} />
                <button name="what" value="tmdb" className={buttonClass("secondary")} disabled={m.source !== "tmdb"}>Reimportar de TMDB</button>
              </form>
              <form action={reimportMovie}>
                <input type="hidden" name="movieId" value={m.id} />
                <button name="what" value="awards" className={buttonClass("secondary")} disabled={m.is_demo}>Consultar premios en Wikidata</button>
              </form>
            </div>
            <form action={correctMovie} className="mt-4 flex flex-wrap items-end gap-3">
              <input type="hidden" name="movieId" value={m.id} />
              <label className="space-y-1 text-xs text-ink-soft">Estreno en España
                <input type="date" name="releaseDateEs" defaultValue={m.release_date_es ?? ""} className={inputClass} />
              </label>
              <label className="space-y-1 text-xs text-ink-soft">Calificación por edades
                <input name="certificationEs" defaultValue={m.certification_es ?? ""} className={`${inputClass} w-28`} />
              </label>
              <button className={buttonClass("primary")}>Guardar corrección</button>
            </form>
            <p className="mt-2 text-[11px] text-ink-faint">Una reimportación desde TMDB puede sobrescribir las correcciones manuales; corrige también el dato en TMDB.</p>
          </li>
        ))}
      </ul>
    </div>
  );
}
