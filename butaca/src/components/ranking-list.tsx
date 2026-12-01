import Link from "next/link";
import { getActivityMovies, getCinemaWorthiness, getMovieRanking } from "@/lib/data/movies";
import { getCinemaRanking } from "@/lib/data/cinemas";
import { PRIOR_WEIGHT, type RankingDef } from "@/lib/rankings";
import { formatRuntime, formatScore } from "@/lib/format";
import { Poster } from "./poster";
import { DemoBadge, EmptyState } from "./ui";

export type RankRow = {
  key: string;
  href: string;
  title: string;
  meta: string;
  posterPath?: string | null;
  isDemo: boolean;
  value: string;
  detail: string;
};

export async function loadRanking(def: RankingDef, limit: number, offset = 0): Promise<{ rows: RankRow[]; total: number }> {
  if (def.kind === "movie") {
    const since = def.days ? new Date(Date.now() - def.days * 86400000).toISOString() : null;
    const { items, total } = await getMovieRanking({
      category: def.category ?? null,
      ratedSince: since,
      releaseYear: def.currentYear ? new Date().getFullYear() : null,
      minVotes: def.minVotes ?? 3,
      priorWeight: PRIOR_WEIGHT,
      worst: def.worst,
      limit,
      offset,
    });
    return {
      total,
      rows: items.map((m) => ({
        key: String(m.id),
        href: `/pelicula/${m.id}`,
        title: m.title,
        meta: [m.year, m.genres[0]?.name, formatRuntime(m.runtime)].filter(Boolean).join(" · "),
        posterPath: m.posterPath,
        isDemo: m.isDemo,
        value: formatScore(m.rankMean),
        detail: `${m.rankVotes} votos · ponderada ${formatScore(m.rankScore)}`,
      })),
    };
  }
  if (def.kind === "activity") {
    const { items, total } = await getActivityMovies("all", def.days ?? 30, limit, offset);
    return {
      total,
      rows: items.map((m) => ({
        key: String(m.id),
        href: `/pelicula/${m.id}`,
        title: m.title,
        meta: [m.year, m.genres[0]?.name].filter(Boolean).join(" · "),
        posterPath: m.posterPath,
        isDemo: m.isDemo,
        value: String(m.activity),
        detail: `${m.recentRatings} valoraciones · ${m.recentReviews} críticas · ${m.recentSaves} guardados`,
      })),
    };
  }
  if (def.kind === "worthiness") {
    const { items, total } = await getCinemaWorthiness(limit, offset);
    return {
      total,
      rows: items.map((m) => ({
        key: String(m.id),
        href: `/pelicula/${m.id}`,
        title: m.title,
        meta: [m.year, m.genres[0]?.name].filter(Boolean).join(" · "),
        posterPath: m.posterPath,
        isDemo: m.isDemo,
        value: `${Math.round(m.share * 100)} %`,
        detail: `${m.yes} de ${m.answers} lo recomiendan en sala`,
      })),
    };
  }
  const cinemas = await getCinemaRanking(null, limit);
  return {
    total: cinemas.length,
    rows: cinemas.map((c) => ({
      key: String(c.id),
      href: `/cines/${c.slug}`,
      title: c.name,
      meta: c.city,
      isDemo: c.is_demo,
      value: formatScore(c.mean),
      detail: `${c.votes} opiniones · ponderada ${formatScore(c.score)}`,
    })),
  };
}

export function RankingList({ rows, start = 0, compact = false }: { rows: RankRow[]; start?: number; compact?: boolean }) {
  if (!rows.length) {
    return (
      <EmptyState title="Sin datos suficientes">
        Todavía no hay valoraciones suficientes para este ranking. Se rellena solo cuando la comunidad vota.
      </EmptyState>
    );
  }
  return (
    <ol className="space-y-1">
      {rows.map((r, i) => (
        <li key={r.key}>
          <Link href={r.href} className="group flex items-center gap-4 rounded-[var(--radius-card)] p-2 hover:bg-surface">
            <span className="marquee tabular w-10 shrink-0 text-right text-3xl text-ink-faint group-hover:text-brass">{start + i + 1}</span>
            {r.posterPath !== undefined ? (
              <Poster path={r.posterPath} title={r.title} sizes="48px" className={compact ? "w-10 shrink-0" : "w-12 shrink-0"} />
            ) : null}
            <span className="min-w-0 flex-1">
              <span className="block truncate font-semibold text-ink">{r.title}</span>
              <span className="block truncate text-xs text-ink-faint">
                {r.meta} {r.isDemo ? <DemoBadge className="ml-1" /> : null}
              </span>
            </span>
            <span className="shrink-0 text-right">
              <span className="marquee tabular block text-3xl text-brass">{r.value}</span>
              {!compact ? <span className="block text-[11px] text-ink-faint">{r.detail}</span> : null}
            </span>
          </Link>
        </li>
      ))}
    </ol>
  );
}
