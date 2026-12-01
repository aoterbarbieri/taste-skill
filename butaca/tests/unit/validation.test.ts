import { describe, expect, it } from "vitest";
import { cinemaReviewSchema, movieRatingSchema, signUpSchema } from "@/lib/validation";

describe("validación", () => {
  it("acepta medios puntos y rechaza valores fuera de rango", () => {
    const base = { movieId: "3", scores: { acting: "8.5", music: "" } };
    expect(movieRatingSchema.safeParse({ ...base, overall: "7.5" }).success).toBe(true);
    expect(movieRatingSchema.safeParse({ ...base, overall: "7.3" }).success).toBe(false);
    expect(movieRatingSchema.safeParse({ ...base, overall: "11" }).success).toBe(false);
    // Sin puntuación general no se puede guardar (un campo vacío no equivale a 0)
    expect(movieRatingSchema.safeParse({ ...base, overall: "" }).success).toBe(false);
    expect(movieRatingSchema.safeParse({ ...base, overall: "0" }).success).toBe(true);
    const ok = movieRatingSchema.parse({ ...base, overall: "10", liked: "yes", worthCinema: "no", lengthFit: "" });
    expect(ok.scores.acting).toBe(8.5);
    expect(ok.scores.music).toBeNull();
    expect(ok.liked).toBe(true);
    expect(ok.worthCinema).toBe(false);
    expect(ok.wouldRewatch).toBeNull();
    expect(ok.lengthFit).toBeNull();
  });

  it("una visita exige fecha y no puede ser futura", () => {
    const base = { cinemaId: "1", overall: "8", scores: {} };
    expect(cinemaReviewSchema.safeParse({ ...base, kind: "establishment" }).success).toBe(true);
    expect(cinemaReviewSchema.safeParse({ ...base, kind: "session" }).success).toBe(false);
    expect(cinemaReviewSchema.safeParse({ ...base, kind: "session", visitDate: "2999-01-01" }).success).toBe(false);
    expect(cinemaReviewSchema.safeParse({ ...base, kind: "session", visitDate: "2024-05-01" }).success).toBe(true);
  });

  it("el registro rechaza bots (campo trampa) y nombres no válidos", () => {
    const ok = { email: "a@b.es", password: "1234567890", username: "cine_fan", acceptTerms: "on" };
    expect(signUpSchema.safeParse(ok).success).toBe(true);
    expect(signUpSchema.safeParse({ ...ok, website: "spam" }).success).toBe(false);
    expect(signUpSchema.safeParse({ ...ok, username: "cinéfilo" }).success).toBe(false);
    expect(signUpSchema.safeParse({ ...ok, acceptTerms: undefined }).success).toBe(false);
  });
});
