import type { Metadata } from "next";
import Link from "next/link";
import { RANKINGS, PRIOR_WEIGHT } from "@/lib/rankings";
import { loadRanking, RankingList } from "@/components/ranking-list";
import { Container } from "@/components/ui";

export const metadata: Metadata = {
  title: "Rankings",
  description: "Rankings de películas y cines según las valoraciones reales de la comunidad de Butaca.",
  alternates: { canonical: "/rankings" },
};

export default async function RankingsPage() {
  const data = await Promise.all(RANKINGS.map((r) => loadRanking(r, 3)));
  return (
    <Container className="pt-12">
      <h1 className="marquee text-6xl sm:text-7xl">Rankings</h1>
      <p className="mt-3 max-w-3xl text-ink-soft">
        Las posiciones usan una media ponderada: (v × R + m × C) / (v + m), donde v son los votos de la película, R su media,
        C la media de todas y m = {PRIOR_WEIGHT}. Así, una película con una sola nota de 10 no supera a otra con cientos de
        votos de 8,5. <Link href="/fuentes#metodologia" className="text-brass underline">Metodología completa</Link>.
      </p>
      <div className="mt-12 grid gap-x-10 gap-y-14 md:grid-cols-2 xl:grid-cols-3">
        {RANKINGS.map((r, i) => (
          <section key={r.slug} aria-labelledby={`r-${r.slug}`}>
            <h2 id={`r-${r.slug}`} className="marquee text-3xl">
              <Link href={`/rankings/${r.slug}`} className="hover:text-brass">{r.title}</Link>
            </h2>
            <p className="mb-4 mt-1 min-h-10 text-xs text-ink-faint">{r.description}</p>
            <RankingList rows={data[i].rows} compact />
            <Link href={`/rankings/${r.slug}`} className="mt-3 inline-block text-sm font-semibold text-brass hover:underline">
              Ver ranking completo
            </Link>
          </section>
        ))}
      </div>
    </Container>
  );
}
