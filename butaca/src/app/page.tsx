import Link from "next/link";
import {
  getActivityMovies,
  getCinemaWorthiness,
  getListedMovies,
  getMovieRanking,
  getOscarMovies,
  getRecommendations,
  type MovieCard,
} from "@/lib/data/movies";
import { getLatestReviews, getViewerVotes } from "@/lib/data/reviews";
import { getViewer } from "@/lib/auth";
import { getMovie } from "@/lib/data/movie-detail";
import { scheduleAutoSyncIfNeeded } from "@/lib/auto-sync";
import { isDatabaseInstalled } from "@/lib/setup-check";
import { redirect } from "next/navigation";
import { isTmdbConfigured } from "@/lib/env";
import { formatRuntime, formatScore, formatDate } from "@/lib/format";
import { Backdrop, Poster } from "@/components/poster";
import { MovieCard as MovieCardView, MovieRail } from "@/components/movie-card";
import { ReviewCard } from "@/components/review-card";
import { Container, DemoBadge, EmptyState, Freshness, LinkButton, Notice, SectionHeading, buttonClass } from "@/components/ui";
import { PlayIcon, TrophyIcon } from "@/components/icons";

export default async function HomePage() {
  if (!(await isDatabaseInstalled())) redirect("/configuracion");
  const viewer = await getViewer();
  const syncing = await scheduleAutoSyncIfNeeded();
  const [nowPlaying, upcoming, popularTmdb, top, activity, discussed, oscars, latest, worth, recs] = await Promise.all([
    getListedMovies("now_playing", 24),
    getListedMovies("upcoming", 18),
    getListedMovies("popular", 18),
    getMovieRanking({ limit: 10 }),
    getActivityMovies("all", 30, 12),
    getActivityMovies("reviews", 30, 6),
    getOscarMovies(12),
    getLatestReviews(4),
    getCinemaWorthiness(8),
    viewer ? getRecommendations(12) : Promise.resolve([]),
  ]);

  const featured = pickFeatured(nowPlaying.movies, top.items);
  const votes = await getViewerVotes(
    latest.reviews.map((r) => r.id),
    viewer?.id,
  );
  const nothing = !nowPlaying.movies.length && !upcoming.movies.length && !top.items.length;

  return (
    <>
      {featured ? <Hero movie={featured} /> : null}

      <Container className="space-y-20 pt-10">
        {syncing && !nowPlaying.movies.some((m) => !m.isDemo) ? (
          <Notice tone="info">
            Estamos cargando la cartelera de España desde TMDB por primera vez. Vuelve a cargar la página en un minuto.
          </Notice>
        ) : null}

        {nothing && !syncing ? (
          <EmptyState title="Todavía no hay películas en el catálogo">
            {isTmdbConfigured()
              ? "Ejecuta la sincronización con TMDB desde el panel de administración o espera a la próxima sincronización programada."
              : "Configura TMDB_READ_ACCESS_TOKEN y lanza la sincronización para cargar la cartelera real. Consulta el README."}
          </EmptyState>
        ) : null}

        {!isTmdbConfigured() && nowPlaying.movies.some((m) => m.isDemo) ? (
          <Notice tone="warn">
            La integración con TMDB no está configurada en este entorno: la cartelera muestra <strong>películas ficticias de
            demostración</strong>, marcadas como tales. En cuanto se configure la clave de TMDB se mostrarán los datos reales.
          </Notice>
        ) : null}

        {nowPlaying.movies.length ? (
          <section aria-labelledby="h-cartelera">
            <SectionHeading
              id="h-cartelera"
              title="En cartelera"
              action={
                <Link href="/cartelera" className="text-sm font-semibold text-brass hover:underline">
                  Ver toda la cartelera
                </Link>
              }
            >
              Películas que se proyectan ahora en cines de España.
            </SectionHeading>
            <MovieRail movies={nowPlaying.movies} label="En cartelera" />
            <div className="mt-3">
              <Freshness label="Listado de TMDB" date={nowPlaying.syncedAt} />
            </div>
          </section>
        ) : null}

        {upcoming.movies.length ? (
          <section aria-labelledby="h-estrenos">
            <SectionHeading
              id="h-estrenos"
              title="Próximos estrenos"
              action={
                <Link href="/estrenos" className="text-sm font-semibold text-brass hover:underline">
                  Calendario de estrenos
                </Link>
              }
            >
              Fechas de estreno en cines españoles.
            </SectionHeading>
            <MovieRail movies={upcoming.movies} label="Próximos estrenos" showRelease />
          </section>
        ) : null}

        <section aria-labelledby="h-mejores" className="grid gap-12 lg:grid-cols-[1.25fr_1fr]">
          <div>
            <SectionHeading
              id="h-mejores"
              title="Mejor valoradas"
              action={
                <Link href="/rankings/historico" className="text-sm font-semibold text-brass hover:underline">
                  Ranking completo
                </Link>
              }
            >
              Media ponderada por número de votos: una película con una sola nota no adelanta a otra con cientos.
            </SectionHeading>
            {top.items.length ? (
              <ol className="space-y-1">
                {top.items.map((m, i) => (
                  <li key={m.id}>
                    <Link href={`/pelicula/${m.id}`} className="group flex items-center gap-4 rounded-[var(--radius-card)] p-2 hover:bg-surface">
                      <span className="marquee tabular w-9 text-right text-3xl text-ink-faint group-hover:text-brass">{i + 1}</span>
                      <Poster path={m.posterPath} title={m.title} sizes="48px" className="w-12 shrink-0" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-semibold text-ink">{m.title}</span>
                        <span className="block text-xs text-ink-faint">
                          {[m.year, m.genres[0]?.name, formatRuntime(m.runtime)].filter(Boolean).join(" · ")}
                          {m.isDemo ? " · " : ""}
                          {m.isDemo ? <DemoBadge /> : null}
                        </span>
                      </span>
                      <span className="text-right">
                        <span className="marquee tabular block text-3xl text-brass">{formatScore(m.rankMean)}</span>
                        <span className="block text-[11px] text-ink-faint">{m.rankVotes} votos</span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ol>
            ) : (
              <EmptyState title="Aún no hay suficientes votos">
                Una película entra en el ranking cuando la valoran al menos tres personas.
              </EmptyState>
            )}
          </div>

          <div className="space-y-12">
            <div>
              <SectionHeading title="Generando conversación">Más críticas publicadas en los últimos 30 días.</SectionHeading>
              {discussed.items.length ? (
                <ul className="grid grid-cols-3 gap-3">
                  {discussed.items.slice(0, 6).map((m) => (
                    <li key={m.id}>
                      <Link href={`/pelicula/${m.id}#criticas`} className="block">
                        <Poster path={m.posterPath} title={m.title} sizes="120px" />
                        <span className="mt-1.5 block truncate text-xs font-semibold text-ink">{m.title}</span>
                        <span className="block text-[11px] text-ink-faint">
                          {m.recentReviews} {m.recentReviews === 1 ? "crítica" : "críticas"}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-ink-soft">Nadie ha publicado críticas en los últimos 30 días.</p>
              )}
            </div>
            <div>
              <SectionHeading title="Para verla en sala">
                Donde más espectadores dicen que merece la pena pagar la entrada.
              </SectionHeading>
              {worth.items.length ? (
                <ul className="space-y-2 text-sm">
                  {worth.items.slice(0, 5).map((m) => (
                    <li key={m.id} className="flex items-baseline justify-between gap-3">
                      <Link href={`/pelicula/${m.id}`} className="truncate font-medium text-ink hover:text-brass">
                        {m.title}
                      </Link>
                      <span className="tabular shrink-0 text-ink-soft">
                        {Math.round(m.share * 100)} % de {m.answers}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-ink-soft">Todavía no hay suficientes respuestas.</p>
              )}
            </div>
          </div>
        </section>

        <section aria-labelledby="h-populares">
          <SectionHeading
            id="h-populares"
            title="Más populares"
            action={
              <Link href="/rankings/populares" className="text-sm font-semibold text-brass hover:underline">
                Ver ranking
              </Link>
            }
          >
            {activity.items.length
              ? "Actividad de la comunidad en los últimos 30 días: valoraciones, críticas y películas guardadas."
              : "Aún no hay actividad suficiente en Butaca; se muestra la popularidad según TMDB."}
          </SectionHeading>
          <MovieRail movies={activity.items.length ? activity.items : popularTmdb.movies} label="Más populares" />
        </section>

        <section aria-labelledby="h-oscar">
          <SectionHeading id="h-oscar" title="Nominadas y premiadas en los Óscar">
            Premios y nominaciones con fuente verificable (Wikidata o importación con enlace a la fuente oficial).
          </SectionHeading>
          {oscars.length ? (
            <ul className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
              {oscars.map((m) => (
                <li key={m.id}>
                  <MovieCardView
                    movie={m}
                    size="sm"
                    footer={
                      <p className="mt-1 flex items-center gap-1.5 text-xs text-brass">
                        <TrophyIcon width={14} height={14} />
                        {m.oscar.wins ? `${m.oscar.wins} ${m.oscar.wins === 1 ? "Óscar" : "Óscar"} · ` : ""}
                        {m.oscar.nominations} {m.oscar.nominations === 1 ? "nominación" : "nominaciones"}
                      </p>
                    }
                  />
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState title="Sin premios registrados todavía">
              Los premios se importan de Wikidata al abrir la ficha de cada película (o desde el panel de administración).
              No se muestra ningún premio sin fuente.
            </EmptyState>
          )}
        </section>

        <section aria-labelledby="h-criticas" className="grid gap-10 lg:grid-cols-[1fr_340px]">
          <div>
            <SectionHeading
              id="h-criticas"
              title="Últimas críticas"
              action={
                <Link href="/comunidad" className="text-sm font-semibold text-brass hover:underline">
                  Ir a la comunidad
                </Link>
              }
            />
            {latest.reviews.length ? (
              <div className="space-y-4">
                {latest.reviews.map((r) => (
                  <ReviewCard key={r.id} review={r} myVote={votes.get(r.id) ?? null} viewerId={viewer?.id} showMovie clamp />
                ))}
              </div>
            ) : (
              <EmptyState title="Todavía no hay críticas">Sé la primera persona en escribir una.</EmptyState>
            )}
          </div>
          <aside aria-labelledby="h-recs">
            <h2 id="h-recs" className="marquee text-3xl text-ink">
              {viewer ? "Para ti" : "Recomendaciones"}
            </h2>
            {viewer ? (
              recs.length ? (
                <ul className="mt-5 space-y-4">
                  {recs.slice(0, 5).map((m) => (
                    <li key={m.id}>
                      <Link href={`/pelicula/${m.id}`} className="flex gap-3 rounded-[var(--radius-card)] p-1 hover:bg-surface">
                        <Poster path={m.posterPath} title={m.title} sizes="56px" className="w-14 shrink-0" />
                        <span className="min-w-0">
                          <span className="block font-semibold text-ink">{m.title}</span>
                          <span className="block text-xs text-ink-faint">{m.reason}</span>
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-3 text-sm text-ink-soft">
                  Valora algunas películas y te recomendaremos otras según tus géneros, directores y actores preferidos.
                </p>
              )
            ) : (
              <div className="mt-3 space-y-4 text-sm text-ink-soft">
                <p>
                  Crea una cuenta, valora lo que has visto y te recomendaremos películas según tus gustos y los de
                  espectadores parecidos a ti.
                </p>
                <LinkButton href="/registro">Crear cuenta</LinkButton>
              </div>
            )}
          </aside>
        </section>
      </Container>
    </>
  );
}

function pickFeatured(nowPlaying: MovieCard[], top: MovieCard[]): MovieCard | null {
  const playingIds = new Set(nowPlaying.map((m) => m.id));
  const bestPlaying = top.filter((m) => playingIds.has(m.id));
  return (
    bestPlaying.find((m) => m.backdropPath) ??
    bestPlaying[0] ??
    nowPlaying.find((m) => m.backdropPath) ??
    nowPlaying[0] ??
    null
  );
}

async function Hero({ movie: m }: { movie: MovieCard }) {
  const details = await getMovie(m.id);
  const hasTrailer = Boolean(details?.trailer_key);
  return (
    <section aria-labelledby="h-destacada" className="relative isolate min-h-[560px] overflow-hidden bg-sunken md:min-h-[640px]">
      {m.backdropPath ? (
        <div className="curtain absolute inset-0 -z-10">
          <Backdrop path={m.backdropPath} alt="" priority className="opacity-70" />
          <div className="absolute inset-0 bg-gradient-to-t from-ground via-ground/60 to-transparent" />
          <div className="absolute inset-0 bg-gradient-to-r from-ground/90 via-ground/30 to-transparent" />
        </div>
      ) : (
        <div aria-hidden className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_70%_20%,var(--raised),var(--ground)_60%)]" />
      )}
      <Container className="flex min-h-[560px] items-end pb-12 md:min-h-[640px] md:pb-16">
        <div className="grid w-full items-end gap-8 md:grid-cols-[1fr_auto]">
          <div className="max-w-2xl">
            <p className="text-sm font-medium text-brass">
              Destacada en cartelera {m.isDemo ? <DemoBadge className="ml-2 align-middle" /> : null}
            </p>
            <h1 id="h-destacada" className="marquee mt-2 text-6xl text-ink sm:text-7xl lg:text-8xl">
              {m.title}
            </h1>
            <p className="mt-3 text-sm text-ink-soft">
              {[
                m.releaseDateEs ? `Estreno: ${formatDate(m.releaseDateEs)}` : m.year,
                m.genres.map((g) => g.name).slice(0, 3).join(", "),
                formatRuntime(m.runtime),
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>
            {m.overview ? <p className="mt-4 line-clamp-3 max-w-xl text-[15px] leading-relaxed text-ink-soft">{m.overview}</p> : null}
            <div className="mt-6 flex flex-wrap gap-3">
              <Link href={`/pelicula/${m.id}`} className={buttonClass("primary")}>
                Ver ficha y críticas
              </Link>
              <Link href={`/pelicula/${m.id}/valorar`} className={buttonClass("secondary")}>
                Valorar
              </Link>
              {hasTrailer ? (
                <Link href={`/pelicula/${m.id}#trailer`} className={buttonClass("ghost")}>
                  <PlayIcon width={18} height={18} /> Tráiler
                </Link>
              ) : null}
            </div>
          </div>
          <div className="flex gap-8 md:flex-col md:text-right">
            <div>
              <p className="text-xs text-ink-soft">Media de Butaca</p>
              <p className="marquee tabular text-6xl text-brass">{m.communityVotes ? formatScore(m.communityAverage) : "–"}</p>
              <p className="text-xs text-ink-faint">
                {m.communityVotes ? `${m.communityVotes} valoraciones` : "Sin valoraciones todavía"}
              </p>
            </div>
            {m.tmdbAverage !== null && m.tmdbVotes ? (
              <div>
                <p className="text-xs text-ink-soft">TMDB</p>
                <p className="marquee tabular text-4xl text-ink">{formatScore(m.tmdbAverage)}</p>
                <p className="text-xs text-ink-faint">{m.tmdbVotes} votos</p>
              </div>
            ) : null}
          </div>
        </div>
      </Container>
    </section>
  );
}
