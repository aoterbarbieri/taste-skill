import "server-only";
import { getSupabase } from "@/lib/supabase/server";
import { publicEnv } from "@/lib/env";

export type MovieCard = {
  id: number;
  tmdbId: number | null;
  title: string;
  originalTitle: string;
  year: number | null;
  releaseDate: string | null;
  releaseDateEs: string | null;
  runtime: number | null;
  posterPath: string | null;
  backdropPath: string | null;
  overview: string | null;
  genres: { id: number; name: string }[];
  isDemo: boolean;
  originalLanguage: string | null;
  tmdbAverage: number | null;
  tmdbVotes: number | null;
  tmdbPopularity: number | null;
  communityAverage: number | null;
  communityVotes: number;
};

export const MOVIE_CARD_SELECT =
  "id, tmdb_id, title, original_title, overview, release_date, release_date_es, runtime, poster_path, backdrop_path, is_demo, original_language, tmdb_vote_average, tmdb_vote_count, tmdb_popularity, movie_genres(genres(id, name))";

type MovieCardRow = {
  id: number;
  tmdb_id: number | null;
  title: string;
  original_title: string;
  overview: string | null;
  release_date: string | null;
  release_date_es: string | null;
  runtime: number | null;
  poster_path: string | null;
  backdrop_path: string | null;
  is_demo: boolean;
  original_language: string | null;
  tmdb_vote_average: number | null;
  tmdb_vote_count: number | null;
  tmdb_popularity: number | null;
  movie_genres: { genres: { id: number; name: string } | null }[];
};

export async function toMovieCards(rows: MovieCardRow[]): Promise<MovieCard[]> {
  if (!rows.length) return [];
  const supabase = await getSupabase();
  const { data: stats } = await supabase
    .from("movie_rating_stats")
    .select("movie_id, ratings_count, avg_overall")
    .in(
      "movie_id",
      rows.map((r) => r.id),
    );
  const byId = new Map((stats ?? []).map((s) => [s.movie_id, s]));
  return rows.map((r) => {
    const s = byId.get(r.id);
    return {
      id: r.id,
      tmdbId: r.tmdb_id,
      title: r.title,
      originalTitle: r.original_title,
      year: Number((r.release_date_es ?? r.release_date ?? "").slice(0, 4)) || null,
      releaseDate: r.release_date,
      releaseDateEs: r.release_date_es,
      runtime: r.runtime,
      posterPath: r.poster_path,
      backdropPath: r.backdrop_path,
      overview: r.overview,
      genres: r.movie_genres.map((g) => g.genres).filter((g): g is { id: number; name: string } => Boolean(g)),
      isDemo: r.is_demo,
      originalLanguage: r.original_language,
      tmdbAverage: r.tmdb_vote_average === null ? null : Number(r.tmdb_vote_average),
      tmdbVotes: r.tmdb_vote_count,
      tmdbPopularity: r.tmdb_popularity === null ? null : Number(r.tmdb_popularity),
      communityAverage: s?.avg_overall === null || s?.avg_overall === undefined ? null : Number(s.avg_overall),
      communityVotes: s?.ratings_count ?? 0,
    };
  });
}

export async function getMovieCardsByIds(ids: number[]): Promise<MovieCard[]> {
  if (!ids.length) return [];
  const supabase = await getSupabase();
  let query = supabase.from("movies").select(MOVIE_CARD_SELECT).in("id", ids);
  if (!publicEnv.showDemo) query = query.eq("is_demo", false);
  const { data } = await query;
  const cards = await toMovieCards((data ?? []) as MovieCardRow[]);
  const order = new Map(ids.map((id, i) => [id, i]));
  return cards.sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0));
}

export type ListKind = "now_playing" | "upcoming" | "popular";

export async function getListedMovies(kind: ListKind, limit = 60): Promise<{ movies: MovieCard[]; syncedAt: string | null }> {
  const supabase = await getSupabase();
  const { data } = await supabase
    .from("movie_list_entries")
    .select("movie_id, position, synced_at")
    .eq("kind", kind)
    .eq("region", publicEnv.region)
    .order("position")
    .limit(200);
  const entries = data ?? [];
  const movies = await getMovieCardsByIds(entries.map((e) => e.movie_id));
  // Si hay datos reales, los de demostración no se mezclan con ellos.
  const hasReal = movies.some((m) => !m.isDemo);
  const filtered = hasReal ? movies.filter((m) => !m.isDemo) : movies;
  const syncedAt = entries.reduce<string | null>((max, e) => (!max || e.synced_at > max ? e.synced_at : max), null);
  return { movies: filtered.slice(0, limit), syncedAt };
}

export type RankingOptions = {
  category?: string | null;
  ratedSince?: string | null;
  releaseYear?: number | null;
  minVotes?: number;
  priorWeight?: number;
  worst?: boolean;
  limit?: number;
  offset?: number;
};

export type RankedMovie = MovieCard & { rankVotes: number; rankMean: number; rankScore: number };

export async function getMovieRanking(opts: RankingOptions = {}) {
  const supabase = await getSupabase();
  const { data, error } = await supabase.rpc("movie_ranking", {
    p_category: opts.category ?? undefined,
    p_rated_since: opts.ratedSince ?? undefined,
    p_release_year: opts.releaseYear ?? undefined,
    p_min_votes: opts.minVotes ?? 3,
    p_prior_weight: opts.priorWeight ?? 10,
    p_worst: opts.worst ?? false,
    p_limit: opts.limit ?? 20,
    p_offset: opts.offset ?? 0,
  });
  if (error) throw new Error(error.message);
  const rows = data ?? [];
  const cards = await getMovieCardsByIds(rows.map((r) => r.movie_id));
  const byId = new Map(cards.map((c) => [c.id, c]));
  const items: RankedMovie[] = rows
    .map((r) => {
      const card = byId.get(r.movie_id);
      return card
        ? { ...card, rankVotes: r.votes, rankMean: Number(r.mean), rankScore: Number(r.score) }
        : null;
    })
    .filter((x): x is RankedMovie => x !== null);
  return { items, total: Number(rows[0]?.total_count ?? 0), globalMean: rows[0] ? Number(rows[0].global_mean) : null };
}

export async function getCinemaWorthiness(limit = 20, offset = 0) {
  const supabase = await getSupabase();
  const { data, error } = await supabase.rpc("movie_cinema_worthiness", { p_min_answers: 3, p_limit: limit, p_offset: offset });
  if (error) throw new Error(error.message);
  const rows = data ?? [];
  const cards = await getMovieCardsByIds(rows.map((r) => r.movie_id));
  const byId = new Map(cards.map((c) => [c.id, c]));
  return {
    items: rows
      .map((r) => (byId.get(r.movie_id) ? { ...byId.get(r.movie_id)!, answers: r.answers, yes: r.yes, share: Number(r.share) } : null))
      .filter((x) => x !== null),
    total: Number(rows[0]?.total_count ?? 0),
  };
}

export async function getActivityMovies(kind: "all" | "reviews" = "all", days = 30, limit = 20, offset = 0) {
  const supabase = await getSupabase();
  const { data, error } = await supabase.rpc("movie_activity", { p_days: days, p_kind: kind, p_limit: limit, p_offset: offset });
  if (error) throw new Error(error.message);
  const rows = data ?? [];
  const cards = await getMovieCardsByIds(rows.map((r) => r.movie_id));
  const byId = new Map(cards.map((c) => [c.id, c]));
  return {
    items: rows
      .map((r) =>
        byId.get(r.movie_id)
          ? { ...byId.get(r.movie_id)!, activity: r.activity, recentRatings: r.ratings, recentReviews: r.reviews, recentSaves: r.saves }
          : null,
      )
      .filter((x) => x !== null),
    total: Number(rows[0]?.total_count ?? 0),
  };
}

// Películas con nominaciones o premios Óscar registrados (fuente verificable obligatoria en la BD)
export async function getOscarMovies(limit = 16) {
  const supabase = await getSupabase();
  const { data } = await supabase
    .from("award_nominations")
    .select("movie_id, year, result, award_bodies!inner(slug)")
    .eq("award_bodies.slug", "oscar")
    .order("year", { ascending: false })
    .limit(400);
  const tally = new Map<number, { wins: number; nominations: number; year: number }>();
  for (const n of data ?? []) {
    const t = tally.get(n.movie_id) ?? { wins: 0, nominations: 0, year: n.year };
    t.nominations++;
    if (n.result === "won") t.wins++;
    t.year = Math.max(t.year, n.year);
    tally.set(n.movie_id, t);
  }
  const ids = [...tally.entries()]
    .sort((a, b) => b[1].year - a[1].year || b[1].nominations - a[1].nominations)
    .slice(0, limit)
    .map(([id]) => id);
  const cards = await getMovieCardsByIds(ids);
  return cards.map((c) => ({ ...c, oscar: tally.get(c.id)! }));
}

export async function getRecommendations(limit = 12) {
  const supabase = await getSupabase();
  const { data, error } = await supabase.rpc("recommend_for_me", { p_limit: limit });
  if (error || !data?.length) return [];
  const cards = await getMovieCardsByIds(data.map((r) => r.movie_id));
  const reasons = new Map(data.map((r) => [r.movie_id, r.reason]));
  return cards.map((c) => ({ ...c, reason: reasons.get(c.id) ?? null }));
}

export async function getSimilarMovies(movieId: number, limit = 12) {
  const supabase = await getSupabase();
  const { data } = await supabase.rpc("similar_movies", { p_movie_id: movieId, p_limit: limit });
  return getMovieCardsByIds((data ?? []).map((r) => r.movie_id));
}

export type CarteleraFilters = {
  genre?: number | null;
  minRuntime?: number | null;
  maxRuntime?: number | null;
  minScore?: number | null;
  language?: string | null;
  from?: string | null;
  to?: string | null;
  nominated?: boolean;
  sort?: "popularity" | "release" | "score" | "title";
};

export async function filterMovies(movies: MovieCard[], f: CarteleraFilters): Promise<MovieCard[]> {
  let out = movies;
  if (f.genre) out = out.filter((m) => m.genres.some((g) => g.id === f.genre));
  if (f.minRuntime) out = out.filter((m) => m.runtime !== null && m.runtime >= f.minRuntime!);
  if (f.maxRuntime) out = out.filter((m) => m.runtime !== null && m.runtime <= f.maxRuntime!);
  if (f.minScore) out = out.filter((m) => m.communityAverage !== null && m.communityAverage >= f.minScore!);
  if (f.language) out = out.filter((m) => m.originalLanguage === f.language);
  if (f.from) out = out.filter((m) => (m.releaseDateEs ?? m.releaseDate ?? "") >= f.from!);
  if (f.to) out = out.filter((m) => (m.releaseDateEs ?? m.releaseDate ?? "9999") <= f.to!);
  if (f.nominated && out.length) {
    const supabase = await getSupabase();
    const { data } = await supabase
      .from("award_nominations")
      .select("movie_id")
      .in(
        "movie_id",
        out.map((m) => m.id),
      );
    const ids = new Set((data ?? []).map((d) => d.movie_id));
    out = out.filter((m) => ids.has(m.id));
  }
  const sorted = [...out];
  switch (f.sort) {
    case "release":
      sorted.sort((a, b) => (b.releaseDateEs ?? b.releaseDate ?? "").localeCompare(a.releaseDateEs ?? a.releaseDate ?? ""));
      break;
    case "score":
      sorted.sort((a, b) => (b.communityAverage ?? -1) - (a.communityAverage ?? -1) || b.communityVotes - a.communityVotes);
      break;
    case "title":
      sorted.sort((a, b) => a.title.localeCompare(b.title, "es"));
      break;
    default:
      break; // orden de popularidad de TMDB (posición en el listado)
  }
  return sorted;
}

export async function getGenres() {
  const supabase = await getSupabase();
  const { data } = await supabase.from("genres").select("id, name, slug").order("name");
  return data ?? [];
}

export async function getRatingCategories(scope: "movie" | "cinema") {
  const supabase = await getSupabase();
  const { data } = await supabase
    .from("rating_categories")
    .select("key, label, description, sort")
    .eq("scope", scope)
    .eq("is_active", true)
    .order("sort");
  return data ?? [];
}
