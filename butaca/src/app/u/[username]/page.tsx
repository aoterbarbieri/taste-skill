import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getViewer } from "@/lib/auth";
import {
  getFollowList,
  getFollowState,
  getProfileByUsername,
  getProfileStats,
  getUserLists,
  getUserMovies,
  getUserRatings,
  getUserReviews,
} from "@/lib/data/users";
import { getViewerVotes } from "@/lib/data/reviews";
import { formatDate, formatInt, formatScore } from "@/lib/format";
import { Avatar, Poster } from "@/components/poster";
import { FollowButton } from "@/components/follow-button";
import { MovieGrid } from "@/components/movie-card";
import { ReviewCard } from "@/components/review-card";
import { ReportButton } from "@/components/review-parts";
import { Distribution } from "@/components/score";
import { Container, EmptyState, LinkButton, Notice, cx } from "@/components/ui";

const TABS = [
  ["resumen", "Resumen"],
  ["criticas", "Críticas"],
  ["valoraciones", "Valoraciones"],
  ["vistas", "Vistas"],
  ["pendientes", "Pendientes"],
  ["favoritas", "Favoritas"],
  ["listas", "Listas"],
  ["seguidores", "Seguidores"],
  ["siguiendo", "Siguiendo"],
] as const;

type Props = { params: Promise<{ username: string }>; searchParams: Promise<{ tab?: string; "lista-borrada"?: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const profile = await getProfileByUsername((await params).username);
  if (!profile) return { title: "Usuario no encontrado" };
  return {
    title: `${profile.display_name || profile.username} (@${profile.username})`,
    description: profile.bio ?? `Críticas y valoraciones de @${profile.username} en Butaca.`,
    alternates: { canonical: `/u/${profile.username}` },
  };
}

export default async function ProfilePage({ params, searchParams }: Props) {
  const profile = await getProfileByUsername((await params).username);
  if (!profile) notFound();
  const sp = await searchParams;
  const tab = TABS.some(([k]) => k === sp.tab) ? sp.tab! : "resumen";
  const viewer = await getViewer();
  const isMe = viewer?.id === profile.id;
  const [stats, following] = await Promise.all([getProfileStats(profile.id), getFollowState(viewer?.id, profile.id)]);
  const hours = Math.round(stats.minutes_watched / 60);

  return (
    <Container className="pt-12">
      {sp["lista-borrada"] ? <div className="mb-6"><Notice tone="ok">Lista borrada.</Notice></div> : null}
      <header className="flex flex-wrap items-start gap-6">
        <Avatar url={profile.avatar_url} name={profile.username} size={112} />
        <div className="min-w-0 flex-1">
          <h1 className="marquee text-5xl sm:text-6xl">{profile.display_name || profile.username}</h1>
          <p className="text-ink-soft">
            @{profile.username}
            {profile.city ? ` · ${profile.city}` : ""} · en Butaca desde {formatDate(profile.created_at)}
            {profile.role !== "user" ? <span className="ml-2 rounded-sm bg-raised px-1.5 text-xs text-brass">{profile.role === "admin" ? "Administración" : "Moderación"}</span> : null}
          </p>
          {profile.is_suspended ? <p className="mt-2 text-sm text-velvet">Cuenta suspendida.</p> : null}
          {profile.bio ? <p className="mt-3 max-w-2xl whitespace-pre-line text-ink-soft">{profile.bio}</p> : null}
        </div>
        <div className="flex items-center gap-2">
          {isMe ? (
            <LinkButton href="/ajustes" variant="secondary">Editar perfil</LinkButton>
          ) : (
            <>
              <FollowButton targetId={profile.id} initial={following} signedIn={Boolean(viewer)} />
              {viewer ? <ReportButton targetType="profile" targetId={profile.id} label="Denunciar perfil" /> : null}
            </>
          )}
        </div>
      </header>

      <dl className="mt-8 grid grid-cols-3 gap-4 sm:grid-cols-6">
        {(
          [
            ["Valoraciones", stats.ratings],
            ["Críticas", stats.reviews],
            ["Vistas", stats.watched],
            ["Horas de cine", hours],
            ["Seguidores", stats.followers],
            ["Siguiendo", stats.following],
          ] as const
        ).map(([label, n]) => (
          <div key={label} className="rounded-[var(--radius-card)] bg-surface p-4">
            <dt className="text-xs text-ink-faint">{label}</dt>
            <dd className="marquee tabular text-4xl text-ink">{formatInt(n)}</dd>
          </div>
        ))}
      </dl>

      <nav aria-label="Secciones del perfil" className="rail mt-10 flex gap-1 overflow-x-auto">
        {TABS.map(([k, label]) => (
          <Link
            key={k}
            href={`/u/${profile.username}${k === "resumen" ? "" : `?tab=${k}`}`}
            aria-current={tab === k ? "page" : undefined}
            className={cx("shrink-0 rounded-full px-4 py-2 text-sm font-semibold", tab === k ? "bg-ink text-ground" : "text-ink-soft hover:bg-raised hover:text-ink")}
          >
            {label}
          </Link>
        ))}
      </nav>

      <div className="mt-8">
        <TabContent tab={tab} profileId={profile.id} username={profile.username} isMe={isMe} viewerId={viewer?.id} stats={stats} />
      </div>
    </Container>
  );
}

async function TabContent({
  tab,
  profileId,
  username,
  isMe,
  viewerId,
  stats,
}: {
  tab: string;
  profileId: string;
  username: string;
  isMe: boolean;
  viewerId?: string;
  stats: Awaited<ReturnType<typeof getProfileStats>>;
}) {
  if (tab === "resumen") {
    const [favorites, ratings] = await Promise.all([getUserMovies(profileId, "favorite", 12), getUserRatings(profileId, 12)]);
    return (
      <div className="grid gap-12 lg:grid-cols-[1fr_320px]">
        <div className="space-y-12">
          <section>
            <h2 className="marquee mb-4 text-3xl">Películas favoritas</h2>
            {favorites.length ? <MovieGrid movies={favorites} /> : <p className="text-sm text-ink-soft">Sin favoritas todavía.</p>}
          </section>
          <section>
            <h2 className="marquee mb-4 text-3xl">Últimas valoraciones</h2>
            {ratings.length ? <RatedGrid items={ratings} /> : <p className="text-sm text-ink-soft">Sin valoraciones todavía.</p>}
          </section>
        </div>
        <aside className="space-y-8">
          <div className="rounded-[var(--radius-card)] bg-surface p-5">
            <h2 className="text-sm font-semibold">Cómo puntúa</h2>
            <p className="marquee tabular mt-2 text-5xl text-brass">{formatScore(stats.avg_overall)}</p>
            <p className="mb-4 text-xs text-ink-faint">nota media que pone</p>
            <Distribution data={stats.distribution} caption="Reparto de sus puntuaciones" />
          </div>
          <div className="rounded-[var(--radius-card)] bg-surface p-5">
            <h2 className="text-sm font-semibold">Géneros más valorados</h2>
            {stats.top_genres.length ? (
              <ul className="mt-3 space-y-2 text-sm">
                {stats.top_genres.map((g) => (
                  <li key={g.name} className="flex justify-between">
                    <span className="text-ink-soft">{g.name}</span>
                    <span className="tabular text-ink">{g.count} · {formatScore(g.avg)}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-sm text-ink-faint">Sin datos.</p>
            )}
          </div>
          <p className="text-xs text-ink-faint">
            {stats.watchlist} pendientes · {stats.lists} listas públicas · {stats.cinema_reviews} opiniones de cines
          </p>
        </aside>
      </div>
    );
  }
  if (tab === "criticas") {
    const reviews = await getUserReviews(profileId, 30);
    const votes = await getViewerVotes(reviews.map((r) => r.id), viewerId);
    return reviews.length ? (
      <div className="max-w-3xl space-y-4">
        {reviews.map((r) => (
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          <ReviewCard key={r.id!} review={r as any} myVote={votes.get(r.id!) ?? null} viewerId={viewerId} showMovie />
        ))}
      </div>
    ) : (
      <EmptyState title="Sin críticas publicadas" />
    );
  }
  if (tab === "valoraciones") {
    const ratings = await getUserRatings(profileId, 96);
    return ratings.length ? <RatedGrid items={ratings} /> : <EmptyState title="Sin valoraciones" />;
  }
  if (tab === "vistas" || tab === "pendientes" || tab === "favoritas") {
    const flag = tab === "vistas" ? "watched" : tab === "pendientes" ? "watchlist" : "favorite";
    const movies = await getUserMovies(profileId, flag, 96);
    return movies.length ? <MovieGrid movies={movies} /> : <EmptyState title="Nada por aquí todavía" />;
  }
  if (tab === "listas") {
    const lists = await getUserLists(profileId, isMe);
    return (
      <div className="space-y-6">
        {isMe ? <LinkButton href="/listas/nueva">Nueva lista</LinkButton> : null}
        {lists.length ? (
          <ul className="grid gap-4 md:grid-cols-2">
            {lists.map((l) => (
              <li key={l.id}>
                <Link href={`/listas/${l.id}`} className="flex gap-4 rounded-[var(--radius-card)] bg-surface p-4 hover:bg-raised">
                  <div className="flex -space-x-8">
                    {l.list_items
                      .sort((a, b) => a.position - b.position)
                      .slice(0, 4)
                      .map((i) => (
                        <Poster key={i.movie_id} path={i.movies?.poster_path ?? null} title={i.movies?.title ?? ""} sizes="64px" className="w-16 ring-2 ring-surface" />
                      ))}
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-semibold text-ink">{l.title}</h3>
                    <p className="text-xs text-ink-faint">
                      {l.list_items.length} películas · {l.is_public ? "pública" : "privada"}
                    </p>
                    {l.description ? <p className="mt-1 line-clamp-2 text-sm text-ink-soft">{l.description}</p> : null}
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState title="Sin listas" />
        )}
      </div>
    );
  }
  const people = await getFollowList(profileId, tab === "seguidores" ? "followers" : "following");
  return people.length ? (
    <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {people.map((p) => (
        <li key={p.id}>
          <Link href={`/u/${p.username}`} className="flex items-center gap-3 rounded-[var(--radius-card)] bg-surface p-4 hover:bg-raised">
            <Avatar url={p.avatar_url} name={p.username} size={44} />
            <span className="min-w-0">
              <span className="block font-semibold text-ink">{p.display_name || p.username}</span>
              <span className="block truncate text-xs text-ink-faint">@{p.username}</span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  ) : (
    <EmptyState title={tab === "seguidores" ? `Nadie sigue aún a @${username}` : "No sigue a nadie todavía"} />
  );
}

function RatedGrid({ items }: { items: Awaited<ReturnType<typeof getUserRatings>> }) {
  return (
    <ul className="grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8">
      {items.map((m) => (
        <li key={m.id}>
          <Link href={`/pelicula/${m.id}`} className="block">
            <Poster path={m.posterPath} title={m.title} sizes="120px" />
            <span className="mt-1 flex items-baseline justify-between gap-2">
              <span className="truncate text-xs text-ink-soft">{m.title}</span>
              <span className="tabular text-sm font-bold text-brass">{formatScore(m.userScore)}</span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
