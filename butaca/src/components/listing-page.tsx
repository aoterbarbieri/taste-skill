import Link from "next/link";
import { filterMovies, getGenres, getListedMovies, type CarteleraFilters } from "@/lib/data/movies";
import { isTmdbConfigured } from "@/lib/env";
import { languageName } from "@/lib/format";
import { MovieGrid } from "./movie-card";
import { Container, EmptyState, Freshness, Notice, Pagination, buttonClass, inputClass } from "./ui";

const PAGE_SIZE = 24;

type SP = Record<string, string | undefined>;

function num(v: string | undefined) {
  const n = Number(v);
  return v && Number.isFinite(n) ? n : null;
}

// Página compartida por Cartelera y Próximos estrenos
export async function ListingPage({
  kind,
  title,
  intro,
  searchParams,
  basePath,
}: {
  kind: "now_playing" | "upcoming";
  title: string;
  intro: string;
  searchParams: SP;
  basePath: string;
}) {
  const filters: CarteleraFilters = {
    genre: num(searchParams.genero),
    minRuntime: num(searchParams.dmin),
    maxRuntime: num(searchParams.dmax),
    minScore: num(searchParams.nota),
    language: searchParams.idioma || null,
    from: searchParams.desde || null,
    to: searchParams.hasta || null,
    nominated: searchParams.premios === "1",
    sort: (["popularity", "release", "score", "title"].includes(searchParams.orden ?? "")
      ? searchParams.orden
      : kind === "upcoming"
        ? "release"
        : "popularity") as CarteleraFilters["sort"],
  };
  const [{ movies, syncedAt }, genres] = await Promise.all([getListedMovies(kind, 200), getGenres()]);
  let filtered = await filterMovies(movies, filters);
  if (kind === "upcoming" && filters.sort === "release") filtered = [...filtered].reverse();
  const page = Math.max(1, num(searchParams.pagina) ?? 1);
  const totalPages = Math.ceil(filtered.length / PAGE_SIZE);
  const pageItems = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const languages = [...new Set(movies.map((m) => m.originalLanguage).filter(Boolean) as string[])].sort();
  const usedGenres = genres.filter((g) => movies.some((m) => m.genres.some((mg) => mg.id === g.id)));
  const activeFilters = Object.entries(searchParams).filter(([k, v]) => v && !["pagina", "orden"].includes(k)).length;

  const hrefFor = (p: number) => {
    const q = new URLSearchParams(Object.entries(searchParams).filter(([, v]) => v) as [string, string][]);
    q.set("pagina", String(p));
    return `${basePath}?${q}`;
  };

  return (
    <Container className="pt-12">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="marquee text-6xl sm:text-7xl">{title}</h1>
          <p className="mt-2 max-w-2xl text-ink-soft">{intro}</p>
        </div>
        <Freshness label="Datos de TMDB para España" date={syncedAt} />
      </header>

      {!isTmdbConfigured() && movies.some((m) => m.isDemo) ? (
        <div className="mt-6">
          <Notice tone="warn">TMDB no está configurado: se muestran películas ficticias de demostración.</Notice>
        </div>
      ) : null}

      <form method="get" action={basePath} className="mt-8 grid grid-cols-2 gap-3 rounded-[var(--radius-card)] bg-surface p-4 md:grid-cols-4 lg:grid-cols-8" aria-label="Filtros">
        <label className="col-span-2 space-y-1 text-xs text-ink-soft md:col-span-1 lg:col-span-1">
          Género
          <select name="genero" defaultValue={searchParams.genero ?? ""} className={inputClass}>
            <option value="">Todos</option>
            {usedGenres.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </select>
        </label>
        <label className="space-y-1 text-xs text-ink-soft">
          Duración mín. (min)
          <input name="dmin" type="number" min={0} max={400} step={5} defaultValue={searchParams.dmin} className={inputClass} />
        </label>
        <label className="space-y-1 text-xs text-ink-soft">
          Duración máx. (min)
          <input name="dmax" type="number" min={0} max={400} step={5} defaultValue={searchParams.dmax} className={inputClass} />
        </label>
        <label className="space-y-1 text-xs text-ink-soft">
          Nota mínima
          <select name="nota" defaultValue={searchParams.nota ?? ""} className={inputClass}>
            <option value="">Cualquiera</option>
            {[5, 6, 7, 8, 9].map((n) => (
              <option key={n} value={n}>
                {n} o más
              </option>
            ))}
          </select>
        </label>
        <label className="space-y-1 text-xs text-ink-soft">
          Idioma original
          <select name="idioma" defaultValue={searchParams.idioma ?? ""} className={inputClass}>
            <option value="">Todos</option>
            {languages.map((l) => (
              <option key={l} value={l}>
                {languageName(l)}
              </option>
            ))}
          </select>
        </label>
        <label className="space-y-1 text-xs text-ink-soft">
          Estreno desde
          <input name="desde" type="date" defaultValue={searchParams.desde} className={inputClass} />
        </label>
        <label className="space-y-1 text-xs text-ink-soft">
          Estreno hasta
          <input name="hasta" type="date" defaultValue={searchParams.hasta} className={inputClass} />
        </label>
        <label className="space-y-1 text-xs text-ink-soft">
          Ordenar por
          <select name="orden" defaultValue={filters.sort} className={inputClass}>
            <option value="popularity">Popularidad</option>
            <option value="release">Fecha de estreno</option>
            <option value="score">Puntuación en Butaca</option>
            <option value="title">Título</option>
          </select>
        </label>
        <label className="col-span-2 flex min-h-11 items-center gap-2 text-sm text-ink-soft md:col-span-2">
          <input type="checkbox" name="premios" value="1" defaultChecked={filters.nominated} className="h-5 w-5 accent-[var(--brass)]" />
          Solo nominadas o premiadas
        </label>
        <div className="col-span-2 flex items-end gap-2 md:col-span-2 lg:col-span-6 lg:justify-end">
          {activeFilters ? (
            <Link href={basePath} className={buttonClass("ghost")}>
              Quitar filtros
            </Link>
          ) : null}
          <button type="submit" className={buttonClass("primary")}>
            Aplicar filtros
          </button>
        </div>
      </form>
      <p className="mt-3 text-xs text-ink-faint">
        Filtrar por ciudad requiere horarios de sesiones de un proveedor autorizado, que todavía no está integrado. Para
        ver cines por ciudad, usa la sección <Link href="/cines" className="underline">Cines</Link>.
      </p>

      <p className="mt-8 text-sm text-ink-soft" role="status">
        {filtered.length} {filtered.length === 1 ? "película" : "películas"}
        {activeFilters ? " con los filtros aplicados" : ""}
      </p>
      <div className="mt-4">
        {pageItems.length ? (
          <MovieGrid movies={pageItems} showRelease={kind === "upcoming"} />
        ) : (
          <EmptyState title="No hay películas que coincidan">
            {movies.length ? "Prueba a quitar algún filtro." : "Todavía no se ha sincronizado este listado."}
          </EmptyState>
        )}
      </div>
      <Pagination page={page} totalPages={totalPages} hrefFor={hrefFor} />
    </Container>
  );
}
