"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getSupabase } from "@/lib/supabase/server";
import { requireViewer } from "@/lib/auth";
import { CINEMA_CATEGORY_KEYS, cinemaReviewSchema, dbErrorMessage, fieldErrors, type ActionState } from "@/lib/validation";

// Opinión sobre el establecimiento (una por usuario, editable) o sobre una visita concreta (varias).
export async function saveCinemaReview(_: ActionState, formData: FormData): Promise<ActionState> {
  const slug = String(formData.get("slug") ?? "");
  const viewer = await requireViewer(`/cines/${slug}/valorar`);
  const raw = Object.fromEntries(formData);
  const scores = Object.fromEntries(CINEMA_CATEGORY_KEYS.map((k) => [k, raw[`score_${k}`] ?? ""]));
  const parsed = cinemaReviewSchema.safeParse({ ...raw, scores });
  if (!parsed.success) return { errors: fieldErrors(parsed.error), message: "Revisa los campos marcados." };
  const v = parsed.data;
  const supabase = await getSupabase();

  if (v.screenId) {
    const { data: screen } = await supabase
      .from("cinema_screens")
      .select("id")
      .eq("id", v.screenId)
      .eq("cinema_id", v.cinemaId)
      .maybeSingle();
    if (!screen) return { errors: { screenId: "Esa sala no pertenece a este cine" } };
  }

  const base = {
    overall: v.overall,
    title: v.title,
    body: v.body,
  };

  let reviewId: number;
  if (v.kind === "establishment") {
    const { data: existing } = await supabase
      .from("cinema_reviews")
      .select("id")
      .eq("user_id", viewer.id)
      .eq("cinema_id", v.cinemaId)
      .eq("kind", "establishment")
      .maybeSingle();
    if (existing) {
      const { error } = await supabase.from("cinema_reviews").update(base).eq("id", existing.id);
      if (error) return { message: dbErrorMessage(error) };
      reviewId = existing.id;
    } else {
      const { data, error } = await supabase
        .from("cinema_reviews")
        .insert({ ...base, kind: "establishment", user_id: viewer.id, cinema_id: v.cinemaId })
        .select("id")
        .single();
      if (error || !data) return { message: dbErrorMessage(error) };
      reviewId = data.id;
    }
  } else {
    const { data, error } = await supabase
      .from("cinema_reviews")
      .insert({
        ...base,
        kind: "session",
        user_id: viewer.id,
        cinema_id: v.cinemaId,
        screen_id: v.screenId,
        visit_date: v.visitDate,
        projection_format: v.projectionFormat,
      })
      .select("id")
      .single();
    if (error?.code === "23505") {
      return { message: "Ya registraste una visita a esta sala en esa fecha. Puedes borrarla y volver a crearla." };
    }
    if (error || !data) return { message: dbErrorMessage(error) };
    reviewId = data.id;
  }

  await supabase.from("cinema_review_scores").delete().eq("review_id", reviewId);
  const rows = Object.entries(v.scores)
    .filter(([, s]) => s !== null)
    .map(([category_key, score]) => ({ review_id: reviewId, category_key, score: score as number }));
  if (rows.length) {
    const { error } = await supabase.from("cinema_review_scores").insert(rows);
    if (error) return { message: dbErrorMessage(error) };
  }

  revalidatePath(`/cines/${slug}`);
  revalidatePath("/cines");
  redirect(`/cines/${slug}?guardado=1`);
}

export async function deleteCinemaReview(formData: FormData) {
  const id = Number(formData.get("reviewId"));
  const slug = String(formData.get("slug") ?? "");
  const viewer = await requireViewer();
  const supabase = await getSupabase();
  await supabase.from("cinema_reviews").delete().eq("id", id).eq("user_id", viewer.id);
  revalidatePath(`/cines/${slug}`);
  redirect(`/cines/${slug}?borrado=1`);
}
