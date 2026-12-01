import { describe, expect, it } from "vitest";
import { bayesianScore, formatRuntime, formatScore, wilsonLowerBound } from "@/lib/format";

describe("rankings", () => {
  it("una sola nota de 10 no supera a cientos de votos de 8,5", () => {
    const C = 6.8;
    const m = 10;
    expect(bayesianScore(1, 10, C, m)).toBeLessThan(bayesianScore(300, 8.5, C, m));
    expect(bayesianScore(300, 8.5, C, m)).toBeCloseTo(8.445, 2);
  });

  it("Wilson penaliza las proporciones con pocas respuestas", () => {
    expect(wilsonLowerBound(2, 2)).toBeLessThan(wilsonLowerBound(90, 100));
    expect(wilsonLowerBound(0, 0)).toBe(0);
  });

  it("formatea en español", () => {
    expect(formatScore(7.25)).toBe("7,3");
    expect(formatScore(null)).toBe("–");
    expect(formatRuntime(134)).toBe("2 h 14 min");
    expect(formatRuntime(0)).toBeNull();
  });
});
