"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getSupabase } from "@/lib/supabase/server";
import { getViewer, requireViewer } from "@/lib/auth";
import {
  commentSchema,
  dbErrorMessage,
  fieldErrors,
  listSchema,
  reportSchema,
  type ActionState,
} from "@/lib/validation";

type Result = { ok: boolean; message?: string; needsLogin?: boolean };

// Útil / no útil. Pulsar de nuevo el mismo voto lo retira.
export async function voteReview(reviewId: number, helpful: boolean, path: string): Promise<Result> {
  const viewer = await getViewer();
  if (!viewer) return { ok: false, needsLogin: true, message: "Entra para votar." };
  const supabase = await getSupabase();
  const { data: current } = await supabase
    .from("review_votes")
    .select("is_helpful")
    .eq("review_id", reviewId)
    .eq("user_id", viewer.id)
    .maybeSingle();
  let error;
  if (current && current.is_helpful === helpful) {
    ({ error } = await supabase.from("review_votes").delete().eq("review_id", reviewId).eq("user_id", viewer.id));
  } else if (current) {
    ({ error } = await supabase
      .from("review_votes")
      .update({ is_helpful: helpful })
      .eq("review_id", reviewId)
      .eq("user_id", viewer.id));
  } else {
    ({ error } = await supabase.from("review_votes").insert({ review_id: reviewId, user_id: viewer.id, is_helpful: helpful }));
  }
  if (error) return { ok: false, message: dbErrorMessage(error) };
  revalidatePath(path);
  return { ok: true };
}

export async function addComment(_: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = commentSchema.safeParse(Object.fromEntries(formData));
  const reviewId = Number(formData.get("reviewId"));
  const viewer = await requireViewer(`/critica/${reviewId}`);
  if (!parsed.success) return { errors: fieldErrors(parsed.error) };
  const supabase = await getSupabase();
  const { error } = await supabase
    .from("review_comments")
    .insert({ review_id: parsed.data.reviewId, user_id: viewer.id, body: parsed.data.body });
  if (error) return { message: dbErrorMessage(error) };
  revalidatePath(`/critica/${reviewId}`);
  return { ok: true, message: "Comentario publicado." };
}

export async function deleteComment(formData: FormData) {
  const id = Number(formData.get("commentId"));
  const reviewId = Number(formData.get("reviewId"));
  const viewer = await requireViewer();
  const supabase = await getSupabase();
  await supabase.from("review_comments").delete().eq("id", id).eq("user_id", viewer.id);
  revalidatePath(`/critica/${reviewId}`);
}

export async function toggleFollow(targetId: string, path: string): Promise<Result> {
  const viewer = await getViewer();
  if (!viewer) return { ok: false, needsLogin: true, message: "Entra para seguir a otros usuarios." };
  if (viewer.id === targetId) return { ok: false, message: "No puedes seguirte a ti mismo." };
  const supabase = await getSupabase();
  const { data: existing } = await supabase
    .from("follows")
    .select("follower_id")
    .eq("follower_id", viewer.id)
    .eq("following_id", targetId)
    .maybeSingle();
  const { error } = existing
    ? await supabase.from("follows").delete().eq("follower_id", viewer.id).eq("following_id", targetId)
    : await supabase.from("follows").insert({ follower_id: viewer.id, following_id: targetId });
  if (error) return { ok: false, message: dbErrorMessage(error) };
  revalidatePath(path);
  return { ok: true };
}

export async function toggleMovieFlag(
  movieId: number,
  flag: "watched" | "watchlist" | "favorite",
  value: boolean,
): Promise<Result> {
  const viewer = await getViewer();
  if (!viewer) return { ok: false, needsLogin: true, message: "Entra para guardar películas." };
  const supabase = await getSupabase();
  const { data: current } = await supabase
    .from("user_movies")
    .select("*")
    .eq("user_id", viewer.id)
    .eq("movie_id", movieId)
    .maybeSingle();
  const next = {
    user_id: viewer.id,
    movie_id: movieId,
    watched: current?.watched ?? false,
    watchlist: current?.watchlist ?? false,
    favorite: current?.favorite ?? false,
    watched_at: current?.watched_at ?? null,
  };
  next[flag] = value;
  if (flag === "watched" && value && !next.watched_at) next.watched_at = new Date().toISOString().slice(0, 10);
  if (flag === "watched" && value) next.watchlist = false; // ya vista: sale de pendientes
  const { error } = await supabase.from("user_movies").upsert(next, { onConflict: "user_id,movie_id" });
  if (error) return { ok: false, message: dbErrorMessage(error) };
  revalidatePath(`/pelicula/${movieId}`);
  revalidatePath(`/u/${viewer.profile.username}`);
  return { ok: true };
}

export async function createList(_: ActionState, formData: FormData): Promise<ActionState> {
  const viewer = await requireViewer("/listas/nueva");
  const parsed = listSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { errors: fieldErrors(parsed.error) };
  const supabase = await getSupabase();
  const { data, error } = await supabase
    .from("lists")
    .insert({
      user_id: viewer.id,
      title: parsed.data.title,
      description: parsed.data.description,
      is_public: parsed.data.isPublic,
      is_ranked: parsed.data.isRanked,
    })
    .select("id")
    .single();
  if (error || !data) return { message: dbErrorMessage(error) };
  const movieId = Number(formData.get("movieId"));
  if (movieId) await supabase.from("list_items").insert({ list_id: data.id, movie_id: movieId, position: 1 });
  revalidatePath(`/u/${viewer.profile.username}`);
  redirect(`/listas/${data.id}?creada=1`);
}

export async function updateList(_: ActionState, formData: FormData): Promise<ActionState> {
  const listId = Number(formData.get("listId"));
  const viewer = await requireViewer(`/listas/${listId}/editar`);
  const parsed = listSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { errors: fieldErrors(parsed.error) };
  const supabase = await getSupabase();
  const { error } = await supabase
    .from("lists")
    .update({
      title: parsed.data.title,
      description: parsed.data.description,
      is_public: parsed.data.isPublic,
      is_ranked: parsed.data.isRanked,
    })
    .eq("id", listId)
    .eq("user_id", viewer.id);
  if (error) return { message: dbErrorMessage(error) };
  revalidatePath(`/listas/${listId}`);
  redirect(`/listas/${listId}?guardada=1`);
}

export async function deleteList(formData: FormData) {
  const listId = Number(formData.get("listId"));
  const viewer = await requireViewer();
  const supabase = await getSupabase();
  await supabase.from("lists").delete().eq("id", listId).eq("user_id", viewer.id);
  revalidatePath(`/u/${viewer.profile.username}`);
  redirect(`/u/${viewer.profile.username}?tab=listas&lista-borrada=1`);
}

export async function toggleListItem(listId: number, movieId: number, add: boolean): Promise<Result> {
  const viewer = await getViewer();
  if (!viewer) return { ok: false, needsLogin: true, message: "Entra para gestionar tus listas." };
  const supabase = await getSupabase();
  if (add) {
    const { count } = await supabase.from("list_items").select("movie_id", { count: "exact", head: true }).eq("list_id", listId);
    const { error } = await supabase
      .from("list_items")
      .upsert({ list_id: listId, movie_id: movieId, position: (count ?? 0) + 1 }, { onConflict: "list_id,movie_id" });
    if (error) return { ok: false, message: dbErrorMessage(error) };
  } else {
    const { error } = await supabase.from("list_items").delete().eq("list_id", listId).eq("movie_id", movieId);
    if (error) return { ok: false, message: dbErrorMessage(error) };
  }
  revalidatePath(`/listas/${listId}`);
  revalidatePath(`/pelicula/${movieId}`);
  return { ok: true };
}

export async function moveListItem(listId: number, movieId: number, direction: -1 | 1): Promise<Result> {
  const viewer = await getViewer();
  if (!viewer) return { ok: false, needsLogin: true };
  const supabase = await getSupabase();
  const { data: items } = await supabase.from("list_items").select("movie_id, position").eq("list_id", listId).order("position");
  const list = items ?? [];
  const idx = list.findIndex((i) => i.movie_id === movieId);
  const swap = list[idx + direction];
  if (idx < 0 || !swap) return { ok: true };
  const reordered = [...list];
  [reordered[idx], reordered[idx + direction]] = [reordered[idx + direction], reordered[idx]];
  for (const [i, item] of reordered.entries()) {
    const { error } = await supabase.from("list_items").update({ position: i + 1 }).eq("list_id", listId).eq("movie_id", item.movie_id);
    if (error) return { ok: false, message: dbErrorMessage(error) };
  }
  revalidatePath(`/listas/${listId}`);
  return { ok: true };
}

export async function submitReport(_: ActionState, formData: FormData): Promise<ActionState> {
  const viewer = await getViewer();
  if (!viewer) return { message: "Entra para denunciar contenido." };
  const parsed = reportSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { errors: fieldErrors(parsed.error) };
  const supabase = await getSupabase();
  const { error } = await supabase.from("reports").insert({
    target_type: parsed.data.targetType,
    target_id: parsed.data.targetId,
    reason: parsed.data.reason,
    details: parsed.data.details,
  });
  if (error?.code === "23505") return { ok: true, message: "Ya habías denunciado este contenido. Lo estamos revisando." };
  if (error) return { message: dbErrorMessage(error) };
  return { ok: true, message: "Gracias. El equipo de moderación revisará la denuncia." };
}

export async function markNotificationsRead() {
  const viewer = await requireViewer("/notificaciones");
  const supabase = await getSupabase();
  await supabase.from("notifications").update({ read_at: new Date().toISOString() }).eq("user_id", viewer.id).is("read_at", null);
  revalidatePath("/", "layout");
}
