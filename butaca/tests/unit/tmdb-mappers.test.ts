import { describe, expect, it } from "vitest";
import { mapCredits, mapMovieDetails, pickRegionalRelease, pickTrailer, slugify } from "@/lib/tmdb/mappers";
import type { TmdbMovieDetails } from "@/lib/tmdb/types";

const details: TmdbMovieDetails = {
  id: 42, title: "Título ES", original_title: "Original", overview: "Sinopsis", poster_path: "/p.jpg", backdrop_path: null,
  release_date: "2025-03-01", original_language: "en", popularity: 12.5, vote_average: 7.4, vote_count: 900,
  imdb_id: "tt123", tagline: "", runtime: 0, status: "Released", genres: [{ id: 18, name: "Drama" }],
  origin_country: ["US"], production_countries: [{ iso_3166_1: "GB", name: "UK" }],
  spoken_languages: [{ iso_639_1: "en", name: "English", english_name: "English" }],
  production_companies: [{ id: 1, name: "Estudio", logo_path: null, origin_country: "US" }],
  release_dates: { results: [
    { iso_3166_1: "US", release_dates: [{ certification: "R", release_date: "2025-03-01T00:00:00Z", type: 3 }] },
    { iso_3166_1: "ES", release_dates: [
      { certification: "", release_date: "2025-02-10T00:00:00Z", type: 1 },
      { certification: "16", release_date: "2025-04-04T00:00:00Z", type: 3 },
    ] },
  ] },
  external_ids: { imdb_id: "tt123", wikidata_id: "Q999" },
  videos: { results: [
    { key: "teaser", site: "YouTube", type: "Teaser", official: true, iso_639_1: "es", published_at: "2024-01-01", name: "t" },
    { key: "en-trailer", site: "YouTube", type: "Trailer", official: true, iso_639_1: "en", published_at: "2024-02-01", name: "t" },
    { key: "es-trailer", site: "YouTube", type: "Trailer", official: true, iso_639_1: "es", published_at: "2024-01-15", name: "t" },
    { key: "clip", site: "YouTube", type: "Clip", official: true, iso_639_1: "es", published_at: "2024-03-01", name: "t" },
  ] },
};

describe("mapeo de TMDB", () => {
  it("toma la fecha de estreno en cines de España y su calificación, no el estreno mundial", () => {
    expect(pickRegionalRelease(details, "ES")).toEqual({ releaseDate: "2025-04-04", certification: "16" });
    expect(pickRegionalRelease(details, "FR")).toEqual({ releaseDate: null, certification: null });
  });

  it("elige el tráiler oficial en español", () => {
    expect(pickTrailer(details.videos!.results)).toEqual({ key: "es-trailer", site: "YouTube" });
    expect(pickTrailer([])).toBeNull();
  });

  it("no inventa duración cuando TMDB devuelve 0 y conserva el id de Wikidata", () => {
    const row = mapMovieDetails(details, "ES");
    expect(row.runtime).toBeNull();
    expect(row.tagline).toBeNull();
    expect(row.wikidata_id).toBe("Q999");
    expect(row.origin_countries).toEqual(["US"]);
    expect(row.release_date_es).toBe("2025-04-04");
    expect(row.tmdb_vote_average).toBe(7.4);
  });

  it("filtra el equipo técnico relevante, ordena el reparto y elimina duplicados", () => {
    const credits = mapCredits({
      cast: [
        { id: 2, name: "B", character: "Y", order: 1, profile_path: null },
        { id: 1, name: "A", character: "X", order: 0, profile_path: null },
      ],
      crew: [
        { id: 3, name: "D", job: "Director", department: "Directing", profile_path: null },
        { id: 3, name: "D", job: "Director", department: "Directing", profile_path: null },
        { id: 3, name: "D", job: "Screenplay", department: "Writing", profile_path: null },
        { id: 4, name: "Catering", job: "Caterer", department: "Crew", profile_path: null },
      ],
    });
    expect(credits.cast.map((c) => c.person_id)).toEqual([1, 2]);
    expect(credits.crew.map((c) => c.job)).toEqual(["Director", "Screenplay"]);
    expect(credits.people.map((p) => p.id).sort()).toEqual([1, 2, 3]);
  });

  it("genera slugs sin acentos", () => {
    expect(slugify("Ciencia ficción")).toBe("ciencia-ficcion");
    expect(slugify("  Cines Ñ & Co. Málaga ")).toBe("cines-n-co-malaga");
  });
});
