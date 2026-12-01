import type { Metadata } from "next";
import Link from "next/link";
import { getSupabase } from "@/lib/supabase/server";
import { getMovieCardsByIds, type MovieCard } from "@/lib/data/movies";
import { isTmdbConfigured, publicEnv } from "@/lib/env";
import { searchMovies, searchPeople } from "@/lib/tmdb/api";
import { MovieGrid } from "@/components/movie-card";
import { Avatar, PersonPhoto, Poster } from "@/components/poster";
import { Container, DemoBadge, EmptyState, Notice, buttonClass, cx, inputClass } from "@/components/ui";
import type { TmdbMovieSummary, TmdbPersonSummary } from "@/lib/tmdb/types";

export const metadata: Metadata = { title: "Buscar", robots: { index: false } };

const TYPES = [
  ["todo", "Todo"],
  ["peliculas", "Películas"],
  ["personas", "Actores y directores"],
  ["cines", "Cines"],
  ["usuarios", "Usuarios"],
  ["criticas", "Críticas"],
] as const;

export default async function SearchPage({ searchParams }: { searchParams: Promise<{ q?: string; tipo?: string }> }) {
  const sp = await searchParams;
  const q = (sp.q ?? "").trim().slice(0, 100);
  const tipo = TYPES.some(([k]) => k === sp.tipo) ? sp.tipo! : "todo";
  const want = (k: string) => tipo === "todo" || tipo === k;
  const limit = tipo === "todo" ? 12 : 40;

  let movies: MovieCard[] = [];
  let tmdbMovies: TmdbMovieSummary[] = [];
  let people: { id: number; name: string; profile_path: string | null; known_for_department: string | null }[] = [];
  let cinemas: { id: number; slug: string; name: string; city: string; is_demo: boolean }[] = [];
  let users: { id: string; username: string; display_name: string | null; avatar_url: string | null }[] = [];
  let reviews: { id: number; title: string; movie_title: string; username: string; has_spoilers: boolean; body: string }[] = [];
  let tmdbError: string | null = null;

  if (q.length >= 2) {
    const supabase = await getSupabase();
    const [m, p, c, u, r] = await Promise.all([
      want("peliculas") ? supabase.rpc("search_movies", { p_query: q, p_limit: limit }) : null,
      want("personas") ? supabase.rpc("search_people", { p_query: q, p_limit: limit }) : null,
      want("cines") ? supabase.rpc("search_cinemas", { p_query: q, p_limit: limit }) : null,
      want("usuarios") ? supabase.rpc("search_profiles", { p_query: q, p_limit: limit }) : null,
      want("criticas") ? supabase.rpc("search_reviews", { p_query: q, p_limit: limit }) : null,
    ]);
    movies = await getMovieCardsByIds(((m?.data as unknown as number[]) ?? []));
    people = (p?.data ?? []).map((x) => ({ ...x }));
    const cIds = (c?.data as unknown as number[]) ?? [];
    if (cIds.length) {
      let cq = supabase.from("cinemas").select("id, slug, name, city, is_demo").in("id", cIds);
      if (!publicEnv.showDemo) cq = cq.eq("is_demo", false);
      cinemas = (await cq).data ?? [];
    }
    const uIds = (u?.data as unknown as string[]) ?? [];
    if (uIds.length) users = (await supabase.from("profiles").select("id, username, display_name, avatar_url").in("id", uIds)).data ?? [];
    const rIds = (r?.data as unknown as number[]) ?? [];
    if (rIds.length) {
      const { data } = await supabase.from("review_feed").select("id, title, movie_title, username, has_spoilers, body").in("id", rIds);
      reviews = (data ?? []) as typeof reviews;
    }

    // Resultados de TMDB que aún no están en el catálogo
    if (isTmdbConfigured() && (want("peliculas") || want("personas"))) {
      try {
        const [tm, tp] = await Promise.all([
          want("peliculas") ? searchMovies(q) : null,
          want("personas") ? searchPeople(q) : null,
        ]);
        const known = new Set(movies.map((x) => x.tmdbId));
        tmdbMovies = (tm?.results ?? []).filter((x) => !known.has(x.id)).slice(0, limit);
        const knownPeople = new Set(people.map((x) => x.id));
        people = [
          ...people,
          ...((tp?.results ?? []) as TmdbPersonSummary[])
            .filter((x) => !knownPeople.has(x.id))
            .map((x) => ({ id: x.id, name: x.name, profile_path: x.profile_path, known_for_department: x.known_for_department })),
        ].slice(0, limit);
      } catch (e) {
        tmdbError = (e as Error).message;
      }
    }
  }

  const total = movies.length + tmdbMovies.length + people.length + cinemas.length + users.length + reviews.length;
  const dept: Record<string, string> = { Acting: "Interpretación", Directing: "Dirección", Writing: "Guion", Production: "Producción", Sound: "Música y sonido", Camera: "Fotografía", Editing: "Montaje" };

  return (
    <Container className="pt-12">
      <h1 className="marquee text-6xl">Buscar</h1>
      <form method="get" role="search" className="mt-6 flex flex-wrap gap-3">
        <label htmlFor="q-page" className="sr-only">Término de búsqueda</label>
        <input id="q-page" name="q" type="search" defaultValue={q} autoFocus placeholder="Película, actriz, director, cine, usuario…" className={cx(inputClass, "max-w-xl flex-1 text-base")} />
        <input type="hidden" name="tipo" value={tipo} />
        <button type="submit" className={buttonClass("primary")}>Buscar</button>
      </form>
      <nav aria-label="Tipo de resultado" className="rail mt-5 flex gap-1 overflow-x-auto">
        {TYPES.map(([k, label]) => (
          <Link
            key={k}
            href={`/buscar?${new URLSearchParams({ q, tipo: k })}`}
            aria-current={tipo === k ? "page" : undefined}
            className={cx("shrink-0 rounded-full px-4 py-2 text-sm font-semibold", tipo === k ? "bg-ink text-ground" : "text-ink-soft hover:bg-raised hover:text-ink")}
          >
            {label}
          </Link>
        ))}
      </nav>

      <div className="mt-10 space-y-14">
        {q.length < 2 ? (
          <p className="text-ink-soft">Escribe al menos dos caracteres.</p>
        ) : total === 0 ? (
          <EmptyState title={`Sin resultados para «${q}»`}>Prueba con otra grafía o con el título original.</EmptyState>
        ) : null}
        {tmdbError ? <Notice tone="warn">No se pudo consultar TMDB ({tmdbError}). Se muestran solo resultados de Butaca.</Notice> : null}

        {movies.length || tmdbMovies.length ? (
          <section aria-labelledby="r-pel">
            <h2 id="r-pel" className="marquee mb-5 text-3xl">Películas</h2>
            {movies.length ? <MovieGrid movies={movies} /> : null}
            {tmdbMovies.length ? (
              <>
                <h3 className="mb-4 mt-8 text-sm font-semibold text-ink-soft">Más resultados en TMDB (se añaden al catálogo al abrirlas)</h3>
                <ul className="grid grid-cols-3 gap-4 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8">
                  {tmdbMovies.map((m) => (
                    <li key={m.id}>
                      <Link href={`/pelicula/tmdb/${m.id}`} className="block" prefetch={false}>
                        <Poster path={m.poster_path} title={m.title} sizes="120px" />
                        <span className="mt-1 block truncate text-xs font-semibold text-ink">{m.title}</span>
                        <span className="block text-[11px] text-ink-faint">{m.release_date?.slice(0, 4)}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </>
            ) : null}
          </section>
        ) : null}

        {people.length ? (
          <section aria-labelledby="r-per">
            <h2 id="r-per" className="marquee mb-5 text-3xl">Actores y directores</h2>
            <ul className="grid grid-cols-3 gap-5 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8">
              {people.map((p) => (
                <li key={p.id} className="text-center">
                  <Link href={`/persona/${p.id}`} className="group block">
                    <PersonPhoto path={p.profile_path} name={p.name} className="mx-auto w-20" />
                    <span className="mt-2 block text-sm font-semibold text-ink group-hover:text-brass">{p.name}</span>
                    {p.known_for_department ? <span className="block text-[11px] text-ink-faint">{dept[p.known_for_department] ?? p.known_for_department}</span> : null}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {cinemas.length ? (
          <section aria-labelledby="r-cin">
            <h2 id="r-cin" className="marquee mb-5 text-3xl">Cines</h2>
            <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {cinemas.map((c) => (
                <li key={c.id}>
                  <Link href={`/cines/${c.slug}`} className="block rounded-[var(--radius-card)] bg-surface p-4 hover:bg-raised">
                    <span className="block font-semibold text-ink">{c.name}</span>
                    <span className="text-xs text-ink-faint">{c.city} {c.is_demo ? <DemoBadge className="ml-1" /> : null}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {users.length ? (
          <section aria-labelledby="r-usu">
            <h2 id="r-usu" className="marquee mb-5 text-3xl">Usuarios</h2>
            <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {users.map((u) => (
                <li key={u.id}>
                  <Link href={`/u/${u.username}`} className="flex items-center gap-3 rounded-[var(--radius-card)] bg-surface p-3 hover:bg-raised">
                    <Avatar url={u.avatar_url} name={u.username} size={40} />
                    <span>
                      <span className="block font-semibold text-ink">{u.display_name || u.username}</span>
                      <span className="block text-xs text-ink-faint">@{u.username}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {reviews.length ? (
          <section aria-labelledby="r-cri">
            <h2 id="r-cri" className="marquee mb-5 text-3xl">Críticas</h2>
            <ul className="space-y-3">
              {reviews.map((r) => (
                <li key={r.id}>
                  <Link href={`/critica/${r.id}`} className="block rounded-[var(--radius-card)] bg-surface p-4 hover:bg-raised">
                    <span className="block font-semibold text-ink">{r.title}</span>
                    <span className="block text-xs text-ink-faint">{r.movie_title} · @{r.username}</span>
                    <span className="mt-1 block line-clamp-2 text-sm text-ink-soft">{r.has_spoilers ? "Contiene spoilers." : r.body}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </div>
    </Container>
  );
}
