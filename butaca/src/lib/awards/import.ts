import "server-only";
import { getAdminClient } from "@/lib/supabase/admin";
import { fetchAwardsFromWikidata, type ParsedAward } from "./wikidata";

export const AWARDS_MAX_AGE_MS = 1000 * 60 * 60 * 24 * 30;

async function categoryId(bodyId: number, award: Pick<ParsedAward, "category" | "categoryWikidataId">) {
  const admin = getAdminClient();
  const byWikidata = award.categoryWikidataId
    ? await admin.from("award_categories").select("id").eq("wikidata_id", award.categoryWikidataId).maybeSingle()
    : { data: null };
  if (byWikidata.data) return byWikidata.data.id;
  const { data, error } = await admin
    .from("award_categories")
    .upsert(
      { body_id: bodyId, name: award.category, wikidata_id: award.categoryWikidataId || null },
      { onConflict: "body_id,name" },
    )
    .select("id")
    .single();
  if (error || !data) throw new Error(`Categoría de premio: ${error?.message}`);
  return data.id;
}

// Sustituye las nominaciones de origen Wikidata de una película por las actuales.
// Las importadas manualmente (con su propia fuente) no se tocan.
export async function importAwardsForMovie(movie: { id: number; tmdb_id: number | null; wikidata_id: string | null }) {
  const admin = getAdminClient();
  const { data: run } = await admin
    .from("sync_runs")
    .insert({ provider: "wikidata", job: `awards:${movie.id}` })
    .select("id")
    .single();
  try {
    const { awards, skipped } = await fetchAwardsFromWikidata({ tmdbId: movie.tmdb_id, wikidataId: movie.wikidata_id });
    const { data: bodies } = await admin.from("award_bodies").select("id, slug");
    const bodyIds = new Map((bodies ?? []).map((b) => [b.slug, b.id]));

    const rows = [];
    for (const a of awards) {
      const bodyId = bodyIds.get(a.body);
      if (!bodyId) continue;
      rows.push({
        body_id: bodyId,
        category_id: await categoryId(bodyId, a),
        movie_id: movie.id,
        year: a.year,
        result: a.result,
        nominees: a.nominees,
        source: "wikidata" as const,
        source_url: a.sourceUrl,
        source_ref: a.sourceRef,
        retrieved_at: new Date().toISOString(),
      });
    }
    await admin.from("award_nominations").delete().eq("movie_id", movie.id).eq("source", "wikidata");
    if (rows.length) {
      const { error } = await admin
        .from("award_nominations")
        .upsert(rows, { onConflict: "movie_id,category_id,year", ignoreDuplicates: true });
      if (error) throw new Error(error.message);
    }
    const wikidataId = awards[0]?.filmWikidataId;
    await admin
      .from("movies")
      .update({ awards_synced_at: new Date().toISOString(), ...(wikidataId && !movie.wikidata_id ? { wikidata_id: wikidataId } : {}) })
      .eq("id", movie.id);
    if (run) {
      await admin
        .from("sync_runs")
        .update({ status: "success", items_processed: rows.length, details: { skipped }, finished_at: new Date().toISOString() })
        .eq("id", run.id);
    }
    return { imported: rows.length, skipped };
  } catch (e) {
    if (run) {
      await admin
        .from("sync_runs")
        .update({ status: "error", error_message: (e as Error).message, finished_at: new Date().toISOString() })
        .eq("id", run.id);
    }
    throw e;
  }
}
