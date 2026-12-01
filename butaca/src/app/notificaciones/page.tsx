import type { Metadata } from "next";
import Link from "next/link";
import { requireViewer } from "@/lib/auth";
import { getSupabase } from "@/lib/supabase/server";
import { relativeTime } from "@/lib/format";
import { markNotificationsRead } from "@/app/actions/social";
import { Avatar } from "@/components/poster";
import { Button, Container, EmptyState, cx } from "@/components/ui";

export const metadata: Metadata = { title: "Notificaciones", robots: { index: false } };

export default async function NotificationsPage() {
  const viewer = await requireViewer("/notificaciones");
  const supabase = await getSupabase();
  const { data } = await supabase
    .from("notifications")
    .select("id, type, message, read_at, created_at, review_id, actor:profiles!notifications_actor_id_fkey(username, display_name, avatar_url), reviews(title)")
    .eq("user_id", viewer.id)
    .order("created_at", { ascending: false })
    .limit(100);
  const items = data ?? [];
  const unread = items.filter((n) => !n.read_at).length;

  const text = (n: (typeof items)[number]) => {
    const who = n.actor?.display_name || (n.actor ? `@${n.actor.username}` : "Butaca");
    switch (n.type) {
      case "follow":
        return `${who} ha empezado a seguirte`;
      case "review_comment":
        return `${who} ha comentado tu crítica «${n.reviews?.title ?? ""}»`;
      case "review_helpful":
        return `A ${who} le ha resultado útil tu crítica «${n.reviews?.title ?? ""}»`;
      default:
        return n.message ?? "Aviso";
    }
  };
  const href = (n: (typeof items)[number]) =>
    n.type === "follow" && n.actor ? `/u/${n.actor.username}` : n.review_id ? `/critica/${n.review_id}` : null;

  return (
    <Container className="max-w-2xl pt-12">
      <div className="flex items-end justify-between gap-4">
        <h1 className="marquee text-5xl">Notificaciones</h1>
        {unread ? (
          <form action={markNotificationsRead}>
            <Button variant="secondary" type="submit">Marcar todas como leídas</Button>
          </form>
        ) : null}
      </div>
      <div className="mt-8">
        {items.length ? (
          <ul className="space-y-2">
            {items.map((n) => {
              const link = href(n);
              const inner = (
                <>
                  <Avatar url={n.actor?.avatar_url ?? null} name={n.actor?.username ?? "B"} size={36} />
                  <span className="flex-1 text-sm text-ink">{text(n)}</span>
                  <span className="shrink-0 text-xs text-ink-faint">{relativeTime(n.created_at)}</span>
                </>
              );
              const cls = cx("flex items-center gap-3 rounded-[var(--radius-card)] p-3", n.read_at ? "bg-surface" : "bg-raised");
              return (
                <li key={n.id}>
                  {link ? <Link href={link} className={cx(cls, "hover:bg-field")}>{inner}</Link> : <div className={cls}>{inner}</div>}
                </li>
              );
            })}
          </ul>
        ) : (
          <EmptyState title="Sin notificaciones">Aquí verás quién te sigue y quién comenta o valora tus críticas.</EmptyState>
        )}
      </div>
    </Container>
  );
}
