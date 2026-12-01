import Link from "next/link";
import type { ReviewFeedItem } from "@/lib/data/reviews";
import { formatScore, relativeTime, scoreTone } from "@/lib/format";
import { Avatar, Poster } from "./poster";
import { ReportButton, SpoilerGate, VoteButtons } from "./review-parts";
import { DemoBadge, cx } from "./ui";

function Body({ text, clamp }: { text: string; clamp?: boolean }) {
  return (
    <div className={cx("prose-review text-[15px] leading-relaxed text-ink-soft", clamp && "line-clamp-5")}>
      {text.split(/\n{2,}/).map((p, i) => (
        <p key={i}>{p}</p>
      ))}
    </div>
  );
}

export function ReviewCard({
  review,
  myVote = null,
  viewerId,
  showMovie = false,
  clamp = false,
}: {
  review: ReviewFeedItem;
  myVote?: boolean | null;
  viewerId?: string;
  showMovie?: boolean;
  clamp?: boolean;
}) {
  const tone = scoreTone(review.overall);
  const edited = new Date(review.updated_at).getTime() - new Date(review.created_at).getTime() > 60_000;
  return (
    <article className="flex gap-4 rounded-[var(--radius-card)] bg-surface p-5" aria-labelledby={`review-${review.id}`}>
      {showMovie ? (
        <Link href={`/pelicula/${review.movie_id}`} className="hidden w-20 shrink-0 sm:block" tabIndex={-1} aria-hidden>
          <Poster path={review.poster_path} title={review.movie_title} sizes="80px" />
        </Link>
      ) : null}
      <div className="min-w-0 flex-1 space-y-3">
        <header className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            {showMovie ? (
              <p className="mb-1 text-xs text-ink-faint">
                Sobre{" "}
                <Link href={`/pelicula/${review.movie_id}`} className="font-semibold text-ink-soft hover:text-brass">
                  {review.movie_title}
                </Link>{" "}
                {review.movie_is_demo ? <DemoBadge /> : null}
              </p>
            ) : null}
            <h3 id={`review-${review.id}`} className="text-lg font-semibold leading-snug text-ink">
              <Link href={`/critica/${review.id}`} className="hover:text-brass">
                {review.title}
              </Link>
            </h3>
            <p className="mt-1 flex flex-wrap items-center gap-x-2 text-xs text-ink-faint">
              <Link href={`/u/${review.username}`} className="inline-flex items-center gap-2 font-medium text-ink-soft hover:text-ink">
                <Avatar url={review.avatar_url} name={review.username} size={22} />
                {review.display_name || `@${review.username}`}
              </Link>
              <span aria-hidden>·</span>
              <time dateTime={review.created_at}>{relativeTime(review.created_at)}</time>
              {edited ? <span>(editada)</span> : null}
            </p>
          </div>
          <p
            className={cx(
              "marquee tabular shrink-0 text-4xl",
              tone === "high" ? "text-brass" : tone === "low" ? "text-velvet" : "text-ink",
            )}
            aria-label={`Puntuación del autor: ${formatScore(review.overall)} sobre 10`}
          >
            {formatScore(review.overall)}
          </p>
        </header>
        {review.has_spoilers ? (
          <SpoilerGate>
            <Body text={review.body} clamp={clamp} />
          </SpoilerGate>
        ) : (
          <Body text={review.body} clamp={clamp} />
        )}
        <footer className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <VoteButtons
            reviewId={review.id}
            helpful={review.helpful_count}
            notHelpful={review.not_helpful_count}
            myVote={myVote}
            disabled={viewerId === review.user_id}
          />
          <div className="flex items-center gap-1">
            <Link href={`/critica/${review.id}#comentarios`} className="rounded px-2 py-2 text-xs text-ink-soft hover:bg-raised hover:text-ink">
              {review.comment_count} {review.comment_count === 1 ? "comentario" : "comentarios"}
            </Link>
            {viewerId && viewerId !== review.user_id ? <ReportButton targetType="review" targetId={review.id} /> : null}
          </div>
        </footer>
      </div>
    </article>
  );
}
