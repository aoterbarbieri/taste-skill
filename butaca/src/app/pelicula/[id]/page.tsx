import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { after } from "next/server";
import { getViewer } from "@/lib/auth";
import { getCredits, getMovie, getMovieAwards, getMovieStats, getViewerMovieState } from "@/lib/data/movie-detail";
import { getRatingCategories, getSimilarMovies } from "@/lib/data/movies";
import { getMovieReviews, getViewerVotes, parseReviewSort, REVIEW_SORTS, REVIEWS_PAGE_SIZE } from "@/lib/data/reviews";
import { DETAILS_MAX_AGE_MS, importMovieFromTmdb } from "@/lib/catalog";
import { AWARDS_MAX_AGE_MS, importAwardsForMovie } from "@/lib/awards/import";
import { isServiceRoleConfigured, isTmdbConfigured, publicEnv } from "@/lib/env";
import { countryName, formatDate, formatDateTime, formatRuntime, formatScore, languageName } from "@/lib/format";
import { tmdbImage } from "@/lib/tmdb/images";
import { Backdrop, PersonPhoto, Poster } from "@/components/poster";
import { CategoryBars, Distribution, ScorePlate, YesShare } from "@/components/score";
import { MovieActions, SortSelect, TrailerEmbed } from "@/components/movie-actions";
import { ReviewCard } from "@/components/review-card";
import { MovieRail } from "@/components/movie-card";
import { Container, DemoBadge, EmptyState, Notice, Pagination, SectionHeading, buttonClass, cx } from "@/components/ui";
import { TrophyIcon } from "@/components/icons";
import { deleteMovieRating } from "@/app/actions/ratings";
import { ReportButton } from "@/components/review-parts";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | undefined>> };

function parseId(raw: string) {
  const id = Number(raw.split("-")[0]);
  return Number.isInteger(id) && id > 0 ? id : null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const id = parseId((await params).id);
  const movie = id ? await getMovie(id) : null;
  if (!movie) return { title: "Película no encontrada" };
  const year = (movie.release_date_es ?? movie.release_date)?.slice(0, 4);
  const image = tmdbImage(movie.backdrop_path ?? movie.poster_path, movie.backdrop_path ? "backdrop" : "poster", 1280);
  return {
    title: `${movie.title}${year ? ` (${year})` : ""}`,
    description: movie.overview?.slice(0, 160) ?? `Críticas y valoraciones de ${movie.title} en Butaca.`,
    alternates: { canonical: `/pelicula/${movie.id}` },
    openGraph: { title: movie.title, description: movie.overview ?? undefined, images: image ? [image] : undefined, type: "video.movie" },
    robots: movie.is_demo ? { index: false } : undefined,
  };
}

export default async function MoviePage({ params, searchParams }: Props) {
  const id = parseId((await params).id);
  if (!id) notFound();
  const sp = await searchParams;
  const movie = await getMovie(id);
  if (!movie) notFound();

  // Refresco en segundo plano: no retrasa la respuesta
  if (isServiceRoleConfigured()) {
    after(async () => {
      try {
        const stale = !movie.details_synced_at || Date.now() - Date.parse(movie.details_synced_at) > DETAILS_MAX_AGE_MS;
        if (movie.source === "tmdb" && movie.tmdb_id && stale && isTmdbConfigured()) await importMovieFromTmdb(movie.tmdb_id);
        const awardsStale = !movie.awards_synced_at || Date.now() - Date.parse(movie.awards_synced_at) > AWARDS_MAX_AGE_MS;
        if (!movie.is_demo && (movie.tmdb_id || movie.wikidata_id) && awardsStale) await importAwardsForMovie(movie);
      } catch (e) {
        console.error("Refresco de película", id, (e as Error).message);
      }
    });
  }

  const sort = parseReviewSort(sp.orden);
  const page = Math.max(1, Number(sp.pagina) || 1);
  const viewer = await getViewer();
  const [credits, stats, awards, categories, reviews, similar, mine] = await Promise.all([
    getCredits(id),
    getMovieStats(id),
    getMovieAwards(id),
    getRatingCategories("movie"),
    getMovieReviews(id, sort, page),
    getSimilarMovies(id, 12),
    viewer ? getViewerMovieState(id, viewer.id) : Promise.resolve(null),
  ]);
  const votes = await getViewerVotes(
    reviews.reviews.map((r) => r.id),
    viewer?.id,
  );

  const genres = movie.movie_genres.map((g) => g.genres).filter(Boolean) as { id: number; name: string; slug: string }[];
  const year = (movie.release_date_es ?? movie.release_date)?.slice(0, 4);
  const s = stats.stats;
  const votesCount = s?.ratings_count ?? 0;
  const companies = (movie.production_companies as { name: string }[] | null) ?? [];
  const totalPages = Math.ceil(reviews.total / REVIEWS_PAGE_SIZE);
  const lengthAnswers = (s?.length_too_short ?? 0) + (s?.length_right ?? 0) + (s?.length_too_long ?? 0);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Movie",
    name: movie.title,
    alternateName: movie.original_title !== movie.title ? movie.original_title : undefined,
    datePublished: movie.release_date ?? undefined,
    duration: movie.runtime ? `PT${movie.runtime}M` : undefined,
    genre: genres.map((g) => g.name),
    image: tmdbImage(movie.poster_path, "poster", 500) ?? undefined,
    director: credits.directors.map((d) => ({ "@type": "Person", name: d.people!.name })),
    aggregateRating:
      votesCount > 0
        ? { "@type": "AggregateRating", ratingValue: Number(s!.avg_overall), bestRating: 10, worstRating: 0, ratingCount: votesCount }
        : undefined,
    url: `${publicEnv.siteUrl}/pelicula/${movie.id}`,
  };

  return (
    <article>
      {!movie.is_demo ? (
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      ) : null}

      {/* Cabecera */}
      <header className="relative isolate overflow-hidden bg-sunken">
        {movie.backdrop_path ? (
          <div className="curtain absolute inset-0 -z-10">
            <Backdrop path={movie.backdrop_path} alt="" priority className="opacity-50" />
            <div className="absolute inset-0 bg-gradient-to-t from-ground via-ground/70 to-ground/20" />
          </div>
        ) : null}
        <Container className="grid gap-8 pb-10 pt-12 md:grid-cols-[220px_1fr] md:pt-24 lg:grid-cols-[260px_1fr_auto]">
          <Poster path={movie.poster_path} title={movie.title} priority sizes="(min-width: 1024px) 260px, 220px" className="w-44 md:w-full" />
          <div className="self-end">
            {movie.is_demo ? (
              <p className="mb-3">
                <DemoBadge /> <span className="text-xs text-ink-faint">Película ficticia creada para la demostración.</span>
              </p>
            ) : null}
            <h1 className="marquee text-5xl text-ink sm:text-6xl lg:text-7xl">{movie.title}</h1>
            {movie.original_title !== movie.title ? (
              <p className="mt-2 text-ink-soft">
                Título original: <span className="text-ink">{movie.original_title}</span>
              </p>
            ) : null}
            <p className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-sm text-ink-soft">
              {year ? <span>{year}</span> : null}
              {formatRuntime(movie.runtime) ? <span>{formatRuntime(movie.runtime)}</span> : null}
              {movie.certification_es ? (
                <span className="rounded-sm bg-raised px-1.5 text-ink" title="Calificación por edades en España">
                  {/^\d+$/.test(movie.certification_es) ? `+${movie.certification_es}` : movie.certification_es}
                </span>
              ) : null}
              {genres.map((g) => (
                <Link key={g.id} href={`/cartelera?genero=${g.id}`} className="hover:text-brass">
                  {g.name}
                </Link>
              ))}
            </p>
            {movie.tagline ? <p className="mt-4 text-lg italic text-ink-soft">{movie.tagline}</p> : null}
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <Link href={`/pelicula/${movie.id}/valorar`} className={buttonClass("primary")}>
                {mine?.rating ? "Editar mi valoración" : "Valorar y escribir crítica"}
              </Link>
              {movie.trailer_key ? (
                <a href="#trailer" className={buttonClass("secondary")}>
                  Tráiler
                </a>
              ) : null}
            </div>
            <div className="mt-4">
              <MovieActions
                movieId={movie.id}
                signedIn={Boolean(viewer)}
                initial={{
                  watched: mine?.saved?.watched ?? false,
                  watchlist: mine?.saved?.watchlist ?? false,
                  favorite: mine?.saved?.favorite ?? false,
                }}
                lists={mine?.lists ?? []}
              />
            </div>
          </div>
          <div className="flex gap-10 self-end md:col-span-2 lg:col-span-1 lg:flex-col lg:text-right">
            <ScorePlate value={s?.avg_overall === null || s?.avg_overall === undefined ? null : Number(s.avg_overall)} votes={votesCount} />
            {movie.tmdb_vote_average !== null && movie.tmdb_vote_count ? (
              <div>
                <p className="text-xs text-ink-soft">Media en TMDB</p>
                <p className="marquee tabular text-5xl text-ink">{formatScore(movie.tmdb_vote_average)}</p>
                <p className="text-xs text-ink-faint">{movie.tmdb_vote_count} votos externos</p>
              </div>
            ) : null}
          </div>
        </Container>
      </header>

      <Container className="space-y-16 pt-6">
        {sp.guardado ? <Notice tone="ok">Tu valoración se ha guardado.</Notice> : null}
        {sp.borrado ? <Notice tone="ok">Tu valoración y tu crítica se han borrado.</Notice> : null}
        {sp["critica-borrada"] ? <Notice tone="ok">Tu crítica se ha borrado. La puntuación se mantiene.</Notice> : null}

        {/* Información general */}
        <section aria-labelledby="h-info" className="grid gap-12 lg:grid-cols-[1.3fr_1fr]">
          <div>
            <h2 id="h-info" className="marquee text-3xl">
              Sinopsis
            </h2>
            <p className="mt-3 max-w-prose text-[17px] leading-relaxed text-ink-soft">
              {movie.overview || "TMDB no tiene sinopsis en español para esta película."}
            </p>
            {movie.trailer_key && movie.trailer_site ? (
              <div id="trailer" className="mt-8 scroll-mt-24">
                <h3 className="mb-3 text-sm font-semibold text-ink">Tráiler oficial</h3>
                <TrailerEmbed site={movie.trailer_site} videoKey={movie.trailer_key} title={movie.title} />
              </div>
            ) : (
              <p className="mt-6 text-sm text-ink-faint">No hay tráiler disponible en TMDB.</p>
            )}
          </div>
          <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-3 self-start rounded-[var(--radius-card)] bg-surface p-6 text-sm">
            <Fact label="Título en España">{movie.title}</Fact>
            <Fact label="Título original">{movie.original_title}</Fact>
            <Fact label="Estreno">{formatDate(movie.release_date)}</Fact>
            <Fact label="Estreno en España">{formatDate(movie.release_date_es)}</Fact>
            <Fact label="Duración">{movie.runtime ? `${movie.runtime} minutos` : null}</Fact>
            <Fact label="País">{movie.origin_countries.map(countryName).join(", ") || null}</Fact>
            <Fact label="Idioma original">{languageName(movie.original_language)}</Fact>
            <Fact label="Géneros">{genres.map((g) => g.name).join(", ") || null}</Fact>
            <Fact label="Dirección">
              {credits.directors.length ? <People list={credits.directors} /> : null}
            </Fact>
            <Fact label="Guion">
              {credits.writers.length ? <People list={credits.writers} showJob /> : null}
            </Fact>
            <Fact label="Música">
              {credits.music.length ? <People list={credits.music} /> : null}
            </Fact>
            <Fact label="Fotografía">
              {credits.photography.length ? <People list={credits.photography} /> : null}
            </Fact>
            <Fact label="Montaje">
              {credits.editing.length ? <People list={credits.editing} /> : null}
            </Fact>
            <Fact label="Productoras">{companies.map((c) => c.name).join(", ") || null}</Fact>
            <Fact label="Calificación">{movie.certification_es ? `${movie.certification_es} (España)` : null}</Fact>
            <dd className="col-span-2 pt-2 text-xs text-ink-faint">
              {movie.source === "tmdb"
                ? `Fuente: TMDB${movie.details_synced_at ? ` · actualizado el ${formatDateTime(movie.details_synced_at)}` : ""}`
                : movie.is_demo
                  ? "Datos ficticios de demostración"
                  : "Datos introducidos manualmente"}
              {viewer ? (
                <>
                  {" · "}
                  <ReportInline movieId={movie.id} />
                </>
              ) : null}
            </dd>
          </dl>
        </section>

        {/* Reparto */}
        {credits.cast.length ? (
          <section aria-labelledby="h-reparto">
            <SectionHeading id="h-reparto" title="Reparto principal" />
            <ul className="rail -mx-4 flex gap-5 overflow-x-auto px-4 pb-2 sm:-mx-6 sm:px-6 lg:-mx-10 lg:px-10" tabIndex={0} aria-label="Reparto">
              {credits.cast.slice(0, 16).map((c) => (
                <li key={c.people!.id} className="w-28 shrink-0 text-center">
                  <Link href={`/persona/${c.people!.id}`} className="group block">
                    <PersonPhoto path={c.people!.profile_path} name={c.people!.name} className="mx-auto w-24" />
                    <span className="mt-2 block text-sm font-semibold text-ink group-hover:text-brass">{c.people!.name}</span>
                    {c.character ? <span className="block text-xs text-ink-faint">{c.character}</span> : null}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {/* Valoración de los espectadores */}
        <section aria-labelledby="h-valoracion" className="rounded-[var(--radius-card)] bg-surface p-6 md:p-10">
          <SectionHeading id="h-valoracion" title="Qué opinan los espectadores">
            Medias de las valoraciones de Butaca de 0 a 10. Cada categoría muestra cuántas personas la han puntuado. La
            duración es un dato informativo y no cuenta en ninguna puntuación.
          </SectionHeading>
          {votesCount ? (
            <div className="grid gap-12 lg:grid-cols-[280px_1fr]">
              <div className="space-y-8">
                <ScorePlate value={Number(s!.avg_overall)} votes={votesCount} label="Calidad general" />
                <Distribution data={stats.distribution} caption="Reparto de puntuaciones generales" />
              </div>
              <div className="space-y-10">
                <CategoryBars
                  rows={categories.map((c) => ({
                    key: c.key,
                    label: c.label,
                    avg: stats.categories.get(c.key)?.avg ?? null,
                    votes: stats.categories.get(c.key)?.votes ?? 0,
                  }))}
                />
                <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
                  <YesShare label="Le ha gustado" yes={s!.liked_yes ?? 0} total={s!.liked_answers ?? 0} />
                  <YesShare label="La recomendaría" yes={s!.recommend_yes ?? 0} total={s!.recommend_answers ?? 0} />
                  <YesShare label="Merece verla en el cine" yes={s!.cinema_yes ?? 0} total={s!.cinema_answers ?? 0} />
                  <YesShare label="Volvería a verla" yes={s!.rewatch_yes ?? 0} total={s!.rewatch_answers ?? 0} />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-ink">¿El ritmo y la duración encajan con la historia?</h3>
                  <p className="mt-1 text-xs text-ink-faint">
                    Duración: {movie.runtime ? `${movie.runtime} min` : "desconocida"}. Respuestas de {lengthAnswers}{" "}
                    {lengthAnswers === 1 ? "espectador" : "espectadores"}.
                  </p>
                  <LengthBar short={s!.length_too_short ?? 0} right={s!.length_right ?? 0} long={s!.length_too_long ?? 0} />
                </div>
              </div>
            </div>
          ) : (
            <EmptyState
              title="Nadie la ha valorado todavía"
              action={
                <Link href={`/pelicula/${movie.id}/valorar`} className={buttonClass("primary")}>
                  Sé la primera persona
                </Link>
              }
            />
          )}
        </section>

        {/* Tu valoración */}
        {mine?.rating ? (
          <section id="tu-valoracion" aria-labelledby="h-tuya" className="scroll-mt-24">
            <SectionHeading id="h-tuya" title="Tu valoración" />
            <div className="flex flex-wrap items-center gap-6 rounded-[var(--radius-card)] bg-surface p-6">
              <p className="marquee tabular text-6xl text-brass">{formatScore(mine.rating.overall)}</p>
              <div className="flex-1 text-sm text-ink-soft">
                <p>
                  {mine.rating.movie_rating_scores.length} categorías puntuadas
                  {mine.review ? ` · crítica «${mine.review.title}»` : " · sin crítica escrita"}
                </p>
                {mine.rating.best_aspect ? <p className="mt-1">Lo mejor: {mine.rating.best_aspect}</p> : null}
                {mine.rating.improve_aspect ? <p>Mejoraría: {mine.rating.improve_aspect}</p> : null}
              </div>
              <div className="flex gap-2">
                <Link href={`/pelicula/${movie.id}/valorar`} className={buttonClass("secondary")}>
                  Editar
                </Link>
                <form action={deleteMovieRating}>
                  <input type="hidden" name="movieId" value={movie.id} />
                  <button type="submit" className={buttonClass("danger")}>
                    Borrar valoración
                  </button>
                </form>
              </div>
            </div>
          </section>
        ) : null}

        {/* Premios */}
        <section aria-labelledby="h-premios">
          <SectionHeading id="h-premios" title="Premios y reconocimientos">
            Óscar, Globos de Oro, BAFTA, Goya y grandes festivales. Cada dato enlaza a su fuente.
          </SectionHeading>
          {awards.groups.length ? (
            <div className="grid gap-6 md:grid-cols-2">
              {awards.groups.map((g) => {
                const won = g.items.filter((i) => i.result === "won").length;
                return (
                  <div key={g.body.slug} className="rounded-[var(--radius-card)] bg-surface p-6">
                    <h3 className="flex items-baseline justify-between gap-3">
                      <span className="marquee text-2xl text-ink">{g.body.name}</span>
                      <span className="text-sm text-ink-soft">
                        {won ? <strong className="text-brass">{won} {won === 1 ? "premio" : "premios"}</strong> : null}
                        {won ? " · " : ""}
                        {g.items.length - won} {g.items.length - won === 1 ? "nominación" : "nominaciones"}
                      </span>
                    </h3>
                    <ul className="mt-4 space-y-3">
                      {g.items.map((n) => (
                        <li key={n.id} className="flex gap-3 text-sm">
                          <span
                            className={cx(
                              "mt-0.5 inline-flex h-6 shrink-0 items-center gap-1 rounded-sm px-1.5 text-[11px] font-bold",
                              n.result === "won" ? "bg-brass text-on-brass" : "bg-raised text-ink-soft",
                            )}
                          >
                            {n.result === "won" ? (
                              <>
                                <TrophyIcon width={13} height={13} /> Ganadora
                              </>
                            ) : (
                              "Nominada"
                            )}
                          </span>
                          <span className="min-w-0">
                            <span className="block text-ink">
                              {n.award_categories?.name} <span className="tabular text-ink-faint">· {n.year}</span>
                            </span>
                            {n.nominees ? <span className="block text-xs text-ink-soft">Candidatura: {n.nominees}</span> : null}
                            {awards.others.get(n.id) ? (
                              <span className="block text-xs text-ink-faint">
                                Otras candidatas en Butaca:{" "}
                                {awards.others.get(n.id)!.map((o, i) => (
                                  <span key={o.id}>
                                    {i ? ", " : ""}
                                    <Link href={`/pelicula/${o.id}`} className="hover:text-brass">
                                      {o.title}
                                    </Link>
                                    {o.result === "won" ? " (ganadora)" : ""}
                                  </span>
                                ))}
                              </span>
                            ) : null}
                            <a href={n.source_url} rel="noopener" target="_blank" className="text-[11px] text-ink-faint underline hover:text-ink">
                              Fuente: {n.source === "wikidata" ? "Wikidata" : "importación verificada"}
                            </a>
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="rounded-[var(--radius-card)] bg-surface p-6 text-sm text-ink-soft">
              {movie.is_demo
                ? "Las películas de demostración no tienen premios."
                : movie.awards_synced_at
                  ? `No constan premios ni nominaciones en las fuentes consultadas (Wikidata, ${formatDate(movie.awards_synced_at)}).`
                  : "Todavía no se han consultado las fuentes de premios para esta película. Se consultan automáticamente en segundo plano."}
            </p>
          )}
        </section>

        {/* Críticas */}
        <section id="criticas" aria-labelledby="h-criticas" className="scroll-mt-24">
          <SectionHeading
            id="h-criticas"
            title={`Críticas${reviews.total ? ` (${reviews.total})` : ""}`}
            action={
              reviews.total > 1 ? (
                <SortSelect
                  name="orden"
                  label="Ordenar"
                  value={sort}
                  options={Object.entries(REVIEW_SORTS) as [string, string][]}
                />
              ) : null
            }
          />
          {reviews.reviews.length ? (
            <div className="space-y-4">
              {reviews.reviews.map((r) => (
                <ReviewCard key={r.id} review={r} myVote={votes.get(r.id) ?? null} viewerId={viewer?.id} />
              ))}
              <Pagination
                page={page}
                totalPages={totalPages}
                hrefFor={(p) => `/pelicula/${movie.id}?orden=${sort}&pagina=${p}#criticas`}
              />
            </div>
          ) : (
            <EmptyState
              title="Sin críticas todavía"
              action={
                <Link href={`/pelicula/${movie.id}/valorar#critica`} className={buttonClass("primary")}>
                  Escribir una crítica
                </Link>
              }
            >
              Las críticas siempre van acompañadas de la puntuación de su autor.
            </EmptyState>
          )}
        </section>

        {similar.length ? (
          <section aria-labelledby="h-similares">
            <SectionHeading id="h-similares" title="Si te gusta esta película">
              Por géneros, dirección y reparto compartidos, y por lo que valoran bien los mismos espectadores.
            </SectionHeading>
            <MovieRail movies={similar} label="Películas similares" />
          </section>
        ) : null}
      </Container>
    </article>
  );
}

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  if (children === null || children === undefined || children === "") return null;
  return (
    <>
      <dt className="text-ink-faint">{label}</dt>
      <dd className="text-ink">{children}</dd>
    </>
  );
}

function People({
  list,
  showJob,
}: {
  list: { job: string; people: { id: number; name: string } | null }[];
  showJob?: boolean;
}) {
  if (!list.length) return null;
  const jobs: Record<string, string> = { Screenplay: "guion", Writer: "guion", Story: "historia", Novel: "novela" };
  return (
    <>
      {list.map((p, i) => (
        <span key={`${p.people!.id}-${p.job}`}>
          {i ? ", " : ""}
          <Link href={`/persona/${p.people!.id}`} className="hover:text-brass">
            {p.people!.name}
          </Link>
          {showJob && jobs[p.job] && jobs[p.job] !== "guion" ? <span className="text-ink-faint"> ({jobs[p.job]})</span> : null}
        </span>
      ))}
    </>
  );
}

function LengthBar({ short, right, long }: { short: number; right: number; long: number }) {
  const total = short + right + long;
  if (!total) return <p className="mt-2 text-sm text-ink-faint">Sin respuestas.</p>;
  const pct = (n: number) => Math.round((n / total) * 100);
  return (
    <div className="mt-3">
      <div className="flex h-2 overflow-hidden rounded-full bg-field" aria-hidden>
        <div className="bg-ink-faint" style={{ width: `${pct(short)}%` }} />
        <div className="bg-brass" style={{ width: `${pct(right)}%` }} />
        <div className="bg-velvet" style={{ width: `${pct(long)}%` }} />
      </div>
      <ul className="mt-2 flex flex-wrap gap-x-5 text-xs text-ink-soft">
        <li>Se queda corta: {pct(short)} %</li>
        <li>Adecuada: {pct(right)} %</li>
        <li>Se hace larga: {pct(long)} %</li>
      </ul>
    </div>
  );
}

function ReportInline({ movieId }: { movieId: number }) {
  return <ReportButton targetType="movie" targetId={movieId} label="Informar de un dato incorrecto" />;
}
