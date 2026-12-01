import "server-only";
import { getSupabase } from "@/lib/supabase/server";
import { publicEnv } from "@/lib/env";

export const REVIEW_SORTS = {
  recent: "Más recientes",
  top: "Mejor valoradas por los lectores",
  helpful: "Más útiles",
  high: "Puntuación más alta",
  low: "Puntuación más baja",
} as const;
export type ReviewSort = keyof typeof REVIEW_SORTS;

export function parseReviewSort(value: string | undefined): ReviewSort {
  return value && value in REVIEW_SORTS ? (value as ReviewSort) : "recent";
}

export const REVIEWS_PAGE_SIZE = 10;

export type ReviewFeedItem = {
  id: number;
  movie_id: number;
  user_id: string;
  title: string;
  body: string;
  has_spoilers: boolean;
  status: string;
  helpful_count: number;
  not_helpful_count: number;
  comment_count: number;
  created_at: string;
  updated_at: string;
  overall: number | null;
  username: string;
  display_name: string | null;
  avatar_url: string | null;
  movie_title: string;
  poster_path: string | null;
  release_date: string | null;
  movie_is_demo: boolean;
};

function normalize(rows: Record<string, unknown>[]): ReviewFeedItem[] {
  return rows.map((r) => ({ ...(r as ReviewFeedItem), overall: r.overall === null ? null : Number(r.overall) }));
}

export async function getMovieReviews(movieId: number, sort: ReviewSort, page: number) {
  const supabase = await getSupabase();
  let q = supabase
    .from("review_feed")
    .select("*", { count: "exact" })
    .eq("movie_id", movieId)
    .eq("status", "published");
  switch (sort) {
    case "top":
      q = q.order("reader_score", { ascending: false }).order("helpful_count", { ascending: false });
      break;
    case "helpful":
      q = q.order("helpful_count", { ascending: false });
      break;
    case "high":
      q = q.order("overall", { ascending: false, nullsFirst: false });
      break;
    case "low":
      q = q.order("overall", { ascending: true, nullsFirst: false });
      break;
  }
  q = q.order("created_at", { ascending: false });
  const from = (page - 1) * REVIEWS_PAGE_SIZE;
  const { data, count } = await q.range(from, from + REVIEWS_PAGE_SIZE - 1);
  return { reviews: normalize(data ?? []), total: count ?? 0 };
}

export async function getLatestReviews(limit = 8, offset = 0) {
  const supabase = await getSupabase();
  let q = supabase
    .from("review_feed")
    .select("*", { count: "exact" })
    .eq("status", "published")
    .order("created_at", { ascending: false });
  if (!publicEnv.showDemo) q = q.eq("movie_is_demo", false);
  const { data, count } = await q.range(offset, offset + limit - 1);
  return { reviews: normalize(data ?? []), total: count ?? 0 };
}

export async function getReview(id: number) {
  const supabase = await getSupabase();
  const { data } = await supabase.from("review_feed").select("*").eq("id", id).maybeSingle();
  return data ? normalize([data])[0] : null;
}

export async function getReviewComments(reviewId: number) {
  const supabase = await getSupabase();
  const { data } = await supabase
    .from("review_comments")
    .select("id, body, status, created_at, updated_at, user_id, profiles(username, display_name, avatar_url)")
    .eq("review_id", reviewId)
    .order("created_at");
  return data ?? [];
}

export async function getViewerVotes(reviewIds: number[], userId: string | undefined) {
  if (!userId || !reviewIds.length) return new Map<number, boolean>();
  const supabase = await getSupabase();
  const { data } = await supabase
    .from("review_votes")
    .select("review_id, is_helpful")
    .eq("user_id", userId)
    .in("review_id", reviewIds);
  return new Map((data ?? []).map((v) => [v.review_id, v.is_helpful]));
}
