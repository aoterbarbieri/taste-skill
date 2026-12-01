// Transformaciones puras de TMDB → filas de la base de datos (probadas en tests unitarios).
import type { TmdbCast, TmdbCrew, TmdbMovieDetails, TmdbMovieSummary, TmdbVideo } from "./types";

export const KEY_CREW_JOBS = new Set([
  "Director",
  "Screenplay",
  "Writer",
  "Story",
  "Novel",
  "Producer",
  "Original Music Composer",
  "Director of Photography",
  "Editor",
]);

export const MAX_CAST = 20;

function dateOrNull(value: string | null | undefined): string | null {
  return value && /^\d{4}-\d{2}-\d{2}/.test(value) ? value.slice(0, 10) : null;
}

// Fecha de estreno en cines y calificación por edades para una región (por defecto España).
export function pickRegionalRelease(details: Pick<TmdbMovieDetails, "release_dates">, region = "ES") {
  const entry = details.release_dates?.results.find((r) => r.iso_3166_1 === region);
  if (!entry) return { releaseDate: null as string | null, certification: null as string | null };
  const theatrical = entry.release_dates
    .filter((d) => d.type === 3 || d.type === 2)
    .sort((a, b) => a.release_date.localeCompare(b.release_date));
  const releaseDate = dateOrNull(theatrical[0]?.release_date ?? entry.release_dates[0]?.release_date);
  const certification =
    entry.release_dates.map((d) => d.certification?.trim()).find((c) => c && c.length > 0) ?? null;
  return { releaseDate, certification };
}

// Tráiler: oficial y de YouTube/Vimeo, preferentemente en español, después en inglés.
export function pickTrailer(videos: TmdbVideo[] | undefined): { key: string; site: "YouTube" | "Vimeo" } | null {
  if (!videos?.length) return null;
  const candidates = videos.filter(
    (v) => (v.site === "YouTube" || v.site === "Vimeo") && (v.type === "Trailer" || v.type === "Teaser"),
  );
  const score = (v: TmdbVideo) =>
    (v.type === "Trailer" ? 8 : 0) + (v.official ? 4 : 0) + (v.iso_639_1 === "es" ? 2 : v.iso_639_1 === "en" ? 1 : 0);
  const best = candidates.sort((a, b) => score(b) - score(a) || b.published_at.localeCompare(a.published_at))[0];
  return best ? { key: best.key, site: best.site as "YouTube" | "Vimeo" } : null;
}

export function mapMovieSummary(m: TmdbMovieSummary) {
  return {
    tmdb_id: m.id,
    title: m.title || m.original_title,
    original_title: m.original_title || m.title,
    overview: m.overview || null,
    poster_path: m.poster_path,
    backdrop_path: m.backdrop_path,
    release_date: dateOrNull(m.release_date),
    original_language: /^[a-z]{2,3}$/.test(m.original_language) ? m.original_language : null,
    tmdb_vote_average: m.vote_count > 0 ? m.vote_average : null,
    tmdb_vote_count: m.vote_count,
    tmdb_popularity: m.popularity,
    source: "tmdb" as const,
    is_demo: false,
  };
}

export function mapMovieDetails(d: TmdbMovieDetails, region = "ES") {
  const { releaseDate, certification } = pickRegionalRelease(d, region);
  const trailer = pickTrailer(d.videos?.results);
  const countries = d.origin_country?.length ? d.origin_country : d.production_countries.map((c) => c.iso_3166_1);
  return {
    ...mapMovieSummary({ ...d, genre_ids: d.genres.map((g) => g.id) }),
    imdb_id: d.imdb_id || d.external_ids?.imdb_id || null,
    wikidata_id: d.external_ids?.wikidata_id || null,
    tagline: d.tagline || null,
    runtime: d.runtime && d.runtime > 0 ? d.runtime : null,
    release_date_es: releaseDate,
    certification_es: certification,
    origin_countries: countries,
    spoken_languages: d.spoken_languages.map((l) => l.iso_639_1),
    production_companies: d.production_companies.map((c) => ({
      id: c.id,
      name: c.name,
      country: c.origin_country || null,
    })),
    trailer_key: trailer?.key ?? null,
    trailer_site: trailer?.site ?? null,
    details_synced_at: new Date().toISOString(),
  };
}

export function mapCredits(credits: { cast: TmdbCast[]; crew: TmdbCrew[] } | undefined) {
  if (!credits) return { people: [], cast: [], crew: [] };
  const cast = [...credits.cast].sort((a, b) => a.order - b.order).slice(0, MAX_CAST);
  const crewSeen = new Set<string>();
  const crew = credits.crew.filter((c) => {
    if (!KEY_CREW_JOBS.has(c.job)) return false;
    const key = `${c.id}:${c.job}`;
    if (crewSeen.has(key)) return false;
    crewSeen.add(key);
    return true;
  });
  const people = new Map<number, { id: number; name: string; profile_path: string | null; known_for_department: string | null }>();
  for (const p of [...cast, ...crew]) {
    if (!people.has(p.id)) {
      people.set(p.id, {
        id: p.id,
        name: p.name,
        profile_path: p.profile_path,
        known_for_department: p.known_for_department ?? null,
      });
    }
  }
  return {
    people: [...people.values()],
    cast: cast.map((c, i) => ({ person_id: c.id, kind: "cast" as const, character: c.character || null, job: "", department: null, ord: i })),
    crew: crew.map((c, i) => ({ person_id: c.id, kind: "crew" as const, character: null, job: c.job, department: c.department, ord: i })),
  };
}

export function slugify(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}
