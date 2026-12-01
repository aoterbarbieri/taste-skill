"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getSupabase } from "@/lib/supabase/server";
import { requireViewer } from "@/lib/auth";
import {
  MOVIE_CATEGORY_KEYS,
  dbErrorMessage,
  fieldErrors,
  movieRatingSchema,
  reviewContentSchema,
  type ActionState,
} from "@/lib/validation";

function collect(formData: FormData) {
  const raw = Object.fromEntries(formData);
  const scores = Object.fromEntries(MOVIE_CATEGORY_KEYS.map((k) => [k, raw[`score_${k}`] ?? ""]));
  return { ...raw, scores };
}

// Guarda (crea o actualiza) la valoración del usuario y, si se rellena, su crítica.
// Una sola valoración y una sola crítica activa por usuario y película (restricción UNIQUE en la BD).
export async function saveMovieRating(_: ActionState, formData: FormData): Promise<ActionState> {
  const movieId = Number(formData.get("movieId"));
  const viewer = await requireViewer(`/pelicula/${movieId}/valorar`);
  const parsed = movieRatingSchema.safeParse(collect(formData));
  if (!parsed.success) return { errors: fieldErrors(parsed.error), message: "Revisa los campos marcados." };
  const v = parsed.data;

  const wantsReview = Boolean(v.reviewTitle || v.reviewBody);
  if (wantsReview) {
    const review = reviewContentSchema.safeParse({ title: v.reviewTitle ?? "", body: v.reviewBody ?? "" });
    if (!review.success) {
      const errs = fieldErrors(review.error);
      return {
        errors: { reviewTitle: errs.title, reviewBody: errs.body } as Record<string, string>,
        message: "Revisa la crítica.",
      };
    }
  }

  const supabase = await getSupabase();
  const ratingFields = {
    overall: v.overall,
    liked: v.liked,
    would_recommend: v.wouldRecommend,
    worth_cinema: v.worthCinema,
    would_rewatch: v.wouldRewatch,
    length_fit: v.lengthFit,
    best_aspect: v.bestAspect,
    improve_aspect: v.improveAspect,
    watched_on: v.watchedOn,
  };

  const { data: existing } = await supabase
    .from("movie_ratings")
    .select("id")
    .eq("user_id", viewer.id)
    .eq("movie_id", v.movieId)
    .maybeSingle();

  let ratingId: number;
  if (existing) {
    const { error } = await supabase.from("movie_ratings").update(ratingFields).eq("id", existing.id);
    if (error) return { message: dbErrorMessage(error) };
    ratingId = existing.id;
  } else {
    const { data, error } = await supabase
      .from("movie_ratings")
      .insert({ ...ratingFields, user_id: viewer.id, movie_id: v.movieId })
      .select("id")
      .single();
    if (error || !data) return { message: dbErrorMessage(error) };
    ratingId = data.id;
  }

  // Puntuaciones por categoría: se sustituyen las anteriores
  const scoreRows = Object.entries(v.scores)
    .filter(([, s]) => s !== null)
    .map(([category_key, score]) => ({ rating_id: ratingId, category_key, score: score as number }));
  const { error: delErr } = await supabase.from("movie_rating_scores").delete().eq("rating_id", ratingId);
  if (delErr) return { message: dbErrorMessage(delErr) };
  if (scoreRows.length) {
    const { error } = await supabase.from("movie_rating_scores").insert(scoreRows);
    if (error) return { message: dbErrorMessage(error) };
  }

  // Marcar como vista
  await supabase.from("user_movies").upsert(
    { user_id: viewer.id, movie_id: v.movieId, watched: true, watched_at: v.watchedOn ?? new Date().toISOString().slice(0, 10) },
    { onConflict: "user_id,movie_id" },
  );

  if (wantsReview) {
    const { data: review } = await supabase
      .from("reviews")
      .select("id")
      .eq("user_id", viewer.id)
      .eq("movie_id", v.movieId)
      .maybeSingle();
    const content = { title: v.reviewTitle!, body: v.reviewBody!, has_spoilers: v.hasSpoilers };
    const { error } = review
      ? await supabase.from("reviews").update(content).eq("id", review.id)
      : await supabase.from("reviews").insert({ ...content, user_id: viewer.id, movie_id: v.movieId });
    if (error) return { message: `Valoración guardada, pero la crítica no: ${dbErrorMessage(error)}` };
  }

  revalidatePath(`/pelicula/${v.movieId}`);
  revalidatePath("/");
  redirect(`/pelicula/${v.movieId}?guardado=1#tu-valoracion`);
}

export async function deleteMovieRating(formData: FormData) {
  const movieId = Number(formData.get("movieId"));
  const viewer = await requireViewer();
  const supabase = await getSupabase();
  // Borra también la crítica (disparador en BD)
  await supabase.from("movie_ratings").delete().eq("user_id", viewer.id).eq("movie_id", movieId);
  revalidatePath(`/pelicula/${movieId}`);
  redirect(`/pelicula/${movieId}?borrado=1`);
}

export async function deleteReview(formData: FormData) {
  const reviewId = Number(formData.get("reviewId"));
  const movieId = Number(formData.get("movieId"));
  const viewer = await requireViewer();
  const supabase = await getSupabase();
  await supabase.from("reviews").delete().eq("id", reviewId).eq("user_id", viewer.id);
  revalidatePath(`/pelicula/${movieId}`);
  redirect(`/pelicula/${movieId}?critica-borrada=1`);
}
