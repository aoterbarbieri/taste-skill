import type { Metadata } from "next";
import Link from "next/link";
import { getCinemaCities, listCinemas } from "@/lib/data/cinemas";
import { formatScore } from "@/lib/format";
import { Container, DemoBadge, EmptyState, Pagination, buttonClass, inputClass } from "@/components/ui";

export const metadata: Metadata = {
  title: "Cines",
  description: "Opiniones sobre cines y salas de España: imagen, sonido, butacas, limpieza y más.",
  alternates: { canonical: "/cines" },
};

export default async function CinemasPage({ searchParams }: { searchParams: Promise<{ ciudad?: string; q?: string; pagina?: string }> }) {
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.pagina) || 1);
  const [{ cinemas, total }, cities] = await Promise.all([
    listCinemas({ city: sp.ciudad, q: sp.q, page }),
    getCinemaCities(),
  ]);
  return (
    <Container className="pt-12">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="marquee text-6xl sm:text-7xl">Cines</h1>
          <p className="mt-2 max-w-2xl text-ink-soft">
            Valoraciones de los establecimientos y de cada sala por separado. Una sala IMAX y una sala pequeña del mismo
            cine no tienen por qué ser iguales.
          </p>
        </div>
        <Link href="/rankings/cines" className={buttonClass("secondary")}>Cines mejor valorados</Link>
      </div>

      <form method="get" className="mt-8 flex flex-wrap gap-3 rounded-[var(--radius-card)] bg-surface p-4">
        <label className="min-w-48 flex-1 space-y-1 text-xs text-ink-soft">
          Nombre
          <input name="q" defaultValue={sp.q} placeholder="Buscar un cine" className={inputClass} />
        </label>
        <label className="min-w-48 space-y-1 text-xs text-ink-soft">
          Ciudad
          <select name="ciudad" defaultValue={sp.ciudad ?? ""} className={inputClass}>
            <option value="">Todas</option>
            {cities.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </label>
        <div className="flex items-end">
          <button className={buttonClass("primary")} type="submit">Buscar</button>
        </div>
      </form>

      <div className="mt-8">
        {cinemas.length ? (
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {cinemas.map((c) => (
              <li key={c.id}>
                <Link href={`/cines/${c.slug}`} className="flex h-full flex-col rounded-[var(--radius-card)] bg-surface p-5 hover:bg-raised">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h2 className="marquee text-2xl text-ink">{c.name}</h2>
                      <p className="text-sm text-ink-soft">{[c.address, c.city].filter(Boolean).join(", ")}</p>
                    </div>
                    <div className="text-right">
                      <p className="marquee tabular text-4xl text-brass">
                        {c.stats?.establishment_count ? formatScore(c.stats.establishment_avg) : "–"}
                      </p>
                      <p className="text-[11px] text-ink-faint">{c.stats?.establishment_count ?? 0} opiniones</p>
                    </div>
                  </div>
                  <p className="mt-auto pt-4 text-xs text-ink-faint">
                    {[c.screens_count ? `${c.screens_count} salas` : null, c.technologies.slice(0, 3).join(", ")].filter(Boolean).join(" · ")}
                    {c.is_demo ? <DemoBadge className="ml-2" /> : null}
                  </p>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState title="No hay cines que coincidan">
            El directorio de cines lo mantiene el equipo de Butaca a partir de fuentes verificables. Si echas en falta uno,
            escríbenos desde la ficha de cualquier cine.
          </EmptyState>
        )}
      </div>
      <Pagination page={page} totalPages={Math.ceil(total / 24)} hrefFor={(p) => `/cines?${new URLSearchParams({ ...(sp.q ? { q: sp.q } : {}), ...(sp.ciudad ? { ciudad: sp.ciudad } : {}), pagina: String(p) })}`} />
    </Container>
  );
}
