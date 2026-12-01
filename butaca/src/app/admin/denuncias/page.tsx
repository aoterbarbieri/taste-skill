import Link from "next/link";
import { getSupabase } from "@/lib/supabase/server";
import { relativeTime } from "@/lib/format";
import { dismissReport, moderate, setSuspended } from "@/app/actions/admin";
import { AdminFlash } from "@/components/admin-ui";
import { EmptyState, buttonClass, inputClass } from "@/components/ui";

const REASONS: Record<string, string> = {
  spam: "Spam", offensive: "Ofensivo", spoiler: "Spoiler sin marcar", harassment: "Acoso",
  incorrect_info: "Dato incorrecto", manipulation: "Manipulación", other: "Otro",
};

export default async function ReportsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const supabase = await getSupabase();
  const status = sp.estado === "cerradas" ? ["resolved", "dismissed"] : ["open"];
  const { data: reports } = await supabase
    .from("reports")
    .select("*, reporter:profiles!reports_reporter_id_fkey(username)")
    .in("status", status as ("open" | "resolved" | "dismissed")[])
    .order("created_at", { ascending: false })
    .limit(100);

  // Contenido denunciado
  const ids = (t: string) => (reports ?? []).filter((r) => r.target_type === t).map((r) => Number(r.target_id)).filter(Number.isFinite);
  const [rv, cm, cr] = await Promise.all([
    ids("review").length ? supabase.from("reviews").select("id, title, body, status, movie_id, user_id").in("id", ids("review")) : { data: [] },
    ids("review_comment").length ? supabase.from("review_comments").select("id, body, status, review_id").in("id", ids("review_comment")) : { data: [] },
    ids("cinema_review").length ? supabase.from("cinema_reviews").select("id, title, body, status").in("id", ids("cinema_review")) : { data: [] },
  ]);
  const preview = (type: string, id: string): { text: string; status?: string; href?: string } => {
    if (type === "review") { const x = rv.data?.find((r) => String(r.id) === id); return x ? { text: `${x.title}: ${x.body}`, status: x.status, href: `/critica/${x.id}` } : { text: "Contenido borrado" }; }
    if (type === "review_comment") { const x = cm.data?.find((r) => String(r.id) === id); return x ? { text: x.body, status: x.status, href: `/critica/${x.review_id}#comentarios` } : { text: "Contenido borrado" }; }
    if (type === "cinema_review") { const x = cr.data?.find((r) => String(r.id) === id); return x ? { text: `${x.title ?? ""} ${x.body ?? ""}`, status: x.status } : { text: "Contenido borrado" }; }
    if (type === "movie") return { text: `Película #${id}`, href: `/pelicula/${id}` };
    if (type === "list") return { text: `Lista #${id}`, href: `/listas/${id}` };
    if (type === "cinema") return { text: `Cine #${id}` };
    return { text: `Perfil ${id}` };
  };
  const moderatable = ["review", "review_comment", "cinema_review", "list"];

  return (
    <div>
      <AdminFlash sp={sp} />
      <div className="mb-6 flex gap-2 text-sm">
        <Link href="/admin/denuncias" className={buttonClass(sp.estado ? "ghost" : "secondary")}>Abiertas</Link>
        <Link href="/admin/denuncias?estado=cerradas" className={buttonClass(sp.estado ? "secondary" : "ghost")}>Cerradas</Link>
      </div>
      {reports?.length ? (
        <ul className="space-y-4">
          {reports.map((r) => {
            const p = preview(r.target_type, r.target_id);
            return (
              <li key={r.id} className="rounded-[var(--radius-card)] bg-surface p-5 text-sm">
                <p className="text-xs text-ink-faint">
                  #{r.id} · {r.target_type} · {REASONS[r.reason]} · por @{r.reporter?.username} · {relativeTime(r.created_at)}
                  {p.status && p.status !== "published" ? ` · estado actual: ${p.status}` : ""}
                </p>
                <p className="mt-2 line-clamp-4 whitespace-pre-line text-ink">{p.text}</p>
                {r.details ? <p className="mt-2 text-ink-soft">Detalles: {r.details}</p> : null}
                {p.href ? <Link href={p.href} className="mt-1 inline-block text-xs text-brass underline">Abrir</Link> : null}
                {r.status === "open" ? (
                  <div className="mt-4 flex flex-wrap items-end gap-2">
                    {moderatable.includes(r.target_type) ? (
                      <form action={moderate} className="flex flex-wrap items-end gap-2">
                        <input type="hidden" name="targetType" value={r.target_type} />
                        <input type="hidden" name="targetId" value={r.target_id} />
                        <input type="hidden" name="reportId" value={r.id} />
                        <input name="note" placeholder="Nota interna" className={`${inputClass} w-48`} aria-label="Nota interna" />
                        <button name="status" value="hidden" className={buttonClass("secondary")}>Ocultar</button>
                        <button name="status" value="removed" className={buttonClass("danger")}>Retirar</button>
                      </form>
                    ) : null}
                    {r.target_type === "profile" ? (
                      <form action={setSuspended}>
                        <input type="hidden" name="userId" value={r.target_id} />
                        <input type="hidden" name="suspended" value="true" />
                        <input type="hidden" name="back" value="/admin/denuncias" />
                        <button className={buttonClass("danger")}>Suspender cuenta</button>
                      </form>
                    ) : null}
                    <form action={dismissReport}>
                      <input type="hidden" name="reportId" value={r.id} />
                      <button className={buttonClass("ghost")}>Desestimar</button>
                    </form>
                  </div>
                ) : (
                  <p className="mt-3 text-xs text-ink-faint">{r.status === "resolved" ? "Resuelta" : "Desestimada"} {r.resolution_note ? `· ${r.resolution_note}` : ""}</p>
                )}
              </li>
            );
          })}
        </ul>
      ) : (
        <EmptyState title="No hay denuncias en esta bandeja" />
      )}
    </div>
  );
}
