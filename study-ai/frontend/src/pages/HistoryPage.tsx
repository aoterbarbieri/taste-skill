import { useEffect, useState } from "react";
import { Trash2 } from "lucide-react";
import { Empty, PageHeader, Panel, Segmented, fmtDate, useAsync } from "../components/ui";
import { api, type Output } from "../lib/api";

const KIND: Record<string, string> = { summary: "Resumen", outline: "Esquema", presentation: "Presentación", document: "Documento", exam: "Simulacro", flashcards: "Tarjetas", ib: "Revisión IB" };
type Event = { id: number; action: string; detail: string; created_at: number };
const ACTION: Record<string, string> = { upload: "Subida", generate: "Creado", export: "Descarga", edit: "Edición", delete: "Eliminado", exam: "Simulacro corregido", tutor: "Pregunta al profesor", subject: "Asignatura creada", reference: "Referencia guardada" };

export default function HistoryPage() {
  const [tab, setTab] = useState<"resultados" | "actividad">("resultados");
  const [outs, setOuts] = useState<Output[]>([]);
  const [events, setEvents] = useState<Event[]>([]);
  const [kind, setKind] = useState("");
  const { run } = useAsync();
  const load = () => {
    api.get<Output[]>(`/outputs${kind ? `?kind=${kind}` : ""}`).then(setOuts).catch(() => {});
    api.get<Event[]>("/history").then(setEvents).catch(() => {});
  };
  useEffect(load, [kind]);
  return (
    <div>
      <PageHeader title="Historial" intro="Todo lo que has creado, listo para abrir, editar o descargar de nuevo.">
        <Segmented label="Vista" value={tab} onChange={setTab} options={[["resultados", "Resultados"], ["actividad", "Actividad"]]} />
      </PageHeader>
      {tab === "resultados" ? (
        <>
          <div className="mb-4 flex flex-wrap gap-2">
            {[["", "Todos"], ...Object.entries(KIND)].map(([k, v]) => (
              <button key={k} onClick={() => setKind(k)} className={`rounded-full border px-3 py-1 text-sm ${kind === k ? "border-action text-action" : "border-line"}`}>{v}</button>
            ))}
          </div>
          {outs.length === 0 ? <Empty title="Todavía no has creado nada">Empieza subiendo un documento desde Inicio.</Empty> : (
            <ul className="divide-y divide-line rounded-xl border border-line bg-surface">
              {outs.map((o) => (
                <li key={o.id} className="flex items-center gap-3 px-5 py-3">
                  <a href={`#/resultado/${o.id}`} className="min-w-0 flex-1">
                    <span className="block truncate font-bold hover:underline">{o.title}</span>
                    <span className="text-xs text-muted">{KIND[o.kind] ?? o.kind}, {fmtDate(o.updated_at)}{o.quality_summary ? `, calidad ${o.quality_summary}` : ""}</span>
                  </a>
                  <button className="rounded-md p-1.5 text-muted hover:text-bad" aria-label={`Eliminar ${o.title}`}
                    onClick={async () => { if (confirm(`¿Eliminar «${o.title}»?`)) { await run(() => api.del(`/outputs/${o.id}`), "Eliminado"); load(); } }}><Trash2 className="size-4" /></button>
                </li>
              ))}
            </ul>
          )}
        </>
      ) : (
        <Panel>
          <ol className="space-y-2 text-sm">
            {events.map((e) => <li key={e.id} className="flex gap-3"><span className="w-32 shrink-0 text-muted">{fmtDate(e.created_at)}</span><span><strong>{ACTION[e.action] ?? e.action}</strong> {e.detail}</span></li>)}
          </ol>
        </Panel>
      )}
    </div>
  );
}
