import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireViewer } from "@/lib/auth";
import { getMovie, getViewerMovieState } from "@/lib/data/movie-detail";
import { getRatingCategories } from "@/lib/data/movies";
import { Poster } from "@/components/poster";
import { RatingForm } from "@/components/rating-form";
import { Container, DemoBadge, Notice } from "@/components/ui";
import { deleteReview } from "@/app/actions/ratings";

export const metadata: Metadata = { title: "Valorar película", robots: { index: false } };

export default async function RatePage({ params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();
  const viewer = await requireViewer(`/pelicula/${id}/valorar`);
  const movie = await getMovie(id);
  if (!movie) notFound();
  const [state, categories] = await Promise.all([getViewerMovieState(id, viewer.id), getRatingCategories("movie")]);
  const r = state.rating;

  return (
    <Container className="max-w-4xl pt-10">
      <div className="mb-10 flex items-center gap-5">
        <Poster path={movie.poster_path} title={movie.title} sizes="96px" className="w-20 shrink-0 sm:w-24" />
        <div>
          <p className="text-sm text-ink-soft">{r ? "Editar tu valoración de" : "Valorar"}</p>
          <h1 className="marquee text-4xl sm:text-5xl">
            <Link href={`/pelicula/${movie.id}`} className="hover:text-brass">
              {movie.title}
            </Link>
          </h1>
          {movie.is_demo ? <DemoBadge className="mt-2" /> : null}
        </div>
      </div>
      {viewer.profile.is_suspended ? (
        <Notice tone="warn">Tu cuenta está suspendida y no puede publicar valoraciones.</Notice>
      ) : (
        <RatingForm
          movieId={movie.id}
          runtime={movie.runtime}
          categories={categories}
          existing={
            r
              ? {
                  overall: Number(r.overall),
                  scores: Object.fromEntries(r.movie_rating_scores.map((s) => [s.category_key, Number(s.score)])),
                  liked: r.liked,
                  would_recommend: r.would_recommend,
                  worth_cinema: r.worth_cinema,
                  would_rewatch: r.would_rewatch,
                  length_fit: r.length_fit,
                  best_aspect: r.best_aspect,
                  improve_aspect: r.improve_aspect,
                  watched_on: r.watched_on,
                }
              : null
          }
          review={state.review}
        />
      )}
      {state.review ? (
        <form action={deleteReview} className="mt-6 text-right">
          <input type="hidden" name="reviewId" value={state.review.id} />
          <input type="hidden" name="movieId" value={movie.id} />
          <button type="submit" className="text-sm text-ink-faint underline hover:text-velvet">
            Borrar solo la crítica (mantener la puntuación)
          </button>
        </form>
      ) : null}
    </Container>
  );
}
