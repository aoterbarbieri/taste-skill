import "server-only";
import { cache } from "react";
import { getSupabase } from "@/lib/supabase/server";

export const getMovie = cache(async (id: number) => {
  const supabase = await getSupabase();
  const { data } = await supabase
    .from("movies")
    .select("*, movie_genres(genres(id, name, slug))")
    .eq("id", id)
    .maybeSingle();
  return data;
});

export type Movie = NonNullable<Awaited<ReturnType<typeof getMovie>>>;

export async function getCredits(movieId: number) {
  const supabase = await getSupabase();
  const { data } = await supabase
    .from("movie_credits")
    .select("kind, character, job, department, ord, people(id, name, profile_path)")
    .eq("movie_id", movieId)
    .order("ord");
  const rows = (data ?? []).filter((c) => c.people);
  const crewBy = (jobs: string[]) => rows.filter((c) => c.kind === "crew" && jobs.includes(c.job));
  return {
    cast: rows.filter((c) => c.kind === "cast"),
    directors: crewBy(["Director"]),
    writers: crewBy(["Screenplay", "Writer", "Story", "Novel"]),
    music: crewBy(["Original Music Composer"]),
    photography: crewBy(["Director of Photography"]),
    editing: crewBy(["Editor"]),
    producers: crewBy(["Producer"]),
  };
}

export async function getMovieStats(movieId: number) {
  const supabase = await getSupabase();
  const [stats, categories, distribution] = await Promise.all([
    supabase.from("movie_rating_stats").select("*").eq("movie_id", movieId).maybeSingle(),
    supabase.from("movie_category_stats").select("category_key, votes, avg_score").eq("movie_id", movieId),
    supabase.rpc("movie_score_distribution", { p_movie_id: movieId }),
  ]);
  return {
    stats: stats.data,
    categories: new Map((categories.data ?? []).map((c) => [c.category_key!, { votes: c.votes ?? 0, avg: Number(c.avg_score) }])),
    distribution: distribution.data ?? [],
  };
}

export async function getMovieAwards(movieId: number) {
  const supabase = await getSupabase();
  const { data } = await supabase
    .from("award_nominations")
    .select(
      "id, year, result, nominees, source, source_url, retrieved_at, category_id, award_categories(id, name), award_bodies(id, slug, name, short_name, sort)",
    )
    .eq("movie_id", movieId)
    .order("year", { ascending: false });
  const rows = data ?? [];
  if (!rows.length) return { groups: [], others: new Map<number, { title: string; id: number; result: string }[]>() };

  // Otros candidatos registrados en Butaca para la misma categoría y año
  const { data: peers } = await supabase
    .from("award_nominations")
    .select("category_id, year, result, movie_id, movies(id, title)")
    .in("category_id", [...new Set(rows.map((r) => r.category_id))])
    .neq("movie_id", movieId)
    .limit(500);
  const others = new Map<number, { title: string; id: number; result: string }[]>();
  for (const r of rows) {
    const list = (peers ?? [])
      .filter((p) => p.category_id === r.category_id && p.year === r.year && p.movies)
      .map((p) => ({ title: p.movies!.title, id: p.movies!.id, result: p.result }));
    if (list.length) others.set(r.id, list);
  }

  const groups = new Map<string, { body: NonNullable<(typeof rows)[number]["award_bodies"]>; items: typeof rows }>();
  for (const r of rows) {
    if (!r.award_bodies) continue;
    const g = groups.get(r.award_bodies.slug) ?? { body: r.award_bodies, items: [] };
    g.items.push(r);
    groups.set(r.award_bodies.slug, g);
  }
  return { groups: [...groups.values()].sort((a, b) => a.body.sort - b.body.sort), others };
}

export async function getViewerMovieState(movieId: number, userId: string) {
  const supabase = await getSupabase();
  const [rating, review, saved, lists] = await Promise.all([
    supabase.from("movie_ratings").select("*, movie_rating_scores(category_key, score)").eq("movie_id", movieId).eq("user_id", userId).maybeSingle(),
    supabase.from("reviews").select("id, title, body, has_spoilers, status").eq("movie_id", movieId).eq("user_id", userId).maybeSingle(),
    supabase.from("user_movies").select("*").eq("movie_id", movieId).eq("user_id", userId).maybeSingle(),
    supabase.from("lists").select("id, title, list_items(movie_id)").eq("user_id", userId).order("updated_at", { ascending: false }),
  ]);
  return {
    rating: rating.data,
    review: review.data,
    saved: saved.data,
    lists: (lists.data ?? []).map((l) => ({ id: l.id, title: l.title, hasMovie: l.list_items.some((i) => i.movie_id === movieId) })),
  };
}
