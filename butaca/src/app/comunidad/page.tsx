import type { Metadata } from "next";
import Link from "next/link";
import { getViewer } from "@/lib/auth";
import { getLatestReviews, getViewerVotes } from "@/lib/data/reviews";
import { getSupabase } from "@/lib/supabase/server";
import { ReviewCard } from "@/components/review-card";
import { Avatar } from "@/components/poster";
import { Container, EmptyState, Pagination, SectionHeading } from "@/components/ui";

export const metadata: Metadata = {
  title: "Comunidad",
  description: "Las últimas críticas de la comunidad de Butaca, miembros activos y listas públicas.",
  alternates: { canonical: "/comunidad" },
};

const PAGE = 10;

export default async function CommunityPage({ searchParams }: { searchParams: Promise<{ pagina?: string }> }) {
  const page = Math.max(1, Number((await searchParams).pagina) || 1);
  const viewer = await getViewer();
  const supabase = await getSupabase();
  const since = new Date(Date.now() - 30 * 86400000).toISOString();
  const [{ reviews, total }, { data: recentRatings }, { data: lists }] = await Promise.all([
    getLatestReviews(PAGE, (page - 1) * PAGE),
    supabase.from("movie_ratings").select("user_id").gte("updated_at", since).limit(2000),
    supabase
      .from("lists")
      .select("id, title, updated_at, profiles(username), list_items(movie_id)")
      .eq("is_public", true)
      .order("updated_at", { ascending: false })
      .limit(8),
  ]);
  const votes = await getViewerVotes(reviews.map((r) => r.id), viewer?.id);
  const counts = new Map<string, number>();
  for (const r of recentRatings ?? []) counts.set(r.user_id, (counts.get(r.user_id) ?? 0) + 1);
  const topIds = [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8);
  const { data: members } = topIds.length
    ? await supabase.from("profiles").select("id, username, display_name, avatar_url").in("id", topIds.map(([id]) => id))
    : { data: [] };

  return (
    <Container className="pt-12">
      <h1 className="marquee text-6xl sm:text-7xl">Comunidad</h1>
      <p className="mt-2 max-w-2xl text-ink-soft">Lo último que han escrito los espectadores de Butaca.</p>
      <div className="mt-10 grid gap-12 lg:grid-cols-[1fr_320px]">
        <section aria-labelledby="h-ult">
          <h2 id="h-ult" className="sr-only">Últimas críticas</h2>
          {reviews.length ? (
            <div className="space-y-4">
              {reviews.map((r) => (
                <ReviewCard key={r.id} review={r} myVote={votes.get(r.id) ?? null} viewerId={viewer?.id} showMovie />
              ))}
            </div>
          ) : (
            <EmptyState title="Todavía no hay críticas" />
          )}
          <Pagination page={page} totalPages={Math.ceil(total / PAGE)} hrefFor={(p) => `/comunidad?pagina=${p}`} />
        </section>
        <aside className="space-y-12">
          <section>
            <SectionHeading title="Más activos">Valoraciones en los últimos 30 días.</SectionHeading>
            {members?.length ? (
              <ul className="space-y-2">
                {topIds.map(([id, n]) => {
                  const m = members.find((x) => x.id === id);
                  if (!m) return null;
                  return (
                    <li key={id}>
                      <Link href={`/u/${m.username}`} className="flex items-center gap-3 rounded p-1 hover:bg-surface">
                        <Avatar url={m.avatar_url} name={m.username} size={36} />
                        <span className="flex-1 text-sm font-medium text-ink">{m.display_name || `@${m.username}`}</span>
                        <span className="tabular text-xs text-ink-faint">{n}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="text-sm text-ink-soft">Sin actividad reciente.</p>
            )}
          </section>
          <section>
            <SectionHeading title="Listas recientes" />
            {lists?.length ? (
              <ul className="space-y-2 text-sm">
                {lists.map((l) => (
                  <li key={l.id}>
                    <Link href={`/listas/${l.id}`} className="block rounded p-2 hover:bg-surface">
                      <span className="block font-medium text-ink">{l.title}</span>
                      <span className="text-xs text-ink-faint">@{l.profiles?.username} · {l.list_items.length} películas</span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-ink-soft">Aún no hay listas públicas.</p>
            )}
          </section>
        </aside>
      </div>
    </Container>
  );
}
