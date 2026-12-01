import Link from "next/link";
import { getSupabase } from "@/lib/supabase/server";
import { formatScore, relativeTime } from "@/lib/format";
import { flagRating } from "@/app/actions/admin";
import { AdminFlash, Table } from "@/components/admin-ui";
import { EmptyState } from "@/components/ui";

export default async function ManipulationPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const supabase = await getSupabase();
  const [{ data: anomalies }, { data: flagged }, { data: recent }] = await Promise.all([
    supabase.rpc("rating_anomalies"),
    supabase.from("movie_ratings").select("id, overall, updated_at, movies(id, title), profiles(username)").eq("is_flagged", true).limit(50),
    supabase
      .from("movie_ratings")
      .select("id, overall, created_at, is_flagged, movies(id, title), profiles!inner(username, created_at)")
      .gte("created_at", new Date(Date.now() - 48 * 3600000).toISOString())
      .order("created_at", { ascending: false })
      .limit(60),
  ]);
  return (
    <div className="space-y-12">
      <AdminFlash sp={sp} />
      <section>
        <h2 className="marquee mb-2 text-3xl">Señales automáticas</h2>
        <p className="mb-4 text-sm text-ink-soft">Ráfagas de votos de cuentas con menos de 3 días y cuentas con más de 40 valoraciones en 24 h. Además, la base de datos limita a 60 valoraciones por hora y cuenta.</p>
        {anomalies?.length ? (
          <ul className="space-y-2 text-sm">
            {anomalies.map((a, i) => (
              <li key={i} className="rounded bg-surface p-3">
                {a.detail}: <strong>{a.amount}</strong>{" "}
                {a.movie_id ? <Link className="text-brass underline" href={`/pelicula/${a.movie_id}`}>película #{a.movie_id}</Link> : null}
                {a.user_id ? <span className="text-ink-soft"> usuario {a.user_id}</span> : null}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-ink-soft">Sin señales.</p>
        )}
      </section>
      <section>
        <h2 className="marquee mb-4 text-3xl">Valoraciones de las últimas 48 h</h2>
        {recent?.length ? (
          <Table>
            <thead><tr><th>Película</th><th>Usuario</th><th>Antigüedad de la cuenta</th><th>Nota</th><th>Cuándo</th><th></th></tr></thead>
            <tbody>
              {recent.map((r) => (
                <tr key={r.id}>
                  <td>{r.movies?.title}</td>
                  <td>@{r.profiles.username}</td>
                  <td>{relativeTime(r.profiles.created_at)}</td>
                  <td className="tabular">{formatScore(r.overall)}</td>
                  <td>{relativeTime(r.created_at)}</td>
                  <td>
                    <form action={flagRating}>
                      <input type="hidden" name="ratingId" value={r.id} />
                      <input type="hidden" name="flagged" value={String(!r.is_flagged)} />
                      <button className="text-xs text-brass underline">{r.is_flagged ? "Volver a contar" : "Excluir de las medias"}</button>
                    </form>
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
        ) : <EmptyState title="Sin valoraciones recientes" />}
      </section>
      <section>
        <h2 className="marquee mb-4 text-3xl">Excluidas de las medias</h2>
        {flagged?.length ? (
          <ul className="space-y-2 text-sm">
            {flagged.map((r) => (
              <li key={r.id} className="flex items-center justify-between rounded bg-surface p-3">
                <span>{r.movies?.title} · @{r.profiles?.username} · {formatScore(r.overall)}</span>
                <form action={flagRating}>
                  <input type="hidden" name="ratingId" value={r.id} />
                  <input type="hidden" name="flagged" value="false" />
                  <button className="text-xs text-brass underline">Volver a contar</button>
                </form>
              </li>
            ))}
          </ul>
        ) : <p className="text-sm text-ink-soft">Ninguna.</p>}
      </section>
    </div>
  );
}
