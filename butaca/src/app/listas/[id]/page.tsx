import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getViewer } from "@/lib/auth";
import { getSupabase } from "@/lib/supabase/server";
import { getMovieCardsByIds } from "@/lib/data/movies";
import { MovieCard } from "@/components/movie-card";
import { ListItemControls } from "@/components/list-item-controls";
import { ReportButton } from "@/components/review-parts";
import { Container, EmptyState, LinkButton, Notice } from "@/components/ui";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | undefined>> };

async function load(id: number) {
  const supabase = await getSupabase();
  const { data } = await supabase
    .from("lists")
    .select("*, profiles(username, display_name), list_items(movie_id, position, note)")
    .eq("id", id)
    .maybeSingle();
  return data;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const id = Number((await params).id);
  const list = Number.isInteger(id) ? await load(id) : null;
  if (!list) return { title: "Lista no encontrada" };
  return { title: list.title, description: list.description ?? undefined, robots: list.is_public ? undefined : { index: false } };
}

export default async function ListPage({ params, searchParams }: Props) {
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();
  const list = await load(id);
  if (!list) notFound();
  const sp = await searchParams;
  const viewer = await getViewer();
  const isOwner = viewer?.id === list.user_id;
  const items = [...list.list_items].sort((a, b) => a.position - b.position);
  const movies = await getMovieCardsByIds(items.map((i) => i.movie_id));

  return (
    <Container className="pt-12">
      {sp.creada ? <div className="mb-6"><Notice tone="ok">Lista creada. Añade películas desde su ficha.</Notice></div> : null}
      {sp.guardada ? <div className="mb-6"><Notice tone="ok">Cambios guardados.</Notice></div> : null}
      <p className="text-sm text-ink-soft">
        Lista de{" "}
        <Link href={`/u/${list.profiles?.username}`} className="text-ink hover:text-brass">
          {list.profiles?.display_name || `@${list.profiles?.username}`}
        </Link>{" "}
        · {list.is_public ? "pública" : "privada"} · {items.length} películas
      </p>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="marquee mt-2 text-6xl">{list.title}</h1>
        {isOwner ? (
          <LinkButton href={`/listas/${list.id}/editar`} variant="secondary">Editar lista</LinkButton>
        ) : viewer ? (
          <ReportButton targetType="list" targetId={list.id} />
        ) : null}
      </div>
      {list.description ? <p className="mt-3 max-w-2xl whitespace-pre-line text-ink-soft">{list.description}</p> : null}
      <div className="mt-10">
        {movies.length ? (
          <ol className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
            {movies.map((m, i) => (
              <li key={m.id} className="relative">
                {list.is_ranked ? (
                  <span className="marquee tabular absolute -left-1 -top-3 z-10 rounded-sm bg-brass px-2 text-2xl text-on-brass">{i + 1}</span>
                ) : null}
                <MovieCard
                  movie={m}
                  size="sm"
                  footer={isOwner ? <ListItemControls listId={list.id} movieId={m.id} first={i === 0} last={i === movies.length - 1} /> : null}
                />
              </li>
            ))}
          </ol>
        ) : (
          <EmptyState title="Lista vacía">Abre la ficha de una película y pulsa «Añadir a una lista».</EmptyState>
        )}
      </div>
    </Container>
  );
}
