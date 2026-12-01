import Link from "next/link";
import { getSupabase } from "@/lib/supabase/server";
import { addScreen } from "@/app/actions/admin";
import { AdminFlash } from "@/components/admin-ui";
import { CinemaAdminForm } from "@/components/admin-forms";
import { DemoBadge, buttonClass, inputClass } from "@/components/ui";

export default async function AdminCinemasPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const supabase = await getSupabase();
  const { data: cinemas } = await supabase.from("cinemas").select("id, slug, name, city, is_demo").order("city").limit(500);
  const editId = Number(sp.editar) || null;
  const { data: editing } = editId
    ? await supabase.from("cinemas").select("*, cinema_screens(id, name, seats, technologies)").eq("id", editId).maybeSingle()
    : { data: null };
  return (
    <div className="grid gap-10 lg:grid-cols-[280px_1fr]">
      <aside>
        <Link href="/admin/cines" className={buttonClass("primary", "w-full")}>Nuevo cine</Link>
        <ul className="mt-4 max-h-[70vh] space-y-1 overflow-y-auto text-sm">
          {(cinemas ?? []).map((c) => (
            <li key={c.id}>
              <Link href={`/admin/cines?editar=${c.id}`} className="block rounded px-2 py-1.5 hover:bg-surface">
                {c.name} <span className="text-xs text-ink-faint">· {c.city}</span> {c.is_demo ? <DemoBadge /> : null}
              </Link>
            </li>
          ))}
        </ul>
      </aside>
      <div className="space-y-10">
        <AdminFlash sp={sp} />
        <section>
          <h2 className="marquee mb-4 text-3xl">{editing ? `Editar: ${editing.name}` : "Nuevo cine"}</h2>
          <CinemaAdminForm key={editing?.id ?? "new"} cinema={editing ?? undefined} />
        </section>
        {editing ? (
          <section>
            <h2 className="marquee mb-4 text-3xl">Salas</h2>
            <ul className="mb-4 space-y-1 text-sm">
              {editing.cinema_screens.map((s) => (
                <li key={s.id} className="rounded bg-surface px-3 py-2">{s.name} · {s.seats ?? "?"} butacas · {s.technologies.join(", ") || "sin tecnología indicada"}</li>
              ))}
            </ul>
            <form action={addScreen} className="flex flex-wrap items-end gap-2">
              <input type="hidden" name="cinemaId" value={editing.id} />
              <label className="space-y-1 text-xs text-ink-soft">Nombre<input name="name" required className={inputClass} /></label>
              <label className="space-y-1 text-xs text-ink-soft">Butacas<input name="seats" type="number" min={1} className={`${inputClass} w-28`} /></label>
              <label className="space-y-1 text-xs text-ink-soft">Tecnologías<input name="technologies" className={inputClass} /></label>
              <button className={buttonClass("secondary")}>Añadir sala</button>
            </form>
          </section>
        ) : null}
      </div>
    </div>
  );
}
