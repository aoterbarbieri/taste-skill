import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireViewer } from "@/lib/auth";
import { getCinema } from "@/lib/data/cinemas";
import { getRatingCategories } from "@/lib/data/movies";
import { getSupabase } from "@/lib/supabase/server";
import { CinemaReviewForm } from "@/components/cinema-form";
import { Container, DemoBadge, Notice } from "@/components/ui";

export const metadata: Metadata = { title: "Valorar cine", robots: { index: false } };

export default async function RateCinemaPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ tipo?: string }> }) {
  const { slug } = await params;
  const viewer = await requireViewer(`/cines/${slug}/valorar`);
  const cinema = await getCinema(slug);
  if (!cinema) notFound();
  const supabase = await getSupabase();
  const [categories, { data: mine }] = await Promise.all([
    getRatingCategories("cinema"),
    supabase
      .from("cinema_reviews")
      .select("overall, title, body, cinema_review_scores(category_key, score)")
      .eq("cinema_id", cinema.id)
      .eq("user_id", viewer.id)
      .eq("kind", "establishment")
      .maybeSingle(),
  ]);
  return (
    <Container className="max-w-4xl pt-10">
      <p className="text-sm text-ink-soft">Valorar</p>
      <h1 className="marquee text-5xl">
        <Link href={`/cines/${cinema.slug}`} className="hover:text-brass">{cinema.name}</Link>
      </h1>
      {cinema.is_demo ? <DemoBadge className="mt-2" /> : null}
      <div className="mt-10">
        {viewer.profile.is_suspended ? (
          <Notice tone="warn">Tu cuenta está suspendida y no puede publicar valoraciones.</Notice>
        ) : (
          <CinemaReviewForm
            cinemaId={cinema.id}
            slug={cinema.slug}
            categories={categories}
            screens={cinema.cinema_screens}
            technologies={cinema.technologies}
            initialKind={(await searchParams).tipo === "visita" ? "session" : "establishment"}
            establishment={
              mine
                ? {
                    overall: Number(mine.overall),
                    title: mine.title,
                    body: mine.body,
                    scores: Object.fromEntries(mine.cinema_review_scores.map((s) => [s.category_key, Number(s.score)])),
                  }
                : null
            }
          />
        )}
      </div>
    </Container>
  );
}
