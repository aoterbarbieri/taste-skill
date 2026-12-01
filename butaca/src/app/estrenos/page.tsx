import type { Metadata } from "next";
import { ListingPage } from "@/components/listing-page";

export const metadata: Metadata = {
  title: "Próximos estrenos",
  description: "Calendario de próximos estrenos de cine en España.",
  alternates: { canonical: "/estrenos" },
};

export default async function EstrenosPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  return (
    <ListingPage
      kind="upcoming"
      title="Próximos estrenos"
      intro="Películas con fecha de estreno en cines españoles, ordenadas por fecha."
      searchParams={await searchParams}
      basePath="/estrenos"
    />
  );
}
