import "server-only";
import { getSupabase } from "@/lib/supabase/server";
import { MOVIE_CARD_SELECT, toMovieCards } from "./movies";

export async function getProfileByUsername(username: string) {
  const supabase = await getSupabase();
  const { data } = await supabase.from("profiles").select("*").eq("username", username).maybeSingle();
  return data;
}

export type ProfileStats = {
  ratings: number;
  reviews: number;
  watched: number;
  watchlist: number;
  favorites: number;
  cinema_reviews: number;
  lists: number;
  followers: number;
  following: number;
  avg_overall: number | null;
  minutes_watched: number;
  distribution: { bucket: number; votes: number }[];
  top_genres: { name: string; count: number; avg: number }[];
};

export async function getProfileStats(userId: string): Promise<ProfileStats> {
  const supabase = await getSupabase();
  const { data } = await supabase.rpc("profile_stats", { p_user: userId });
  return data as unknown as ProfileStats;
}

export async function getUserMovies(userId: string, flag: "watched" | "watchlist" | "favorite", limit = 48) {
  const supabase = await getSupabase();
  const { data } = await supabase
    .from("user_movies")
    .select(`updated_at, movies(${MOVIE_CARD_SELECT})`)
    .eq("user_id", userId)
    .eq(flag, true)
    .order("updated_at", { ascending: false })
    .limit(limit);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return toMovieCards((data ?? []).map((d) => d.movies).filter(Boolean) as any);
}

export async function getUserRatings(userId: string, limit = 48) {
  const supabase = await getSupabase();
  const { data } = await supabase
    .from("movie_ratings")
    .select(`overall, updated_at, movies(${MOVIE_CARD_SELECT})`)
    .eq("user_id", userId)
    .order("updated_at", { ascending: false })
    .limit(limit);
  const rows = data ?? [];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const cards = await toMovieCards(rows.map((r) => r.movies).filter(Boolean) as any);
  const scores = new Map(rows.map((r) => [(r.movies as { id: number } | null)?.id, Number(r.overall)]));
  return cards.map((c) => ({ ...c, userScore: scores.get(c.id) ?? null }));
}

export async function getUserReviews(userId: string, limit = 20) {
  const supabase = await getSupabase();
  const { data } = await supabase
    .from("review_feed")
    .select("*")
    .eq("user_id", userId)
    .eq("status", "published")
    .order("created_at", { ascending: false })
    .limit(limit);
  return (data ?? []).map((r) => ({ ...r, overall: r.overall === null ? null : Number(r.overall) }));
}

export async function getUserLists(userId: string, includePrivate: boolean) {
  const supabase = await getSupabase();
  let q = supabase
    .from("lists")
    .select("id, title, description, is_public, is_ranked, updated_at, list_items(movie_id, position, movies(poster_path, title, is_demo))")
    .eq("user_id", userId)
    .order("updated_at", { ascending: false });
  if (!includePrivate) q = q.eq("is_public", true);
  const { data } = await q;
  return data ?? [];
}

export async function getFollowState(viewerId: string | undefined, targetId: string) {
  if (!viewerId || viewerId === targetId) return false;
  const supabase = await getSupabase();
  const { data } = await supabase
    .from("follows")
    .select("follower_id")
    .eq("follower_id", viewerId)
    .eq("following_id", targetId)
    .maybeSingle();
  return Boolean(data);
}

export async function getFollowList(userId: string, direction: "followers" | "following") {
  const supabase = await getSupabase();
  const column = direction === "followers" ? "following_id" : "follower_id";
  const other = direction === "followers" ? "follower_id" : "following_id";
  const { data } = await supabase.from("follows").select(`${other}`).eq(column, userId).limit(200);
  const ids = (data ?? []).map((r) => (r as Record<string, string>)[other]);
  if (!ids.length) return [];
  const { data: profiles } = await supabase.from("profiles").select("id, username, display_name, avatar_url, bio").in("id", ids);
  return profiles ?? [];
}

export async function getUnreadNotifications(userId: string) {
  const supabase = await getSupabase();
  const { count } = await supabase
    .from("notifications")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .is("read_at", null);
  return count ?? 0;
}
