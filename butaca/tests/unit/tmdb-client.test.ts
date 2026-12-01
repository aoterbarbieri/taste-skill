import { afterEach, describe, expect, it, vi } from "vitest";
import { tmdbFetch, TmdbError, TmdbNotConfiguredError } from "@/lib/tmdb/client";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("cliente TMDB", () => {
  it("falla con un error claro si no hay clave", async () => {
    vi.stubEnv("TMDB_READ_ACCESS_TOKEN", "");
    vi.stubEnv("TMDB_API_KEY", "");
    await expect(tmdbFetch("/movie/1")).rejects.toBeInstanceOf(TmdbNotConfiguredError);
  });

  it("envía el token en cabecera (nunca en la URL) y reintenta ante 429", async () => {
    vi.stubEnv("TMDB_READ_ACCESS_TOKEN", "tok");
    const calls: { url: string; auth: string | null }[] = [];
    const responses = [new Response("{}", { status: 429, headers: { "retry-after": "0" } }), new Response(JSON.stringify({ ok: 1 }), { status: 200 })];
    vi.stubGlobal("fetch", vi.fn(async (url: URL, init: RequestInit) => {
      calls.push({ url: String(url), auth: (init.headers as Record<string, string>).Authorization ?? null });
      return responses.shift()!;
    }));
    await expect(tmdbFetch("/movie/1", { language: "es-ES" })).resolves.toEqual({ ok: 1 });
    expect(calls).toHaveLength(2);
    expect(calls[0].auth).toBe("Bearer tok");
    expect(calls[0].url).not.toContain("tok");
    expect(calls[0].url).toContain("language=es-ES");
  });

  it("no reintenta errores 404", async () => {
    vi.stubEnv("TMDB_READ_ACCESS_TOKEN", "tok");
    const f = vi.fn(async () => new Response(JSON.stringify({ status_message: "not found" }), { status: 404 }));
    vi.stubGlobal("fetch", f);
    const err = await tmdbFetch("/movie/0").catch((e) => e);
    expect(err).toBeInstanceOf(TmdbError);
    expect((err as TmdbError).status).toBe(404);
    expect(f).toHaveBeenCalledTimes(1);
  });
});
