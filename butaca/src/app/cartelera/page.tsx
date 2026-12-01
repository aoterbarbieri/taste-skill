import type { Metadata } from "next";
import { ListingPage } from "@/components/listing-page";

export const metadata: Metadata = {
  title: "Cartelera",
  description: "Películas que se proyectan ahora en los cines de España, con la valoración de la comunidad.",
  alternates: { canonical: "/cartelera" },
};

export default async function CarteleraPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  return (
    <ListingPage
      kind="now_playing"
      title="Cartelera"
      intro="Películas que se proyectan ahora en España, según TMDB. Filtra por género, duración, puntuación, idioma o premios."
      searchParams={await searchParams}
      basePath="/cartelera"
    />
  );
}
