// Premios y nominaciones desde Wikidata (licencia CC0, cada declaración enlazable y con referencias).
// No se hace scraping de webs de premios: Wikidata ofrece un endpoint SPARQL público para este uso.
// La película se localiza por su id de TMDB (propiedad P4947) o por su id de Wikidata.

export const WIKIDATA_SPARQL = "https://query.wikidata.org/sparql";

export type AwardBodySlug =
  | "oscar"
  | "globos-de-oro"
  | "bafta"
  | "goya"
  | "cannes"
  | "venecia"
  | "berlinale"
  | "san-sebastian";

// Clasificación por la etiqueta inglesa del premio (estable y verificable en cada ficha de Wikidata).
const BODY_PATTERNS: [AwardBodySlug, RegExp][] = [
  ["oscar", /^Academy Award\b/i],
  ["globos-de-oro", /^Golden Globe\b/i],
  ["bafta", /^(BAFTA|British Academy Film Award)/i],
  ["goya", /^Goya Award\b/i],
  ["cannes", /(Palme d'Or|Cannes|Caméra d'Or|Grand Prix \(Cannes)/i],
  ["venecia", /(Golden Lion|Silver Lion|Volpi Cup|Venice)/i],
  ["berlinale", /(Golden Bear|Silver Bear|Berlin)/i],
  ["san-sebastian", /(Golden Shell|Silver Shell|San Sebasti)/i],
];

export function classifyAward(englishLabel: string): AwardBodySlug | null {
  for (const [slug, re] of BODY_PATTERNS) if (re.test(englishLabel)) return slug;
  return null;
}

export function buildAwardsQuery(ref: { tmdbId?: number | null; wikidataId?: string | null }): string {
  const film =
    ref.wikidataId && /^Q\d+$/.test(ref.wikidataId)
      ? `BIND(wd:${ref.wikidataId} AS ?film)`
      : `?film wdt:P4947 "${Number(ref.tmdbId)}" .`;
  return `SELECT ?film ?award ?awardLabelEn ?awardLabelEs ?result ?time ?stmt
  (GROUP_CONCAT(DISTINCT ?nomineeLabel; separator=", ") AS ?nominees) WHERE {
  ${film}
  { ?film p:P166 ?stmt . ?stmt ps:P166 ?award . BIND("won" AS ?result) }
  UNION
  { ?film p:P1411 ?stmt . ?stmt ps:P1411 ?award . BIND("nominated" AS ?result) }
  OPTIONAL { ?stmt pq:P585 ?time . }
  OPTIONAL { ?stmt pq:P2453 ?nominee . ?nominee rdfs:label ?nomineeLabel . FILTER(LANG(?nomineeLabel) = "en") }
  ?award rdfs:label ?awardLabelEn . FILTER(LANG(?awardLabelEn) = "en")
  OPTIONAL { ?award rdfs:label ?awardLabelEs . FILTER(LANG(?awardLabelEs) = "es") }
}
GROUP BY ?film ?award ?awardLabelEn ?awardLabelEs ?result ?time ?stmt`;
}

type Binding = Record<string, { type: string; value: string } | undefined>;

export type ParsedAward = {
  body: AwardBodySlug;
  category: string;
  categoryWikidataId: string;
  year: number;
  result: "won" | "nominated";
  nominees: string | null;
  sourceUrl: string;
  sourceRef: string;
  filmWikidataId: string;
};

const qid = (uri: string | undefined) => uri?.split("/").pop() ?? "";

export function parseAwardsResponse(json: { results: { bindings: Binding[] } }): {
  awards: ParsedAward[];
  skipped: number;
} {
  const byKey = new Map<string, ParsedAward>();
  let skipped = 0;
  for (const b of json.results.bindings) {
    const labelEn = b.awardLabelEn?.value ?? "";
    const body = classifyAward(labelEn);
    const time = b.time?.value;
    const year = time ? Number(time.slice(0, 4)) : NaN;
    if (!body || !Number.isInteger(year) || year < 1927) {
      skipped++;
      continue;
    }
    const filmId = qid(b.film?.value);
    const categoryId = qid(b.award?.value);
    const award: ParsedAward = {
      body,
      category: b.awardLabelEs?.value || labelEn,
      categoryWikidataId: categoryId,
      year,
      result: b.result?.value === "won" ? "won" : "nominated",
      nominees: b.nominees?.value ? b.nominees.value.slice(0, 500) : null,
      sourceUrl: `https://www.wikidata.org/wiki/${filmId}`,
      sourceRef: (b.stmt?.value ?? "").split("/").pop() ?? "",
      filmWikidataId: filmId,
    };
    // Una victoria suele figurar también como nominación: prevalece "won".
    const key = `${categoryId}:${year}`;
    const prev = byKey.get(key);
    if (!prev || (prev.result === "nominated" && award.result === "won")) {
      byKey.set(key, { ...award, nominees: award.nominees ?? prev?.nominees ?? null });
    } else if (!prev.nominees && award.nominees) {
      prev.nominees = award.nominees;
    }
  }
  return { awards: [...byKey.values()].sort((a, b) => b.year - a.year || a.body.localeCompare(b.body)), skipped };
}

export async function fetchAwardsFromWikidata(ref: { tmdbId?: number | null; wikidataId?: string | null }) {
  const url = new URL(WIKIDATA_SPARQL);
  url.searchParams.set("query", buildAwardsQuery(ref));
  url.searchParams.set("format", "json");
  const site = process.env.NEXT_PUBLIC_SITE_URL ?? "https://example.org";
  const res = await fetch(url, {
    headers: {
      accept: "application/sparql-results+json",
      // Wikidata pide un User-Agent identificable para clientes automáticos.
      "user-agent": `ButacaAwardsSync/1.0 (+${site})`,
    },
    signal: AbortSignal.timeout(15000),
    next: { revalidate: 60 * 60 * 24 },
  });
  if (!res.ok) throw new Error(`Wikidata respondió ${res.status}`);
  return parseAwardsResponse(await res.json());
}
