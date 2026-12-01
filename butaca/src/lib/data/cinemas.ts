import "server-only";
import { getSupabase } from "@/lib/supabase/server";
import { publicEnv } from "@/lib/env";

export async function listCinemas({ city, q, page = 1, pageSize = 24 }: { city?: string; q?: string; page?: number; pageSize?: number }) {
  const supabase = await getSupabase();
  let query = supabase
    .from("cinemas")
    .select("id, slug, name, chain, address, city, province, screens_count, technologies, is_demo, photos", { count: "exact" })
    .order("city")
    .order("name");
  if (!publicEnv.showDemo) query = query.eq("is_demo", false);
  if (city) query = query.ilike("city", city);
  if (q) query = query.ilike("name", `%${q.replace(/[%_]/g, "")}%`);
  const from = (page - 1) * pageSize;
  const { data, count } = await query.range(from, from + pageSize - 1);
  const cinemas = data ?? [];
  const { data: stats } = cinemas.length
    ? await supabase
        .from("cinema_rating_stats")
        .select("*")
        .in(
          "cinema_id",
          cinemas.map((c) => c.id),
        )
    : { data: [] };
  const byId = new Map((stats ?? []).map((s) => [s.cinema_id, s]));
  return { cinemas: cinemas.map((c) => ({ ...c, stats: byId.get(c.id) ?? null })), total: count ?? 0 };
}

export async function getCinemaCities() {
  const supabase = await getSupabase();
  let query = supabase.from("cinemas").select("city");
  if (!publicEnv.showDemo) query = query.eq("is_demo", false);
  const { data } = await query.limit(5000);
  return [...new Set((data ?? []).map((c) => c.city))].sort((a, b) => a.localeCompare(b, "es"));
}

export async function getCinema(slug: string) {
  const supabase = await getSupabase();
  const { data } = await supabase
    .from("cinemas")
    .select("*, cinema_screens(id, name, seats, technologies, accessibility_notes)")
    .eq("slug", slug)
    .maybeSingle();
  return data;
}

export async function getCinemaStats(cinemaId: number) {
  const supabase = await getSupabase();
  const [overall, categories, screens] = await Promise.all([
    supabase.from("cinema_rating_stats").select("*").eq("cinema_id", cinemaId).maybeSingle(),
    supabase.from("cinema_category_stats").select("*").eq("cinema_id", cinemaId),
    supabase.from("cinema_screen_stats").select("*").eq("cinema_id", cinemaId),
  ]);
  return {
    overall: overall.data,
    categories: categories.data ?? [],
    screens: new Map((screens.data ?? []).map((s) => [s.screen_id!, s])),
  };
}

export async function getCinemaReviews(cinemaId: number, kind: "establishment" | "session", page = 1, pageSize = 10) {
  const supabase = await getSupabase();
  const from = (page - 1) * pageSize;
  const { data, count } = await supabase
    .from("cinema_reviews")
    .select(
      "id, kind, overall, title, body, visit_date, projection_format, created_at, updated_at, user_id, screen_id, cinema_screens(name), movies(id, title), profiles!inner(username, display_name, avatar_url, is_suspended)",
      { count: "exact" },
    )
    .eq("cinema_id", cinemaId)
    .eq("kind", kind)
    .eq("status", "published")
    .eq("profiles.is_suspended", false)
    .order("created_at", { ascending: false })
    .range(from, from + pageSize - 1);
  return { reviews: data ?? [], total: count ?? 0 };
}

export async function getCinemaRanking(category: string | null = null, limit = 20) {
  const supabase = await getSupabase();
  const { data, error } = await supabase.rpc("cinema_ranking", {
    p_category: category ?? undefined,
    p_limit: limit,
    p_min_votes: 2,
  });
  if (error) throw new Error(error.message);
  const rows = data ?? [];
  if (!rows.length) return [];
  let q = supabase
    .from("cinemas")
    .select("id, slug, name, city, is_demo, technologies")
    .in(
      "id",
      rows.map((r) => r.cinema_id),
    );
  if (!publicEnv.showDemo) q = q.eq("is_demo", false);
  const { data: cinemas } = await q;
  const byId = new Map((cinemas ?? []).map((c) => [c.id, c]));
  return rows
    .map((r) => (byId.get(r.cinema_id) ? { ...byId.get(r.cinema_id)!, votes: r.votes, mean: Number(r.mean), score: Number(r.score) } : null))
    .filter((x) => x !== null);
}
