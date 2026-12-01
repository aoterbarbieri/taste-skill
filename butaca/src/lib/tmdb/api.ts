import "server-only";
import { tmdbFetch } from "./client";
import type { TmdbGenre, TmdbMovieDetails, TmdbMovieSummary, TmdbPaged, TmdbPersonSummary } from "./types";
import { publicEnv } from "@/lib/env";

const LANG = "es-ES";

export type ListKind = "now_playing" | "upcoming" | "popular";

export function getMovieList(kind: ListKind, page = 1, region = publicEnv.region) {
  return tmdbFetch<TmdbPaged<TmdbMovieSummary>>(
    `/movie/${kind}`,
    { language: LANG, region, page },
    { revalidate: 60 * 60 * 3, tags: [`tmdb-list-${kind}`] },
  );
}

export function getMovieDetails(tmdbId: number) {
  return tmdbFetch<TmdbMovieDetails>(
    `/movie/${tmdbId}`,
    {
      language: LANG,
      append_to_response: "credits,videos,release_dates,external_ids",
      include_video_language: "es,en,null",
    },
    { revalidate: 60 * 60 * 12, tags: [`tmdb-movie-${tmdbId}`] },
  );
}

export function getGenres() {
  return tmdbFetch<{ genres: TmdbGenre[] }>("/genre/movie/list", { language: LANG }, { revalidate: 60 * 60 * 24 * 7 });
}

export function searchMovies(query: string, page = 1) {
  return tmdbFetch<TmdbPaged<TmdbMovieSummary>>(
    "/search/movie",
    { query, language: LANG, page, include_adult: false, region: publicEnv.region },
    { revalidate: 60 * 60 },
  );
}

export function searchPeople(query: string, page = 1) {
  return tmdbFetch<TmdbPaged<TmdbPersonSummary>>(
    "/search/person",
    { query, language: LANG, page, include_adult: false },
    { revalidate: 60 * 60 },
  );
}

export type TmdbPersonDetails = {
  id: number;
  name: string;
  biography: string;
  birthday: string | null;
  deathday: string | null;
  place_of_birth: string | null;
  profile_path: string | null;
  known_for_department: string;
  movie_credits?: {
    cast: (TmdbMovieSummary & { character: string })[];
    crew: (TmdbMovieSummary & { job: string; department: string })[];
  };
};

export function getPerson(personId: number) {
  return tmdbFetch<TmdbPersonDetails>(
    `/person/${personId}`,
    { language: LANG, append_to_response: "movie_credits" },
    { revalidate: 60 * 60 * 24 },
  );
}
