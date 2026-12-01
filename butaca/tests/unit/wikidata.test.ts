import { describe, expect, it } from "vitest";
import { buildAwardsQuery, classifyAward, parseAwardsResponse } from "@/lib/awards/wikidata";

const b = (award: string, en: string, result: string, time?: string, es?: string, nominees?: string) => ({
  film: { type: "uri", value: "http://www.wikidata.org/entity/Q100" },
  award: { type: "uri", value: `http://www.wikidata.org/entity/${award}` },
  awardLabelEn: { type: "literal", value: en },
  ...(es ? { awardLabelEs: { type: "literal", value: es } } : {}),
  result: { type: "literal", value: result },
  ...(time ? { time: { type: "literal", value: time } } : {}),
  stmt: { type: "uri", value: `http://www.wikidata.org/entity/statement/Q100-${award}-${result}` },
  ...(nominees ? { nominees: { type: "literal", value: nominees } } : {}),
});

describe("premios desde Wikidata", () => {
  it("clasifica por organismo", () => {
    expect(classifyAward("Academy Award for Best Picture")).toBe("oscar");
    expect(classifyAward("Golden Globe Award for Best Motion Picture – Drama")).toBe("globos-de-oro");
    expect(classifyAward("BAFTA Award for Best Film")).toBe("bafta");
    expect(classifyAward("Goya Award for Best Film")).toBe("goya");
    expect(classifyAward("Palme d'Or")).toBe("cannes");
    expect(classifyAward("Golden Lion")).toBe("venecia");
    expect(classifyAward("Saturn Award for Best Film")).toBeNull();
  });

  it("una victoria prevalece sobre la nominación del mismo premio y año; sin año no se importa", () => {
    const { awards, skipped } = parseAwardsResponse({
      results: {
        bindings: [
          b("Q1", "Academy Award for Best Picture", "nominated", "2024-03-10T00:00:00Z", "Óscar a la mejor película", "Productora X"),
          b("Q1", "Academy Award for Best Picture", "won", "2024-03-10T00:00:00Z", "Óscar a la mejor película"),
          b("Q2", "Academy Award for Best Director", "nominated", "2024-03-10T00:00:00Z"),
          b("Q3", "Goya Award for Best Film", "won"),
          b("Q4", "Some Local Prize", "won", "2024-01-01T00:00:00Z"),
        ],
      },
    });
    expect(skipped).toBe(2);
    expect(awards).toHaveLength(2);
    const picture = awards.find((a) => a.categoryWikidataId === "Q1")!;
    expect(picture.result).toBe("won");
    expect(picture.category).toBe("Óscar a la mejor película");
    expect(picture.nominees).toBe("Productora X");
    expect(picture.sourceUrl).toBe("https://www.wikidata.org/wiki/Q100");
    expect(awards.find((a) => a.categoryWikidataId === "Q2")!.category).toBe("Academy Award for Best Director");
  });

  it("construye la consulta por id de TMDB o de Wikidata sin inyección", () => {
    expect(buildAwardsQuery({ tmdbId: 603 })).toContain('wdt:P4947 "603"');
    expect(buildAwardsQuery({ wikidataId: "Q83495" })).toContain("BIND(wd:Q83495 AS ?film)");
    expect(buildAwardsQuery({ wikidataId: 'Q1" } DROP', tmdbId: 7 })).toContain('wdt:P4947 "7"');
  });
});
