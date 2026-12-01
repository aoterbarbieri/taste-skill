import type { Metadata } from "next";
import { requireViewer } from "@/lib/auth";
import { ListForm } from "@/components/list-form";
import { Container } from "@/components/ui";

export const metadata: Metadata = { title: "Nueva lista", robots: { index: false } };

export default async function NewListPage({ searchParams }: { searchParams: Promise<{ pelicula?: string }> }) {
  await requireViewer("/listas/nueva");
  const movieId = Number((await searchParams).pelicula) || undefined;
  return (
    <Container className="max-w-xl pt-12">
      <h1 className="marquee text-5xl">Nueva lista</h1>
      <p className="mt-2 text-ink-soft">Añade películas desde su ficha con el botón «Añadir a una lista».</p>
      <div className="mt-8">
        <ListForm movieId={movieId} />
      </div>
    </Container>
  );
}
