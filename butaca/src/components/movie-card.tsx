import Link from "next/link";
import type { MovieCard as MovieCardData } from "@/lib/data/movies";
import { formatRuntime, formatScore, formatShortDate } from "@/lib/format";
import { Poster } from "./poster";
import { DemoBadge, cx } from "./ui";
import type { ReactNode } from "react";
import { RailButtons } from "./rail-buttons";

export function movieHref(movie: { id: number; title: string }) {
  return `/pelicula/${movie.id}`;
}

export function MovieCard({
  movie,
  priority,
  showRelease,
  footer,
  size = "md",
}: {
  movie: MovieCardData;
  priority?: boolean;
  showRelease?: boolean;
  footer?: ReactNode;
  size?: "md" | "sm";
}) {
  const runtime = formatRuntime(movie.runtime);
  return (
    <article className="group relative flex flex-col">
      <Link href={movieHref(movie)} className="block rounded-[var(--radius-card)]" aria-label={`${movie.title}${movie.year ? ` (${movie.year})` : ""}`}>
        <Poster
          path={movie.posterPath}
          title={movie.title}
          priority={priority}
          sizes={size === "sm" ? "(min-width: 1024px) 150px, 30vw" : "(min-width: 1024px) 210px, 42vw"}
          className="transition-[filter] duration-300 group-hover:brightness-110"
        />
      </Link>
      <div className="mt-2.5 flex flex-1 flex-col gap-1">
        <div className="flex items-start justify-between gap-2">
          <h3 className={cx("font-semibold leading-snug text-ink", size === "sm" ? "text-sm" : "text-[15px]")}>
            <Link href={movieHref(movie)} className="hover:text-brass">
              {movie.title}
            </Link>
          </h3>
          <span
            className={cx(
              "tabular shrink-0 rounded-sm px-1.5 py-0.5 text-sm font-bold",
              movie.communityVotes ? "bg-raised text-brass" : "text-ink-faint",
            )}
            title={
              movie.communityVotes
                ? `Media de Butaca: ${formatScore(movie.communityAverage)} con ${movie.communityVotes} valoraciones`
                : "Aún sin valoraciones en Butaca"
            }
          >
            {movie.communityVotes ? formatScore(movie.communityAverage) : "–"}
          </span>
        </div>
        <p className="text-xs text-ink-soft">
          {[
            showRelease && movie.releaseDateEs ? formatShortDate(movie.releaseDateEs) : movie.year,
            movie.genres[0]?.name,
            runtime,
          ]
            .filter(Boolean)
            .join(" · ")}
        </p>
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-ink-faint">
          {movie.tmdbAverage !== null && movie.tmdbVotes ? (
            <span title={`Media de TMDB con ${movie.tmdbVotes} votos`}>TMDB {formatScore(movie.tmdbAverage)}</span>
          ) : null}
          {movie.communityVotes ? <span>{movie.communityVotes} en Butaca</span> : null}
          {movie.isDemo ? <DemoBadge /> : null}
        </p>
        {footer}
      </div>
    </article>
  );
}

// Carril horizontal con desplazamiento por teclado/táctil y botones
export function MovieRail({ movies, label, showRelease }: { movies: MovieCardData[]; label: string; showRelease?: boolean }) {
  const id = `rail-${label.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
  return (
    <div className="relative">
      <ul
        id={id}
        className="rail -mx-4 flex gap-4 overflow-x-auto px-4 pb-2 sm:-mx-6 sm:px-6 lg:-mx-10 lg:px-10"
        aria-label={label}
        tabIndex={0}
      >
        {movies.map((m, i) => (
          <li key={m.id} className="w-[42vw] shrink-0 sm:w-[190px] lg:w-[200px]">
            <MovieCard movie={m} priority={i < 2} showRelease={showRelease} />
          </li>
        ))}
      </ul>
      <RailButtons targetId={id} />
    </div>
  );
}

export function MovieGrid({ movies, showRelease }: { movies: MovieCardData[]; showRelease?: boolean }) {
  return (
    <ul className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
      {movies.map((m, i) => (
        <li key={m.id}>
          <MovieCard movie={m} priority={i < 4} showRelease={showRelease} />
        </li>
      ))}
    </ul>
  );
}
