import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import { getViewer } from "@/lib/auth";
import { getCinema, getCinemaReviews, getCinemaStats } from "@/lib/data/cinemas";
import { getRatingCategories } from "@/lib/data/movies";
import { formatDate, formatScore, relativeTime } from "@/lib/format";
import { CategoryBars, ScorePlate } from "@/components/score";
import { Avatar } from "@/components/poster";
import { ReportButton } from "@/components/review-parts";
import { Container, DemoBadge, EmptyState, Notice, Pagination, SectionHeading, buttonClass, cx } from "@/components/ui";
import { deleteCinemaReview } from "@/app/actions/cinemas";

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<Record<string, string | undefined>> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const cinema = await getCinema((await params).slug);
  if (!cinema) return { title: "Cine no encontrado" };
  return {
    title: `${cinema.name} (${cinema.city})`,
    description: `Opiniones y valoraciones de ${cinema.name} en ${cinema.city}: imagen, sonido, butacas y servicio.`,
    alternates: { canonical: `/cines/${cinema.slug}` },
    robots: cinema.is_demo ? { index: false } : undefined,
  };
}

export default async function CinemaPage({ params, searchParams }: Props) {
  const { slug } = await params;
  const sp = await searchParams;
  const cinema = await getCinema(slug);
  if (!cinema) notFound();
  const tab = sp.vista === "visitas" ? "session" : "establishment";
  const page = Math.max(1, Number(sp.pagina) || 1);
  const [viewer, stats, categories, reviews] = await Promise.all([
    getViewer(),
    getCinemaStats(cinema.id),
    getRatingCategories("cinema"),
    getCinemaReviews(cinema.id, tab, page),
  ]);
  const o = stats.overall;
  const catFor = (kind: "establishment" | "session") =>
    categories.map((c) => {
      const row = stats.categories.find((x) => x.kind === kind && x.category_key === c.key);
      return { key: c.key, label: c.label, avg: row ? Number(row.avg_score) : null, votes: row?.votes ?? 0 };
    });
  const photos = (cinema.photos as { url: string; credit?: string; license?: string }[]) ?? [];

  return (
    <article>
      <header className="bg-surface">
        <Container className="grid gap-8 py-12 md:grid-cols-[1fr_auto]">
          <div>
            <Link href="/cines" className="text-sm text-ink-soft hover:text-ink">← Cines</Link>
            {cinema.is_demo ? (
              <p className="mt-3">
                <DemoBadge /> <span className="text-xs text-ink-faint">Cine ficticio creado para la demostración.</span>
              </p>
            ) : null}
            <h1 className="marquee mt-3 text-6xl">{cinema.name}</h1>
            <p className="mt-2 text-ink-soft">
              {[cinema.address, cinema.postal_code, cinema.city, cinema.province].filter(Boolean).join(", ")}
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link href={`/cines/${cinema.slug}/valorar`} className={buttonClass("primary")}>Valorar el cine</Link>
              <Link href={`/cines/${cinema.slug}/valorar?tipo=visita`} className={buttonClass("secondary")}>Contar una visita</Link>
              {cinema.website ? (
                <a href={cinema.website} rel="noopener nofollow" target="_blank" className={buttonClass("ghost")}>Web oficial</a>
              ) : null}
            </div>
          </div>
          <div className="flex gap-10">
            <ScorePlate
              value={o?.establishment_avg === null || o?.establishment_avg === undefined ? null : Number(o.establishment_avg)}
              votes={o?.establishment_count ?? 0}
              label="El cine en general"
            />
            <ScorePlate
              size="md"
              value={o?.session_avg === null || o?.session_avg === undefined ? null : Number(o.session_avg)}
              votes={o?.session_count ?? 0}
              label="Media de las visitas"
            />
          </div>
        </Container>
      </header>

      <Container className="space-y-16 pt-10">
        {sp.guardado ? <Notice tone="ok">Tu valoración se ha guardado.</Notice> : null}
        {sp.borrado ? <Notice tone="ok">Reseña borrada.</Notice> : null}

        {photos.length ? (
          <ul className="rail flex gap-3 overflow-x-auto" aria-label="Fotografías">
            {photos.map((p) => (
              <li key={p.url} className="w-80 shrink-0">
                <div className="relative aspect-[4/3] overflow-hidden rounded-[var(--radius-card)] bg-raised">
                  <Image src={p.url} alt={`Fotografía de ${cinema.name}`} fill sizes="320px" className="object-cover" />
                </div>
                {p.credit ? <p className="mt-1 text-[11px] text-ink-faint">{p.credit}{p.license ? ` · ${p.license}` : ""}</p> : null}
              </li>
            ))}
          </ul>
        ) : null}

        <section className="grid gap-10 lg:grid-cols-[1fr_340px]" aria-labelledby="h-aspectos">
          <div>
            <SectionHeading id="h-aspectos" title="Valoración por aspectos">
              Medias de las opiniones sobre el establecimiento. Las visitas concretas se cuentan aparte, sala por sala.
            </SectionHeading>
            <CategoryBars rows={catFor("establishment")} />
          </div>
          <dl className="space-y-4 self-start rounded-[var(--radius-card)] bg-surface p-6 text-sm">
            <Info label="Salas">{cinema.screens_count ?? (cinema.cinema_screens.length || null)}</Info>
            <Info label="Tecnologías de proyección">{cinema.technologies.join(", ") || "No consta"}</Info>
            <Info label="Servicios">{cinema.services.join(", ") || "No consta"}</Info>
            <Info label="Accesibilidad">{cinema.accessibility.join(", ") || "No consta información de accesibilidad"}</Info>
            <dd className="text-xs text-ink-faint">
              {cinema.is_demo
                ? "Datos ficticios."
                : `Fuente: ${cinema.source === "osm" ? "OpenStreetMap" : "equipo de Butaca"}${cinema.verified_at ? `, revisado el ${formatDate(cinema.verified_at)}` : ""}`}
              {cinema.source_url ? (
                <>
                  {" · "}
                  <a href={cinema.source_url} rel="noopener" target="_blank" className="underline">ver fuente</a>
                </>
              ) : null}
            </dd>
            {viewer ? <ReportButton targetType="cinema" targetId={cinema.id} label="Informar de un dato incorrecto" /> : null}
          </dl>
        </section>

        <section aria-labelledby="h-salas">
          <SectionHeading id="h-salas" title="Sala por sala">
            Cada sala tiene su propia media, calculada solo con las visitas a esa sala.
          </SectionHeading>
          {cinema.cinema_screens.length ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-left text-sm">
                <caption className="sr-only">Valoración de cada sala</caption>
                <thead className="text-xs text-ink-faint">
                  <tr>
                    <th scope="col" className="py-2 font-medium">Sala</th>
                    <th scope="col" className="py-2 font-medium">Tecnología</th>
                    <th scope="col" className="py-2 font-medium">Butacas</th>
                    <th scope="col" className="py-2 text-right font-medium">Visitas</th>
                    <th scope="col" className="py-2 text-right font-medium">General</th>
                    <th scope="col" className="py-2 text-right font-medium">Imagen</th>
                    <th scope="col" className="py-2 text-right font-medium">Sonido</th>
                    <th scope="col" className="py-2 text-right font-medium">Butacas</th>
                  </tr>
                </thead>
                <tbody>
                  {cinema.cinema_screens
                    .sort((a, b) => a.name.localeCompare(b.name, "es", { numeric: true }))
                    .map((s) => {
                      const st = stats.screens.get(s.id);
                      const n = st?.visits ?? 0;
                      return (
                        <tr key={s.id} className="odd:bg-surface">
                          <th scope="row" className="px-2 py-3 font-semibold text-ink">{s.name}</th>
                          <td className="py-3 text-ink-soft">{s.technologies.join(", ") || "–"}</td>
                          <td className="tabular py-3 text-ink-soft">{s.seats ?? "–"}</td>
                          <td className="tabular py-3 text-right text-ink-soft">{n}</td>
                          {[st?.avg_overall, st?.avg_image, st?.avg_sound, st?.avg_seats].map((v, i) => (
                            <td key={i} className={cx("tabular py-3 pr-2 text-right font-bold", i === 0 ? "text-brass" : "text-ink")}>
                              {n && v !== null && v !== undefined ? formatScore(Number(v)) : "–"}
                            </td>
                          ))}
                        </tr>
                      );
                    })}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="text-sm text-ink-soft">No hay salas registradas para este cine.</p>
          )}
        </section>

        <section aria-labelledby="h-resenas">
          <SectionHeading id="h-resenas" title="Opiniones" />
          <nav aria-label="Tipo de opinión" className="mb-6 flex gap-2">
            {(
              [
                ["establishment", "Sobre el cine", `/cines/${cinema.slug}`, o?.establishment_count ?? 0],
                ["session", "Visitas concretas", `/cines/${cinema.slug}?vista=visitas`, o?.session_count ?? 0],
              ] as const
            ).map(([k, label, href, n]) => (
              <Link
                key={k}
                href={href}
                aria-current={tab === k ? "page" : undefined}
                className={cx("rounded-full px-4 py-2 text-sm font-semibold", tab === k ? "bg-ink text-ground" : "bg-raised text-ink-soft hover:text-ink")}
              >
                {label} <span className="tabular opacity-70">{n}</span>
              </Link>
            ))}
          </nav>
          {reviews.reviews.length ? (
            <ul className="space-y-4">
              {reviews.reviews.map((r) => (
                <li key={r.id} className="rounded-[var(--radius-card)] bg-surface p-5">
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      {r.title ? <h3 className="font-semibold text-ink">{r.title}</h3> : null}
                      <p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-ink-faint">
                        <Link href={`/u/${r.profiles.username}`} className="inline-flex items-center gap-2 text-ink-soft hover:text-ink">
                          <Avatar url={r.profiles.avatar_url} name={r.profiles.username} size={20} />
                          {r.profiles.display_name || `@${r.profiles.username}`}
                        </Link>
                        <span>· {relativeTime(r.created_at)}</span>
                      </p>
                      {r.kind === "session" ? (
                        <p className="mt-2 text-xs text-ink-soft">
                          Visita del {formatDate(r.visit_date)}
                          {r.cinema_screens ? ` · ${r.cinema_screens.name}` : " · sala sin indicar"}
                          {r.projection_format ? ` · ${r.projection_format}` : ""}
                          {r.movies ? (
                            <>
                              {" · "}
                              <Link href={`/pelicula/${r.movies.id}`} className="hover:text-brass">{r.movies.title}</Link>
                            </>
                          ) : null}
                        </p>
                      ) : null}
                    </div>
                    <p className="marquee tabular text-4xl text-brass">{formatScore(r.overall)}</p>
                  </div>
                  {r.body ? <p className="mt-3 whitespace-pre-line text-[15px] leading-relaxed text-ink-soft">{r.body}</p> : null}
                  <div className="mt-3 flex justify-end gap-2">
                    {viewer?.id === r.user_id ? (
                      <form action={deleteCinemaReview}>
                        <input type="hidden" name="reviewId" value={r.id} />
                        <input type="hidden" name="slug" value={cinema.slug} />
                        <button className="rounded px-2 py-2 text-xs text-ink-faint hover:text-velvet" type="submit">Borrar</button>
                      </form>
                    ) : viewer ? (
                      <ReportButton targetType="cinema_review" targetId={r.id} />
                    ) : null}
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState title="Sin opiniones todavía">
              {tab === "session" ? "Nadie ha contado aún una visita a este cine." : "Nadie ha valorado aún este cine."}
            </EmptyState>
          )}
          <Pagination
            page={page}
            totalPages={Math.ceil(reviews.total / 10)}
            hrefFor={(p) => `/cines/${cinema.slug}?${tab === "session" ? "vista=visitas&" : ""}pagina=${p}`}
          />
        </section>
      </Container>
    </article>
  );
}

function Info({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs text-ink-faint">{label}</dt>
      <dd className="mt-0.5 text-ink">{children ?? "No consta"}</dd>
    </div>
  );
}
