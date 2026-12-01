import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getViewer } from "@/lib/auth";
import { getReview, getReviewComments, getViewerVotes } from "@/lib/data/reviews";
import { relativeTime } from "@/lib/format";
import { ReviewCard } from "@/components/review-card";
import { CommentForm } from "@/components/comment-form";
import { ReportButton } from "@/components/review-parts";
import { Avatar } from "@/components/poster";
import { Container, buttonClass } from "@/components/ui";
import { deleteComment } from "@/app/actions/social";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const review = await getReview(Number((await params).id));
  if (!review) return { title: "Crítica no encontrada" };
  return {
    title: `${review.title} · crítica de ${review.movie_title}`,
    description: review.has_spoilers ? `Crítica de ${review.movie_title} (contiene spoilers).` : review.body.slice(0, 160),
    robots: review.movie_is_demo ? { index: false } : undefined,
  };
}

export default async function ReviewPage({ params }: Props) {
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();
  const review = await getReview(id);
  if (!review) notFound();
  const viewer = await getViewer();
  const [comments, votes] = await Promise.all([getReviewComments(id), getViewerVotes([id], viewer?.id)]);

  return (
    <Container className="max-w-3xl pt-12">
      <Link href={`/pelicula/${review.movie_id}#criticas`} className="text-sm text-ink-soft hover:text-ink">
        ← Todas las críticas de {review.movie_title}
      </Link>
      {review.status !== "published" ? (
        <p className="mt-4 rounded bg-velvet-soft p-3 text-sm">Esta crítica está oculta por moderación y solo la ves tú o el equipo.</p>
      ) : null}
      <div className="mt-6">
        <ReviewCard review={review} myVote={votes.get(id) ?? null} viewerId={viewer?.id} showMovie />
      </div>
      {viewer?.id === review.user_id ? (
        <p className="mt-3 text-right">
          <Link href={`/pelicula/${review.movie_id}/valorar#critica`} className={buttonClass("secondary")}>Editar mi crítica</Link>
        </p>
      ) : null}

      <section id="comentarios" aria-labelledby="h-com" className="mt-12 scroll-mt-24">
        <h2 id="h-com" className="marquee text-3xl">Comentarios ({comments.filter((c) => c.status === "published").length})</h2>
        <ul className="mt-6 space-y-4">
          {comments.map((c) => (
            <li key={c.id} className="rounded-[var(--radius-card)] bg-surface p-4">
              <div className="flex items-center justify-between gap-3 text-xs text-ink-faint">
                <Link href={`/u/${c.profiles?.username}`} className="inline-flex items-center gap-2 font-medium text-ink-soft hover:text-ink">
                  <Avatar url={c.profiles?.avatar_url ?? null} name={c.profiles?.username ?? "?"} size={24} />
                  {c.profiles?.display_name || `@${c.profiles?.username}`}
                </Link>
                <span>{relativeTime(c.created_at)}</span>
              </div>
              {c.status === "published" ? (
                <p className="mt-2 whitespace-pre-line text-sm text-ink">{c.body}</p>
              ) : (
                <p className="mt-2 text-sm italic text-ink-faint">Comentario retirado por moderación.</p>
              )}
              <div className="mt-2 flex justify-end">
                {viewer?.id === c.user_id ? (
                  <form action={deleteComment}>
                    <input type="hidden" name="commentId" value={c.id} />
                    <input type="hidden" name="reviewId" value={id} />
                    <button type="submit" className="rounded px-2 py-1 text-xs text-ink-faint hover:text-velvet">Borrar</button>
                  </form>
                ) : viewer ? (
                  <ReportButton targetType="review_comment" targetId={c.id} />
                ) : null}
              </div>
            </li>
          ))}
        </ul>
        <div className="mt-8">
          {viewer ? (
            <CommentForm reviewId={id} />
          ) : (
            <p className="text-sm text-ink-soft">
              <Link href={`/entrar?next=/critica/${id}`} className="font-semibold text-brass hover:underline">Entra</Link> para comentar.
            </p>
          )}
        </div>
      </section>
    </Container>
  );
}
