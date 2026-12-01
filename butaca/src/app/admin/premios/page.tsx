import { getSupabase } from "@/lib/supabase/server";
import { AwardsCsvForm } from "@/components/admin-forms";

export default async function AdminAwardsPage() {
  const supabase = await getSupabase();
  const { data: bodies } = await supabase.from("award_bodies").select("id, name, slug, award_nominations(count)").order("sort");
  return (
    <div className="grid gap-10 lg:grid-cols-2">
      <section>
        <h2 className="marquee mb-4 text-3xl">Organismos</h2>
        <ul className="space-y-2 text-sm">
          {(bodies ?? []).map((b) => (
            <li key={b.id} className="flex justify-between rounded bg-surface px-4 py-3">
              <span>{b.name} <span className="text-xs text-ink-faint">({b.slug})</span></span>
              <span className="tabular text-ink-soft">{(b.award_nominations as unknown as { count: number }[])[0]?.count ?? 0} registros</span>
            </li>
          ))}
        </ul>
      </section>
      <section className="space-y-4 text-sm text-ink-soft">
        <h2 className="marquee text-3xl text-ink">Importar desde CSV</h2>
        <p>
          Para datos que no estén en Wikidata (por ejemplo, revisados a mano en la base de datos oficial de la Academia o en la web
          de los Goya). Cada fila exige una URL https de la fuente; sin fuente, la fila se rechaza. Resultado: <code>won</code> o <code>nominated</code>.
        </p>
        <pre className="overflow-x-auto rounded bg-sunken p-3 text-xs text-ink">organismo,categoria,anio,resultado,tmdb_id,candidatos,fuente_url{"\n"}goya,Mejor película,2024,won,123456,,https://www.premiosgoya.com/...</pre>
        <AwardsCsvForm />
      </section>
    </div>
  );
}
