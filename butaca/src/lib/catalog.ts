import "server-only";
import { getAdminClient } from "@/lib/supabase/admin";
import { getGenres, getMovieDetails, getMovieList, type ListKind } from "@/lib/tmdb/api";
import { mapCredits, mapMovieDetails, mapMovieSummary, slugify } from "@/lib/tmdb/mappers";
import type { TmdbMovieSummary } from "@/lib/tmdb/types";
import { publicEnv } from "@/lib/env";

export const DETAILS_MAX_AGE_MS = 1000 * 60 * 60 * 24 * 7; // una semana

// Importa (o actualiza) una película completa desde TMDB. Devuelve el id interno.
// El upsert por tmdb_id garantiza que no haya duplicados.
export async function importMovieFromTmdb(tmdbId: number): Promise<number> {
  const admin = getAdminClient();
  const details = await getMovieDetails(tmdbId);
  if ((details as { adult?: boolean }).adult) throw new Error("Contenido no admitido");

  const row = mapMovieDetails(details, publicEnv.region);
  const { data: movie, error } = await admin
    .from("movies")
    .upsert(row, { onConflict: "tmdb_id" })
    .select("id")
    .single();
  if (error || !movie) throw new Error(`No se pudo guardar la película: ${error?.message}`);

  if (details.genres.length) {
    await admin
      .from("genres")
      .upsert(details.genres.map((g) => ({ id: g.id, name: g.name, slug: slugify(g.name) || `genero-${g.id}` })), {
        onConflict: "id",
      });
    await admin.from("movie_genres").delete().eq("movie_id", movie.id);
    await admin.from("movie_genres").insert(details.genres.map((g) => ({ movie_id: movie.id, genre_id: g.id })));
  }

  const credits = mapCredits(details.credits);
  if (credits.people.length) {
    const { error: peopleError } = await admin
      .from("people")
      .upsert(credits.people.map((p) => ({ ...p, updated_at: new Date().toISOString() })), { onConflict: "id" });
    if (peopleError) throw new Error(`No se pudo guardar el reparto: ${peopleError.message}`);
    await admin.from("movie_credits").delete().eq("movie_id", movie.id);
    const { error: creditsError } = await admin
      .from("movie_credits")
      .insert([...credits.cast, ...credits.crew].map((c) => ({ ...c, movie_id: movie.id })));
    if (creditsError) throw new Error(`No se pudieron guardar los créditos: ${creditsError.message}`);
  }
  return movie.id;
}

// Guarda resúmenes de un listado sin pisar los campos de detalle ya importados.
async function upsertSummaries(items: TmdbMovieSummary[]) {
  const admin = getAdminClient();
  const unique = [...new Map(items.filter((m) => !m.adult).map((m) => [m.id, m])).values()];
  if (!unique.length) return new Map<number, number>();
  const { data, error } = await admin
    .from("movies")
    .upsert(unique.map(mapMovieSummary), { onConflict: "tmdb_id" })
    .select("id, tmdb_id");
  if (error) throw new Error(`No se pudieron guardar los listados: ${error.message}`);
  const ids = new Map<number, number>((data ?? []).map((r) => [r.tmdb_id as number, r.id]));

  // Géneros básicos para películas todavía sin detalle
  const genreRows = unique.flatMap((m) =>
    m.genre_ids.map((g) => ({ movie_id: ids.get(m.id)!, genre_id: g })),
  );
  if (genreRows.length) {
    await admin.from("movie_genres").upsert(genreRows, { onConflict: "movie_id,genre_id", ignoreDuplicates: true });
  }
  return ids;
}

async function logRun(job: string, provider: "tmdb" | "wikidata" = "tmdb") {
  const admin = getAdminClient();
  const { data } = await admin.from("sync_runs").insert({ provider, job }).select("id").single();
  const id = data?.id;
  return async (status: "success" | "partial" | "error", items: number, error?: string, details?: object) => {
    if (!id) return;
    await admin
      .from("sync_runs")
      .update({
        status,
        items_processed: items,
        error_message: error ?? null,
        details: (details ?? {}) as never,
        finished_at: new Date().toISOString(),
      })
      .eq("id", id);
  };
}

async function mapLimit<T>(items: T[], limit: number, fn: (item: T) => Promise<void>) {
  const queue = [...items];
  await Promise.all(
    Array.from({ length: Math.min(limit, queue.length) }, async () => {
      while (queue.length) await fn(queue.shift()!);
    }),
  );
}

export type SyncReport = { job: string; status: "success" | "partial" | "error"; items: number; errors: string[] };

// Sincroniza cartelera, próximos estrenos y populares para la región configurada,
// y completa el detalle de las películas que lo necesiten (máximo `detailLimit` por ejecución).
export async function syncListings({ pages = 3, detailLimit = 40 } = {}): Promise<SyncReport> {
  const finish = await logRun("listings");
  const admin = getAdminClient();
  const errors: string[] = [];
  let items = 0;

  try {
    const { genres } = await getGenres();
    await admin
      .from("genres")
      .upsert(genres.map((g) => ({ id: g.id, name: g.name, slug: slugify(g.name) || `genero-${g.id}` })), {
        onConflict: "id",
      });
  } catch (e) {
    errors.push(`géneros: ${(e as Error).message}`);
  }

  const kinds: ListKind[] = ["now_playing", "upcoming", "popular"];
  const today = new Date().toISOString().slice(0, 10);

  for (const kind of kinds) {
    try {
      const results: TmdbMovieSummary[] = [];
      const maxPages = kind === "popular" ? 1 : pages;
      for (let page = 1; page <= maxPages; page++) {
        const res = await getMovieList(kind, page);
        results.push(...res.results);
        if (page >= res.total_pages) break;
      }
      // TMDB incluye en "upcoming" títulos ya estrenados: se filtran por fecha.
      const filtered = kind === "upcoming" ? results.filter((m) => m.release_date >= today) : results;
      const ids = await upsertSummaries(filtered);
      const seen = new Set<number>();
      const entries = filtered
        .map((m) => ids.get(m.id))
        .filter((id): id is number => typeof id === "number" && !seen.has(id) && Boolean(seen.add(id)))
        .map((movie_id, i) => ({
          kind,
          region: publicEnv.region,
          movie_id,
          position: i + 1,
          synced_at: new Date().toISOString(),
        }));
      await admin.from("movie_list_entries").delete().eq("kind", kind).eq("region", publicEnv.region);
      if (entries.length) {
        const { error } = await admin.from("movie_list_entries").insert(entries);
        if (error) throw new Error(error.message);
      }
      items += entries.length;
    } catch (e) {
      errors.push(`${kind}: ${(e as Error).message}`);
    }
  }

  // Detalle (duración, reparto, tráiler, fecha en España) de las que estén incompletas o caducadas
  const staleBefore = new Date(Date.now() - DETAILS_MAX_AGE_MS).toISOString();
  const { data: stale } = await admin
    .from("movies")
    .select("tmdb_id, movie_list_entries!inner(kind)")
    .eq("source", "tmdb")
    .or(`details_synced_at.is.null,details_synced_at.lt.${staleBefore}`)
    .limit(detailLimit);
  const tmdbIds = [...new Set((stale ?? []).map((m) => m.tmdb_id).filter((v): v is number => v !== null))];
  await mapLimit(tmdbIds, 4, async (id) => {
    try {
      await importMovieFromTmdb(id);
      items++;
    } catch (e) {
      errors.push(`detalle ${id}: ${(e as Error).message}`);
    }
  });

  const status = errors.length === 0 ? "success" : items > 0 ? "partial" : "error";
  await finish(status, items, errors.slice(0, 20).join("\n") || undefined, { detailed: tmdbIds.length });
  return { job: "listings", status, items, errors };
}

// Devuelve el id interno de una película de TMDB, importándola si aún no existe.
export async function ensureMovieByTmdbId(tmdbId: number): Promise<number> {
  const admin = getAdminClient();
  const { data } = await admin
    .from("movies")
    .select("id, details_synced_at")
    .eq("tmdb_id", tmdbId)
    .maybeSingle();
  if (data?.details_synced_at) return data.id;
  return importMovieFromTmdb(tmdbId);
}

// Sincronización automática cuando el catálogo está vacío o la última sincronización es antigua.
// Evita que el dueño de la web tenga que lanzarla a mano tras publicar. Se ejecuta en segundo plano
// (after) y como mucho una vez cada 30 minutos aunque falle.
const AUTO_SYNC_MIN_GAP_MS = 30 * 60 * 1000;
const AUTO_SYNC_MAX_AGE_MS = 26 * 60 * 60 * 1000;

export async function shouldAutoSync(): Promise<boolean> {
  const admin = getAdminClient();
  const { data } = await admin
    .from("sync_runs")
    .select("started_at, status")
    .eq("provider", "tmdb")
    .eq("job", "listings")
    .order("started_at", { ascending: false })
    .limit(10);
  const last = data?.[0];
  if (last && Date.now() - Date.parse(last.started_at) < AUTO_SYNC_MIN_GAP_MS) return false;
  const lastOk = data?.find((r) => r.status === "success" || r.status === "partial");
  return !lastOk || Date.now() - Date.parse(lastOk.started_at) > AUTO_SYNC_MAX_AGE_MS;
}
