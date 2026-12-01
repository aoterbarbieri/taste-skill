// Subconjunto tipado de las respuestas de TMDB que usa Butaca.

export type TmdbGenre = { id: number; name: string };

export type TmdbMovieSummary = {
  id: number;
  title: string;
  original_title: string;
  overview: string;
  poster_path: string | null;
  backdrop_path: string | null;
  release_date: string;
  original_language: string;
  genre_ids: number[];
  popularity: number;
  vote_average: number;
  vote_count: number;
  adult?: boolean;
};

export type TmdbPaged<T> = {
  page: number;
  results: T[];
  total_pages: number;
  total_results: number;
  dates?: { minimum: string; maximum: string };
};

export type TmdbCast = {
  id: number;
  name: string;
  character: string;
  order: number;
  profile_path: string | null;
  known_for_department?: string;
};

export type TmdbCrew = {
  id: number;
  name: string;
  job: string;
  department: string;
  profile_path: string | null;
  known_for_department?: string;
};

export type TmdbVideo = {
  key: string;
  site: string;
  type: string;
  official: boolean;
  iso_639_1: string;
  published_at: string;
  name: string;
};

export type TmdbReleaseDate = {
  certification: string;
  release_date: string;
  type: number; // 1 estreno mundial, 2 limitado, 3 cines, 4 digital, 5 físico, 6 TV
  note?: string;
};

export type TmdbMovieDetails = Omit<TmdbMovieSummary, "genre_ids"> & {
  imdb_id: string | null;
  tagline: string | null;
  runtime: number | null;
  status: string;
  genres: TmdbGenre[];
  origin_country?: string[];
  production_countries: { iso_3166_1: string; name: string }[];
  spoken_languages: { iso_639_1: string; name: string; english_name: string }[];
  production_companies: { id: number; name: string; logo_path: string | null; origin_country: string }[];
  credits?: { cast: TmdbCast[]; crew: TmdbCrew[] };
  videos?: { results: TmdbVideo[] };
  release_dates?: { results: { iso_3166_1: string; release_dates: TmdbReleaseDate[] }[] };
  external_ids?: { imdb_id: string | null; wikidata_id: string | null };
};

export type TmdbPersonSummary = {
  id: number;
  name: string;
  profile_path: string | null;
  known_for_department: string;
  popularity: number;
  known_for?: { id: number; title?: string; name?: string; media_type: string }[];
};
