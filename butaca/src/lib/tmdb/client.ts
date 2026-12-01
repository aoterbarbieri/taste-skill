import "server-only";

// Cliente de TMDB (solo servidor). La clave nunca se expone al navegador.
// Caché: las respuestas se guardan en la caché de datos de Next (revalidate) y, además,
// las películas se persisten en Supabase, que actúa como caché duradera y evita duplicados.

const BASE_URL = "https://api.themoviedb.org/3";

export class TmdbError extends Error {
  constructor(
    message: string,
    public status: number | null,
    public path: string,
  ) {
    super(message);
    this.name = "TmdbError";
  }
}

export class TmdbNotConfiguredError extends TmdbError {
  constructor() {
    super("TMDB no está configurado (falta TMDB_READ_ACCESS_TOKEN o TMDB_API_KEY).", null, "");
    this.name = "TmdbNotConfiguredError";
  }
}

type Params = Record<string, string | number | boolean | undefined>;

export type TmdbFetchOptions = {
  revalidate?: number | false;
  tags?: string[];
  timeoutMs?: number;
  retries?: number;
};

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function tmdbFetch<T>(path: string, params: Params = {}, options: TmdbFetchOptions = {}): Promise<T> {
  const token = process.env.TMDB_READ_ACCESS_TOKEN;
  const apiKey = process.env.TMDB_API_KEY;
  if (!token && !apiKey) throw new TmdbNotConfiguredError();

  const url = new URL(BASE_URL + path);
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== "") url.searchParams.set(k, String(v));
  }
  if (!token && apiKey) url.searchParams.set("api_key", apiKey);

  const headers: HeadersInit = { accept: "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;

  const { revalidate = 60 * 60 * 6, tags, timeoutMs = 8000, retries = 2 } = options;
  let lastError: unknown;

  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const res = await fetch(url, {
        headers,
        signal: AbortSignal.timeout(timeoutMs),
        next: revalidate === false ? undefined : { revalidate, tags: ["tmdb", ...(tags ?? [])] },
        cache: revalidate === false ? "no-store" : undefined,
      });
      if (res.status === 429 || res.status >= 500) {
        const retryAfter = Number(res.headers.get("retry-after"));
        lastError = new TmdbError(`TMDB respondió ${res.status}`, res.status, path);
        if (attempt < retries) {
          await sleep(Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter * 1000 : 400 * 2 ** attempt);
          continue;
        }
        throw lastError;
      }
      if (!res.ok) {
        let detail = "";
        try {
          const body = (await res.json()) as { status_message?: string };
          detail = body.status_message ? `: ${body.status_message}` : "";
        } catch {}
        throw new TmdbError(`TMDB respondió ${res.status}${detail}`, res.status, path);
      }
      return (await res.json()) as T;
    } catch (error) {
      if (error instanceof TmdbError && error.status !== null && error.status < 500 && error.status !== 429) {
        throw error;
      }
      lastError = error;
      if (attempt < retries) {
        await sleep(400 * 2 ** attempt);
        continue;
      }
    }
  }
  if (lastError instanceof TmdbError) throw lastError;
  throw new TmdbError(
    `No se pudo contactar con TMDB (${lastError instanceof Error ? lastError.message : "error de red"})`,
    null,
    path,
  );
}
