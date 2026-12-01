import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getSupabase } from "@/lib/supabase/server";
import { getMovieCardsByIds } from "@/lib/data/movies";
import { isTmdbConfigured } from "@/lib/env";
import { getPerson, type TmdbPersonDetails } from "@/lib/tmdb/api";
import { formatDate } from "@/lib/format";
import { MovieGrid } from "@/components/movie-card";
import { PersonPhoto, Poster } from "@/components/poster";
import { Container, Notice, SectionHeading } from "@/components/ui";

type Props = { params: Promise<{ id: string }> };

async function loadLocal(id: number) {
  const supabase = await getSupabase();
  const [{ data: person }, { data: credits }] = await Promise.all([
    supabase.from("people").select("*").eq("id", id).maybeSingle(),
    supabase.from("movie_credits").select("movie_id, kind, job, character").eq("person_id", id),
  ]);
  return { person, credits: credits ?? [] };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { person } = await loadLocal(Number((await params).id));
  return { title: person?.name ?? "Persona" };
}

export default async function PersonPage({ params }: Props) {
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();
  const { person, credits } = await loadLocal(id);
  let remote: TmdbPersonDetails | null = null;
  let remoteError: string | null = null;
  if (id > 0 && isTmdbConfigured()) {
    try {
      remote = await getPerson(id);
    } catch (e) {
      remoteError = (e as Error).message;
    }
  }
  if (!person && !remote) notFound();
  const name = remote?.name ?? person!.name;
  const directed = credits.filter((c) => c.kind === "crew" && c.job === "Director").map((c) => c.movie_id);
  const acted = credits.filter((c) => c.kind === "cast").map((c) => c.movie_id);
  const other = credits.filter((c) => c.kind === "crew" && c.job !== "Director").map((c) => c.movie_id);
  const [dirMovies, actMovies, otherMovies] = await Promise.all([
    getMovieCardsByIds([...new Set(directed)]),
    getMovieCardsByIds([...new Set(acted)]),
    getMovieCardsByIds([...new Set(other.filter((m) => !directed.includes(m)))]),
  ]);
  const localTmdb = new Set([...dirMovies, ...actMovies, ...otherMovies].map((m) => m.tmdbId));
  const remoteMovies = remote?.movie_credits
    ? [...remote.movie_credits.cast, ...remote.movie_credits.crew.filter((c) => c.job === "Director")]
        .filter((m, i, arr) => arr.findIndex((x) => x.id === m.id) === i && !localTmdb.has(m.id))
        .sort((a, b) => (b.popularity ?? 0) - (a.popularity ?? 0))
        .slice(0, 24)
    : [];

  return (
    <Container className="pt-12">
      <header className="flex flex-wrap items-center gap-6">
        <PersonPhoto path={remote?.profile_path ?? person?.profile_path ?? null} name={name} className="w-32" />
        <div>
          <h1 className="marquee text-6xl">{name}</h1>
          <p className="text-ink-soft">
            {[remote?.birthday ? `Nacimiento: ${formatDate(remote.birthday)}` : null, remote?.place_of_birth, remote?.deathday ? `Fallecimiento: ${formatDate(remote.deathday)}` : null]
              .filter(Boolean)
              .join(" · ")}
          </p>
        </div>
      </header>
      {remote?.biography ? <p className="mt-6 max-w-3xl whitespace-pre-line text-ink-soft">{remote.biography}</p> : null}
      {remoteError ? <div className="mt-6"><Notice tone="warn">No se pudo consultar TMDB: {remoteError}</Notice></div> : null}
      {id < 0 ? <p className="mt-4 text-sm text-ink-faint">Persona ficticia de los datos de demostración.</p> : null}
      <div className="mt-12 space-y-14">
        {dirMovies.length ? (<section><SectionHeading title="Como director/a en Butaca" /><MovieGrid movies={dirMovies} /></section>) : null}
        {actMovies.length ? (<section><SectionHeading title="Como intérprete en Butaca" /><MovieGrid movies={actMovies} /></section>) : null}
        {otherMovies.length ? (<section><SectionHeading title="Otros trabajos en Butaca" /><MovieGrid movies={otherMovies} /></section>) : null}
        {remoteMovies.length ? (
          <section>
            <SectionHeading title="Más filmografía en TMDB">Se añaden al catálogo de Butaca al abrirlas.</SectionHeading>
            <ul className="grid grid-cols-3 gap-4 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8">
              {remoteMovies.map((m) => (
                <li key={m.id}>
                  <Link href={`/pelicula/tmdb/${m.id}`} prefetch={false} className="block">
                    <Poster path={m.poster_path} title={m.title} sizes="120px" />
                    <span className="mt-1 block truncate text-xs font-semibold text-ink">{m.title}</span>
                    <span className="block text-[11px] text-ink-faint">{m.release_date?.slice(0, 4)}</span>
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
