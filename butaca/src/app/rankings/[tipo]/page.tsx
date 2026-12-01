import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { RANKINGS, rankingBySlug } from "@/lib/rankings";
import { loadRanking, RankingList } from "@/components/ranking-list";
import { Container, Pagination } from "@/components/ui";

const PAGE = 25;

type Props = { params: Promise<{ tipo: string }>; searchParams: Promise<{ pagina?: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const def = rankingBySlug((await params).tipo);
  return def ? { title: def.title, description: def.description, alternates: { canonical: `/rankings/${def.slug}` } } : {};
}

export default async function RankingPage({ params, searchParams }: Props) {
  const def = rankingBySlug((await params).tipo);
  if (!def) notFound();
  const page = Math.max(1, Number((await searchParams).pagina) || 1);
  const { rows, total } = await loadRanking(def, PAGE, (page - 1) * PAGE);
  return (
    <Container className="max-w-4xl pt-12">
      <Link href="/rankings" className="text-sm text-ink-soft hover:text-ink">← Todos los rankings</Link>
      <h1 className="marquee mt-3 text-6xl">{def.title}</h1>
      <p className="mt-2 text-ink-soft">{def.description}</p>
      <div className="mt-10">
        <RankingList rows={rows} start={(page - 1) * PAGE} />
      </div>
      <Pagination page={page} totalPages={Math.ceil(total / PAGE)} hrefFor={(p) => `/rankings/${def.slug}?pagina=${p}`} />
      <nav aria-label="Otros rankings" className="mt-16 flex flex-wrap gap-2">
        {RANKINGS.filter((r) => r.slug !== def.slug).map((r) => (
          <Link key={r.slug} href={`/rankings/${r.slug}`} className="rounded-full bg-raised px-3 py-1.5 text-sm text-ink-soft hover:text-ink">
            {r.title}
          </Link>
        ))}
      </nav>
    </Container>
  );
}
